import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import Stripe from 'stripe';
import { auth } from '@/auth';
import { getStripeClient } from '@/lib/stripe/client';
import { getLiveEventPriceId } from '@/lib/stripe/live-event-pricing';
import { upsertPendingLiveEventTicket } from '@/lib/stripe/live-event-sync';
import { normalizeEmail } from '@/lib/stripe/normalize';
import {
  resolvePartnerReferral,
  resolvePartnerReferralFromCookies,
  partnerRefFromMetadata,
  type ResolvedPartnerReferral,
} from '@/lib/partner/attribution';
import { siteConfig } from '@/config/siteConfig';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import {
  LIVE_EVENT_TICKET_PRICE_AMOUNT,
  LIVE_EVENT_TICKET_PRICE_CURRENCY,
} from '@/lib/admin/live-event-shared';

export const dynamic = 'force-dynamic';

/**
 * Checkout dedicato ai biglietti degli Eventi Live Premium.
 *
 * Deliberatamente separato da `/api/stripe/checkout`: non modifica né
 * riusa la logica dei prodotti, degli abbonamenti o delle licenze. Ogni
 * biglietto è identificato lato server dalla coppia verificata
 * `userEmail + eventId`, letta dai dati di sessione e dal database.
 */

interface EventCheckoutPayload {
  eventId?: unknown;
  consentTermsVersion?: unknown;
  consentAcceptedAt?: unknown;
  /** Codice Partner inserito volontariamente dal cliente (opzionale). */
  partnerCode?: unknown;
}

const CONSENT_VERSION_RE = /^v[0-9]+(\.[0-9]+)?$/;

const EXPECTED_PRICE_AMOUNT = LIVE_EVENT_TICKET_PRICE_AMOUNT;
const EXPECTED_PRICE_CURRENCY = LIVE_EVENT_TICKET_PRICE_CURRENCY.toLowerCase();
const PRICE_VALIDATION_TTL_MS = 10 * 60 * 1000;
let priceValidationCache: { priceId: string; ok: boolean; checkedAt: number } | null = null;

/** Modalità (test/live) attesa dedotta dalla chiave segreta Stripe. */
function expectedStripeLivemode(): boolean | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (key.startsWith('sk_live_')) return true;
  if (key.startsWith('sk_test_')) return false;
  return null;
}

/** Sessione Stripe di competenza non più esistente (es. chiave di modalità diversa). */
function isStripeMissingResource(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { code?: string; statusCode?: number };
  return e.code === 'resource_missing' || e.statusCode === 404;
}

/** Hash stabile e corto dell'email, usato nelle chiavi di idempotenza Stripe. */
function emailHash(email: string): string {
  return createHash('sha256').update(email).digest('hex').slice(0, 16);
}

/** Impronta stabile dell'attribuzione Partner, usata per confrontare le sessioni. */
function partnerIdFingerprint(ref: ResolvedPartnerReferral | null): string {
  return ref ? ref.partnerId : '';
}

/** Identificativo Partner registrato nei metadata firmati di una sessione. */
function sessionPartnerId(session: Stripe.Checkout.Session): string {
  const ref = partnerRefFromMetadata(session.metadata);
  return ref ? ref.partnerId : '';
}

type SessionDecision =
  | { kind: 'reuse'; url: string; sessionId: string }
  | { kind: 'create' }
  | { kind: 'blocked' }
  | { kind: 'error' };

/**
 * Confronta l'attribuzione Partner EFFETTIVA (calcolata lato server) con i
 * metadata firmati delle sessioni candidate e decide:
 *
 * - OPEN con attribuzione identica: riutilizzata;
 * - OPEN con attribuzione differente: fatta scadere PRIMA di crearne una nuova,
 *   così non restano sessioni contemporaneamente pagabili;
 * - EXPIRED: si procede con una nuova sessione;
 * - COMPLETE (pagamento avviato/completato): non invalidata, nessun secondo pagamento;
 * - errore o stato incerto: interruzione in sicurezza, senza creare sessioni.
 *
 * Il confronto avviene sull'identificativo Partner, non sul timestamp del
 * referral: un'attribuzione invariata non causa sostituzioni inutili.
 */
