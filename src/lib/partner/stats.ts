/**
 * Lettura delle statistiche Partner dal registro commissioni.
 * Modulo server (nessuna direttiva 'use server'): condiviso tra Area Partner e
 * pannello admin per garantire che i valori provengano dalla stessa fonte.
 */
import { prisma } from '@/lib/db/prisma';
import {
  partnerPointsFromVolumeCents,
  type PartnerCommissionHistoryItem,
  type PartnerDashboardStats,
  type PartnerPayoutHistoryItem,
} from '@/lib/partner/program-shared';

const DEFAULT_CURRENCY = 'EUR';

export const EMPTY_PARTNER_STATS: PartnerDashboardStats = {
  validSalesCount: 0,
  validSalesVolumeCents: 0,
  points: 0,
  availableCommissionCents: 0,
  pendingCommissionCents: 0,
  paidCommissionCents: 0,
  reversedCommissionCents: 0,
  currency: DEFAULT_CURRENCY,
};

export interface PartnerStatsBundle {
  stats: PartnerDashboardStats;
  commissionHistory: PartnerCommissionHistoryItem[];
  payoutHistory: PartnerPayoutHistoryItem[];
}

/**
 * Carica statistiche e storico commissioni/payout di un partner.
 * FASE 2: in assenza di attribuzioni reali i valori sono zero, ma la lettura è
 * già definitiva e pronta a mostrare i dati della FASE 3.
 */
export async function loadPartnerStatsBundle(partnerId: string): Promise<PartnerStatsBundle> {
  try {
    const [salesAgg, validCount, commissionGroups, commissionRows, payoutRows, reversalAgg] =
      await Promise.all([
        prisma.partnerAttribution.aggregate({
          where: { partnerId },
          _sum: { saleAmountCents: true, reversedCents: true },
        }),
        prisma.partnerAttribution.count({ where: { partnerId, status: 'VALID' } }),
        prisma.partnerCommissionEntry.groupBy({
          by: ['state'],
          where: { partnerId },
          _sum: { amountCents: true },
        }),
        prisma.partnerCommissionEntry.findMany({
          where: { partnerId },
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: { id: true, state: true, amountCents: true, currency: true, reason: true, createdAt: true },
        }),
        prisma.partnerPayout.findMany({
          where: { partnerId },
          orderBy: { requestedAt: 'desc' },
          take: 50,
          select: { id: true, status: true, amountCents: true, currency: true, requestedAt: true },
        }),
        prisma.partnerCommissionEntry.aggregate({
          where: { partnerId, kind: 'REVERSAL' },
          _sum: { amountCents: true },
        }),
      ]);

    const sumFor = (state: 'AVAILABLE' | 'PENDING' | 'PAID' | 'REVERSED') => {
      const found = commissionGroups.find((g) => g.state === state);
      return found?._sum.amountCents ?? 0;
    };

    // Volume netto = importo originario meno le rettifiche (rimborsi/contestazioni).
    const grossCents = salesAgg._sum.saleAmountCents ?? 0;
    const reversedCents = salesAgg._sum.reversedCents ?? 0;
    const volumeCents = Math.max(grossCents - reversedCents, 0);
    const stats: PartnerDashboardStats = {
      validSalesCount: validCount ?? 0,
      validSalesVolumeCents: volumeCents,
      points: partnerPointsFromVolumeCents(volumeCents),
      availableCommissionCents: sumFor('AVAILABLE'),
      pendingCommissionCents: sumFor('PENDING'),
      paidCommissionCents: sumFor('PAID'),
      reversedCommissionCents: reversalAgg._sum.amountCents ?? 0,
      currency: DEFAULT_CURRENCY,
    };

    const commissionHistory: PartnerCommissionHistoryItem[] = commissionRows.map((c) => ({
      id: c.id,
      dateIso: c.createdAt.toISOString(),
      description: c.reason || 'Commissione',
      amountCents: c.amountCents,
      state: c.state,
      currency: c.currency || DEFAULT_CURRENCY,
    }));

    const payoutHistory: PartnerPayoutHistoryItem[] = payoutRows.map((p) => ({
      id: p.id,
      dateIso: p.requestedAt.toISOString(),
      amountCents: p.amountCents,
      status: p.status,
      currency: p.currency || DEFAULT_CURRENCY,
    }));

    return { stats, commissionHistory, payoutHistory };
  } catch {
    return { stats: EMPTY_PARTNER_STATS, commissionHistory: [], payoutHistory: [] };
  }
}
