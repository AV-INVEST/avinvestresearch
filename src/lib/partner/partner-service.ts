'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { siteConfig } from '@/config/siteConfig';
import { getPartnerProgramStatus } from '@/lib/partner/program';
import {
  PARTNER_REGOLAMENTO_VERSION,
  isPartnerSignupEnabled,
  maskSecret,
  type PartnerActionResult,
  type PartnerApplicationInput,
  type PartnerDetailsInput,
  type PartnerDashboardView,
  type PartnerSelfView,
} from '@/lib/partner/program-shared';
import {
  normalizeCountryCode,
  normalizeFiscalCode,
  normalizeIban,
  normalizeOptionalText,
  normalizePersonName,
  normalizeVatNumber,
} from '@/lib/partner/validation';
import { EMPTY_PARTNER_STATS, loadPartnerStatsBundle } from '@/lib/partner/stats';

async function currentUserEmail(): Promise<string | null> {
  const session = await auth().catch(() => null);
  return normalizeEmail(session?.user?.email);
}

function toSelfView(profile: {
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
}): PartnerSelfView {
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
  };
}

/** Vista completa dell'Area Partner per l'utente autenticato. */
export async function getMyPartnerView(): Promise<PartnerDashboardView> {
  const programStatus = await getPartnerProgramStatus();
  const canApply = isPartnerSignupEnabled(programStatus);
  const empty: PartnerDashboardView = {
    hasProfile: false,
    self: null,
    stats: EMPTY_PARTNER_STATS,
    commissionHistory: [],
    payoutHistory: [],
    canApply,
    programStatus,
  };

  const email = await currentUserEmail();
  if (!email || !isDatabaseConfigured()) return empty;

  try {
    const profile = await prisma.partnerProfile.findUnique({ where: { userEmail: email } });
    if (!profile) return empty;
    const { stats, commissionHistory, payoutHistory } = await loadPartnerStatsBundle(profile.id);
    return {
      hasProfile: true,
      self: toSelfView(profile),
      stats,
      commissionHistory,
      payoutHistory,
      canApply: canApply && profile.status === 'RIFIUTATO',
      programStatus,
    };
  } catch {
    return empty;
  }
}

/** Invia una richiesta di adesione (stato PENDING, in attesa di approvazione). */
export async function submitPartnerApplication(
  input: PartnerApplicationInput,
): Promise<PartnerActionResult> {
  const email = await currentUserEmail();
  if (!email) return { ok: false, error: 'Autenticazione richiesta.' };
  if (!isDatabaseConfigured()) return { ok: false, error: 'Database non configurato.' };

  const programStatus = await getPartnerProgramStatus();
  if (!isPartnerSignupEnabled(programStatus)) {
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
    return { ok: false, error: 'Indica il Paese di residenza fiscale (codice di 2 lettere).' };
  }

  const fiscalCode = normalizeFiscalCode(input.fiscalCode);
  if (residence === 'IT' && !fiscalCode) {
    return {
      ok: false,
      error: 'Il codice fiscale è obbligatorio per i residenti fiscali in Italia.',
    };
  }
  if (input.fiscalCode && !fiscalCode) {
    return { ok: false, error: 'Codice fiscale non valido.' };
  }

  const vatNumber = normalizeVatNumber(input.vatNumber, residence);
  if (input.vatNumber && !vatNumber) {
    return { ok: false, error: 'Partita IVA non valida.' };
  }

  try {
    const existing = await prisma.partnerProfile.findUnique({
      where: { userEmail: email },
      select: { id: true, status: true },
    });
    if (existing && existing.status !== 'RIFIUTATO') {
      return { ok: false, error: 'Esiste già una richiesta o un profilo Partner attivo.' };
    }

    const now = new Date();
    const data = {
      status: 'PENDING' as const,
      firstName,
      lastName,
      email,
      adultConfirmed: true,
      fiscalResidenceCountry: residence,
      fiscalCode: fiscalCode ?? null,
      fiscalCodeNormalized: fiscalCode ?? null,
      vatNumber: vatNumber ?? null,
      vatNumberNormalized: vatNumber ?? null,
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
    };

    await prisma.$transaction(async (tx) => {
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
    });

    revalidatePath('/area-membri/partner');
    return { ok: true, message: 'Richiesta inviata. Sarà verificata manualmente dall\u2019amministratore.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Errore durante l\u2019invio della richiesta.',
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

    const fiscalInputProvided = input.fiscalCode !== undefined;
    const vatInputProvided = input.vatNumber !== undefined;

    const nextFiscalCode = fiscalInputProvided
      ? normalizeFiscalCode(input.fiscalCode)
      : profile.fiscalCode;
    if (profile.fiscalResidenceCountry === 'IT' && fiscalInputProvided && !nextFiscalCode) {
      return {
        ok: false,
        error: 'Il codice fiscale è obbligatorio e deve essere valido per i residenti in Italia.',
      };
    }
    if (fiscalInputProvided && input.fiscalCode && !nextFiscalCode) {
      return { ok: false, error: 'Codice fiscale non valido.' };
    }

    const nextVatNumber = vatInputProvided
      ? normalizeVatNumber(input.vatNumber, profile.fiscalResidenceCountry)
      : profile.vatNumber;
    if (vatInputProvided && input.vatNumber && !nextVatNumber) {
      return { ok: false, error: 'Partita IVA non valida.' };
    }

    const fiscalChanged =
      (fiscalInputProvided && (nextFiscalCode ?? null) !== profile.fiscalCode) ||
      (vatInputProvided && (nextVatNumber ?? null) !== profile.vatNumber);

    const nextIban = input.iban !== undefined ? normalizeIban(input.iban) : profile.iban;
    if (input.iban !== undefined && input.iban && !nextIban) {
      return { ok: false, error: 'IBAN non valido.' };
    }

    const bankChanged =
      (input.iban !== undefined && (nextIban ?? null) !== profile.iban) ||
      (input.accountHolderName !== undefined &&
        normalizeOptionalText(input.accountHolderName) !== profile.accountHolderName);

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.partnerProfile.update({
        where: { id: profile.id },
        data: {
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
          fiscalCodeNormalized: fiscalInputProvided ? nextFiscalCode ?? null : undefined,
          vatNumber: vatInputProvided ? nextVatNumber ?? null : undefined,
          vatNumberNormalized: vatInputProvided ? nextVatNumber ?? null : undefined,
          iban: input.iban !== undefined ? nextIban ?? null : undefined,
          accountHolderName:
            input.accountHolderName !== undefined
              ? normalizeOptionalText(input.accountHolderName)
              : undefined,
          bankDetailsUpdatedAt: bankChanged ? now : undefined,
          fiscalVerifiedAt: fiscalChanged ? null : undefined,
        },
      });
      if (fiscalChanged) {
        await tx.partnerDecision.create({
          data: {
            partnerId: profile.id,
            action: 'IDENTITY_RECHECK',
            previousStatus: profile.status,
            newStatus: profile.status,
            reason: 'Modifica degli identificativi fiscali: nuova verifica richiesta.',
            adminEmail: email,
          },
        });
      }
    });

    revalidatePath('/area-membri/partner');
    return { ok: true, message: 'Dati aggiornati.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Errore durante l\u2019aggiornamento dei dati.',
    };
  }
}
