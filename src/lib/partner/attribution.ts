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
import { getPartnerProgramStatus } from '@/lib/partner/program';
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
  type PartnerSaleSource,
} from '@/lib/partner/economics';
import { isPartnerSignupEnabled, PARTNER_REFERRAL_COOKIE_KEY } from '@/lib/partner/program-shared';

const PARTNER_ATTRIBUTION_LOCK_NAMESPACE = 'partner_attribution';
const PARTNER_LEDGER_LOCK_NAMESPACE = 'partner_ledger';

/** Il gate tecnico generale abilita anche le attribuzioni. */
function isAttributionEnabled(programStatus: Awaited<ReturnType<typeof getPartnerProgramStatus>>): boolean {
  return isPartnerSignupEnabled(programStatus);
}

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
    const programStatus = await getPartnerProgramStatus();
    if (!isAttributionEnabled(programStatus)) return null;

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
 * (`?ref=CODICE`), validandolo lato server. Restituisce null senza errori se
 * assente, non valido, scaduto o programma non attivo.
 */
export async function resolvePartnerReferralFromCookies(): Promise<ResolvedPartnerReferral | null> {
  try {
    const store = await cookies();
    const raw = store.get(PARTNER_REFERRAL_COOKIE_KEY)?.value;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: unknown; ts?: unknown };
    return resolvePartnerReferral(parsed.code, parsed.ts);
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

  const baseCents = commissionableBaseCents(input.amountPaidCents);
  if (baseCents <= 0) return { created: false, reason: 'non-positive-base' };
  const commissionCents = commissionForBaseCents(baseCents);
  if (commissionCents <= 0) return { created: false, reason: 'zero-commission' };
  const currency = String(input.currency || 'EUR').toUpperCase();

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

    const programStatus = await getPartnerProgramStatus();
    if (!isAttributionEnabled(programStatus)) return { created: false, reason: 'program-gate' };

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
          saleAmountCents: baseCents,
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
  /** Importo complessivo (cumulativo) da rettificare, già al netto. */
  targetReversedCents: number;
  /** Discriminatore univoco della rettifica (per idempotenza). */
  discriminator: string;
  reason: string;
}

/**
 * Applica una rettifica (rimborso/contestazione) su una vendita attribuita:
 * registra una voce NEGATIVA nel ledger e aggiorna il netto della vendita,
 * senza mai cancellare lo storico. Idempotente sul discriminatore.
 */
export async function applyAttributionReversal(input: ReversalInput): Promise<void> {
  if (!isDatabaseConfigured()) return;

  const attribution = await findAttribution({
    paymentIntentId: input.paymentIntentId ?? null,
    subscriptionId: input.subscriptionId ?? null,
  });
  if (!attribution) return;

  const target = Math.min(Math.max(input.targetReversedCents, 0), attribution.baseCents);
  const delta = target - attribution.reversedCents;
  if (delta <= 0) return;

  const reverseAmount = applyRateBps(delta, attribution.commissionRateBps);
  const idempotencyKey = reversalKey(attribution.saleId, input.discriminator);
  const fullyReversed = target >= attribution.baseCents;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${PARTNER_LEDGER_LOCK_NAMESPACE}), hashtext(${attribution.saleId}))::text AS lock_acquired`;

      const already = await tx.partnerCommissionEntry.findUnique({
        where: { idempotencyKey },
        select: { id: true },
      });
      if (already) return;

      if (reverseAmount > 0) {
        await tx.partnerCommissionEntry.create({
          data: {
            partnerId: attribution.partnerId,
            attributionId: attribution.id,
            kind: 'REVERSAL',
            state: 'AVAILABLE',
            amountCents: -reverseAmount,
            currency: attribution.currency,
            idempotencyKey,
            reason: input.reason.slice(0, 255),
          },
        });
      }

      await tx.partnerAttribution.update({
        where: { id: attribution.id },
        data: {
          reversedCents: target,
          status: fullyReversed ? 'REVERSED' : 'VALID',
        },
      });

      // Una rettifica sopraggiunta su un payout in elaborazione richiede verifica admin.
      if (attribution.partnerId) {
        await tx.partnerPayout.updateMany({
          where: { partnerId: attribution.partnerId, status: { in: ['REQUESTED', 'PROCESSING'] } },
          data: { verificationRequired: true },
        });
      }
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
}): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const attribution = await findAttribution({
    paymentIntentId: input.paymentIntentId ?? null,
    subscriptionId: input.subscriptionId ?? null,
  });
  if (!attribution) return;

  const openKey = reversalKey(attribution.saleId, input.discriminator);
  const restoreKey = `${openKey}:restore`;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${PARTNER_LEDGER_LOCK_NAMESPACE}), hashtext(${attribution.saleId}))::text AS lock_acquired`;

      const open = await tx.partnerCommissionEntry.findUnique({
        where: { idempotencyKey: openKey },
        select: { amountCents: true },
      });
      if (!open) return;
      const alreadyRestored = await tx.partnerCommissionEntry.findUnique({
        where: { idempotencyKey: restoreKey },
        select: { id: true },
      });
      if (alreadyRestored) return;

      const reversedBase = Math.abs(open.amountCents);
      // Riporta la base rettificata allo stato precedente alla contestazione.
      const restoredBase = Math.min(reversedBase, attribution.reversedCents);

      await tx.partnerCommissionEntry.create({
        data: {
          partnerId: attribution.partnerId,
          attributionId: attribution.id,
          kind: 'REVERSAL',
          state: 'AVAILABLE',
          amountCents: reversedBase,
          currency: attribution.currency,
          idempotencyKey: restoreKey,
          reason: input.reason.slice(0, 255),
        },
      });

      const newReversed = Math.max(attribution.reversedCents - restoredBase, 0);
      await tx.partnerAttribution.update({
        where: { id: attribution.id },
        data: { reversedCents: newReversed, status: 'VALID' },
      });
    });
  } catch (err) {
    console.error('[partner:attribution] restoreAttributionReversal failed', safeMsg(err));
    throw err;
  }
}

async function findAttribution(ref: {
  paymentIntentId: string | null;
  subscriptionId: string | null;
}): Promise<{
  id: string;
  partnerId: string;
  saleId: string;
  baseCents: number;
  reversedCents: number;
  commissionRateBps: number;
  currency: string;
} | null> {
  if (ref.paymentIntentId) {
    const found = await prisma.partnerAttribution.findFirst({
      where: { stripePaymentIntentId: ref.paymentIntentId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        partnerId: true,
        saleId: true,
        baseCents: true,
        reversedCents: true,
        commissionRateBps: true,
        currency: true,
      },
    });
    if (found) return found;
  }
  if (ref.subscriptionId) {
    return prisma.partnerAttribution.findFirst({
      where: { stripeSubscriptionId: ref.subscriptionId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        partnerId: true,
        saleId: true,
        baseCents: true,
        reversedCents: true,
        commissionRateBps: true,
        currency: true,
      },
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

export interface PartnerJobPayload {
  kind: 'ATTRIBUTION' | 'REVERSAL';
  [key: string]: unknown;
}

/** Accoda un lavoro Partner per l'elaborazione recuperabile (best-effort). */
export async function enqueuePartnerJob(
  kind: PartnerJobPayload['kind'],
  payload: Prisma.InputJsonValue,
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await prisma.partnerJob.create({ data: { kind, payload, status: 'PENDING' } });
  } catch (err) {
    console.error('[partner:jobs] enqueue failed', safeMsg(err));
  }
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
