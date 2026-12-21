/**
 * Motore di attribuzione e registro commissioni del Programma Partner (FASE 3).
 *
 * Modulo server (nessuna direttiva 'use server'): è importato dai flussi Stripe
 * e dalle Server Action. NON solleva mai eccezioni verso i flussi Stripe: in
 * caso di errore le funzioni pubbliche restituiscono un esito, mentre il
 * chiamante può accodare un `PartnerJob` per il recupero.
 *
 * Nessun importo economico proviene dal client: tutti i valori sono calcolati
 * lato server a partire dai dati verificati (importi Stripe, catalogo server).
 */
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import type { Prisma } from '@prisma/client';
import { cookies } from 'next/headers';
import { isPartnerSignupOpen } from '@/lib/partner/program';
import {
  PARTNER_COMMISSION_RATE_BPS,
  PARTNER_REFERRAL_WINDOW_MS,
  buildSaleId,
  accrualKey,
  reversalKey,
  payoutEntryKey,
  commissionForBaseCents,
  commissionableBaseCents,
  applyRateBps,
  isEligibleOneTimeProduct,
  isEligibleSubscriptionProduct,
  isSelfPurchase,
  isSupportedCurrency,
  PARTNER_SUPPORTED_CURRENCY,
  type PartnerSaleSource,
} from '@/lib/partner/economics';
import { PARTNER_REFERRAL_COOKIE_KEY } from '@/lib/partner/program-shared';
import { verifyReferralValue } from '@/lib/partner/referral-cookie';

const PARTNER_ATTRIBUTION_LOCK_NAMESPACE = 'partner_attribution';
const PARTNER_LEDGER_LOCK_NAMESPACE = 'partner_ledger';

// ---------------------------------------------------------------------------
// Referral
// ---------------------------------------------------------------------------

export interface ResolvedPartnerReferral {
  partnerId: string;
  partnerCode: string;
  referredAt: Date;
}

/**
 * Valida lato server un codice referral e verifica che il partner sia
 * effettivamente idoneo all'attribuzione. Restituisce null (senza errori) se il
 * codice è non valido, scaduto, il programma è disabilitato o il partner non è
 * attivo/verificato: un referral non valido non deve mai bloccare l'acquisto.
 */
export async function resolvePartnerReferral(
  rawCode: unknown,
  rawRefAt: unknown,
): Promise<ResolvedPartnerReferral | null> {
  if (!isDatabaseConfigured()) return null;
  if (typeof rawCode !== 'string') return null;
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,32}$/.test(code)) return null;

  let referredAt: Date | null = null;
  if (typeof rawRefAt === 'string' && rawRefAt.length > 0) {
    const t = new Date(rawRefAt);
    if (!Number.isNaN(t.getTime())) referredAt = t;
  }
  const now = Date.now();
  if (referredAt && referredAt.getTime() > now) referredAt = new Date(now);
  if (!referredAt || now - referredAt.getTime() > PARTNER_REFERRAL_WINDOW_MS) return null;

  try {
    if (!(await isPartnerSignupOpen())) return null;

    const partner = await prisma.partnerProfile.findUnique({
      where: { partnerCode: code },
      select: { id: true, partnerCode: true, status: true, fiscalVerifiedAt: true },
    });
    if (!partner || !partner.partnerCode) return null;
    if (partner.status !== 'ATTIVO') return null;
    if (!partner.fiscalVerifiedAt) return null;

    return { partnerId: partner.id, partnerCode: partner.partnerCode, referredAt };
  } catch (err) {
    console.error('[partner:attribution] resolvePartnerReferral failed', safeMsg(err));
    return null;
  }
}

/**
 * Determina il riferimento Partner dal cookie first-party di referral
 * (`?ref=CODICE`). Il valore è verificato nella firma HMAC (integrità e
 * timestamp stabiliti dal server): un cookie manomesso o non firmato è
 * ignorato. Restituisce null senza errori se assente, non valido, scaduto,
 * programma non attivo o partner non idoneo.
 */
