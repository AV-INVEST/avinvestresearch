'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { requireAdmin } from '@/lib/admin/course-admin';
import { generatePartnerCodeCandidate } from '@/lib/partner/code';
import { loadPartnerStatsBundle } from '@/lib/partner/stats';
import { processPartnerJobs, releasePayoutLedger, settlePayoutLedger, loadPartnerBalances, reconcilePayoutLedger, lockPartnerTx, findBannedIdentifierTx } from '@/lib/partner/attribution';
import { reconcilePayoutAmountCents } from '@/lib/partner/economics';
import {
  PARTNER_ADMIN_DECISION_ACTIONS,
  PARTNER_ADMIN_PAYOUT_ACTIONS,
  maskSecret,
  partnerBeneficiaryName,
  safePartnerErrorMessage,
  type PartnerActionResult,
  type PartnerAdminCounters,
  type PartnerAdminDecision,
  type PartnerAdminDecisionRow,
  type PartnerAdminDetail,
  type PartnerAdminListResult,
  type PartnerAdminListRow,
  type PartnerAdminPayoutAction,
  type PartnerAdminPayoutListResult,
  type PartnerAdminPayoutRow,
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
      error: safePartnerErrorMessage(err, 'Errore durante il caricamento dell\u2019elenco.'),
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

    let stats = undefined as PartnerAdminDetail['stats'] | undefined;
    let commissionHistory: PartnerAdminDetail['commissionHistory'] = [];
    let payoutHistory: PartnerAdminDetail['payoutHistory'] = [];
    let statsUnavailable = false;
    try {
      const bundle = await loadPartnerStatsBundle(profile.id);
      stats = bundle.stats;
      commissionHistory = bundle.commissionHistory;
      payoutHistory = bundle.payoutHistory;
    } catch (err) {
      console.error('[partner:admin] caricamento contabilità non riuscito', err);
      statsUnavailable = true;
    }
    if (!stats) {
      stats = {
        validSalesCount: 0,
        validSalesVolumeCents: 0,
        points: 0,
        availableCommissionCents: 0,
        pendingCommissionCents: 0,
        paidCommissionCents: 0,
        reversedCommissionCents: 0,
        currency: 'EUR',
      };
    }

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
      fiscalVerifiedAtIso: profile.fiscalVerifiedAt ? profile.fiscalVerifiedAt.toISOString() : null,
      stats,
      decisions,
      commissionHistory,
      payoutHistory,
      statsUnavailable,
    };
    return { ok: true, detail };
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante il caricamento del dettaglio.'),
    };
  }
}

interface TransitionRule {
  from: PartnerStatus[];
  to: PartnerStatus;
  action: PartnerDecisionAction;
  requireReason: boolean;
}

/** Azioni che determinano un cambio di stato (esclusa la ri-verifica identità). */
type StandardDecision = Exclude<PartnerAdminDecision, 'RECHECK_IDENTITY'>;

