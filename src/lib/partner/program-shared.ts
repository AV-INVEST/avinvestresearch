import type { PartnerProgramStatus } from '@prisma/client';

/**
 * Costanti e tipi condivisi del Programma Partner.
 * Modulo "puro" (nessuna direttiva 'use server'): importabile da Server
 * Component, Server Action e Client Component.
 */

export type { PartnerProgramStatus };

/** Ordine di visualizzazione degli stati nel pannello admin. */
export const PARTNER_PROGRAM_STATUS_ORDER: PartnerProgramStatus[] = [
  'IN_ARRIVO',
  'ATTIVO',
  'SOSPESO',
];

export const PARTNER_PROGRAM_STATUS_LABELS: Record<PartnerProgramStatus, string> = {
  IN_ARRIVO: 'In arrivo',
  ATTIVO: 'Attivo',
  SOSPESO: 'Sospeso',
};

export const PARTNER_PROGRAM_STATUS_DESCRIPTIONS: Record<PartnerProgramStatus, string> = {
  IN_ARRIVO:
    'Pagina pubblica visibile, iscrizioni disabilitate. Stato iniziale del programma.',
  ATTIVO:
    'Adesioni e attribuzioni abilitate quando il sistema completo sarà pronto. In FASE 1 le iscrizioni restano comunque bloccate lato server.',
  SOSPESO:
    'Nuove adesioni e attribuzioni disabilitate. Storico e gestione dei payout preesistenti preservati: nessuna cancellazione automatica dei saldi.',
};

/** Valore di default applicato quando la riga di configurazione non esiste. */
export const PARTNER_PROGRAM_DEFAULT_STATUS: PartnerProgramStatus = 'IN_ARRIVO';

// Parametri commerciali del programma (informativa pubblica, FASE 1).
export const PARTNER_COMMISSION_PERCENT = 10;
export const PARTNER_PAYOUT_THRESHOLD_EUR = 100;

/**
 * Gate di capacità del sistema di iscrizione/attribuzione.
 *
 * Resta `false` finché le fasi successive (iscrizione partner, link personale,
 * attribuzione vendite, calcolo commissioni, richiesta payout) non saranno
 * implementate e verificate. Finché è `false`, lato server NON è consentita
 * l'attivazione effettiva di iscrizioni o commissioni, indipendentemente
 * dallo stato memorizzato nel database.
 */
export const PARTNER_SIGNUP_IMPLEMENTED = false;

/**
 * Indica se le iscrizioni partner sono effettivamente consentite lato server.
 * Richiede contemporaneamente lo stato ATTIVO e il sistema completo implementato.
 */
export function isPartnerSignupEnabled(status: PartnerProgramStatus): boolean {
  return status === 'ATTIVO' && PARTNER_SIGNUP_IMPLEMENTED;
}

export interface PartnerProgramActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  status?: PartnerProgramStatus;
}

/** Stato completo del Programma Partner mostrato nel pannello admin. */
export interface PartnerProgramAdminState {
  status: PartnerProgramStatus;
  updatedBy: string | null;
  updatedAtIso: string | null;
}
