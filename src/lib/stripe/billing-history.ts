import { getStripeClient, isStripeConfigured } from '@/lib/stripe/client';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { findAbandonedPendingTicketIds } from '@/lib/stripe/live-event-sync';
import Stripe from 'stripe';

export interface SubscriptionBillingRow {
  kind: 'subscription';
  id: string;
  title: string;
  product: 'AV_RESEARCH_CLUB' | string;
  date: Date;
  amountTotal: number;
  currency: string;
  status:
    | 'paid'
    | 'open'
    | 'draft'
    | 'uncollectible'
    | 'void'
    | 'payment_pending';
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  stripeSubscriptionId: string | null;
  stripeInvoiceId: string;
  periodStart: Date | null;
  periodEnd: Date | null;
}

export interface PurchaseBillingRow {
  kind: 'purchase';
  id: string;
  title: string;
  productSlug: string;
  date: Date;
  amountTotal: number;
  currency: string;
  status: 'succeeded' | 'pending' | 'refunded' | 'failed';
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  refundedAt: Date | null;
  refundedAmount: number | null;
}

export interface LiveEventTicketBillingRow {
  kind: 'live-event-ticket';
  id: string;
  title: string;
  eventId: string;
  date: Date;
  amountTotal: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | 'refunded';
  refundedAt: Date | null;
  refundedAmount: number | null;
}

export type BillingRow =
  | SubscriptionBillingRow
  | PurchaseBillingRow
  | LiveEventTicketBillingRow;

function mapInvoiceStatus(
  invStatus: Stripe.Invoice['status'],
): SubscriptionBillingRow['status'] {
  switch (invStatus) {
    case 'paid':
      return 'paid';
    case 'open':
      return 'open';
    case 'draft':
      return 'draft';
    case 'uncollectible':
      return 'uncollectible';
    case 'void':
      return 'void';
    default:
      return 'payment_pending';
  }
}

export async function loadSubscriptionInvoiceRows(
  userEmailRaw: string | null | undefined,
): Promise<SubscriptionBillingRow[]> {
  if (!isDatabaseConfigured() || !isStripeConfigured()) return [];
  const userEmail = normalizeEmail(userEmailRaw);
  if (!userEmail) return [];

  let stripe: Stripe | null = null;
  try {
    stripe = getStripeClient();
  } catch {
    return [];
  }

  try {
    const sub = await prisma.subscription.findFirst({
      where: {
        userEmail,
        product: 'AV_RESEARCH_CLUB',
      },
      select: {
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        latestInvoicePaidAt: true,
        status: true,
        currentPeriodEnd: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (!sub || !sub.stripeCustomerId) {
      return [];
    }

    let invoices: Stripe.Invoice[] = [];
    try {
      invoices = await stripe.invoices.list({
        customer: sub.stripeCustomerId,
        subscription: sub.stripeSubscriptionId ?? undefined,
        limit: 24,
        expand: ['data.subscription'],
      }).then((res) => res.data);
    } catch (err) {
      console.warn('[stripe:billing] invoices.list failed', {
        customerId: sub.stripeCustomerId,
        error: err instanceof Error ? err.message : String(err),
      });
      invoices = [];
    }

    const rows: SubscriptionBillingRow[] = [];
    const seen = new Set<string>();

    for (const inv of invoices) {
      if (!inv.id || seen.has(inv.id)) continue;
      seen.add(inv.id);
      const amountTotal = typeof inv.amount_paid === 'number'
        ? inv.amount_paid
        : typeof inv.total === 'number'
          ? inv.total
          : 0;
      const currency = inv.currency ? inv.currency.toUpperCase() : 'EUR';
      const status = mapInvoiceStatus(inv.status);
      const periodStart = inv.period_start ? new Date(inv.period_start * 1000) : null;
      const periodEnd = inv.period_end ? new Date(inv.period_end * 1000) : null;
      const paidDate = inv.status_transitions?.paid_at
        ? new Date(inv.status_transitions.paid_at * 1000)
        : inv.created
          ? new Date(inv.created * 1000)
          : new Date();
      const title = 'AV Research Club';

      rows.push({
        kind: 'subscription',
        id: `sub-invoice:${inv.id}`,
        title,
        product: 'AV_RESEARCH_CLUB',
        date: paidDate,
        amountTotal,
        currency,
        status,
        hostedInvoiceUrl: inv.hosted_invoice_url || null,
        invoicePdfUrl: inv.invoice_pdf || null,
        stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
        stripeInvoiceId: inv.id,
        periodStart,
        periodEnd,
      });
    }

    rows.sort((a, b) => b.date.getTime() - a.date.getTime());
    return rows;
  } catch (err) {
    console.warn('[stripe:billing] loadSubscriptionInvoiceRows error', {
      userEmail,
      error: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}

export async function loadBillingHistory(
  userEmailRaw: string | null | undefined,
  purchaseRows: PurchaseBillingRow[],
): Promise<BillingRow[]> {
  const [subRows, ticketRows] = await Promise.all([
    loadSubscriptionInvoiceRows(userEmailRaw),
    loadLiveEventTicketRows(userEmailRaw),
  ]);
  const merged: BillingRow[] = [...purchaseRows, ...subRows, ...ticketRows];
  merged.sort((a, b) => b.date.getTime() - a.date.getTime());
  return merged;
}

/**
 * Biglietti degli Eventi Live Premium dell'utente autenticato (tabella
 * `LiveEventTicket`), da includere nella cronologia acquisti. Il nome
 * dell'evento arriva dalla relazione Prisma esistente. Nessuna fattura viene
 * inventata: i biglietti non hanno un documento fiscale dedicato.
 */
export async function loadLiveEventTicketRows(
  userEmailRaw: string | null | undefined,
): Promise<LiveEventTicketBillingRow[]> {
  if (!isDatabaseConfigured()) return [];
  const userEmail = normalizeEmail(userEmailRaw);
  if (!userEmail) return [];

  try {
    const rows = await prisma.liveEventTicket.findMany({
      where: { userEmail },
      orderBy: [{ purchasedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        eventId: true,
        amountTotal: true,
        currency: true,
        status: true,
        checkoutSessionId: true,
        purchasedAt: true,
        refundedAt: true,
        refundedAmount: true,
        createdAt: true,
        event: { select: { title: true } },
      },
    });

    // I checkout aperti o abbandonati (e i tentativi falliti) non sono acquisti
    // e non devono comparire nella cronologia. Un pagamento realmente in
    // elaborazione (sessione Stripe `complete`) resta invece visibile.
    const pendingRows = rows.filter((r) => r.status === 'pending');
    const abandonedPendingIds = await findAbandonedPendingTicketIds(
      pendingRows.map((r) => ({ id: r.id, checkoutSessionId: r.checkoutSessionId })),
    );

    return rows
      .filter((r) => {
        if (r.status === 'succeeded' || r.status === 'refunded') return true;
        if (r.status === 'pending') return !abandonedPendingIds.has(r.id);
        return false;
      })
      .map((r): LiveEventTicketBillingRow => ({
        kind: 'live-event-ticket',
        id: `live-event-ticket:${r.id}`,
        title: r.event.title,
        eventId: r.eventId,
        date: r.purchasedAt ?? r.createdAt,
        amountTotal: r.amountTotal,
        currency: (r.currency || 'EUR').toUpperCase(),
        status: r.status,
        refundedAt: r.refundedAt,
        refundedAmount: r.refundedAmount,
      }));
  } catch (err) {
    console.warn('[stripe:billing] loadLiveEventTicketRows error', {
      userEmail,
      error: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}
