/**
 * Agganci del sottosistema Partner ai flussi Stripe (FASE 3).
 *
 * Ogni funzione è "safe": non solleva MAI eccezioni verso il webhook Stripe,
 * perché un errore del Programma Partner non deve compromettere acquisti,
 * accessi o fatturazione. In caso di errore il lavoro viene accodato
 * (`PartnerJob`) per l'elaborazione recuperabile.
 */
import type Stripe from 'stripe';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { isKnownProductSlug } from '@/lib/stripe/pricing';
import { LIVE_EVENT_METADATA_KEY } from '@/lib/stripe/live-event-sync';
import {
  attributeSale,
  partnerRefFromMetadata,
  applyAttributionReversal,
  restoreAttributionReversal,
  enqueuePartnerJob,
} from '@/lib/partner/attribution';

/* -------------------------------------------------------------------------- */
/* Accrediti                                                                  */
/* -------------------------------------------------------------------------- */

async function safeRun(kind: 'ATTRIBUTION' | 'REVERSAL', payload: Record<string, unknown>, run: () => Promise<void>) {
  try {
    await run();
  } catch (err) {
    console.error('[partner:hooks] elaborazione non riuscita, accodo job', kind, safeMsg(err));
    await enqueuePartnerJob(kind, payload as never);
  }
}

/** Attribuisce una vendita una-tantum (prodotti) a partire dalla sessione Stripe. */
export async function partnerAttributePurchase(session: Stripe.Checkout.Session): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const ref = partnerRefFromMetadata(session.metadata);
  if (!ref) return;
  const productSlug = session.metadata?.product_slug;
  if (!isKnownProductSlug(productSlug)) return;

  await safeRun('ATTRIBUTION', { sessionId: session.id, source: 'purchase' }, async () => {
    const purchase = await prisma.purchase.findUnique({
      where: { checkoutSessionId: session.id },
      select: { id: true, amountTotal: true, currency: true, userEmail: true, paymentIntentId: true, status: true },
    });
    if (!purchase || purchase.status !== 'succeeded') return;

    await attributeSale({
      sourceType: 'PURCHASE',
      saleRawId: purchase.id,
      partnerId: ref.partnerId,
      productSlug,
      buyerEmail: purchase.userEmail,
      amountPaidCents: purchase.amountTotal,
      currency: purchase.currency,
      referredAt: ref.referredAt,
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: purchase.paymentIntentId,
    });
  });
}

/** Attribuisce un biglietto Evento Live Premium. */
export async function partnerAttributeLiveEvent(session: Stripe.Checkout.Session): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const ref = partnerRefFromMetadata(session.metadata);
  if (!ref) return;
  if (session.metadata?.[LIVE_EVENT_METADATA_KEY] === undefined) return;

  await safeRun('ATTRIBUTION', { sessionId: session.id, source: 'live-event' }, async () => {
    const ticket = await prisma.liveEventTicket.findUnique({
      where: { checkoutSessionId: session.id },
      select: { id: true, amountTotal: true, currency: true, userEmail: true, paymentIntentId: true, status: true },
    });
    if (!ticket || ticket.status !== 'succeeded') return;

    await attributeSale({
      sourceType: 'LIVE_EVENT_TICKET',
      saleRawId: ticket.id,
      partnerId: ref.partnerId,
      productSlug: 'live-event',
      buyerEmail: ticket.userEmail,
      amountPaidCents: ticket.amountTotal,
      currency: ticket.currency,
      referredAt: ref.referredAt,
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: ticket.paymentIntentId,
    });
  });
}

/**
 * Attribuisce il PRIMO pagamento di un abbonamento idoneo. I rinnovi automatici
 * NON generano commissioni: l'unicità di `saleId` (`subscription-first:<id>`)
 * garantisce che l'accredito avvenga una sola volta per abbonamento.
 */
export async function partnerAttributeSubscriptionFirstPayment(
  session: Stripe.Checkout.Session,
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (session.payment_status !== 'paid') return;
  const ref = partnerRefFromMetadata(session.metadata);
  if (!ref) return;
  const subscriptionRef = session.subscription;
  const subscriptionId = typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id ?? null;
  if (!subscriptionId) return;
  const productSlug = session.metadata?.product_slug;
  if (!isKnownProductSlug(productSlug)) return;

  await safeRun('ATTRIBUTION', { sessionId: session.id, source: 'subscription-first' }, async () => {
    const subscription = await prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscriptionId },
      select: { id: true, userEmail: true },
    });
    const userEmail = subscription?.userEmail ?? normalizeEmail(session.customer_email);
    const amountPaid = session.amount_total ?? 0;

    await attributeSale({
      sourceType: 'SUBSCRIPTION_FIRST_PAYMENT',
      saleRawId: subscriptionId,
      partnerId: ref.partnerId,
      productSlug,
      buyerEmail: userEmail,
      amountPaidCents: amountPaid,
      currency: String(session.currency || 'EUR').toUpperCase(),
      referredAt: ref.referredAt,
      stripeCheckoutSessionId: session.id,
      stripeSubscriptionId: subscriptionId,
      stripeInvoiceId:
        typeof session.invoice === 'string' ? session.invoice : session.invoice?.id ?? null,
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Rettifiche                                                                 */
/* -------------------------------------------------------------------------- */

/** Applica una rettifica per rimborso (totale o parziale) al PaymentIntent. */
export async function partnerHandleChargeRefund(charge: Stripe.Charge): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const paymentIntent =
    typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id ?? null;
  if (!paymentIntent) return;
  const amountRefunded = charge.amount_refunded ?? 0;
  if (amountRefunded <= 0) return;

  await safeRun('REVERSAL', { chargeId: charge.id, paymentIntent }, async () => {
    await applyAttributionReversal({
      paymentIntentId: paymentIntent,
      targetReversedCents: amountRefunded,
      discriminator: `cum:${amountRefunded}`,
      reason: 'Rimborso su vendita attribuita',
    });
  });
}

/** Contestazione aperta: rettifica l'intero importo contestato. */
export async function partnerHandleDisputeCreated(dispute: Stripe.Dispute): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const paymentIntent =
    typeof dispute.payment_intent === 'string'
      ? dispute.payment_intent
      : dispute.payment_intent?.id ?? null;
  if (!paymentIntent) return;
  const amount = dispute.amount ?? 0;

  await safeRun('REVERSAL', { disputeId: dispute.id, paymentIntent }, async () => {
    await applyAttributionReversal({
      paymentIntentId: paymentIntent,
      targetReversedCents: amount,
      discriminator: `dispute:${dispute.id}`,
      reason: 'Contestazione aperta',
    });
  });
}

/** Contestazione chiusa: se vinta, ripristina la commissione. */
export async function partnerHandleDisputeClosed(dispute: Stripe.Dispute): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const paymentIntent =
    typeof dispute.payment_intent === 'string'
      ? dispute.payment_intent
      : dispute.payment_intent?.id ?? null;
  if (!paymentIntent) return;
  if (dispute.status !== 'won') return;

  await safeRun('REVERSAL', { disputeId: dispute.id, paymentIntent }, async () => {
    await restoreAttributionReversal({
      paymentIntentId: paymentIntent,
      discriminator: `dispute:${dispute.id}`,
      reason: 'Contestazione risolta a favore',
    });
  });
}

function safeMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
