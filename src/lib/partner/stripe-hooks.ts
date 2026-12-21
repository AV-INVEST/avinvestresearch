/**
 * Agganci del sottosistema Partner ai flussi Stripe (FASE 3).
 *
 * Ogni funzione è "safe": non solleva MAI eccezioni verso il webhook Stripe,
 * perché un errore del Programma Partner non deve compromettere acquisti,
 * accessi o fatturazione. In caso di errore il lavoro viene accodato
 * (`PartnerJob`) con un payload RIPRODUCIBILE, così da poter essere rieseguito
 * senza una nuova chiamata Stripe e senza perdere alcun evento economico.
 */
import type Stripe from 'stripe';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { isKnownProductSlug } from '@/lib/stripe/pricing';
import { LIVE_EVENT_METADATA_KEY } from '@/lib/stripe/live-event-sync';
import { getStripeClient, isStripeConfigured } from '@/lib/stripe/client';
import { isInvoiceEffectivelyPaid } from '@/lib/partner/economics';
import {
  attributeSale,
  partnerRefFromMetadata,
  applyAttributionReversal,
  restoreAttributionReversal,
  enqueuePartnerJob,
  isRetryableAttributionReason,
  type AttributeSaleInput,
  type SerializableAttributeSaleInput,
  type SerializableReversalInput,
  type ReversalOutcome,
} from '@/lib/partner/attribution';

/**
 * Determina se un oggetto Stripe appartiene alla contabilità reale.
 * In produzione (chiave `sk_live_`) sono contabilizzati SOLO gli oggetti live:
 * le transazioni di test non generano commissioni. In ambiente di test (chiave
 * `sk_test_`) valgono solo gli oggetti di test, per consentire i test.
 * Se la chiave non è configurata, non si contabilizza (fail-closed).
 */
function isAccountableStripeObject(livemode: boolean | undefined): boolean {
  const key = process.env.STRIPE_SECRET_KEY ?? '';
  const hasLiveKey = key.startsWith('sk_live_');
  const hasTestKey = key.startsWith('sk_test_');
  if (!hasLiveKey && !hasTestKey) return false;
  return Boolean(livemode) === hasLiveKey;
}

/** IVA realmente addebitata nella sessione (dato verificabile Stripe), in centesimi. */
function sessionTaxCents(session: Stripe.Checkout.Session): number {
  const tax = session.total_details?.amount_tax;
  return Number.isInteger(tax) && (tax as number) > 0 ? (tax as number) : 0;
}

function serializeAttribution(input: AttributeSaleInput): SerializableAttributeSaleInput {
  return {
    sourceType: input.sourceType,
    saleRawId: input.saleRawId,
    partnerId: input.partnerId,
    productSlug: input.productSlug,
    buyerEmail: input.buyerEmail ?? null,
    amountPaidCents: input.amountPaidCents,
    taxCents: input.taxCents ?? 0,
    currency: input.currency,
    referredAtIso: input.referredAt ? input.referredAt.toISOString() : null,
    stripeCheckoutSessionId: input.stripeCheckoutSessionId ?? null,
    stripePaymentIntentId: input.stripePaymentIntentId ?? null,
    stripeSubscriptionId: input.stripeSubscriptionId ?? null,
    stripeInvoiceId: input.stripeInvoiceId ?? null,
  };
}

/** Esegue l'attribuzione; in caso di esito/errore recuperabile accoda un lavoro. */
async function runAttribution(input: AttributeSaleInput): Promise<void> {
  try {
    const outcome = await attributeSale(input);
    if (!outcome.created && isRetryableAttributionReason(outcome.reason)) {
      await enqueuePartnerJob('ATTRIBUTION', serializeAttribution(input));
    }
  } catch (err) {
    console.error('[partner:hooks] attribuzione non riuscita, accodo job', input.saleRawId, safeMsg(err));
    await enqueuePartnerJob('ATTRIBUTION', serializeAttribution(input));
  }
}

/**
 * Applica una rettifica (`REVERSAL`) o un ripristino (`RESTORE`). Se la vendita
 * non è ancora attribuita (webhook fuori ordine), il database non è disponibile
 * o l'elaborazione solleva un errore, accoda un lavoro riproducibile: l'effetto
 * verrà applicato quando possibile, senza perdere la rettifica/il ripristino.
 */