const TRANSITIONS: Record<StandardDecision, TransitionRule> = {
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

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  const adminEmail = normalizeEmail((await auth().catch(() => null))?.user?.email) ?? 'admin';
  const now = new Date();

  // Tutte le transizioni (inclusa la ri-verifica identità) sono atomiche: lo
  // stato viene riletto DENTRO la transazione, dopo il lock sul partner, così
  // da impedire riattivazioni o modifiche concorrenti e assegnazioni doppie del
  // codice Partner.
  try {
    const result = await prisma.$transaction(async (tx): Promise<PartnerActionResult> => {
      await lockPartnerTx(tx, partnerId);

      const profile = await tx.partnerProfile.findUnique({
        where: { id: partnerId },
        select: {
          id: true,
          status: true,
          partnerCode: true,
          fiscalVerifiedAt: true,
          fiscalCodeNormalized: true,
          vatNumberNormalized: true,
        },
      });
      if (!profile) return { ok: false, error: 'Partner non trovato.' };

      // Ri-verifica identità: conferma la verifica fiscale senza cambiare stato.
      if (action === 'RECHECK_IDENTITY') {
        if (profile.status === 'BANNATO' || profile.status === 'RIFIUTATO') {
          return { ok: false, error: 'Transizione non consentita dallo stato attuale.' };
        }
        // Evita verifiche duplicate: se l'identità è già verificata non si
        // registra una nuova ri-verifica (nessuna azione ridondante e nessuna
        // voce duplicata nello storico, anche in caso di richieste concorrenti).
        if (profile.fiscalVerifiedAt) {
          return {
            ok: false,
            error: 'L\u2019identità risulta già verificata: nessuna nuova verifica necessaria.',
          };
        }
        // Anti-elusione: la ri-verifica non deve avallare identificativi fiscali
        // già associati a un profilo escluso dal programma.
        const bannedMatch = await findBannedIdentifierTx(tx, {
          selfId: partnerId,
          fiscalCodeNormalized: profile.fiscalCodeNormalized,
          vatNumberNormalized: profile.vatNumberNormalized,
        });
        if (bannedMatch) {
          return {
            ok: false,
            error:
              'Impossibile procedere: gli identificativi fiscali risultano associati a un profilo escluso dal programma.',
          };
        }
        await tx.partnerProfile.update({
          where: { id: partnerId },
          data: { fiscalVerifiedAt: now, fiscalVerifiedBy: adminEmail },
        });
        await tx.partnerDecision.create({
          data: {
            partnerId,
            action: 'IDENTITY_RECHECK',
            previousStatus: profile.status,
            newStatus: profile.status,
            reason:
              reason.length > 0
                ? reason
                : 'Ri-verifica dell\u2019identità fiscale eseguita dall\u2019amministratore.',
            adminEmail,
          },
        });
        return { ok: true, message: 'Identità fiscale ri-verificata.' };
      }

      const rule = TRANSITIONS[action];
      if (rule.requireReason && reason.length < 3) {
        return { ok: false, error: 'La motivazione è obbligatoria per questa azione.' };
      }
      if (!rule.from.includes(profile.status)) {
        return { ok: false, error: 'Transizione non consentita dallo stato attuale.' };
      }

      // Anti-elusione: nessuna ammissione/riattivazione con identificativi
      // fiscali già associati a un profilo escluso (BANNATO).
      if (action === 'APPROVE' || action === 'REACTIVATE') {
        const bannedMatch = await findBannedIdentifierTx(tx, {
          selfId: partnerId,
          fiscalCodeNormalized: profile.fiscalCodeNormalized,
          vatNumberNormalized: profile.vatNumberNormalized,
        });
        if (bannedMatch) {
          return {
            ok: false,
            error:
              'Impossibile procedere: gli identificativi fiscali risultano associati a un profilo escluso dal programma.',
          };
        }
      }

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
          fiscalVerifiedBy: action === 'APPROVE' ? adminEmail : undefined,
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

      return { ok: true, message: 'Azione registrata.' };
    });

    if (result.ok) {
      revalidatePath('/admin/partner');
      revalidatePath('/area-membri/partner');
    }
    return result;
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante l\u2019azione amministrativa.'),
    };
  }
}

// ---------------------------------------------------------------------------
// Liquidazioni (bonifico manuale gestito dall'amministratore)
// ---------------------------------------------------------------------------

const PAYOUT_LIST_SELECT = {
  id: true,
  partnerId: true,
  amountCents: true,
  currency: true,
  status: true,
  requestedAt: true,
  verificationRequired: true,
  ibanSnapshot: true,
  accountHolderSnapshot: true,
  reference: true,
  bankTransferDate: true,
  rejectionReason: true,
  bankVerifiedAt: true,
  bankVerifiedBy: true,
  partner: { select: { firstName: true, lastName: true, email: true } },
} as const;

