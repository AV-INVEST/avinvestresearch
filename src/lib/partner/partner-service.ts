'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { siteConfig } from '@/config/siteConfig';
import { getPartnerProgramStatus, isPartnerSignupOpen } from '@/lib/partner/program';
import {
  PARTNER_REGOLAMENTO_VERSION,
  PARTNER_PAYOUT_CONDITIONS_VERSION,
  PARTNER_PAYOUT_THRESHOLD_CENTS,
  maskSecret,
  partnerBeneficiaryName,
  safePartnerErrorMessage,
  type PartnerActionResult,
  type PartnerApplicationInput,
  type PartnerDetailsInput,
  type PartnerDashboardStats,
  type PartnerDashboardView,
  type PartnerPublicIdentity,
  type PartnerSelfView,
} from '@/lib/partner/program-shared';
import {
  canonicalFiscalCode,
  normalizeCountryCode,
  normalizeFiscalCode,
  normalizeIban,
  normalizeOptionalText,
  normalizePersonName,
  normalizeVatNumber,
} from '@/lib/partner/validation';
import { EMPTY_PARTNER_STATS, loadPartnerStatsBundle } from '@/lib/partner/stats';
import { loadPartnerBalances, reservePayoutLedger, lockPartnerTx, findBannedIdentifierTx } from '@/lib/partner/attribution';

async function currentUserEmail(): Promise<string | null> {
  const session = await auth().catch(() => null);
  return normalizeEmail(session?.user?.email);
}

/**
 * Protezione server-side contro gli invii ripetuti abusivi della richiesta di
 * adesione: al massimo 3 richieste in 24 ore per lo stesso profilo, calcolate
 * riutilizzando lo storico delle decisioni esistente. Nessun servizio esterno
 * e nessun polling: una singola correzione dopo un rifiuto resta sempre
 * possibile.
 */
const PARTNER_APPLICATION_MAX_PER_WINDOW = 3;
const PARTNER_APPLICATION_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Identità Partner minimale per le CTA pubbliche. Distingue utente anonimo,
 * autenticato senza profilo e autenticato con profilo (con il relativo stato),
 * con una sola lettura mirata del profilo. Fail-safe: in caso di errore o di
 * database non disponibile non viene esposto alcun profilo.
 */
export async function getPartnerPublicIdentity(): Promise<PartnerPublicIdentity> {
  const email = await currentUserEmail();
  if (!email) return { authenticated: false, hasProfile: false, status: null };
  if (!isDatabaseConfigured()) return { authenticated: true, hasProfile: false, status: null };
  try {
    const profile = await prisma.partnerProfile.findUnique({
      where: { userEmail: email },
      select: { status: true },
    });
    return { authenticated: true, hasProfile: Boolean(profile), status: profile?.status ?? null };
  } catch {
    return { authenticated: true, hasProfile: false, status: null };
  }
}

function toSelfView(
  profile: {
    id: string;
    status: PartnerSelfView['status'];
    firstName: string;
    lastName: string;
    email: string;
    adultConfirmed: boolean;
    fiscalResidenceCountry: string;
    fiscalCode: string | null;
    vatNumber: string | null;
    address: string | null;
    streetNumber: string | null;
    city: string | null;
    province: string | null;
    postalCode: string | null;
    country: string | null;
    iban: string | null;
    accountHolderName: string | null;
    partnerCode: string | null;
    regolamentoVersion: string;
    regolamentoAcceptedAt: Date;
    requestedAt: Date;
    approvedAt: Date | null;
    updatedAt: Date;
    bankDetailsUpdatedAt: Date | null;
  },
  latest: { reason: string | null; action: string | null; atIso: string | null },
): PartnerSelfView {
  const personalLink = profile.partnerCode
    ? `${siteConfig.url}/?ref=${encodeURIComponent(profile.partnerCode)}`
    : null;
  return {
    id: profile.id,
    status: profile.status,
    firstName: profile.firstName,
    lastName: profile.lastName,
    email: profile.email,
    adultConfirmed: profile.adultConfirmed,
    fiscalResidenceCountry: profile.fiscalResidenceCountry,
    fiscalCodeMasked: maskSecret(profile.fiscalCode),
    vatNumberMasked: maskSecret(profile.vatNumber),
    address: profile.address,
    streetNumber: profile.streetNumber,
    city: profile.city,
    province: profile.province,
    postalCode: profile.postalCode,
    country: profile.country,
    ibanMasked: maskSecret(profile.iban),
    accountHolderName: profile.accountHolderName,
    hasIban: Boolean(profile.iban),
    partnerCode: profile.partnerCode,
    personalLink,
    regolamentoVersion: profile.regolamentoVersion,
    regolamentoAcceptedAtIso: profile.regolamentoAcceptedAt.toISOString(),
    requestedAtIso: profile.requestedAt.toISOString(),
    approvedAtIso: profile.approvedAt ? profile.approvedAt.toISOString() : null,
    statusUpdatedAtIso: profile.updatedAt.toISOString(),
    bankDetailsUpdatedAtIso: profile.bankDetailsUpdatedAt
      ? profile.bankDetailsUpdatedAt.toISOString()
      : null,
    statusReason: latest.reason,
    statusReasonAction: latest.action,
    statusReasonAtIso: latest.atIso,
  };
}