async function runReversal(
  kind: 'REVERSAL' | 'RESTORE',
  input: SerializableReversalInput,
  apply: () => Promise<ReversalOutcome>,
): Promise<void> {
  try {
    const outcome = await apply();
    if (outcome === 'attribution-missing' || outcome === 'db-unavailable') {
      await enqueuePartnerJob(kind, input);
    }
  } catch (err) {
    console.error('[partner:hooks] rettifica/ripristino non riuscito, accodo job', safeMsg(err));
    await enqueuePartnerJob(kind, input);
  }
}

/* -------------------------------------------------------------------------- */
/* Accrediti                                                                  */
/* -------------------------------------------------------------------------- */

/** Attribuisce una vendita una-tantum (prodotti) a partire dalla sessione Stripe. */
export async function partnerAttributePurchase(session: Stripe.Checkout.Session): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!isAccountableStripeObject(session.livemode)) return;
  const ref = partnerRefFromMetadata(session.metadata);
  if (!ref) return;
  const productSlug = session.metadata?.product_slug;
  if (!isKnownProductSlug(productSlug)) return;

  let purchase: {
    id: string;
    amountTotal: number;
    currency: string;
    userEmail: string | null;
    paymentIntentId: string | null;
    status: string;
  } | null = null;
  try {
    purchase = await prisma.purchase.findUnique({
      where: { checkoutSessionId: session.id },
      select: { id: true, amountTotal: true, currency: true, userEmail: true, paymentIntentId: true, status: true },
    });
  } catch (err) {
    // Errore di lettura transitorio: accoda il recupero con i dati della
    // sessione (l'identificativo della riga Purchase verrà risolto al retry).
    console.error('[partner:hooks] lettura purchase non riuscita, accodo job', safeMsg(err));
    await enqueuePartnerJob(
      'ATTRIBUTION',
      serializeAttribution({
        sourceType: 'PURCHASE',
        saleRawId: '',
        partnerId: ref.partnerId,
        productSlug: productSlug as string,
        buyerEmail: normalizeEmail(session.customer_email),
        amountPaidCents: session.amount_total ?? 0,
        taxCents: sessionTaxCents(session),
        currency: String(session.currency || 'EUR').toUpperCase(),
        referredAt: ref.referredAt,
        stripeCheckoutSessionId: session.id,
        stripePaymentIntentId:
          typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null,
      }),
    );
    return;
  }
  if (!purchase || purchase.status !== 'succeeded') return;

  await runAttribution({
    sourceType: 'PURCHASE',
    saleRawId: purchase.id,
    partnerId: ref.partnerId,
    productSlug: productSlug as string,
    buyerEmail: purchase.userEmail,
    amountPaidCents: purchase.amountTotal,
    taxCents: sessionTaxCents(session),
    currency: purchase.currency,
    referredAt: ref.referredAt,
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: purchase.paymentIntentId,
  });
}

/**
 * Attribuisce un biglietto Evento Live Premium.
 * L'identificativo di vendita usa l'id della SESSIONE di checkout (univoco per
 * transazione): il riutilizzo della stessa riga `LiveEventTicket`
 * (unique su `userEmail,eventId`) in caso di riacquisto non impedisce più
 * l'identificazione di transazioni distinte.
 */
