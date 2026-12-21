'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { requireAdmin } from '@/lib/admin/course-admin';
import { generatePartnerCodeCandidate } from '@/lib/partner/code';
import { loadPartnerStatsBundle } from '@/lib/partner/stats';
import {
  PARTNER_ADMIN_DECISION_ACTIONS,
  type PartnerActionResult,
  type PartnerAdminCounters,
  type PartnerAdminDecision,
  type PartnerAdminDecisionRow,
  type PartnerAdminDetail,
  type PartnerAdminListResult,
  type PartnerAdminListRow,
  type PartnerStatus,
} from '@/lib/partner/program-shared';
import type { PartnerDecisionAction } from '@prisma/client';

const EMPTY_COUNTERS: PartnerAdminCounters = {
  PENDING: 0,
  ATTIVO: 0,
  RIFIUTATO: 0,
  SOSPESO: 0,
  BANNATO: 0,
};

const PARTNER_LIST_SELECT = {
  id: true,
  userEmail: true,
  firstName: true,
  lastName: true,
  email: true,
  partnerCode: true,
  status: true,
  fiscalResidenceCountry: true,
  fiscalCode: true,
  vatNumber: true,
  iban: true,
  requestedAt: true,
  approvedAt: true,
} as const;

type PartnerListRecord = {
  id: string;
  userEmail: string;
  firstName: string;
  lastName: string;
  email: string;
  partnerCode: string | null;
  status: PartnerStatus;
  fiscalResidenceCountry: string;
  fiscalCode: string | null;
  vatNumber: string | null;
  iban: string | null;
  requestedAt: Date;
  approvedAt: Date | null;
};

function toListRow(p: PartnerListRecord): PartnerAdminListRow {
  return {
    id: p.id,
    userEmail: p.userEmail,
    firstName: p.firstName,
    lastName: p.lastName,
    email: p.email,
    partnerCode: p.partnerCode,
    status: p.status,
    fiscalResidenceCountry: p.fiscalResidenceCountry,
    hasFiscalCode: Boolean(p.fiscalCode),
    hasVatNumber: Boolean(p.vatNumber),
    hasIban: Boolean(p.iban),
    requestedAtIso: p.requestedAt.toISOString(),
    approvedAtIso: p.approvedAt ? p.approvedAt.toISOString() : null,
  };
}