type PayoutListRecord = {
  id: string;
  partnerId: string;
  amountCents: number;
  currency: string;
  status: PartnerAdminPayoutRow['status'];
  requestedAt: Date;
  verificationRequired: boolean;
  ibanSnapshot: string | null;
  accountHolderSnapshot: string | null;
  reference: string | null;
  bankTransferDate: Date | null;
  rejectionReason: string | null;
  bankVerifiedAt: Date | null;
  bankVerifiedBy: string | null;
  partner: { firstName: string; lastName: string; email: string };
};

function toPayoutRow(p: PayoutListRecord): PartnerAdminPayoutRow {
  return {
    id: p.id,
    partnerId: p.partnerId,
    partnerName: `${p.partner.firstName} ${p.partner.lastName}`.trim(),
    partnerEmail: p.partner.email,
    amountCents: p.amountCents,
    currency: p.currency,
    status: p.status,
    requestedAtIso: p.requestedAt.toISOString(),
    verificationRequired: p.verificationRequired,
    ibanMasked: maskSecret(p.ibanSnapshot),
    accountHolder: p.accountHolderSnapshot,
    reference: p.reference,
    bankTransferDateIso: p.bankTransferDate ? p.bankTransferDate.toISOString() : null,
    rejectionReason: p.rejectionReason,
    bankVerifiedAtIso: p.bankVerifiedAt ? p.bankVerifiedAt.toISOString() : null,
    bankVerifiedBy: p.bankVerifiedBy,
  };
}

/** Elenco richieste di liquidazione (solo admin), con ricerca per partner. */
export async function adminListPayouts(rawQuery: string): Promise<PartnerAdminPayoutListResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, error: guard.error, rows: [] };

  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';

  try {
    const records = await prisma.partnerPayout.findMany({
      where: query
        ? {
            partner: {
              OR: [
                { firstName: { contains: query, mode: 'insensitive' as const } },
                { lastName: { contains: query, mode: 'insensitive' as const } },
                { email: { contains: query, mode: 'insensitive' as const } },
                { partnerCode: { contains: query.toUpperCase(), mode: 'insensitive' as const } },
              ],
            },
          }
        : {},
      orderBy: [{ requestedAt: 'desc' }],
      take: 200,
      select: PAYOUT_LIST_SELECT,
    });
    return { ok: true, rows: records.map(toPayoutRow) };
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante il caricamento delle liquidazioni.'),
      rows: [],
    };
  }
}

/**
 * Azione amministrativa su una richiesta di liquidazione. Il bonifico è
 * MANUALE: l'amministratore registra l'avvenuto pagamento con un riferimento.
 * Le transizioni sono atomiche (lock sul payout) e tracciate. Nessun importo
 * viene modificato: la richiesta libera o consolida esclusivamente la somma
 * già riservata.
 */