/**
 * Determina se un partner può richiedere una liquidazione e, in caso negativo,
 * il motivo. Le condizioni sono valutate lato server e riesaminate al momento
 * della richiesta effettiva.
 */
function computePayoutEligibility(
  profile: {
    status: PartnerSelfView['status'];
    fiscalVerifiedAt: Date | null;
    fiscalCode: string | null;
    vatNumber: string | null;
    address: string | null;
    streetNumber: string | null;
    city: string | null;
    province: string | null;
    postalCode: string | null;
    country: string | null;
    iban: string | null;
  },
  stats: PartnerDashboardStats,
  hasActivePayout: boolean,
): { canRequestPayout: boolean; payoutBlockReason: string | null } {
  if (profile.status !== 'ATTIVO') {
    return { canRequestPayout: false, payoutBlockReason: 'Il profilo Partner non è attivo.' };
  }
  if (!profile.fiscalVerifiedAt) {
    return { canRequestPayout: false, payoutBlockReason: 'Identità fiscale non ancora verificata.' };
  }
  if (!profile.iban) {
    return { canRequestPayout: false, payoutBlockReason: 'Dati bancari incompleti: manca l\u2019IBAN.' };
  }
  const dataComplete =
    Boolean(profile.address && profile.city && profile.province && profile.postalCode && profile.country) &&
    Boolean(profile.fiscalCode || profile.vatNumber);
  if (!dataComplete) {
    return { canRequestPayout: false, payoutBlockReason: 'Completa i dati anagrafici e fiscali del profilo.' };
  }
  if (hasActivePayout) {
    return { canRequestPayout: false, payoutBlockReason: 'È già presente una richiesta di liquidazione in corso.' };
  }
  if (stats.availableCommissionCents < PARTNER_PAYOUT_THRESHOLD_CENTS) {
    return {
      canRequestPayout: false,
      payoutBlockReason: `Saldo liquidabile inferiore alla soglia minima di ${PARTNER_PAYOUT_THRESHOLD_CENTS / 100} €.`,
    };
  }
  return { canRequestPayout: true, payoutBlockReason: null };
}

