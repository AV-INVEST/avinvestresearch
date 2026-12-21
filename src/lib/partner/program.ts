'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/admin/course-admin';
import {
  PARTNER_PROGRAM_DEFAULT_STATUS,
  PARTNER_PROGRAM_STATUS_ORDER,
  isPartnerSignupEnabled,
  safePartnerErrorMessage,
  type PartnerProgramActionResult,
  type PartnerProgramAdminState,
  type PartnerProgramStatus,
} from '@/lib/partner/program-shared';

/** Id fisso della riga di configurazione (tabella a riga singola). */
const PARTNER_PROGRAM_SINGLETON_ID = 'singleton';

/**
 * Legge lo stato corrente del Programma Partner.
 * Se la tabella non è ancora presente (migrazione non applicata), il database
 * non è configurato o la riga non esiste, restituisce IN_ARRIVO.
 */
export async function getPartnerProgramStatus(): Promise<PartnerProgramStatus> {
  if (!isDatabaseConfigured()) return PARTNER_PROGRAM_DEFAULT_STATUS;
  try {
    const row = await prisma.partnerProgramSetting.findUnique({
      where: { id: PARTNER_PROGRAM_SINGLETON_ID },
      select: { status: true },
    });
    return row?.status ?? PARTNER_PROGRAM_DEFAULT_STATUS;
  } catch {
    return PARTNER_PROGRAM_DEFAULT_STATUS;
  }
}

/** Stato completo per il pannello admin (con autore e data ultima modifica). */
export async function getPartnerProgramAdminState(): Promise<PartnerProgramAdminState> {
  const fallback: PartnerProgramAdminState = {
    status: PARTNER_PROGRAM_DEFAULT_STATUS,
    updatedBy: null,
    updatedAtIso: null,
    signupReleased: false,
    signupReleasedBy: null,
    signupReleasedAtIso: null,
  };
  if (!isDatabaseConfigured()) return fallback;
  try {
    const row = await prisma.partnerProgramSetting.findUnique({
      where: { id: PARTNER_PROGRAM_SINGLETON_ID },
      select: {
        status: true,
        updatedBy: true,
        updatedAt: true,
        signupReleased: true,
        signupReleasedBy: true,
        signupReleasedAt: true,
      },
    });
    if (!row) return fallback;
    return {
      status: row.status,
      updatedBy: row.updatedBy,
      updatedAtIso: row.updatedAt.toISOString(),
      signupReleased: row.signupReleased,
      signupReleasedBy: row.signupReleasedBy,
      signupReleasedAtIso: row.signupReleasedAt ? row.signupReleasedAt.toISOString() : null,
    };
  } catch {
    return fallback;
  }
}

/**
 * Indica se le iscrizioni/attribuzioni sono realmente aperte lato server.
 * Richiede stato ATTIVO **e** autorizzazione di rilascio esplicita. Fail-closed:
 * in assenza di configurazione o in caso di errore restituisce false.
 */
export async function isPartnerSignupOpen(): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  try {
    const row = await prisma.partnerProgramSetting.findUnique({
      where: { id: PARTNER_PROGRAM_SINGLETON_ID },
      select: { status: true, signupReleased: true },
    });
    return isPartnerSignupEnabled(
      row?.status ?? PARTNER_PROGRAM_DEFAULT_STATUS,
      row?.signupReleased ?? false,
    );
  } catch {
    return false;
  }
}

/**
 * Aggiorna lo stato del Programma Partner dal pannello admin.
 * Non attiva alcuna iscrizione o commissione: l'apertura effettiva richiede
 * anche l'autorizzazione esplicita di rilascio (`setPartnerSignupReleaseAdmin`).
 */
export async function setPartnerProgramStatusAdmin(
  status: PartnerProgramStatus,
): Promise<PartnerProgramActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };

  if (!PARTNER_PROGRAM_STATUS_ORDER.includes(status)) {
    return { ok: false, error: 'Stato non valido.' };
  }

  const session = await auth().catch(() => null);
  const updatedBy = session?.user?.email ?? null;

  try {
    await prisma.partnerProgramSetting.upsert({
      where: { id: PARTNER_PROGRAM_SINGLETON_ID },
      create: { id: PARTNER_PROGRAM_SINGLETON_ID, status, updatedBy },
      update: { status, updatedBy },
      select: { id: true },
    });
    revalidatePath('/admin/partner');
    revalidatePath('/partner');
    return { ok: true, message: 'Stato del Programma Partner aggiornato.', status };
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(
        err,
        'Errore durante l\u2019aggiornamento dello stato del programma.',
      ),
    };
  }
}

/**
 * Registra o revoca l'autorizzazione esplicita di rilascio definitivo del
 * Programma Partner. Azione riservata all'amministratore.
 *
 * L'abilitazione richiede che lo stato sia già ATTIVO (doppia azione deliberata)
 * e viene tracciata con autore e data. La revoca è sempre consentita e azzera
 * l'autorizzazione. Il gate resta fail-closed: senza questa autorizzazione
 * nessuna iscrizione o attribuzione diventa operativa.
 */
export async function setPartnerSignupReleaseAdmin(
  enable: boolean,
): Promise<PartnerProgramActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, error: guard.error };

  const session = await auth().catch(() => null);
  const actor = session?.user?.email ?? null;

  try {
    const current = await prisma.partnerProgramSetting.findUnique({
      where: { id: PARTNER_PROGRAM_SINGLETON_ID },
      select: { status: true },
    });

    if (enable && current?.status !== 'ATTIVO') {
      return {
        ok: false,
        error: 'Imposta prima lo stato del programma su "Attivo", poi autorizza il rilascio.',
      };
    }

    await prisma.partnerProgramSetting.upsert({
      where: { id: PARTNER_PROGRAM_SINGLETON_ID },
      create: {
        id: PARTNER_PROGRAM_SINGLETON_ID,
        status: 'IN_ARRIVO',
        signupReleased: enable,
        signupReleasedBy: enable ? actor : null,
        signupReleasedAt: enable ? new Date() : null,
      },
      update: {
        signupReleased: enable,
        signupReleasedBy: enable ? actor : null,
        signupReleasedAt: enable ? new Date() : null,
      },
      select: { id: true },
    });
    revalidatePath('/admin/partner');
    revalidatePath('/partner');
    return {
      ok: true,
      message: enable
        ? 'Rilascio definitivo autorizzato.'
        : 'Autorizzazione di rilascio revocata: iscrizioni e attribuzioni bloccate.',
      signupReleased: enable,
    };
  } catch (err) {
    return {
      ok: false,
      error: safePartnerErrorMessage(
        err,
        'Errore durante l\u2019aggiornamento dell\u2019autorizzazione di rilascio.',
      ),
    };
  }
}