export async function resolvePartnerReferralFromCookies(): Promise<ResolvedPartnerReferral | null> {
  try {
    const store = await cookies();
    const raw = store.get(PARTNER_REFERRAL_COOKIE_KEY)?.value;
    if (!raw) return null;
    const verified = verifyReferralValue(raw);
    if (!verified) return null;
    return resolvePartnerReferral(verified.code, new Date(verified.tsMs).toISOString());
  } catch {
    return null;
  }
}

/** Legge il riferimento Partner dal metadata della sessione Stripe (firmato). */
export function partnerRefFromMetadata(
  meta: Record<string, string> | null | undefined,
): ResolvedPartnerReferral | null {
  const raw = meta ?? {};
  const partnerId = typeof raw.partner_id === 'string' ? raw.partner_id : null;
  const partnerCode = typeof raw.partner_code === 'string' ? raw.partner_code : null;
  if (!partnerId || !partnerCode) return null;
  let referredAt: Date | null = null;
  if (typeof raw.partner_ref_at === 'string' && raw.partner_ref_at.length > 0) {
    const t = new Date(raw.partner_ref_at);
    if (!Number.isNaN(t.getTime())) referredAt = t;
  }
  return { partnerId, partnerCode, referredAt: referredAt ?? new Date() };
}

// ---------------------------------------------------------------------------
// Accrediti
// ---------------------------------------------------------------------------

export interface AttributeSaleInput {
  sourceType: PartnerSaleSource;
  /** Identificativo grezzo della vendita (id interno della riga). */
  saleRawId: string;
  partnerId: string;
  productSlug: string;
  buyerEmail: string | null | undefined;
  amountPaidCents: number;
  /** IVA effettivamente addebitata nella transazione (dato verificabile), se disponibile. */
  taxCents?: number | null;
  currency: string;
  referredAt: Date | null;
  stripeCheckoutSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  stripeSubscriptionId?: string | null;
  stripeInvoiceId?: string | null;
}

export interface AttributeSaleResult {
  created: boolean;
  reason?: string;
}

/**
 * Crea (una sola volta) l'attribuzione di una vendita e il relativo accredito
 * di commissione. Idempotente su `saleId` anche in presenza di webhook
 * duplicati o concorrenti. Ritorna `{ created: false, reason }` senza sollevare
 * eccezioni quando la vendita non è commissionabile.
 */