/** Vista completa dell'Area Partner per l'utente autenticato. */
export async function getMyPartnerView(): Promise<PartnerDashboardView> {
  const programStatus = await getPartnerProgramStatus();
  const canApply = await isPartnerSignupOpen();
  const empty: PartnerDashboardView = {
    hasProfile: false,
    self: null,
    stats: EMPTY_PARTNER_STATS,
    commissionHistory: [],
    payoutHistory: [],
    canApply,
    programStatus,
    canRequestPayout: false,
    payoutBlockReason: null,
  };

  const email = await currentUserEmail();
  if (!email || !isDatabaseConfigured()) return empty;

  try {
    const profile = await prisma.partnerProfile.findUnique({ where: { userEmail: email } });
    if (!profile) return empty;
    // Motivazione dell'ultima decisione di stato, mostrata SOLO all'interessato
    // per gli stati che la richiedono (rifiuto, sospensione, esclusione).
    let latest: { reason: string | null; action: string | null; atIso: string | null } = {
      reason: null,
      action: null,
      atIso: null,
    };
    if (profile.status === 'RIFIUTATO' || profile.status === 'SOSPESO' || profile.status === 'BANNATO') {
      const decision = await prisma.partnerDecision.findFirst({
        where: {
          partnerId: profile.id,
          action: { in: ['REJECTED', 'SUSPENDED', 'BANNED'] },
        },
        orderBy: { createdAt: 'desc' },
        select: { reason: true, action: true, createdAt: true },
      });
      if (decision) {
        latest = {
          reason: decision.reason,
          action: decision.action,
          atIso: decision.createdAt.toISOString(),
        };
      }
    }
    let stats = EMPTY_PARTNER_STATS;
    let commissionHistory: PartnerDashboardView['commissionHistory'] = [];
    let payoutHistory: PartnerDashboardView['payoutHistory'] = [];
    let statsUnavailable = false;
    try {
      const bundle = await loadPartnerStatsBundle(profile.id);
      stats = bundle.stats;
      commissionHistory = bundle.commissionHistory;
      payoutHistory = bundle.payoutHistory;
    } catch (err) {
      console.error('[partner:area] caricamento contabilità non riuscito', err);
      statsUnavailable = true;
    }
    const hasActivePayout = payoutHistory.some(
      (p) => p.status === 'REQUESTED' || p.status === 'PROCESSING',
    );
    const eligibility = statsUnavailable
      ? { canRequestPayout: false, payoutBlockReason: 'Dati contabili temporaneamente non disponibili.' }
      : computePayoutEligibility(profile, stats, hasActivePayout);
    return {
      hasProfile: true,
      self: toSelfView(profile, latest),
      stats,
      commissionHistory,
      payoutHistory,
      canApply: canApply && profile.status === 'RIFIUTATO',
      programStatus,
      canRequestPayout: eligibility.canRequestPayout,
      payoutBlockReason: eligibility.payoutBlockReason,
      statsUnavailable,
    };
  } catch {
    return empty;
  }
}

/**
 * Richiede una liquidazione dell'intero saldo liquidabile. Riserva l'importo in
 * modo atomico e registra uno snapshot bancario immutabile: eventuali modifiche
 * successive dei dati bancari non alterano la richiesta già inviata.
 */
export async function requestPartnerPayout(input: {
  conditionsAccepted: boolean;
}): Promise<PartnerActionResult> {
  const email = await currentUserEmail();
  if (!email) return { ok: false, error: 'Autenticazione richiesta.' };
  if (!isDatabaseConfigured()) return { ok: false, error: 'Database non configurato.' };
  if (!input.conditionsAccepted) {
    return { ok: false, error: 'Devi accettare le condizioni di liquidazione.' };
  }

  try {
    const profile = await prisma.partnerProfile.findUnique({ where: { userEmail: email } });
    if (!profile) return { ok: false, error: 'Nessun profilo Partner associato.' };

    if (!(await isPartnerSignupOpen())) {
      return { ok: false, error: 'Il Programma Partner non è attivo.' };
    }
    if (profile.status !== 'ATTIVO') {
      return { ok: false, error: 'Il profilo Partner non è attivo.' };
    }
    if (!profile.fiscalVerifiedAt) {
      return { ok: false, error: 'Identità fiscale non ancora verificata.' };
    }
    if (!profile.iban) {
      return { ok: false, error: 'Dati bancari incompleti: manca l\u2019IBAN.' };
    }

    const result = await prisma.$transaction(async (tx): Promise<PartnerActionResult> => {
      await lockPartnerTx(tx, profile.id);

      // Rilettura dello stato DENTRO la transazione, dopo il lock: evita che
      // modifiche concorrenti (banca, sospensione) siano ignorate.
      const current = await tx.partnerProfile.findUnique({
        where: { id: profile.id },
        select: {
          status: true,
          fiscalVerifiedAt: true,
          iban: true,
          firstName: true,
          lastName: true,
          address: true,
          city: true,
          province: true,
          postalCode: true,
          country: true,
          fiscalCode: true,
          vatNumber: true,
        },
      });
      if (!current) return { ok: false, error: 'Nessun profilo Partner associato.' };
      if (current.status !== 'ATTIVO') {
        return { ok: false, error: 'Il profilo Partner non è attivo.' };
      }
      if (!current.fiscalVerifiedAt) {
        return { ok: false, error: 'Identità fiscale non ancora verificata.' };
      }
      if (!current.iban) {
        return { ok: false, error: 'Dati bancari incompleti: manca l\u2019IBAN.' };
      }
      // Il beneficiario del bonifico è SEMPRE derivato dall'identità verificata
      // del titolare: nessun beneficiario terzo, nessun valore dal client.
      const beneficiary = partnerBeneficiaryName(current.firstName, current.lastName);
      if (!beneficiary) {
        return { ok: false, error: 'Identità del titolare incompleta.' };
      }
      const addressComplete =
        Boolean(current.address && current.city && current.province && current.postalCode && current.country) &&
        Boolean(current.fiscalCode || current.vatNumber);
      if (!addressComplete) {
        return { ok: false, error: 'Completa i dati anagrafici e fiscali del profilo prima della liquidazione.' };
      }

      const active = await tx.partnerPayout.findFirst({
        where: { partnerId: profile.id, status: { in: ['REQUESTED', 'PROCESSING'] } },
        select: { id: true },
      });
      if (active) {
        return { ok: false, error: 'È già presente una richiesta di liquidazione in corso.' };
      }

      const balances = await loadPartnerBalances(profile.id, tx);
      if (balances.availableCents < PARTNER_PAYOUT_THRESHOLD_CENTS) {
        return {
          ok: false,
          error: `Saldo liquidabile inferiore alla soglia minima di ${PARTNER_PAYOUT_THRESHOLD_CENTS / 100} €.`,
        };
      }

      const amountCents = balances.availableCents;
      const payout = await tx.partnerPayout.create({
        data: {
          partnerId: profile.id,
          amountCents,
          currency: 'EUR',
          status: 'REQUESTED',
          ibanSnapshot: current.iban,
          accountHolderSnapshot: beneficiary,
          note: `Condizioni di liquidazione accettate (${PARTNER_PAYOUT_CONDITIONS_VERSION}).`,
        },
        select: { id: true },
      });

      await reservePayoutLedger(tx, {
        partnerId: profile.id,
        payoutId: payout.id,
        amountCents,
        currency: 'EUR',
      });

      return { ok: true, message: 'Richiesta di liquidazione inviata.' };
    });

    if (result.ok) {
      revalidatePath('/area-membri/partner');
      revalidatePath('/admin/partner');
    }
    return result;
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante la richiesta di liquidazione.'),
    };
  }
}