async function decideEventSessions(
  stripe: Stripe,
  sessions: Stripe.Checkout.Session[],
  effectivePartnerId: string,
): Promise<SessionDecision> {
  for (const session of sessions) {
    if (session.status === 'complete') {
      return { kind: 'blocked' };
    }
    if (session.status === 'expired') {
      continue;
    }
    if (session.status !== 'open') {
      console.error('[stripe:live-event-checkout] stato sessione inatteso', {
        sessionId: session.id,
        status: session.status,
      });
      return { kind: 'error' };
    }
    if (sessionPartnerId(session) === effectivePartnerId && session.url) {
      return { kind: 'reuse', url: session.url, sessionId: session.id };
    }
    // Attribuzione differente (o URL assente): la sessione aperta non è più
    // coerente e va fatta scadere prima di crearne una nuova.
    try {
      await stripe.checkout.sessions.expire(session.id);
    } catch (err) {
      console.error('[stripe:live-event-checkout] scadenza sessione precedente non riuscita', err);
      return { kind: 'error' };
    }
  }
  return { kind: 'create' };
}

/**
 * Verifica (FAIL-CLOSED) che il Price ID configurato sia un pagamento una
 * tantum da 9,90 € in EUR, attivo e coerente con la modalità test/live del
 * client Stripe. Se Stripe non risponde NON si procede: senza una verifica
 * valida non viene mai restituito un URL pagabile. Il risultato positivo è
 * memorizzato per breve tempo; gli errori non vengono memorizzati.
 */
async function isLiveEventPriceValid(stripe: Stripe, priceId: string): Promise<boolean> {
  const now = Date.now();
  if (
    priceValidationCache &&
    priceValidationCache.priceId === priceId &&
    now - priceValidationCache.checkedAt < PRICE_VALIDATION_TTL_MS
  ) {
    return priceValidationCache.ok;
  }
  try {
    const price = await stripe.prices.retrieve(priceId);
    const expectedLivemode = expectedStripeLivemode();
    const ok =
      price.type === 'one_time' &&
      price.unit_amount === EXPECTED_PRICE_AMOUNT &&
      String(price.currency).toLowerCase() === EXPECTED_PRICE_CURRENCY &&
      price.active === true &&
      (expectedLivemode === null || price.livemode === expectedLivemode);
    if (!ok) {
      console.error(
        '[stripe:live-event-checkout] Price ID non conforme: atteso pagamento una tantum 9,90 € attivo e coerente con la modalità test/live.',
        {
          priceId,
          type: price.type,
          unitAmount: price.unit_amount,
          currency: price.currency,
          active: price.active,
          livemode: price.livemode,
        },
      );
    }
    priceValidationCache = { priceId, ok, checkedAt: now };
    return ok;
  } catch (err) {
    // Fail-closed: se non è possibile verificare il prezzo, la vendita è bloccata.
    console.error(
      '[stripe:live-event-checkout] verifica Price ID non riuscita: vendita bloccata (fail-closed).',
      err,
    );
    priceValidationCache = null;
    return false;
  }
}

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

/** Normalizza un host `host[:port]`, rifiutando valori non plausibili. */
function safeHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!value) return null;
  const [hostname, port] = value.split(':');
  if (!/^[a-z0-9.-]+$/i.test(hostname)) return null;
  if (port !== undefined && !/^\d{1,5}$/.test(port)) return null;
  return port ? `${hostname}:${port}` : hostname;
}

/**
 * Base URL per i redirect di ritorno dal checkout.
 *
 * - Production Vercel → dominio di produzione del progetto (o dominio ufficiale).
 * - Preview/deployment Vercel → lo stesso deployment (mai il dominio ufficiale).
 * - Fuori Vercel (sviluppo locale) → solo host locali o URL pubblico configurato.
 *
 * Nessun redirect aperto basato su Host/Origin non verificati.
 */
function resolveBaseUrl(req: Request): string {
  const official = siteConfig.url.replace(/\/+$/, '');
  const vercelEnv = process.env.VERCEL_ENV;

  if (vercelEnv === 'production') {
    const productionDomain = safeHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
    return productionDomain ? `https://${productionDomain}` : official;
  }

  if (vercelEnv === 'preview' || vercelEnv === 'development') {
    const deploymentHost = safeHost(process.env.VERCEL_URL);
    if (deploymentHost) return `https://${deploymentHost}`;
    return official;
  }

  // Al di fuori di Vercel: si accettano solo host locali oppure l'URL pubblico
  // configurato esplicitamente in NEXT_PUBLIC_SITE_URL.
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (LOCAL_HOSTNAMES.has(parsed.hostname) || process.env.NODE_ENV === 'production') {
        return parsed.origin;
      }
    } catch {
      /* configurazione non valida: si prosegue con i fallback */
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    const host = safeHost(req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
    if (host && LOCAL_HOSTNAMES.has(host.split(':')[0])) {
      return `http://${host}`;
    }
  }
  return official;
}