export async function partnerAttributeLiveEvent(session: Stripe.Checkout.Session): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!isAccountableStripeObject(session.livemode)) return;
  const ref = partnerRefFromMetadata(session.metadata);
  if (!ref) return;
  if (session.metadata?.[LIVE_EVENT_METADATA_KEY] === undefined) return;

  const ticket = await prisma.liveEventTicket
    .findUnique({
      where: { checkoutSessionId: session.id },
      select: { id: true, amountTotal: true, currency: true, userEmail: true, paymentIntentId: true, status: true },
    })
    .catch(async (err) => {
      // Errore di lettura transitorio: accoda il recupero (l'id di vendita del
      // biglietto evento è l'id della sessione, risolto/verificato al retry).
      console.error('[partner:hooks] lettura liveEventTicket non riuscita, accodo job', safeMsg(err));
      await enqueuePartnerJob(
        'ATTRIBUTION',
        serializeAttribution({
          sourceType: 'LIVE_EVENT_TICKET',
          saleRawId: '',
          partnerId: ref.partnerId,
          productSlug: 'live-event',
          buyerEmail: normalizeEmail(session.customer_email),
          amountPaidCents: session.amount_total ?? 0,
          taxCents: sessionTaxCents(session),
          currency: String(session.currency || 'EUR').toUpperCase(),
          referredAt: ref.referredAt,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null,
        }),
      );
      return null;
    });
  if (!ticket || ticket.status !== 'succeeded') return;

  await runAttribution({
    sourceType: 'LIVE_EVENT_TICKET',
    saleRawId: session.id,
    partnerId: ref.partnerId,
    productSlug: 'live-event',
    buyerEmail: ticket.userEmail,
    amountPaidCents: ticket.amountTotal,
    taxCents: sessionTaxCents(session),
    currency: ticket.currency,
    referredAt: ref.referredAt,
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: ticket.paymentIntentId,
  });
}

/**
 * Attribuisce il PRIMO pagamento di un abbonamento idoneo. I rinnovi automatici
 * NON generano commissioni: l'unicità di `saleId` (`subscription-first:<id>`)
 * garantisce che l'accredito avvenga una sola volta per abbonamento.
 * Viene invocato sia su `checkout.session.completed` sia su
 * `checkout.session.async_payment_succeeded`: il pagamento incassato in un
 * secondo momento viene comunque riconosciuto (payment_status === 'paid').
 */
export async function partnerAttributeSubscriptionFirstPayment(
  session: Stripe.Checkout.Session,
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!isAccountableStripeObject(session.livemode)) return;
  if (session.payment_status !== 'paid') return;
  const ref = partnerRefFromMetadata(session.metadata);
  if (!ref) return;
  const subscriptionRef = session.subscription;
  const subscriptionId = typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id ?? null;
  if (!subscriptionId) return;
  const productSlug = session.metadata?.product_slug;
  if (!isKnownProductSlug(productSlug)) return;

  const subscription = await prisma.subscription
    .findUnique({ where: { stripeSubscriptionId: subscriptionId }, select: { id: true, userEmail: true } })
    .catch((err) => {
      console.error('[partner:hooks] lettura subscription non riuscita', safeMsg(err));
      return null;
    });
  const userEmail = subscription?.userEmail ?? normalizeEmail(session.customer_email);

  let amountPaid = session.amount_total ?? 0;
  let taxCents = sessionTaxCents(session);
  let paymentIntentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
  const invoiceId = typeof session.invoice === 'string' ? session.invoice : session.invoice?.id ?? null;

  // Il PRIMO pagamento è riconosciuto SOLO se la fattura risulta effettivamente
  // pagata; importo e PaymentIntent provengono dalla fattura (dato verificabile).
  if (isStripeConfigured() && invoiceId) {
    try {
      const invoice = await getStripeClient().invoices.retrieve(invoiceId, { expand: ['payments'] });
      if (!isInvoiceEffectivelyPaid(invoice.status, null, invoice.amount_paid)) {
        console.warn('[partner:hooks] fattura abbonamento non pagata: nessun accredito', invoiceId);
        return;
      }
      amountPaid = invoice.amount_paid;
      // IVA aggregata dei line item (dato verificabile della fattura).
      const taxAmounts = invoice.total_taxes;
      if (Array.isArray(taxAmounts)) {
        const taxSum = taxAmounts.reduce((sum, t) => sum + (Number.isInteger(t.amount) ? t.amount : 0), 0);
        if (taxSum > 0) taxCents = taxSum;
      }
      // PaymentIntent effettivamente collegato al pagamento della fattura.
      const invoicePayment = invoice.payments?.data?.find((p) => p.is_default) ?? invoice.payments?.data?.[0];
      const invoicePi = invoicePayment?.payment?.payment_intent;
      paymentIntentId = typeof invoicePi === 'string' ? invoicePi : invoicePi?.id ?? paymentIntentId;
    } catch (err) {
      // Verifica non disponibile: accoda il recupero riproducibile (i dati della
      // sessione restano verificati; la fattura sarà ricontrollata al retry).
      console.error('[partner:hooks] verifica fattura abbonamento non riuscita, accodo job', safeMsg(err));
      await enqueuePartnerJob(
        'ATTRIBUTION',
        serializeAttribution({
          sourceType: 'SUBSCRIPTION_FIRST_PAYMENT',
          saleRawId: subscriptionId,
          partnerId: ref.partnerId,
          productSlug: productSlug as string,
          buyerEmail: userEmail,
          amountPaidCents: amountPaid,
          taxCents,
          currency: String(session.currency || 'EUR').toUpperCase(),
          referredAt: ref.referredAt,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: paymentIntentId,
          stripeSubscriptionId: subscriptionId,
          stripeInvoiceId: invoiceId,
        }),
      );
      return;
    }
  }

  await runAttribution({
    sourceType: 'SUBSCRIPTION_FIRST_PAYMENT',
    saleRawId: subscriptionId,
    partnerId: ref.partnerId,
    productSlug: productSlug as string,
    buyerEmail: userEmail,
    amountPaidCents: amountPaid,
    taxCents,
    currency: String(session.currency || 'EUR').toUpperCase(),
    referredAt: ref.referredAt,
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    stripeSubscriptionId: subscriptionId,
    stripeInvoiceId: invoiceId,
  });
}