/** Invia una richiesta di adesione (stato PENDING, in attesa di approvazione). */
export async function submitPartnerApplication(
  input: PartnerApplicationInput,
): Promise<PartnerActionResult> {
  const email = await currentUserEmail();
  if (!email) return { ok: false, error: 'Autenticazione richiesta.' };
  if (!isDatabaseConfigured()) return { ok: false, error: 'Database non configurato.' };

  if (!(await isPartnerSignupOpen())) {
    return {
      ok: false,
      error: 'Le iscrizioni al Programma Partner non sono attualmente aperte.',
    };
  }

  if (!input.adultConfirmed) {
    return { ok: false, error: 'Devi confermare di essere maggiorenne.' };
  }
  if (input.regolamentoVersion !== PARTNER_REGOLAMENTO_VERSION) {
    return {
      ok: false,
      error: 'Versione del Regolamento non aggiornata. Ricarica la pagina e riprova.',
    };
  }

  const firstName = normalizePersonName(input.firstName);
  const lastName = normalizePersonName(input.lastName);
  if (!firstName || !lastName) {
    return { ok: false, error: 'Nome e cognome sono obbligatori.' };
  }

  const residence = normalizeCountryCode(input.fiscalResidenceCountry);
  if (!residence) {
    return { ok: false, error: 'Indica il Paese di residenza fiscale.' };
  }
  // Il programma supporta attualmente solo residenti fiscali italiani: nessuna
  // ammissione automatica di identità fiscali estere non ancora supportate.
  if (residence !== 'IT') {
    return {
      ok: false,
      error: 'Il Programma Partner è attualmente riservato ai residenti fiscali in Italia.',
    };
  }

  try {
    const existing = await prisma.partnerProfile.findUnique({
      where: { userEmail: email },
      select: { id: true, status: true, fiscalCode: true, vatNumber: true },
    });
    if (existing && existing.status !== 'RIFIUTATO') {
      return { ok: false, error: 'Esiste già una richiesta o un profilo Partner attivo.' };
    }

    // Codice fiscale: obbligatorio per residenti in Italia. In caso di
    // ripresentazione dopo un rifiuto, il campo lasciato vuoto conserva il
    // valore già registrato (nessun dato perso).
    const fiscalInputProvided =
      typeof input.fiscalCode === 'string' && input.fiscalCode.trim().length > 0;
    const normalizedFiscalInput = fiscalInputProvided ? normalizeFiscalCode(input.fiscalCode) : null;
    if (fiscalInputProvided && !normalizedFiscalInput) {
      return { ok: false, error: 'Il codice fiscale inserito non è valido.' };
    }
    const nextFiscalCode = fiscalInputProvided ? normalizedFiscalInput : (existing?.fiscalCode ?? null);
    if (!nextFiscalCode) {
      return { ok: false, error: 'Il codice fiscale è obbligatorio.' };
    }
    const nextFiscalCanonical = canonicalFiscalCode(nextFiscalCode);

    const vatInputProvided =
      typeof input.vatNumber === 'string' && input.vatNumber.trim().length > 0;
    const normalizedVatInput = vatInputProvided ? normalizeVatNumber(input.vatNumber, residence) : null;
    if (vatInputProvided && !normalizedVatInput) {
      return { ok: false, error: 'La partita IVA inserita non è valida.' };
    }
    const nextVatNumber = vatInputProvided ? normalizedVatInput : (existing?.vatNumber ?? null);

    // Anti-elusione: gli identificativi fiscali di un partner escluso restano
    // conservati e impediscono nuove adesioni con la stessa identità fiscale,
    // anche in varianti di omocodia (chiave canonica).
    if (nextFiscalCanonical || nextVatNumber) {
      const bannedMatch = await prisma.partnerProfile.findFirst({
        where: {
          status: 'BANNATO',
          userEmail: { not: email },
          OR: [
            ...(nextFiscalCanonical ? [{ fiscalCodeNormalized: nextFiscalCanonical }] : []),
            ...(nextVatNumber ? [{ vatNumberNormalized: nextVatNumber }] : []),
          ],
        },
        select: { id: true },
      });
      if (bannedMatch) {
        return {
          ok: false,
          error:
            'Non è possibile procedere: gli identificativi fiscali indicati risultano associati a un profilo escluso dal programma.',
        };
      }
    }

    const now = new Date();
    const data = {
      status: 'PENDING' as const,
      firstName,
      lastName,
      email,
      adultConfirmed: true,
      fiscalResidenceCountry: residence,
      fiscalCode: nextFiscalCode,
      fiscalCodeNormalized: nextFiscalCanonical,
      vatNumber: nextVatNumber,
      vatNumberNormalized: nextVatNumber,
      regolamentoVersion: PARTNER_REGOLAMENTO_VERSION,
      regolamentoAcceptedAt: now,
      address: normalizeOptionalText(input.address),
      streetNumber: normalizeOptionalText(input.streetNumber, 32),
      city: normalizeOptionalText(input.city, 120),
      province: normalizeOptionalText(input.province, 120),
      postalCode: normalizeOptionalText(input.postalCode, 16),
      country: normalizeOptionalText(input.country, 120),
      requestedAt: now,
      approvedAt: null,
      rejectedAt: null,
      suspendedAt: null,
      bannedAt: null,
      fiscalVerifiedAt: null,
      // Beneficiario sempre derivato dall'identità del titolare.
      accountHolderName: partnerBeneficiaryName(firstName, lastName),
    };

    const outcome = await prisma.$transaction(
      async (tx): Promise<{ ok: false; error: string } | { ok: true }> => {
        // Lock transazionale per-partner: impedisce richieste duplicate o
        // concorrenti (doppio invio in parallelo) sullo stesso profilo.
        if (existing) {
          await lockPartnerTx(tx, existing.id);
          const fresh = await tx.partnerProfile.findUnique({
            where: { id: existing.id },
            select: { status: true },
          });
          if (!fresh || fresh.status !== 'RIFIUTATO') {
            return { ok: false, error: 'Esiste già una richiesta o un profilo Partner attivo.' };
          }
          // Anti-abuso proporzionato: limita gli invii ripetuti nel tempo
          // riutilizzando lo storico delle decisioni già registrato.
          const recentSubmissions = await tx.partnerDecision.count({
            where: {
              partnerId: existing.id,
              action: 'SUBMITTED',
              createdAt: { gte: new Date(now.getTime() - PARTNER_APPLICATION_WINDOW_MS) },
            },
          });
          if (recentSubmissions >= PARTNER_APPLICATION_MAX_PER_WINDOW) {
            return {
              ok: false,
              error:
                'Hai inviato troppe richieste di adesione nelle ultime 24 ore. Riprova più tardi.',
            };
          }
        }
        const profile = existing
          ? await tx.partnerProfile.update({ where: { id: existing.id }, data })
          : await tx.partnerProfile.create({ data: { userEmail: email, ...data } });
        await tx.partnerDecision.create({
          data: {
            partnerId: profile.id,
            action: 'SUBMITTED',
            previousStatus: existing?.status ?? null,
            newStatus: 'PENDING',
            reason: 'Richiesta di adesione inviata dal partner.',
            adminEmail: email,
          },
        });
        return { ok: true };
      },
    );
    if (!outcome.ok) return outcome;

    revalidatePath('/area-membri/partner');
    revalidatePath('/admin/partner');
    return { ok: true, message: 'Richiesta inviata. Sarà verificata manualmente dall\u2019amministratore.' };
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante l\u2019invio della richiesta.'),
    };
  }
}