/** Elenco richieste/profili Partner con contatori e ricerca (solo admin). */
export async function adminListPartners(rawQuery: string): Promise<PartnerAdminListResult> {
  const guard = await requireAdmin();
  if (!guard.ok) {
    return { ok: false, error: guard.error, rows: [], counters: EMPTY_COUNTERS };
  }

  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';

  try {
    const where = query
      ? {
          OR: [
            { firstName: { contains: query, mode: 'insensitive' as const } },
            { lastName: { contains: query, mode: 'insensitive' as const } },
            { email: { contains: query, mode: 'insensitive' as const } },
            { userEmail: { contains: query, mode: 'insensitive' as const } },
            { partnerCode: { contains: query.toUpperCase(), mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [records, groups] = await Promise.all([
      prisma.partnerProfile.findMany({
        where,
        orderBy: [{ requestedAt: 'desc' }],
        take: 200,
        select: PARTNER_LIST_SELECT,
      }),
      prisma.partnerProfile.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    const counters: PartnerAdminCounters = { ...EMPTY_COUNTERS };
    for (const g of groups) counters[g.status] = g._count._all;

    return { ok: true, rows: records.map(toListRow), counters };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Errore durante il caricamento dell\u2019elenco.',
      rows: [],
      counters: EMPTY_COUNTERS,
    };
  }
}

/** Dettaglio completo di un partner, inclusi dati fiscali/bancari e storico. */
export async function adminGetPartnerDetail(
  id: string,
): Promise<{ ok: boolean; error?: string; detail?: PartnerAdminDetail }> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };
  if (typeof id !== 'string' || id.length === 0) return { ok: false, error: 'Id non valido.' };

  try {
    const profile = await prisma.partnerProfile.findUnique({
      where: { id },
      include: {
        decisions: { orderBy: { createdAt: 'desc' }, take: 100 },
      },
    });
    if (!profile) return { ok: false, error: 'Partner non trovato.' };

    const { stats, commissionHistory, payoutHistory } = await loadPartnerStatsBundle(profile.id);

    const decisions: PartnerAdminDecisionRow[] = profile.decisions.map((d) => ({
      id: d.id,
      action: d.action,
      previousStatus: d.previousStatus,
      newStatus: d.newStatus,
      reason: d.reason,
      adminEmail: d.adminEmail,
      createdAtIso: d.createdAt.toISOString(),
    }));

    const detail: PartnerAdminDetail = {
      ...toListRow(profile),
      fiscalCode: profile.fiscalCode,
      vatNumber: profile.vatNumber,
      address: profile.address,
      streetNumber: profile.streetNumber,
      city: profile.city,
      province: profile.province,
      postalCode: profile.postalCode,
      country: profile.country,
      iban: profile.iban,
      accountHolderName: profile.accountHolderName,
      regolamentoVersion: profile.regolamentoVersion,
      regolamentoAcceptedAtIso: profile.regolamentoAcceptedAt.toISOString(),
      statusUpdatedAtIso: profile.updatedAt.toISOString(),
      stats,
      decisions,
      commissionHistory,
      payoutHistory,
    };
    return { ok: true, detail };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Errore durante il caricamento del dettaglio.',
    };
  }
}

interface TransitionRule {
  from: PartnerStatus[];
  to: PartnerStatus;
  action: PartnerDecisionAction;
  requireReason: boolean;
}

const TRANSITIONS: Record<PartnerAdminDecision, TransitionRule> = {
  APPROVE: { from: ['PENDING', 'RIFIUTATO'], to: 'ATTIVO', action: 'APPROVED', requireReason: false },
  REJECT: { from: ['PENDING'], to: 'RIFIUTATO', action: 'REJECTED', requireReason: true },
  SUSPEND: { from: ['ATTIVO'], to: 'SOSPESO', action: 'SUSPENDED', requireReason: true },
  REACTIVATE: { from: ['SOSPESO'], to: 'ATTIVO', action: 'REACTIVATED', requireReason: false },
  BAN: {
    from: ['PENDING', 'ATTIVO', 'SOSPESO', 'RIFIUTATO'],
    to: 'BANNATO',
    action: 'BANNED',
    requireReason: true,
  },
};

/** Azione amministrativa su un partner con transizioni validate e storico. */
export async function adminDecidePartner(input: {
  partnerId: string;
  action: PartnerAdminDecision;
  reason?: string | null;
}): Promise<PartnerActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { partnerId, action } = input;
  if (!PARTNER_ADMIN_DECISION_ACTIONS.includes(action)) {
    return { ok: false, error: 'Azione non valida.' };
  }
  const rule = TRANSITIONS[action];

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (rule.requireReason && reason.length < 3) {
    return { ok: false, error: 'La motivazione è obbligatoria per questa azione.' };
  }

  const adminEmail = normalizeEmail((await auth().catch(() => null))?.user?.email) ?? 'admin';
  const now = new Date();

  try {
    const profile = await prisma.partnerProfile.findUnique({
      where: { id: partnerId },
      select: { id: true, status: true, partnerCode: true },
    });
    if (!profile) return { ok: false, error: 'Partner non trovato.' };

    if (!rule.from.includes(profile.status)) {
      return {
        ok: false,
        error: `Transizione non consentita dallo stato attuale.`,
      };
    }

    await prisma.$transaction(async (tx) => {
      let partnerCode = profile.partnerCode;
      if (rule.to === 'ATTIVO' && !partnerCode) {
        // Assegnazione atomica e idempotente del codice Partner: retry su collisione.
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const candidate = generatePartnerCodeCandidate();
          try {
            await tx.partnerProfile.update({
              where: { id: partnerId },
              data: { partnerCode: candidate },
              select: { id: true },
            });
            partnerCode = candidate;
            break;
          } catch (err) {
            const code = (err as { code?: string }).code;
            if (code !== 'P2002') throw err;
          }
        }
        if (!partnerCode) throw new Error('Impossibile generare un codice Partner univoco.');
      }

      await tx.partnerProfile.update({
        where: { id: partnerId },
        data: {
          status: rule.to,
          approvedAt: action === 'APPROVE' ? now : undefined,
          rejectedAt: action === 'REJECT' ? now : undefined,
          suspendedAt: action === 'SUSPEND' ? now : action === 'REACTIVATE' ? null : undefined,
          bannedAt: action === 'BAN' ? now : undefined,
          fiscalVerifiedAt: action === 'APPROVE' ? now : undefined,
        },
      });

      await tx.partnerDecision.create({
        data: {
          partnerId,
          action: rule.action,
          previousStatus: profile.status,
          newStatus: rule.to,
          reason: reason.length > 0 ? reason : null,
          adminEmail,
        },
      });
    });

    revalidatePath('/admin/partner');
    revalidatePath('/area-membri/partner');
    return { ok: true, message: 'Azione registrata.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Errore durante l\u2019azione amministrativa.',
    };
  }
}
