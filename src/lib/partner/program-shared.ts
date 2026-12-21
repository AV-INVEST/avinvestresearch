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
    'Le nuove adesioni non sono ancora aperte. La pagina pubblica e il Regolamento restano consultabili.',
  ATTIVO: 'Il Programma Partner è attivo.',
  SOSPESO:
    'Nuove adesioni e attribuzioni disabilitate. Storico e saldi preesistenti preservati: nessuna cancellazione automatica.',
};

/** Etichetta pubblica quando le iscrizioni sono effettivamente aperte. */
export const PARTNER_SIGNUP_OPEN_LABEL = 'Iscrizioni aperte';
export const PARTNER_SIGNUP_OPEN_DESCRIPTION =
  'Puoi richiedere l\u2019adesione al Programma Partner: la domanda verrà verificata manualmente.';

/**
 * Paesi di residenza fiscale realmente supportati dal programma. Attualmente è
 * ammessa la sola Italia: nessun partner estero viene abilitato.
 */
export const PARTNER_SUPPORTED_COUNTRIES: readonly { code: string; label: string }[] = [
  { code: 'IT', label: 'Italia' },
] as const;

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
 * Chiave del riferimento referral persistito first-party (solo con consenso):
 * `{ code, ts }`. Nessun servizio esterno, nessun fingerprinting.
 */
export const PARTNER_REFERRAL_COOKIE_KEY = 'av-partner-ref';

/** Versione delle condizioni di liquidazione accettate dal partner. */
export const PARTNER_PAYOUT_CONDITIONS_VERSION = '2026-12-22';

/**
 * Gate di apertura del Programma Partner.
 *
 * L'iscrizione e l'attribuzione sono consentite lato server SOLO quando lo
 * stato è ATTIVO **e** l'amministratore ha registrato l'autorizzazione esplicita
 * al rilascio definitivo (`signupReleased = true`, persistita e tracciata in
 * `PartnerProgramSetting`). Il default resta `false`: il gate è fail-closed e
 * non è attivabile tramite variabili d'ambiente o chiamate client.
 */
export function isPartnerSignupEnabled(
  status: PartnerProgramStatus,
  signupReleased: boolean,
): boolean {
  return status === 'ATTIVO' && signupReleased === true;
}

/** Condizioni di rilascio da verificare PRIMA dell'autorizzazione definitiva. */
export const PARTNER_RELEASE_CONDITIONS: readonly string[] = [
  'Verifica tecnica superata: typecheck, build e test unitari del motore economico.',
  'Verifiche fiscali concluse sulla base commissionabile (IVA) e sugli adempimenti.',
  'Verifiche legali concluse su Regolamento Partner, Privacy e Cookie Policy.',
  'Conferma che NON sono state eseguite transazioni simulate su Stripe Live o su Neon di produzione.',
] as const;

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

/**
 * Beneficiario del bonifico derivato dall'identità verificata: deve coincidere
 * con la persona fisica titolare del profilo. Non è modificabile dal client.
 */
export function partnerBeneficiaryName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

/**
 * Restituisce un messaggio d'errore non rivelatore di dettagli tecnici interni
 * (es. errori Prisma/DB, nomi di colonne, vincoli). In presenza di messaggi
 * tecnici viene restituito il messaggio generico di fallback.
 */
export function safePartnerErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    const technical =
      /\bprisma\b|P\d{4}|constraint|unique|foreign key|\bSQL\b|\bcolumn\b|\brelation\b|invalid `|\bstack\b/i;
    if (!technical.test(err.message) && err.message.length <= 200) return err.message;
  }
  return fallback;
}

export interface PartnerProgramActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  status?: PartnerProgramStatus;
  signupReleased?: boolean;
}

/** Stato completo del Programma Partner mostrato nel pannello admin. */
export interface PartnerProgramAdminState {
  status: PartnerProgramStatus;
  updatedBy: string | null;
  updatedAtIso: string | null;
  signupReleased: boolean;
  signupReleasedBy: string | null;
  signupReleasedAtIso: string | null;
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
  /** Motivazione dell'ultima decisione di stato (rifiuto/sospensione/esclusione). */
  statusReason: string | null;
  /** Azione della decisione che ha motivato lo stato corrente. */
  statusReasonAction: string | null;
  /** Data della decisione che ha motivato lo stato corrente. */
  statusReasonAtIso: string | null;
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
  /** Volume di vendite valide al netto delle rettifiche (centesimi). */
  validSalesVolumeCents: number;
  points: number;
  /** Saldo disponibile liquidabile (al netto degli importi già riservati). */
  availableCommissionCents: number;
  /** Importo riservato in attesa di bonifico. */
  pendingCommissionCents: number;
  /** Totale effettivamente liquidato. */
  paidCommissionCents: number;
  /** Rettifiche/debiti residui (negativo = debito da compensare). */
  reversedCommissionCents: number;
  currency: string;
}

/**
 * Identità Partner minimale per le CTA pubbliche: sessione + stato profilo,
 * senza esporre dati personali né contabili. Usata dalla pagina `/partner`
 * per scegliere l'invito corretto senza query duplicate.
 */
export interface PartnerPublicIdentity {
  authenticated: boolean;
  hasProfile: boolean;
  status: PartnerStatus | null;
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
  /** Indica se è possibile richiedere ora una liquidazione. */
  canRequestPayout: boolean;
  /** Motivo per cui la liquidazione non è disponibile (se bloccata). */
  payoutBlockReason: string | null;
  /** True quando i dati contabili non sono leggibili (database non disponibile). */
  statsUnavailable?: boolean;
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
  'RECHECK_IDENTITY',
] as const;

export type PartnerAdminDecision = (typeof PARTNER_ADMIN_DECISION_ACTIONS)[number];

export const PARTNER_ADMIN_PAYOUT_ACTIONS = ['TAKE', 'VERIFY', 'REJECT', 'MARK_PAID'] as const;

export type PartnerAdminPayoutAction = (typeof PARTNER_ADMIN_PAYOUT_ACTIONS)[number];

export interface PartnerAdminPayoutRow {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerEmail: string;
  amountCents: number;
  currency: string;
  status: 'REQUESTED' | 'PROCESSING' | 'PAID' | 'REJECTED';
  requestedAtIso: string;
  verificationRequired: boolean;
  ibanMasked: string | null;
  accountHolder: string | null;
  reference: string | null;
  bankTransferDateIso: string | null;
  rejectionReason: string | null;
  /** Verifica bancaria amministrativa (data e autore), se eseguita. */
  bankVerifiedAtIso: string | null;
  bankVerifiedBy: string | null;
}

export interface PartnerAdminPayoutListResult {
  ok: boolean;
  error?: string;
  rows: PartnerAdminPayoutRow[];
}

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
  /** Data dell'ultima verifica amministrativa dell'identità fiscale (null se non verificata). */
  fiscalVerifiedAtIso: string | null;
  stats: PartnerDashboardStats;
  decisions: PartnerAdminDecisionRow[];
  commissionHistory: PartnerCommissionHistoryItem[];
  payoutHistory: PartnerPayoutHistoryItem[];
  /** True quando i dati contabili non sono leggibili (database non disponibile). */
  statsUnavailable?: boolean;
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
  firstName?: string | null;
  lastName?: string | null;
  address?: string | null;
  streetNumber?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string | null;
  fiscalCode?: string | null;
  vatNumber?: string | null;
  iban?: string | null;
}
