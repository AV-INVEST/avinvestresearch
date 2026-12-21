'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/admin/course-admin';
import {
  PARTNER_PROGRAM_DEFAULT_STATUS,
  PARTNER_PROGRAM_STATUS_ORDER,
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
  };
  if (!isDatabaseConfigured()) return fallback;
  try {
    const row = await prisma.partnerProgramSetting.findUnique({
      where: { id: PARTNER_PROGRAM_SINGLETON_ID },
      select: { status: true, updatedBy: true, updatedAt: true },
    });
    if (!row) return fallback;
    return {
      status: row.status,
      updatedBy: row.updatedBy,
      updatedAtIso: row.updatedAt.toISOString(),
    };
  } catch {
    return fallback;
  }
}

/**
 * Aggiorna lo stato del Programma Partner dal pannello admin.
 * Non attiva alcuna iscrizione o commissione: le fasi operative restano
 * bloccate lato server finché il sistema completo non sarà implementato.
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
      error:
        err instanceof Error
          ? err.message
          : 'Errore durante l\u2019aggiornamento dello stato del programma.',
    };
  }
}