/**
 * Aggiorna i dati di residenza, fiscali e bancari del proprio profilo.
 * La modifica degli identificativi fiscali richiede una nuova verifica; la
 * modifica dei dati bancari invalida le verifiche precedenti.
 */
export async function updateMyPartnerDetails(
  input: PartnerDetailsInput,
): Promise<PartnerActionResult> {
  const email = await currentUserEmail();
  if (!email) return { ok: false, error: 'Autenticazione richiesta.' };
  if (!isDatabaseConfigured()) return { ok: false, error: 'Database non configurato.' };

  try {
    const profile = await prisma.partnerProfile.findUnique({ where: { userEmail: email } });
    if (!profile) return { ok: false, error: 'Nessun profilo Partner associato.' };
    if (profile.status === 'BANNATO' || profile.status === 'RIFIUTATO') {
      return { ok: false, error: 'Il profilo non consente modifiche in questo stato.' };
    }

    // Nome e cognome: modificabili. Un campo vuoto conserva il valore registrato.
    const firstNameProvided =
      typeof input.firstName === 'string' && input.firstName.trim().length > 0;
    const lastNameProvided = typeof input.lastName === 'string' && input.lastName.trim().length > 0;
    const nextFirstNameRaw = firstNameProvided ? normalizePersonName(input.firstName) : profile.firstName;
    const nextLastNameRaw = lastNameProvided ? normalizePersonName(input.lastName) : profile.lastName;
    if (firstNameProvided && !nextFirstNameRaw) return { ok: false, error: 'Il nome non è valido.' };
    if (lastNameProvided && !nextLastNameRaw) return { ok: false, error: 'Il cognome non è valido.' };
    const nextFirstName = nextFirstNameRaw ?? profile.firstName;
    const nextLastName = nextLastNameRaw ?? profile.lastName;
    const identityChanged =
      nextFirstName !== profile.firstName || nextLastName !== profile.lastName;

    // Identificativi fiscali: un campo vuoto conserva il valore già registrato.
    const fiscalInputProvided =
      typeof input.fiscalCode === 'string' && input.fiscalCode.trim().length > 0;
    const nextFiscalCode = fiscalInputProvided
      ? normalizeFiscalCode(input.fiscalCode)
      : profile.fiscalCode;
    if (fiscalInputProvided && !nextFiscalCode) {
      return { ok: false, error: 'Il codice fiscale inserito non è valido.' };
    }
    const nextFiscalCanonical = canonicalFiscalCode(nextFiscalCode);

    const vatInputProvided =
      typeof input.vatNumber === 'string' && input.vatNumber.trim().length > 0;
    const nextVatNumber = vatInputProvided
      ? normalizeVatNumber(input.vatNumber, profile.fiscalResidenceCountry)
      : profile.vatNumber;
    if (vatInputProvided && !nextVatNumber) {
      return { ok: false, error: 'La partita IVA inserita non è valida.' };
    }

    const fiscalChanged =
      nextFiscalCode !== profile.fiscalCode || nextVatNumber !== profile.vatNumber;

    // IBAN: campo vuoto conserva il valore già registrato.
    const ibanProvided = typeof input.iban === 'string' && input.iban.trim().length > 0;
    const nextIban = ibanProvided ? normalizeIban(input.iban) : profile.iban;
    if (ibanProvided && !nextIban) {
      return { ok: false, error: "L'IBAN inserito non è valido." };
    }
    const bankChanged = nextIban !== profile.iban;

    const now = new Date();
    const outcome = await prisma.$transaction(async (tx): Promise<'ok' | 'banned-conflict' | 'state-changed'> => {
      await lockPartnerTx(tx, profile.id);

      // Rilettura dello stato aggiornato SOTTO lock: una decisione
      // amministrativa concorrente (esclusione/rifiuto) non deve essere
      // sovrascritta da una modifica anagrafica o fiscale.
      const fresh = await tx.partnerProfile.findUnique({
        where: { id: profile.id },
        select: { status: true },
      });
      if (!fresh || fresh.status === 'BANNATO' || fresh.status === 'RIFIUTATO') {
        return 'state-changed';
      }

      // Anti-elusione: la modifica degli identificativi fiscali non deve
      // consentire di assumere l'identità di un profilo escluso (BANNATO),
      // anche in varianti di omocodia (chiave canonica).
      if (fiscalChanged) {
        const bannedMatch = await findBannedIdentifierTx(tx, {
          selfId: profile.id,
          fiscalCodeNormalized: nextFiscalCanonical,
          vatNumberNormalized: nextVatNumber ?? null,
        });
        if (bannedMatch) return 'banned-conflict';
      }

      await tx.partnerProfile.update({
        where: { id: profile.id },
        data: {
          firstName: identityChanged ? nextFirstName : undefined,
          lastName: identityChanged ? nextLastName : undefined,
          // Il beneficiario del bonifico coincide sempre con il titolare:
          // viene riscritto ogni volta che cambia l'identità effettiva.
          accountHolderName: identityChanged
            ? partnerBeneficiaryName(nextFirstName, nextLastName)
            : undefined,
          address: input.address !== undefined ? normalizeOptionalText(input.address) : undefined,
          streetNumber:
            input.streetNumber !== undefined
              ? normalizeOptionalText(input.streetNumber, 32)
              : undefined,
          city: input.city !== undefined ? normalizeOptionalText(input.city, 120) : undefined,
          province:
            input.province !== undefined ? normalizeOptionalText(input.province, 120) : undefined,
          postalCode:
            input.postalCode !== undefined ? normalizeOptionalText(input.postalCode, 16) : undefined,
          country: input.country !== undefined ? normalizeOptionalText(input.country, 120) : undefined,
          fiscalCode: fiscalInputProvided ? nextFiscalCode ?? null : undefined,
          fiscalCodeNormalized: fiscalInputProvided ? nextFiscalCanonical : undefined,
          vatNumber: vatInputProvided ? nextVatNumber ?? null : undefined,
          vatNumberNormalized: vatInputProvided ? nextVatNumber ?? null : undefined,
          iban: ibanProvided ? nextIban ?? null : undefined,
          bankDetailsUpdatedAt: bankChanged ? now : undefined,
          // La modifica dell'identità effettiva o degli identificativi fiscali
          // invalida la verifica amministrativa: nuove attribuzioni e
          // liquidazioni restano bloccate fino a una nuova verifica.
          fiscalVerifiedAt: identityChanged || fiscalChanged ? null : undefined,
        },
      });
      if (identityChanged || fiscalChanged) {
        await tx.partnerDecision.create({
          data: {
            partnerId: profile.id,
            action: 'IDENTITY_RECHECK',
            previousStatus: fresh.status,
            newStatus: fresh.status,
            reason: identityChanged
              ? 'Modifica dell\u2019identità effettiva: nuova verifica richiesta.'
              : 'Modifica degli identificativi fiscali: nuova verifica richiesta.',
            adminEmail: email,
          },
        });
      }
      // Una modifica dell'identità, dei dati fiscali o bancari invalida le
      // verifiche delle richieste di liquidazione ancora aperte.
      if (identityChanged || fiscalChanged || bankChanged) {
        await tx.partnerPayout.updateMany({
          where: { partnerId: profile.id, status: { in: ['REQUESTED', 'PROCESSING'] } },
          data: { verificationRequired: true },
        });
      }
      return 'ok';
    });

    if (outcome === 'banned-conflict') {
      return {
        ok: false,
        error:
          'Non è possibile procedere: gli identificativi fiscali indicati risultano associati a un profilo escluso dal programma.',
      };
    }
    if (outcome === 'state-changed') {
      return {
        ok: false,
        error: 'Il profilo è cambiato nel frattempo. Ricarica la pagina e riprova.',
      };
    }

    revalidatePath('/area-membri/partner');
    revalidatePath('/admin/partner');
    return { ok: true, message: 'Dati aggiornati.' };
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(err, 'Errore durante l\u2019aggiornamento dei dati.'),
    };
  }
}