async function readPayload(req: Request): Promise<EventCheckoutPayload> {
  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    const fd = await req.formData();
    const eventId = fd.get('eventId');
    const consentTermsVersion = fd.get('consentTermsVersion');
    const consentAcceptedAt = fd.get('consentAcceptedAt');
    const partnerCode = fd.get('partnerCode');
    return {
      eventId: typeof eventId === 'string' ? eventId : undefined,
      consentTermsVersion: typeof consentTermsVersion === 'string' ? consentTermsVersion : undefined,
      consentAcceptedAt: typeof consentAcceptedAt === 'string' ? consentAcceptedAt : undefined,
      partnerCode: typeof partnerCode === 'string' ? partnerCode : undefined,
    };
  }
  return (await req.json()) as EventCheckoutPayload;
}

type CheckoutOutcome =
  | { kind: 'succeeded' }
  | { kind: 'processing' }
  | { kind: 'reused'; url: string; sessionId: string }
  | { kind: 'created'; url: string; sessionId: string }
  | { kind: 'stripe_error' }
  | { kind: 'no_url' };

async function handle(req: Request): Promise<Response> {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Servizio biglietti temporaneamente non disponibile.' }, { status: 503 });
  }

  const session = await auth().catch(() => null);
  if (!session?.user?.email) {
    return NextResponse.json(
      { error: 'Authentication required', loginUrl: '/login?callbackUrl=' + encodeURIComponent('/eventi') },
      { status: 401 },
    );
  }
  const userEmail = normalizeEmail(session.user.email);
  if (!userEmail) {
    return NextResponse.json({ error: 'Email autenticata non valida.' }, { status: 400 });
  }

  let payload: EventCheckoutPayload;
  try {
    payload = await readPayload(req);
  } catch {
    return NextResponse.json({ error: 'Richiesta non valida.' }, { status: 400 });
  }

  const eventId = typeof payload.eventId === 'string' ? payload.eventId.trim() : '';
  if (!eventId) {
    return NextResponse.json({ error: 'Evento non specificato.' }, { status: 400 });
  }

  const consentTermsVersion =
    typeof payload.consentTermsVersion === 'string' && CONSENT_VERSION_RE.test(payload.consentTermsVersion)
      ? payload.consentTermsVersion
      : null;
  let consentAcceptedAt: Date | null = null;
  if (typeof payload.consentAcceptedAt === 'string' && payload.consentAcceptedAt.length > 0) {
    const t = new Date(payload.consentAcceptedAt);
    if (!Number.isNaN(t.getTime())) consentAcceptedAt = t;
  }
  if (!consentTermsVersion || !consentAcceptedAt) {
    return NextResponse.json(
      { error: 'Accettazione dei Termini e del Disclaimer obbligatoria per l’acquisto del biglietto.' },
      { status: 400 },
    );
  }

  // Attribuzione ibrida — codice Partner volontario, validato lato server.
  // Un codice non valido NON viene sostituito in silenzio: il cliente può
  // correggerlo o rimuoverlo. Prevale sul referral automatico da cookie.
  let voluntaryPartnerRef: ResolvedPartnerReferral | null = null;
  const rawVoluntaryCode =
    typeof payload.partnerCode === 'string' ? payload.partnerCode.trim() : '';
  if (rawVoluntaryCode.length > 0) {
    const normalizedCode = rawVoluntaryCode.replace(/\s+/g, '').toUpperCase();
    voluntaryPartnerRef = await resolvePartnerReferral(
      normalizedCode,
      new Date().toISOString(),
    ).catch(() => null);
    if (!voluntaryPartnerRef) {
      return NextResponse.json(
        {
          error:
            'Il codice Partner inserito non è valido o non è più attivo. Correggilo oppure rimuovilo per procedere senza codice.',
        },
        { status: 400 },
      );
    }
  }

  const priceId = getLiveEventPriceId();
  if (!priceId) {
    return NextResponse.json({ error: 'Vendita biglietti non configurata.' }, { status: 503 });
  }

  const event = await prisma.liveEvent.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      status: true,
      startsAt: true,
      endsAt: true,
      priceAmount: true,
      currency: true,
    },
  });
  if (!event || event.status !== 'PUBLISHED') {
    return NextResponse.json({ error: 'Evento non disponibile per l’acquisto.' }, { status: 409 });
  }
  const startMs = event.startsAt.getTime();
  if (Number.isFinite(startMs) && startMs <= Date.now()) {
    return NextResponse.json({ error: 'L’evento è già iniziato o concluso.' }, { status: 409 });
  }

  let stripe: Stripe;
  try {
    stripe = getStripeClient();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Stripe non configurato';
    return NextResponse.json({ error: message }, { status: 503 });
  }

  if (!(await isLiveEventPriceValid(stripe, priceId))) {
    return NextResponse.json(
      { error: 'Configurazione del prezzo del biglietto non valida. Riprova più tardi.' },
      { status: 503 },
    );
  }

  const baseUrl = resolveBaseUrl(req);
  const successUrl = new URL('/area-membri/biglietti', baseUrl);
  successUrl.searchParams.set('checkout', 'success');
  const cancelUrl = new URL('/eventi', baseUrl);
  cancelUrl.searchParams.set('checkout', 'cancelled');

  // Riferimento Partner validato lato server PRIMA della creazione della sessione.
  // Priorità: codice volontario (già validato) > referral automatico da cookie.
  const partnerRef =
    voluntaryPartnerRef ?? (await resolvePartnerReferralFromCookies().catch(() => null));

  let outcome: CheckoutOutcome;
  try {
    // Lock consultivo transazionale PostgreSQL su (utente, evento): serializza i
    // checkout concorrenti su TUTTE le istanze serverless Vercel (la memoria del
    // processo non è condivisa tra istanze). Il lock è rilasciato al commit/rollback.
    // All'interno: verifica stato reale della sessione precedente, creazione della
    // nuova sessione e persistenza del biglietto avvengono in modo serializzato.
    outcome = await prisma.$transaction(
      async (tx): Promise<CheckoutOutcome> => {
        // Il cast a testo evita che Prisma debba deserializzare il tipo `void`
        // restituito da pg_advisory_xact_lock (che non è supportato).
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${userEmail}), hashtext(${event.id}))::text AS lock_acquired`;

        const existing = await tx.liveEventTicket.findUnique({
          where: { userEmail_eventId: { userEmail, eventId: event.id } },
          select: { status: true, checkoutSessionId: true },
        });
        if (existing?.status === 'succeeded') {
          return { kind: 'succeeded' };
        }

        const effectivePartnerId = partnerIdFingerprint(partnerRef);

        // Verifica lo stato REALE delle sessioni precedenti solo se il biglietto
        // è ancora in attesa. Un biglietto rimborsato/fallito può essere
        // riacquistato senza riusare la sessione precedente.
        if (existing?.status === 'pending' && existing.checkoutSessionId) {
          const candidateSessions: Stripe.Checkout.Session[] = [];

          let previous: Stripe.Checkout.Session | null = null;
          try {
            previous = await stripe.checkout.sessions.retrieve(existing.checkoutSessionId);
          } catch (err) {
            if (isStripeMissingResource(err)) {
              previous = null; // la sessione non esiste più: si può procedere
            } else {
              // Fail-closed: senza poter escludere un pagamento già avvenuto non
              // si crea una seconda sessione pagabile.
              console.error('[stripe:live-event-checkout] verifica sessione precedente non riuscita', err);
              return { kind: 'stripe_error' };
            }
          }
          if (previous) {
            if (previous.status === 'complete') {
              // Sessione già completata (anche con pagamento asincrono in corso o
              // confermato in ritardo): non si crea una seconda sessione pagabile.
              return { kind: 'processing' };
            }
            candidateSessions.push(previous);
          }

          // Verifica TUTTE le sessioni aperte del cliente per questo evento (non
          // soltanto l'ultima registrata): così non restano sessioni
          // contemporaneamente pagabili, anche se non più tracciate dal biglietto.
          try {
            const listed = await stripe.checkout.sessions.list({
              customer_details: { email: userEmail },
              status: 'open',
              limit: 100,
            });
            for (const listedSession of listed.data) {
              if (listedSession.metadata?.live_event_id !== event.id) continue;
              if (!candidateSessions.some((c) => c.id === listedSession.id)) {
                candidateSessions.push(listedSession);
              }
            }
          } catch (err) {
            console.error('[stripe:live-event-checkout] elenco sessioni aperte non riuscito', err);
            return { kind: 'stripe_error' };
          }

          const decision = await decideEventSessions(stripe, candidateSessions, effectivePartnerId);
          if (decision.kind === 'reuse') {
            return { kind: 'reused', url: decision.url, sessionId: decision.sessionId };
          }
          if (decision.kind === 'blocked') {
            return { kind: 'processing' };
          }
          if (decision.kind === 'error') {
            return { kind: 'stripe_error' };
          }
          // 'create': si procede con una nuova sessione.
        }

        let checkoutSession: Stripe.Checkout.Session;
        try {
          checkoutSession = await stripe.checkout.sessions.create(
            {
              mode: 'payment',
              submit_type: 'pay',
              customer_email: userEmail,
              line_items: [{ price: priceId, quantity: 1 }],
              metadata: {
                live_event_id: event.id,
                user_email: userEmail,
                consent_terms_v: consentTermsVersion,
                consent_at: consentAcceptedAt.toISOString(),
                ...(partnerRef
                  ? {
                      partner_id: partnerRef.partnerId,
                      partner_code: partnerRef.partnerCode,
                      partner_ref_at: partnerRef.referredAt.toISOString(),
                    }
                  : {}),
              },
              success_url: successUrl.toString() + '&session_id={CHECKOUT_SESSION_ID}',
              cancel_url: cancelUrl.toString(),
              billing_address_collection: 'auto',
              allow_promotion_codes: true,
            },
            {
              // Idempotenza: una ritentata della stessa richiesta non crea una
              // seconda sessione. La chiave cambia quando si sostituisce una
              // sessione diversa, così un nuovo tentativo legittimo resta possibile.
              idempotencyKey: `live-event-checkout:${event.id}:${emailHash(userEmail)}:${
                existing?.checkoutSessionId ?? 'first'
              }`,
            },
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Errore Stripe';
          console.error('[stripe:live-event-checkout] creazione sessione fallita', message);
          return { kind: 'stripe_error' };
        }

        if (!checkoutSession.url || checkoutSession.status !== 'open') {
          return { kind: 'no_url' };
        }

        // Persistenza obbligatoria: se il biglietto non viene registrato la
        // transazione fallisce e NON viene restituito alcun URL pagabile.
        await upsertPendingLiveEventTicket(
          {
            eventId: event.id,
            userEmail,
            checkoutSessionId: checkoutSession.id,
            amountTotal:
              typeof checkoutSession.amount_total === 'number' ? checkoutSession.amount_total : event.priceAmount,
            currency: checkoutSession.currency || event.currency,
            consentTermsVersion,
            consentAcceptedAt,
          },
          tx,
        );

        return { kind: 'created', url: checkoutSession.url, sessionId: checkoutSession.id };
      },
      { timeout: 20000, maxWait: 10000 },
    );
  } catch (err) {
    console.error('[stripe:live-event-checkout] errore durante la preparazione del checkout', err);
    return NextResponse.json({ error: 'Errore durante la preparazione del pagamento.' }, { status: 500 });
  }

  switch (outcome.kind) {
    case 'succeeded':
      return NextResponse.json(
        { error: 'Hai già un biglietto valido per questo evento.', redirectTo: '/area-membri/biglietti' },
        { status: 409 },
      );
    case 'processing':
      return NextResponse.json(
        {
          error:
            'Il pagamento per questo evento è già stato avviato ed è in elaborazione. Controlla «I miei biglietti».',
          redirectTo: '/area-membri/biglietti',
        },
        { status: 409 },
      );
    case 'reused':
      return NextResponse.json({ url: outcome.url, sessionId: outcome.sessionId, reused: true });
    case 'created':
      return NextResponse.json({ url: outcome.url, sessionId: outcome.sessionId });
    case 'stripe_error':
      return NextResponse.json(
        { error: 'Impossibile preparare il pagamento in sicurezza. Riprova tra poco.' },
        { status: 502 },
      );
    case 'no_url':
      return NextResponse.json({ error: 'Impossibile creare la sessione di pagamento.' }, { status: 502 });
  }
}

export async function POST(req: Request): Promise<Response> {
  try {
    return await handle(req);
  } catch (err) {
    console.error('[stripe:live-event-checkout] errore imprevisto', err);
    return NextResponse.json({ error: 'Errore durante la preparazione del pagamento.' }, { status: 500 });
  }
}