export async function attributeSale(input: AttributeSaleInput): Promise<AttributeSaleResult> {
  if (!isDatabaseConfigured()) return { created: false, reason: 'db-unavailable' };

  // 1. Idoneità del prodotto (allowlist esplicita lato server).
  if (input.sourceType === 'PURCHASE' && !isEligibleOneTimeProduct(input.productSlug)) {
    return { created: false, reason: 'product-not-eligible' };
  }
  if (input.sourceType === 'SUBSCRIPTION_FIRST_PAYMENT' && !isEligibleSubscriptionProduct(input.productSlug)) {
    return { created: false, reason: 'product-not-eligible' };
  }

  // Valuta unica supportata: solo EUR (nessuna contabilità multivaluta).
  if (!isSupportedCurrency(input.currency)) {
    return { created: false, reason: 'unsupported-currency' };
  }
  const currency = PARTNER_SUPPORTED_CURRENCY;

  const paidCents = Number.isInteger(input.amountPaidCents) && input.amountPaidCents > 0 ? input.amountPaidCents : 0;
  const baseCents = commissionableBaseCents(input.amountPaidCents, input.taxCents ?? 0);
  if (baseCents <= 0) return { created: false, reason: 'non-positive-base' };
  const commissionCents = commissionForBaseCents(baseCents);
  if (commissionCents <= 0) return { created: false, reason: 'zero-commission' };

  const saleId = buildSaleId(input.sourceType, input.saleRawId);

  try {
    // 2. Idoneità del partner (stato, verifica fiscale, gate tecnico, autoacquisto).
    const partner = await prisma.partnerProfile.findUnique({
      where: { id: input.partnerId },
      select: { id: true, status: true, userEmail: true, email: true, fiscalVerifiedAt: true },
    });
    if (!partner) return { created: false, reason: 'partner-missing' };
    if (partner.status !== 'ATTIVO') return { created: false, reason: 'partner-inactive' };
    if (!partner.fiscalVerifiedAt) return { created: false, reason: 'fiscal-unverified' };

    if (!(await isPartnerSignupOpen())) return { created: false, reason: 'program-gate' };

    if (isSelfPurchase(input.buyerEmail, [partner.userEmail, partner.email])) {
      return { created: false, reason: 'self-purchase' };
    }

    // 3. Scrittura idempotente (lock consultivo su saleId).
    return await prisma.$transaction(async (tx): Promise<AttributeSaleResult> => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${PARTNER_ATTRIBUTION_LOCK_NAMESPACE}), hashtext(${saleId}))::text AS lock_acquired`;

      const existing = await tx.partnerAttribution.findUnique({
        where: { saleId },
        select: { id: true },
      });
      if (existing) return { created: false, reason: 'duplicate' };

      const attribution = await tx.partnerAttribution.create({
        data: {
          partnerId: input.partnerId,
          saleId,
          sourceType: input.sourceType,
          productSlug: input.productSlug,
          saleAmountCents: paidCents,
          baseCents,
          commissionRateBps: PARTNER_COMMISSION_RATE_BPS,
          commissionCents,
          currency,
          status: 'VALID',
          stripeCheckoutSessionId: input.stripeCheckoutSessionId ?? null,
          stripePaymentIntentId: input.stripePaymentIntentId ?? null,
          stripeSubscriptionId: input.stripeSubscriptionId ?? null,
          stripeInvoiceId: input.stripeInvoiceId ?? null,
          referredAt: input.referredAt ?? null,
        },
        select: { id: true },
      });

      await tx.partnerCommissionEntry.create({
        data: {
          partnerId: input.partnerId,
          attributionId: attribution.id,
          kind: 'ACCRUAL',
          state: 'AVAILABLE',
          amountCents: commissionCents,
          currency,
          idempotencyKey: accrualKey(saleId),
          reason: `Accredito commissione (${input.productSlug})`,
        },
      });

      return { created: true };
    });
  } catch (err) {
    if (isUniqueViolation(err)) return { created: false, reason: 'duplicate' };
    console.error('[partner:attribution] attributeSale failed', safeMsg(err));
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Rettifiche (rimborsi e contestazioni)
// ---------------------------------------------------------------------------

export interface ReversalInput {
  /** Ricerca dell'attribuzione per identificativo Stripe. */
  paymentIntentId?: string | null;
  subscriptionId?: string | null;
  /** Importo di base (cumulativo) da rettificare, al netto dell'IVA. */
  targetReversedCents: number;
  /** Discriminatore univoco della rettifica (per idempotenza). */
  discriminator: string;
  reason: string;
}

/** Esito di una rettifica: consente al chiamante di accodare un recupero. */
export type ReversalOutcome = 'applied' | 'noop' | 'attribution-missing' | 'db-unavailable';

interface AttributionSnapshot {
  id: string;
  partnerId: string;
  saleId: string;
  baseCents: number;
  reversedCents: number;
  commissionCents: number;
  commissionRateBps: number;
  currency: string;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  const v = Math.trunc(value);
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

/**
 * Applica una rettifica (rimborso/contestazione) su una vendita attribuita.
 *
 * - Rilegge lo stato economico DENTRO la transazione, dopo l'acquisizione del
 *   lock, così da non basarsi su valori stantii.
 * - Lock coerente sul riferimento Stripe della vendita: serializza tutte le
 *   rettifiche della stessa transazione.
 * - L'importo stornato è calcolato come differenza tra la commissione
 *   originaria e la commissione ricalcolata sulla base residua: nessun errore
 *   cumulativo di arrotondamento su rimborsi multipli/parziali.
 * - La voce negativa resta nel ledger: se la commissione era già liquidata
 *   produce un debito residuo (saldo negativo), che NON viene azzerato.
 */
export async function applyAttributionReversal(input: ReversalInput): Promise<ReversalOutcome> {
  if (!isDatabaseConfigured()) return 'db-unavailable';
  const refKey = input.paymentIntentId ?? input.subscriptionId ?? null;
  if (!refKey) return 'noop';

  try {
    return await prisma.$transaction(async (tx): Promise<ReversalOutcome> => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${PARTNER_LEDGER_LOCK_NAMESPACE}), hashtext(${refKey}))::text AS lock_acquired`;

      const attribution = await findAttributionTx(tx, {
        paymentIntentId: input.paymentIntentId ?? null,
        subscriptionId: input.subscriptionId ?? null,
      });
      if (!attribution) return 'attribution-missing';
      if (!isSupportedCurrency(attribution.currency)) return 'noop';

      const prevTarget = clampInt(attribution.reversedCents, 0, attribution.baseCents);
      const target = clampInt(input.targetReversedCents, 0, attribution.baseCents);
      if (target <= prevTarget) return 'noop';

      const idempotencyKey = reversalKey(attribution.saleId, input.discriminator);
      const already = await tx.partnerCommissionEntry.findUnique({
        where: { idempotencyKey },
        select: { id: true },
      });
      if (already) return 'noop';

      const commissionBefore = applyRateBps(attribution.baseCents - prevTarget, attribution.commissionRateBps);
      const commissionAfter = applyRateBps(attribution.baseCents - target, attribution.commissionRateBps);
      const delta = commissionBefore - commissionAfter;

      await tx.partnerCommissionEntry.create({
        data: {
          partnerId: attribution.partnerId,
          attributionId: attribution.id,
          kind: 'REVERSAL',
          state: 'AVAILABLE',
          amountCents: -delta,
          currency: attribution.currency,
          idempotencyKey,
          reversalBaseCents: target - prevTarget,
          reason: input.reason.slice(0, 255),
        },
      });

      await tx.partnerAttribution.update({
        where: { id: attribution.id },
        data: {
          reversedCents: target,
          status: target >= attribution.baseCents ? 'REVERSED' : 'VALID',
        },
      });

      // Una rettifica sopraggiunta su un payout aperto richiede verifica admin.
      await tx.partnerPayout.updateMany({
        where: { partnerId: attribution.partnerId, status: { in: ['REQUESTED', 'PROCESSING'] } },
        data: { verificationRequired: true },
      });

      return 'applied';
    });
  } catch (err) {
    console.error('[partner:attribution] applyAttributionReversal failed', safeMsg(err));
    throw err;
  }
}