export async function adminActOnPayout(input: {
  payoutId: string;
  action: PartnerAdminPayoutAction;
  reason?: string | null;
  reference?: string | null;
  bankTransferDate?: string | null;
}): Promise<PartnerActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };

  const { payoutId, action } = input;
  if (!PARTNER_ADMIN_PAYOUT_ACTIONS.includes(action)) {
    return { ok: false, error: 'Azione non valida.' };
  }
  if (typeof payoutId !== 'string' || payoutId.length === 0) {
    return { ok: false, error: 'Id non valido.' };
  }

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  const reference = typeof input.reference === 'string' ? input.reference.trim() : '';
  if (action === 'REJECT' && reason.length < 3) {
    return { ok: false, error: 'La motivazione è obbligatoria per il rifiuto.' };
  }
  if (action === 'MARK_PAID' && reference.length === 0) {
    return { ok: false, error: 'Il riferimento del bonifico è obbligatorio per la liquidazione.' };
  }
  let bankTransferDate: Date | null = null;
  if (typeof input.bankTransferDate === 'string' && input.bankTransferDate.length > 0) {
    const t = new Date(input.bankTransferDate);
    if (!Number.isNaN(t.getTime())) bankTransferDate = t;
  }
  if (action === 'MARK_PAID' && !bankTransferDate) {
    return { ok: false, error: 'Indica la data effettiva del bonifico.' };
  }

  const adminEmail = normalizeEmail((await auth().catch(() => null))?.user?.email) ?? 'admin';
  const now = new Date();

  try {
    // Pre-lettura per individuare il partner: il lock è coerente con quello
    // della richiesta di liquidazione (stesso partner), così da serializzare
    // richieste, riserve, rifiuti e liquidazioni dello stesso partner.
    const pre = await prisma.partnerPayout.findUnique({
      where: { id: payoutId },
      select: { partnerId: true },
    });
    if (!pre) return { ok: false, error: 'Richiesta di liquidazione non trovata.' };

    const result = await prisma.$transaction(async (tx): Promise<PartnerActionResult> => {
      await lockPartnerTx(tx, pre.partnerId);

      const payout = await tx.partnerPayout.findUnique({
        where: { id: payoutId },
        select: {
          id: true,
          partnerId: true,
          amountCents: true,
          currency: true,
          status: true,
          verificationRequired: true,
          bankVerifiedAt: true,
          accountHolderSnapshot: true,
          ibanSnapshot: true,
        },
      });
      if (!payout) return { ok: false, error: 'Richiesta di liquidazione non trovata.' };

      if (action === 'TAKE') {
        if (payout.status !== 'REQUESTED') {
          return { ok: false, error: 'La richiesta non è nello stato richiesto.' };
        }
        await tx.partnerPayout.update({
          where: { id: payoutId },
          data: { status: 'PROCESSING', takenBy: adminEmail, takenAt: now },
        });
        return { ok: true, message: 'Richiesta presa in carico.' };
      }

      if (action === 'VERIFY') {
        if (payout.status !== 'PROCESSING') {
          return { ok: false, error: 'Prendere in carico la richiesta prima della verifica bancaria.' };
        }
        // Il beneficiario del bonifico deve coincidere SEMPRE con la persona
        // fisica titolare del profilo verificato: nessun beneficiario terzo.
        // Se l'identità è cambiata dopo la richiesta, la verifica è bloccata.
        const owner = await tx.partnerProfile.findUnique({
          where: { id: payout.partnerId },
          select: { firstName: true, lastName: true, iban: true },
        });
        if (!owner) return { ok: false, error: 'Profilo Partner non trovato.' };
        const expectedBeneficiary = partnerBeneficiaryName(owner.firstName, owner.lastName);
        if (
          !expectedBeneficiary ||
          (payout.accountHolderSnapshot ?? '') !== expectedBeneficiary ||
          (payout.ibanSnapshot ?? '') !== (owner.iban ?? '')
        ) {
          await tx.partnerPayout.update({
            where: { id: payoutId },
            data: { verificationRequired: true },
          });
          return {
            ok: false,
            error:
              'Verifica bloccata: il beneficiario o l\u2019IBAN della richiesta non coincidono con l\u2019identità verificata del titolare. Richiedere una nuova verifica.',
          };
        }
        // La verifica NON si limita ad azzerare il blocco: riconcilia l'importo
        // con il saldo corrente. Se rettifiche sopraggiunte hanno ridotto il
        // saldo, la quota eccedente torna disponibile e l'importo liquidabile
        // viene ridotto di conseguenza (nessun pagamento oltre il dovuto).
        const balances = await loadPartnerBalances(payout.partnerId, tx);
        const reconciled = reconcilePayoutAmountCents(payout.amountCents, balances.availableCents);
        if (reconciled < payout.amountCents) {
          const excess = payout.amountCents - reconciled;
          await reconcilePayoutLedger(tx, {
            partnerId: payout.partnerId,
            payoutId: payout.id,
            amountCents: excess,
            currency: payout.currency,
          });
          await tx.partnerPayout.update({
            where: { id: payoutId },
            data: {
              amountCents: reconciled,
              bankVerifiedAt: now,
              bankVerifiedBy: adminEmail,
              verificationRequired: false,
            },
          });
          return {
            ok: true,
            message: `Verifica registrata: importo liquidabile ridotto a ${(reconciled / 100).toFixed(2)} € per rettifiche sopraggiunte.`,
          };
        }
        await tx.partnerPayout.update({
          where: { id: payoutId },
          data: { bankVerifiedAt: now, bankVerifiedBy: adminEmail, verificationRequired: false },
        });
        return { ok: true, message: 'Verifica bancaria registrata.' };
      }

      if (action === 'REJECT') {
        if (payout.status !== 'REQUESTED' && payout.status !== 'PROCESSING') {
          return { ok: false, error: 'La richiesta non può essere rifiutata in questo stato.' };
        }
        await tx.partnerPayout.update({
          where: { id: payoutId },
          data: {
            status: 'REJECTED',
            rejectedBy: adminEmail,
            rejectedAt: now,
            rejectionReason: reason,
          },
        });
        await releasePayoutLedger(tx, {
          partnerId: payout.partnerId,
          payoutId: payout.id,
          amountCents: payout.amountCents,
          currency: payout.currency,
        });
        return { ok: true, message: 'Richiesta rifiutata: importo liberato.' };
      }

      // MARK_PAID: bonifico manuale registrato dall'amministratore.
      if (payout.status !== 'PROCESSING') {
        return { ok: false, error: 'Prendere in carico la richiesta prima di registrare il bonifico.' };
      }
      if (payout.verificationRequired) {
        return {
          ok: false,
          error: 'Verifica bancaria richiesta: confermare i dati bancari prima del bonifico.',
        };
      }
      if (!payout.bankVerifiedAt) {
        return { ok: false, error: 'Verifica i dati bancari della richiesta prima di registrare il bonifico.' };
      }
      const duplicate = await tx.partnerPayout.findFirst({
        where: { reference, id: { not: payoutId } },
        select: { id: true },
      });
      if (duplicate) {
        return { ok: false, error: 'Riferimento bonifico già registrato su un\u2019altra richiesta.' };
      }
      await tx.partnerPayout.update({
        where: { id: payoutId },
        data: {
          status: 'PAID',
          processedAt: now,
          processedBy: adminEmail,
          confirmedBy: adminEmail,
          reference,
          bankTransferDate: bankTransferDate ?? now,
          note: reason.length > 0 ? reason : undefined,
        },
      });
      await settlePayoutLedger(tx, {
        partnerId: payout.partnerId,
        payoutId: payout.id,
        amountCents: payout.amountCents,
        currency: payout.currency,
      });
      return { ok: true, message: 'Bonifico registrato.' };
    });

    if (result.ok) {
      revalidatePath('/admin/partner');
      revalidatePath('/area-membri/partner');
    }
    return result;
  } catch (err) {
    if (typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002') {
      return { ok: false, error: 'Riferimento bonifico già registrato.' };
    }
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante l\u2019azione sulla liquidazione.'),
    };
  }
}

/**
 * Riconciliazione amministrativa della coda `PartnerJob`: riesegue i lavori in
 * attesa/falliti. Idempotente e senza polling continuo: va invocata
 * esplicitamente dal pannello admin. Nessun evento economico viene eliminato.
 */
export async function adminProcessPartnerJobs(): Promise<{
  ok: boolean;
  error?: string;
  message?: string;
}> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };
  if (!isDatabaseConfigured()) return { ok: false, error: 'Database non configurato.' };
  try {
    const summary = await processPartnerJobs();
    revalidatePath('/admin/partner');
    return {
      ok: true,
      message: `Lavori elaborati: ${summary.processed}, falliti: ${summary.failed}, ancora in coda: ${summary.pending}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante l\u2019elaborazione dei lavori.'),
    };
  }
}
