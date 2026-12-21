import type { PartnerProgramStatus, PartnerStatus } from '@prisma/client';

/**
 * Costanti e tipi condivisi del Programma Partner.
 * Modulo "puro" (nessuna direttiva 'use server'): importabile da Server
 * Component, Server Action e Client Component.
 */

export type { PartnerProgramStatus, PartnerStatus };

/** Ordine di visualizzazione degli stati del programma nel pannello admin. */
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
    'Le nuove adesioni restano bloccate lato server. La pagina pubblica e il Regolamento sono visibili.',
  ATTIVO:
    'Adesioni e attribuzioni abilitate, subordinatamente ai controlli di capacità lato server.',
  SOSPESO:
    'Nuove adesioni e attribuzioni disabilitate. Storico e saldi preesistenti preservati: nessuna cancellazione automatica.',
};

/** Valore di default applicato quando la riga di configurazione non esiste. */
export const PARTNER_PROGRAM_DEFAULT_STATUS: PartnerProgramStatus = 'IN_ARRIVO';

// Parametri commerciali definitivi del programma (informativa pubblica).
export const PARTNER_COMMISSION_PERCENT = 10;
/** Soglia MINIMA di payout (non un tetto massimo alle commissioni maturabili). */
export const PARTNER_PAYOUT_THRESHOLD_EUR = 100;
export const PARTNER_PAYOUT_THRESHOLD_CENTS = PARTNER_PAYOUT_THRESHOLD_EUR * 100;
/** Punti esclusivamente informativi: 1 punto ogni 10 € di vendite valide. */
export const PARTNER_POINTS_EUR_PER_POINT = 10;

/** Versione corrente del Regolamento Partner accettata all'adesione. */
export const PARTNER_REGOLAMENTO_VERSION = '2026-12-22';

/**
 * Gate di capacità del sistema di iscrizione/attribuzione.
 *
 * Resta `false` finché le fasi successive (attribuzione vendite, calcolo
 * commissioni, richiesta payout) non saranno implementate e verificate.
 * Finché è `false`, lato server NON è consentita l'attivazione effettiva di
 * iscrizioni o commissioni, indipendentemente dallo stato del programma.
 */
export const PARTNER_SIGNUP_IMPLEMENTED = false;

/**
 * Indica se le iscrizioni partner sono effettivamente consentite lato server.
 * Richiede contemporaneamente lo stato ATTIVO e il sistema completo implementato.
 */
export function isPartnerSignupEnabled(status: PartnerProgramStatus): boolean {
  return status === 'ATTIVO' && PARTNER_SIGNUP_IMPLEMENTED;
}

/** Stati individuali del partner (profilo). */
export const PARTNER_STATUS_ORDER: PartnerStatus[] = [
  'PENDING',
  'ATTIVO',
  'RIFIUTATO',
  'SOSPESO',
  'BANNATO',
];

export const PARTNER_STATUS_LABELS: Record<PartnerStatus, string> = {
  PENDING: 'In attesa di approvazione',
  ATTIVO: 'Attivo',
  RIFIUTATO: 'Rifiutato',
  SOSPESO: 'Sospeso',
  BANNATO: 'Escluso',
};

/** Punti informativi cumulativi derivati dalle vendite valide (1 punto / 10 €). */
export function partnerPointsFromVolumeCents(volumeCents: number): number {
  if (!Number.isFinite(volumeCents) || volumeCents <= 0) return 0;
  const perPoint = PARTNER_POINTS_EUR_PER_POINT * 100;
  return Math.floor(volumeCents / perPoint);
}

/** Formatta un importo in centesimi interi come valuta (default EUR). */
export function formatEuroCents(cents: number, currency = 'EUR'): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  try {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: currency || 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe / 100);
  } catch {
    return `${(safe / 100).toFixed(2)} ${currency || 'EUR'}`;
  }
}