/** Ripristina una rettifica (es. contestazione vinta): voce positiva tracciata. */
export async function restoreAttributionReversal(input: {
  paymentIntentId?: string | null;
  subscriptionId?: string | null;
  discriminator: string;
  reason: string;
}): Promise<ReversalOutcome> {
  if (!isDatabaseConfigured()) return 'db-unavailable';
  const refKey = input.paymentIntentId ?? input.subscriptionId ?? null;
  if (!refKey) return 'noop';

  try {
    return await prisma.$transaction(async (tx): Promise<ReversalOutcome> => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${PARTNER_LEDGER_LOCK_NAMESPACE}), hashtext(${refKey}))::text AS lock_acquired`;

      const attribution = await findAttributionTx(tx, {
        paymentIntentId: input.paymentIntentId ?? null,
        subscriptionId: input.subscriptionId ?? null,
      });
      if (!attribution) return 'attribution-missing';

      const openKey = reversalKey(attribution.saleId, input.discriminator);
      const restoreKey = `${openKey}:restore`;
      const alreadyRestored = await tx.partnerCommissionEntry.findUnique({
        where: { idempotencyKey: restoreKey },
        select: { id: true },
      });
      if (alreadyRestored) return 'noop';

      const open = await tx.partnerCommissionEntry.findUnique({
        where: { idempotencyKey: openKey },
        select: { reversalBaseCents: true },
      });
      if (!open) return 'noop';

      const restoredBase = clampInt(open.reversalBaseCents ?? 0, 0, attribution.reversedCents);
      if (restoredBase <= 0) return 'noop';
      const newTarget = clampInt(attribution.reversedCents - restoredBase, 0, attribution.baseCents);

      // Differenza tra commissione corrente e commissione ricalcolata: il
      // ripristino riporta volume, punti e commissione allo stato corretto.
      const commissionBefore = applyRateBps(
        attribution.baseCents - attribution.reversedCents,
        attribution.commissionRateBps,
      );
      const commissionAfter = applyRateBps(attribution.baseCents - newTarget, attribution.commissionRateBps);
      const delta = commissionAfter - commissionBefore;

      // La voce è sempre registrata (anche a importo 0): funge da marcatore di
      // idempotenza, evitando doppi ripristini in caso di replay del webhook.
      await tx.partnerCommissionEntry.create({
        data: {
          partnerId: attribution.partnerId,
          attributionId: attribution.id,
          kind: 'REVERSAL',
          state: 'AVAILABLE',
          amountCents: delta,
          currency: attribution.currency,
          idempotencyKey: restoreKey,
          reversalBaseCents: -restoredBase,
          reason: input.reason.slice(0, 255),
        },
      });

      await tx.partnerAttribution.update({
        where: { id: attribution.id },
        data: { reversedCents: newTarget, status: 'VALID' },
      });

      return 'applied';
    });
  } catch (err) {
    console.error('[partner:attribution] restoreAttributionReversal failed', safeMsg(err));
    throw err;
  }
}

async function findAttributionTx(
  tx: Prisma.TransactionClient,
  ref: { paymentIntentId: string | null; subscriptionId: string | null },
): Promise<AttributionSnapshot | null> {
  const select = {
    id: true,
    partnerId: true,
    saleId: true,
    baseCents: true,
    reversedCents: true,
    commissionCents: true,
    commissionRateBps: true,
    currency: true,
  } as const;
  if (ref.paymentIntentId) {
    const found = await tx.partnerAttribution.findFirst({
      where: { stripePaymentIntentId: ref.paymentIntentId },
      orderBy: { createdAt: 'desc' },
      select,
    });
    if (found) return found;
  }
  if (ref.subscriptionId) {
    return tx.partnerAttribution.findFirst({
      where: { stripeSubscriptionId: ref.subscriptionId },
      orderBy: { createdAt: 'desc' },
      select,
    });
  }
  return null;
}

// ---------------------------------------------------------------------------
// Registro: saldi e voci di payout
// ---------------------------------------------------------------------------

export interface PartnerBalances {
  availableCents: number;
  pendingCents: number;
  paidCents: number;
  reversedCents: number;
}

export async function loadPartnerBalances(
  partnerId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<PartnerBalances> {
  const groups = await db.partnerCommissionEntry.groupBy({
    by: ['state'],
    where: { partnerId },
    _sum: { amountCents: true },
  });
  const forState = (state: 'AVAILABLE' | 'PENDING' | 'PAID') =>
    groups.find((g) => g.state === state)?._sum.amountCents ?? 0;

  const reversalAgg = await db.partnerCommissionEntry.aggregate({
    where: { partnerId, kind: 'REVERSAL' },
    _sum: { amountCents: true },
  });

  return {
    availableCents: forState('AVAILABLE'),
    pendingCents: forState('PENDING'),
    paidCents: forState('PAID'),
    reversedCents: reversalAgg._sum.amountCents ?? 0,
  };
}

/** Riserva atomicamente l'importo di un payout nel ledger (doppia scrittura). */
export async function reservePayoutLedger(
  tx: Prisma.TransactionClient,
  input: { partnerId: string; payoutId: string; amountCents: number; currency: string },
): Promise<void> {
  const { partnerId, payoutId, amountCents, currency } = input;
  await tx.partnerCommissionEntry.createMany({
    data: [
      {
        partnerId,
        payoutId,
        kind: 'RESERVE',
        state: 'AVAILABLE',
        amountCents: -amountCents,
        currency,
        idempotencyKey: payoutEntryKey(payoutId, 'RESERVE', 'AVAILABLE'),
        reason: 'Importo riservato per liquidazione',
      },
      {
        partnerId,
        payoutId,
        kind: 'RESERVE',
        state: 'PENDING',
        amountCents: amountCents,
        currency,
        idempotencyKey: payoutEntryKey(payoutId, 'RESERVE', 'PENDING'),
        reason: 'Importo riservato per liquidazione',
      },
    ],
    skipDuplicates: true,
  });
}

/** Libera l'importo riservato in caso di rifiuto del payout. */
export async function releasePayoutLedger(
  tx: Prisma.TransactionClient,
  input: { partnerId: string; payoutId: string; amountCents: number; currency: string },
): Promise<void> {
  const { partnerId, payoutId, amountCents, currency } = input;
  await tx.partnerCommissionEntry.createMany({
    data: [
      {
        partnerId,
        payoutId,
        kind: 'UNRESERVE',
        state: 'PENDING',
        amountCents: -amountCents,
        currency,
        idempotencyKey: payoutEntryKey(payoutId, 'UNRESERVE', 'PENDING'),
        reason: 'Rifiuto liquidazione: importo liberato',
      },
      {
        partnerId,
        payoutId,
        kind: 'UNRESERVE',
        state: 'AVAILABLE',
        amountCents: amountCents,
        currency,
        idempotencyKey: payoutEntryKey(payoutId, 'UNRESERVE', 'AVAILABLE'),
        reason: 'Rifiuto liquidazione: importo liberato',
      },
    ],
    skipDuplicates: true,
  });
}

/** Registra la liquidazione effettiva: l'importo passa da riservato a pagato. */
export async function settlePayoutLedger(
  tx: Prisma.TransactionClient,
  input: { partnerId: string; payoutId: string; amountCents: number; currency: string },
): Promise<void> {
  const { partnerId, payoutId, amountCents, currency } = input;
  await tx.partnerCommissionEntry.createMany({
    data: [
      {
        partnerId,
        payoutId,
        kind: 'SETTLE',
        state: 'PENDING',
        amountCents: -amountCents,
        currency,
        idempotencyKey: payoutEntryKey(payoutId, 'SETTLE', 'PENDING'),
        reason: 'Liquidazione eseguita',
      },
      {
        partnerId,
        payoutId,
        kind: 'SETTLE',
        state: 'PAID',
        amountCents: amountCents,
        currency,
        idempotencyKey: payoutEntryKey(payoutId, 'SETTLE', 'PAID'),
        reason: 'Liquidazione eseguita',
      },
    ],
    skipDuplicates: true,
  });
}

// ---------------------------------------------------------------------------
// Coda di recupero
// ---------------------------------------------------------------------------

/**
 * Payload REPRODUCIBILE di un lavoro di attribuzione: contiene tutti i valori
 * necessari a rieseguire `attributeSale` senza dipendere da una nuova chiamata
 * Stripe. Il timestamp è serializzato come ISO string.
 */
export interface SerializableAttributeSaleInput {
  sourceType: PartnerSaleSource;
  saleRawId: string;
  partnerId: string;
  productSlug: string;
  buyerEmail: string | null;
  amountPaidCents: number;
  taxCents: number;
  currency: string;
  referredAtIso: string | null;
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
  stripeSubscriptionId: string | null;
  stripeInvoiceId: string | null;
}

/** Payload riproducibile di un lavoro di rettifica. */
export interface SerializableReversalInput {
  paymentIntentId: string | null;
  subscriptionId: string | null;
  targetReversedCents: number;
  discriminator: string;
  reason: string;
}

export type PartnerJobKind = 'ATTRIBUTION' | 'REVERSAL';
export type SerializablePartnerJobPayload = SerializableAttributeSaleInput | SerializableReversalInput;

/** Numero massimo di tentativi prima che un lavoro richieda riconciliazione manuale. */
export const PARTNER_JOB_MAX_ATTEMPTS = 6;

/** Accoda un lavoro Partner per l'elaborazione recuperabile (best-effort). */
export async function enqueuePartnerJob(
  kind: PartnerJobKind,
  payload: SerializablePartnerJobPayload,
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await prisma.partnerJob.create({
      data: { kind, payload: payload as unknown as Prisma.InputJsonValue, status: 'PENDING' },
    });
  } catch (err) {
    console.error('[partner:jobs] enqueue failed', safeMsg(err));
  }
}

export interface PartnerJobRunSummary {
  processed: number;
  failed: number;
  pending: number;
}

/**
 * Recupera ed elabora i lavori Partner in attesa (o falliti con tentativi
 * residui). Idempotente: gli handler sottostanti usano chiavi unique, quindi
 * un replay non duplica accrediti o rettifiche. Non effettua polling: va
 * invocata manualmente (riconciliazione amministrativa) o in un cron esplicito.
 * Nessun evento economico viene eliminato: i lavori esauriti restano FAILED
 * per l'ispezione dell'amministratore.
 */
export async function processPartnerJobs(limit = 25): Promise<PartnerJobRunSummary> {
  if (!isDatabaseConfigured()) return { processed: 0, failed: 0, pending: 0 };

  const jobs = await prisma.partnerJob.findMany({
    where: { status: { in: ['PENDING', 'FAILED'] }, attempts: { lt: PARTNER_JOB_MAX_ATTEMPTS } },
    orderBy: { createdAt: 'asc' },
    take: Math.max(1, Math.min(limit, 200)),
    select: { id: true, kind: true, payload: true },
  });

  let processed = 0;
  let failed = 0;
  for (const job of jobs) {
    try {
      await runPartnerJob(job.kind, job.payload);
      await prisma.partnerJob.update({
        where: { id: job.id },
        data: { status: 'DONE', lastError: null, attempts: { increment: 1 } },
      });
      processed += 1;
    } catch (err) {
      await prisma.partnerJob
        .update({
          where: { id: job.id },
          data: { status: 'FAILED', lastError: safeMsg(err).slice(0, 1000), attempts: { increment: 1 } },
        })
        .catch(() => undefined);
      failed += 1;
    }
  }

  const pending = await prisma.partnerJob.count({
    where: { status: { in: ['PENDING', 'FAILED'] }, attempts: { lt: PARTNER_JOB_MAX_ATTEMPTS } },
  });
  return { processed, failed, pending };
}

async function runPartnerJob(kind: string, payload: Prisma.JsonValue): Promise<void> {
  if (kind === 'ATTRIBUTION') {
    const input = payload as unknown as SerializableAttributeSaleInput;
    await attributeSale({
      sourceType: input.sourceType,
      saleRawId: input.saleRawId,
      partnerId: input.partnerId,
      productSlug: input.productSlug,
      buyerEmail: input.buyerEmail,
      amountPaidCents: input.amountPaidCents,
      taxCents: input.taxCents,
      currency: input.currency,
      referredAt: input.referredAtIso ? new Date(input.referredAtIso) : null,
      stripeCheckoutSessionId: input.stripeCheckoutSessionId,
      stripePaymentIntentId: input.stripePaymentIntentId,
      stripeSubscriptionId: input.stripeSubscriptionId,
      stripeInvoiceId: input.stripeInvoiceId,
    });
    return;
  }
  if (kind === 'REVERSAL') {
    const input = payload as unknown as SerializableReversalInput;
    const outcome = await applyAttributionReversal({
      paymentIntentId: input.paymentIntentId,
      subscriptionId: input.subscriptionId,
      targetReversedCents: input.targetReversedCents,
      discriminator: input.discriminator,
      reason: input.reason,
    });
    if (outcome === 'attribution-missing') {
      // Vendita non ancora attribuita (webhook fuori ordine): mantieni il
      // lavoro in coda per un nuovo tentativo, senza perdere la rettifica.
      throw new Error('attribution-missing');
    }
    return;
  }
  throw new Error(`unsupported partner job kind: ${kind}`);
}

// ---------------------------------------------------------------------------
// Utilità
// ---------------------------------------------------------------------------

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === 'P2002'
  );
}

function safeMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export { PARTNER_COMMISSION_RATE_BPS };
export type { PartnerSaleSource };