/* -------------------------------------------------------------------------- */
/* Rettifiche                                                                 */
/* -------------------------------------------------------------------------- */

/** Applica una rettifica per rimborso (totale o parziale) al PaymentIntent. */
export async function partnerHandleChargeRefund(charge: Stripe.Charge): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!isAccountableStripeObject(charge.livemode)) return;
  const paymentIntent =
    typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id ?? null;
  if (!paymentIntent) return;
  const amountRefunded = charge.amount_refunded ?? 0;
  if (amountRefunded <= 0) return;

  const payload: SerializableReversalInput = {
    paymentIntentId: paymentIntent,
    subscriptionId: null,
    grossReversedCents: amountRefunded,
    // Discriminatore univoco per livello di rimborso cumulativo (monotono).
    discriminator: `charge:${charge.id}:${amountRefunded}`,
    reason: 'Rimborso su vendita attribuita',
  };
  await runReversal('REVERSAL', payload, () => applyAttributionReversal(payload));
}

/** Contestazione aperta: rettifica l'intero importo contestato. */
export async function partnerHandleDisputeCreated(dispute: Stripe.Dispute): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!isAccountableStripeObject(dispute.livemode)) return;
  const paymentIntent =
    typeof dispute.payment_intent === 'string'
      ? dispute.payment_intent
      : dispute.payment_intent?.id ?? null;
  if (!paymentIntent) return;
  const amount = dispute.amount ?? 0;

  const payload: SerializableReversalInput = {
    paymentIntentId: paymentIntent,
    subscriptionId: null,
    grossReversedCents: amount,
    discriminator: `dispute:${dispute.id}`,
    reason: 'Contestazione aperta',
  };
  await runReversal('REVERSAL', payload, () => applyAttributionReversal(payload));
}

/** Contestazione chiusa: se vinta, ripristina la commissione. */
export async function partnerHandleDisputeClosed(dispute: Stripe.Dispute): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!isAccountableStripeObject(dispute.livemode)) return;
  const paymentIntent =
    typeof dispute.payment_intent === 'string'
      ? dispute.payment_intent
      : dispute.payment_intent?.id ?? null;
  if (!paymentIntent) return;
  if (dispute.status !== 'won') return;

  const payload: SerializableReversalInput = {
    paymentIntentId: paymentIntent,
    subscriptionId: null,
    grossReversedCents: 0,
    discriminator: `dispute:${dispute.id}`,
    reason: 'Contestazione risolta a favore',
  };
  await runReversal('RESTORE', payload, () =>
    restoreAttributionReversal({
      paymentIntentId: paymentIntent,
      discriminator: `dispute:${dispute.id}`,
      reason: payload.reason,
    }),
  );
}

function safeMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
