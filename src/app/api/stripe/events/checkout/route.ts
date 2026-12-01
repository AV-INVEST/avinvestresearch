import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { auth } from '@/auth';
import { getStripeClient } from '@/lib/stripe/client';
import { getLiveEventPriceId } from '@/lib/stripe/live-event-pricing';
import { upsertPendingLiveEventTicket } from '@/lib/stripe/live-event-sync';
import { normalizeEmail } from '@/lib/stripe/normalize';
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
}

const CONSENT_VERSION_RE = /^v[0-9]+(\.[0-9]+)?$/;

/**
 * Verifica che il Price ID configurato sia effettivamente un pagamento una
 * tantum da 9,90 € in EUR. Il risultato positivo/negativo è memorizzato per
 * un breve periodo per non interrogare Stripe a ogni checkout. In caso di
 * errore transitorio di rete non viene bloccata la vendita (il Price ID è
 * configurato lato server), ma la verifica viene ritentata alla richiesta
 * successiva.
 */
const EXPECTED_PRICE_AMOUNT = LIVE_EVENT_TICKET_PRICE_AMOUNT;
const EXPECTED_PRICE_CURRENCY = LIVE_EVENT_TICKET_PRICE_CURRENCY.toLowerCase();
const PRICE_VALIDATION_TTL_MS = 10 * 60 * 1000;
let priceValidationCache: { ok: boolean; checkedAt: number } | null = null;

async function isLiveEventPriceValid(stripe: Stripe, priceId: string): Promise<boolean> {
  const now = Date.now();
  if (priceValidationCache && now - priceValidationCache.checkedAt < PRICE_VALIDATION_TTL_MS) {
    return priceValidationCache.ok;
  }
  try {
    const price = await stripe.prices.retrieve(priceId);
    const ok =
      price.type === 'one_time' &&
      price.unit_amount === EXPECTED_PRICE_AMOUNT &&
      String(price.currency).toLowerCase() === EXPECTED_PRICE_CURRENCY &&
      price.active !== false;
    if (!ok) {
      console.error('[stripe:live-event-checkout] Price ID non conforme: atteso pagamento una tantum 9,90 €.', {
        priceId,
        type: price.type,
        unitAmount: price.unit_amount,
        currency: price.currency,
        active: price.active,
      });
    }
    priceValidationCache = { ok, checkedAt: now };
    return ok;
  } catch (err) {
    // Verifica non effettuabile: non bloccare la vendita, riprova più tardi.
    console.warn('[stripe:live-event-checkout] verifica Price ID non riuscita (si prosegue).', err);
    return true;
  }
}

function resolveBaseUrl(req: Request): string {
  const PRODUCTION_URL = siteConfig.url.replace(/\/+$/, '');
  const isProduction = process.env.NODE_ENV === 'production';

  const fromPublic = process.env.NEXT_PUBLIC_SITE_URL;
  if (fromPublic && typeof fromPublic === 'string' && fromPublic.length > 0) {
    const cleaned = fromPublic.replace(/\/+$/, '');
    if (isProduction) {
      if (cleaned.startsWith('https://avinvestresearch.com')) return cleaned;
      return PRODUCTION_URL;
    }
    return cleaned;
  }
  if (isProduction) return PRODUCTION_URL;

  const origin = req.headers.get('origin');
  if (origin && origin.startsWith('http')) return origin.replace(/\/+$/, '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (host) {
    const proto = req.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return PRODUCTION_URL;
}

async function readPayload(req: Request): Promise<EventCheckoutPayload> {
  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    const fd = await req.formData();
    const eventId = fd.get('eventId');
    const consentTermsVersion = fd.get('consentTermsVersion');
    const consentAcceptedAt = fd.get('consentAcceptedAt');
    return {
      eventId: typeof eventId === 'string' ? eventId : undefined,
      consentTermsVersion: typeof consentTermsVersion === 'string' ? consentTermsVersion : undefined,
      consentAcceptedAt: typeof consentAcceptedAt === 'string' ? consentAcceptedAt : undefined,
    };
  }
  return (await req.json()) as EventCheckoutPayload;
}

type CheckoutOutcome =
  | { kind: 'succeeded' }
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

  let outcome: CheckoutOutcome;
  try {
    // Blocco consultivo PostgreSQL su (utente, evento): serializza i checkout
    // concorrenti su tutte le istanze serverless Vercel. Il controllo di
    // duplicazione, il riuso della sessione aperta e la scrittura del biglietto
    // avvengono tutti dentro il lock, così non possono partire due sessioni
    // Stripe pagabili per lo stesso utente/evento (nessun doppio addebito).
    outcome = await prisma.$transaction(
      async (tx): Promise<CheckoutOutcome> => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userEmail}), hashtext(${event.id}))`;

        const existing = await tx.liveEventTicket.findUnique({
          where: { userEmail_eventId: { userEmail, eventId: event.id } },
          select: { status: true, checkoutSessionId: true },
        });
        if (existing?.status === 'succeeded') {
          return { kind: 'succeeded' };
        }

        // Riusa una sessione ancora pagabile per evitare doppi addebiti.
        if (existing?.status === 'pending' && existing.checkoutSessionId) {
          try {
            const open = await stripe.checkout.sessions.retrieve(existing.checkoutSessionId);
            if (open.status === 'open' && open.url) {
              return { kind: 'reused', url: open.url, sessionId: open.id };
            }
          } catch {
            // sessione non recuperabile: si procede con una nuova
          }
        }

        let checkoutSession: Stripe.Checkout.Session;
        try {
          checkoutSession = await stripe.checkout.sessions.create({
            mode: 'payment',
            submit_type: 'pay',
            customer_email: userEmail,
            line_items: [{ price: priceId, quantity: 1 }],
            metadata: {
              live_event_id: event.id,
              user_email: userEmail,
              consent_terms_v: consentTermsVersion,
              consent_at: consentAcceptedAt.toISOString(),
            },
            success_url: successUrl.toString() + '&session_id={CHECKOUT_SESSION_ID}',
            cancel_url: cancelUrl.toString(),
            billing_address_collection: 'auto',
            allow_promotion_codes: true,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Errore Stripe';
          console.error('[stripe:live-event-checkout] creazione sessione fallita', message);
          return { kind: 'stripe_error' };
        }

        if (!checkoutSession.url) {
          return { kind: 'no_url' };
        }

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
    case 'reused':
      return NextResponse.json({ url: outcome.url, sessionId: outcome.sessionId, reused: true });
    case 'created':
      return NextResponse.json({ url: outcome.url, sessionId: outcome.sessionId });
    case 'stripe_error':
      return NextResponse.json({ error: 'Impossibile preparare il pagamento. Riprova tra poco.' }, { status: 502 });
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