/** Maschera un identificativo sensibile mostrando solo le ultime cifre/caratteri. */
export function maskSecret(value: string | null | undefined, visible = 4): string | null {
  if (!value) return null;
  const clean = value.replace(/\s+/g, '');
  if (clean.length <= visible) return '•'.repeat(clean.length);
  return '•'.repeat(Math.max(clean.length - visible, 0)) + clean.slice(-visible);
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

// ---------------------------------------------------------------------------
// Viste Area Partner (dati personali e statistiche dell'utente autenticato)
// ---------------------------------------------------------------------------

export interface PartnerActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export interface PartnerSelfView {
  id: string;
  status: PartnerStatus;
  firstName: string;
  lastName: string;
  email: string;
  adultConfirmed: boolean;
  fiscalResidenceCountry: string;
  fiscalCodeMasked: string | null;
  vatNumberMasked: string | null;
  address: string | null;
  streetNumber: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
  country: string | null;
  ibanMasked: string | null;
  accountHolderName: string | null;
  hasIban: boolean;
  partnerCode: string | null;
  personalLink: string | null;
  regolamentoVersion: string;
  regolamentoAcceptedAtIso: string;
  requestedAtIso: string;
  approvedAtIso: string | null;
  statusUpdatedAtIso: string;
  bankDetailsUpdatedAtIso: string | null;
}

export interface PartnerCommissionHistoryItem {
  id: string;
  dateIso: string;
  description: string;
  amountCents: number;
  state: 'AVAILABLE' | 'PENDING' | 'PAID' | 'REVERSED';
  currency: string;
}

export interface PartnerPayoutHistoryItem {
  id: string;
  dateIso: string;
  amountCents: number;
  status: 'REQUESTED' | 'PROCESSING' | 'PAID' | 'REJECTED';
  currency: string;
}

export interface PartnerDashboardStats {
  validSalesCount: number;
  validSalesVolumeCents: number;
  points: number;
  availableCommissionCents: number;
  pendingCommissionCents: number;
  paidCommissionCents: number;
  currency: string;
}

export interface PartnerDashboardView {
  hasProfile: boolean;
  self: PartnerSelfView | null;
  stats: PartnerDashboardStats;
  commissionHistory: PartnerCommissionHistoryItem[];
  payoutHistory: PartnerPayoutHistoryItem[];
  /** Indica se l'utente può inviare una nuova richiesta di adesione. */
  canApply: boolean;
  /** Stato corrente del Programma Partner (per messaggi dinamici). */
  programStatus: PartnerProgramStatus;
}

// ---------------------------------------------------------------------------
// Viste Admin (dati consultabili solo dall'amministratore)
// ---------------------------------------------------------------------------

export const PARTNER_ADMIN_DECISION_ACTIONS = [
  'APPROVE',
  'REJECT',
  'SUSPEND',
  'REACTIVATE',
  'BAN',
] as const;

export type PartnerAdminDecision = (typeof PARTNER_ADMIN_DECISION_ACTIONS)[number];

export interface PartnerAdminCounters {
  PENDING: number;
  ATTIVO: number;
  RIFIUTATO: number;
  SOSPESO: number;
  BANNATO: number;
}

export interface PartnerAdminListRow {
  id: string;
  userEmail: string;
  firstName: string;
  lastName: string;
  email: string;
  partnerCode: string | null;
  status: PartnerStatus;
  fiscalResidenceCountry: string;
  hasFiscalCode: boolean;
  hasVatNumber: boolean;
  hasIban: boolean;
  requestedAtIso: string;
  approvedAtIso: string | null;
}

export interface PartnerAdminDecisionRow {
  id: string;
  action: string;
  previousStatus: PartnerStatus | null;
  newStatus: PartnerStatus;
  reason: string | null;
  adminEmail: string;
  createdAtIso: string;
}

export interface PartnerAdminDetail extends PartnerAdminListRow {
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
  regolamentoVersion: string;
  regolamentoAcceptedAtIso: string;
  statusUpdatedAtIso: string;
  stats: PartnerDashboardStats;
  decisions: PartnerAdminDecisionRow[];
  commissionHistory: PartnerCommissionHistoryItem[];
  payoutHistory: PartnerPayoutHistoryItem[];
}

export interface PartnerAdminListResult {
  ok: boolean;
  error?: string;
  rows: PartnerAdminListRow[];
  counters: PartnerAdminCounters;
}

// ---------------------------------------------------------------------------
// Input delle Server Action (oggetti serializzabili)
// ---------------------------------------------------------------------------

export interface PartnerApplicationInput {
  firstName: string;
  lastName: string;
  adultConfirmed: boolean;
  fiscalResidenceCountry: string;
  fiscalCode?: string | null;
  vatNumber?: string | null;
  regolamentoVersion: string;
  address?: string | null;
  streetNumber?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string | null;
}

export interface PartnerDetailsInput {
  address?: string | null;
  streetNumber?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string | null;
  fiscalCode?: string | null;
  vatNumber?: string | null;
  iban?: string | null;
  accountHolderName?: string | null;
}
