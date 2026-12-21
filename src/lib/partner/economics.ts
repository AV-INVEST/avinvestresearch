/**
 * Motore economico del Programma Partner (FASE 3).
 * Modulo "puro" (nessuna direttiva 'use server'): nessun accesso a database,
 * nessun servizio esterno, nessuna dipendenza. Deterministico e testabile.
 *
 * Tutti gli importi sono in centesimi interi: nessun calcolo con floating point.
 */
import {
  PARTNER_COMMISSION_PERCENT,
  partnerPointsFromVolumeCents,
} from '@/lib/partner/program-shared';

/** Aliquota di commissione in basis points (1000 bps = 10%). */
export const PARTNER_COMMISSION_RATE_BPS = PARTNER_COMMISSION_PERCENT * 100;

/** Durata dell'attribuzione referral: 30 giorni dall'ultimo click valido. */
export const PARTNER_REFERRAL_WINDOW_DAYS = 30;
export const PARTNER_REFERRAL_WINDOW_MS = PARTNER_REFERRAL_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/** Prodotti una-tantum idonei alla commissione (identificativi reali del catalogo). */
export const PARTNER_ELIGIBLE_ONE_TIME_SLUGS = [
  'market-lens',
  'foundations',
  'trading-lab',
] as const;

/** Abbonamenti idonei: commissione riconosciuta solo sul PRIMO pagamento. */
export const PARTNER_ELIGIBLE_SUBSCRIPTION_SLUGS = ['research-club'] as const;

export type PartnerEligibleOneTimeSlug = (typeof PARTNER_ELIGIBLE_ONE_TIME_SLUGS)[number];
export type PartnerEligibleSubscriptionSlug = (typeof PARTNER_ELIGIBLE_SUBSCRIPTION_SLUGS)[number];

export function isEligibleOneTimeProduct(slug: string | null | undefined): boolean {
  return typeof slug === 'string' && (PARTNER_ELIGIBLE_ONE_TIME_SLUGS as readonly string[]).includes(slug);
}

export function isEligibleSubscriptionProduct(slug: string | null | undefined): boolean {
  return (
    typeof slug === 'string' &&
    (PARTNER_ELIGIBLE_SUBSCRIPTION_SLUGS as readonly string[]).includes(slug)
  );
}

/**
 * Criterio UNICO di arrotondamento deterministico al centesimo, condiviso da
 * accrediti e rettifiche: half-up, aritmetica intera (nessun floating point).
 * Esempio: base 12.500 cent (125 €) * 1000 bps -> 1.250 cent (12,50 €).
 */
export function applyRateBps(baseCents: number, bps: number): number {
  if (!Number.isInteger(baseCents) || !Number.isInteger(bps)) return 0;
  if (baseCents <= 0 || bps <= 0) return 0;
  return Math.floor((baseCents * bps + 5000) / 10000);
}

/** Commissione (centesimi) per una data base commissionabile. */
export function commissionForBaseCents(baseCents: number): number {
  return applyRateBps(baseCents, PARTNER_COMMISSION_RATE_BPS);
}

/** Valuta unica supportata dal programma (nessuna contabilità multivaluta). */
export const PARTNER_SUPPORTED_CURRENCY = 'EUR';

/** Indica se la valuta è gestita dal programma (solo EUR). */
export function isSupportedCurrency(currency: string | null | undefined): boolean {
  return typeof currency === 'string' && currency.trim().toUpperCase() === PARTNER_SUPPORTED_CURRENCY;
}

/**
 * Base commissionabile: importo effettivamente pagato per un prodotto idoneo,
 * al netto dell'IVA realmente addebitata nella transazione (`taxCents`, dato
 * verificabile fornito da Stripe). Non vengono inventate aliquote: se il dato
 * fiscale non è disponibile (`taxCents` assente/0) la base resta l'importo
 * pagato. Gli sconti sono già inclusi nell'importo Stripe e NON vengono
 * sottratti due volte; le commissioni Stripe non vengono sottratte dalla base.
 * Nessun importo produce una base negativa.
 */
export function commissionableBaseCents(amountPaidCents: number, taxCents = 0): number {
  if (!Number.isInteger(amountPaidCents) || amountPaidCents <= 0) return 0;
  const tax = Number.isInteger(taxCents) && taxCents > 0 ? taxCents : 0;
  const net = amountPaidCents - tax;
  return net > 0 ? net : 0;
}

/** Punti informativi cumulativi derivati dal volume valido netto (1 punto / 10 €). */
export function netPointsFromVolumeCents(netVolumeCents: number): number {
  return partnerPointsFromVolumeCents(netVolumeCents);
}

/**
 * Volume valido netto (centesimi) = somma delle basi commissionabili nette meno
 * la somma delle quote di base già rettificate (rimborsi/contestazioni). Punti e
 * volume derivano SEMPRE dalla base netta, mai dal lordo: coerenti con le
 * commissioni. Nessun importo produce un volume negativo.
 */
export function netValidVolumeCents(baseSumCents: number, reversedSumCents: number): number {
  const base = Number.isFinite(baseSumCents) && baseSumCents > 0 ? Math.trunc(baseSumCents) : 0;
  const reversed = Number.isFinite(reversedSumCents) && reversedSumCents > 0 ? Math.trunc(reversedSumCents) : 0;
  const net = base - reversed;
  return net > 0 ? net : 0;
}

/**
 * Normalizza una rettifica Stripe dal LORDO (importo rimborsato/contestato, IVA
 * inclusa) alla base commissionabile NETTA verificabile, tramite proporzione sui
 * valori registrati della vendita (`baseCents` / `saleAmountCents`). Arrotonda
 * half-up con aritmetica intera e limita il risultato a [0, baseCents]. Un lordo
 * >= importo vendita rettifica l'intera base. Se i dati non consentono la
 * proporzione, ricade sull'intero lordo limitato alla base.
 */
export function netReversalBaseCents(
  grossReversedCents: number,
  saleAmountCents: number,
  baseCents: number,
): number {
  if (!Number.isInteger(baseCents) || baseCents <= 0) return 0;
  if (!Number.isInteger(grossReversedCents) || grossReversedCents <= 0) return 0;
  if (!Number.isInteger(saleAmountCents) || saleAmountCents <= 0) {
    return Math.min(grossReversedCents, baseCents);
  }
  if (grossReversedCents >= saleAmountCents) return baseCents;
  // half-up intero: floor((2*g*b + sale) / (2*sale))
  const net = Math.floor((2 * grossReversedCents * baseCents + saleAmountCents) / (2 * saleAmountCents));
  if (net <= 0) return 0;
  return net > baseCents ? baseCents : net;
}

/**
 * Riconcilia l'importo liquidabile di una richiesta di payout con il saldo
 * corrente, al netto del debito generato da rettifiche. `reservedCents` è
 * l'importo riservato; `currentAvailableCents` è il saldo AVAILABLE dopo la
 * riserva (negativo = debito da compensare). L'importo riconciliato non può
 * superare quello riservato né scendere sotto zero.
 */
export function reconcilePayoutAmountCents(reservedCents: number, currentAvailableCents: number): number {
  const reserved = Number.isInteger(reservedCents) && reservedCents > 0 ? reservedCents : 0;
  if (reserved <= 0) return 0;
  const available = Number.isInteger(currentAvailableCents) ? currentAvailableCents : 0;
  const net = reserved + available;
  if (net <= 0) return 0;
  return net > reserved ? reserved : net;
}

/**
 * Verifica che una fattura sia effettivamente pagata e con importo incassato
 * positivo: usata per riconoscere il PRIMO pagamento di un abbonamento.
 */
export function isInvoiceEffectivelyPaid(
  status: string | null | undefined,
  paid: boolean | null | undefined,
  amountPaidCents: number,
): boolean {
  const isPaid = paid === true || status === 'paid';
  return isPaid && Number.isInteger(amountPaidCents) && amountPaidCents > 0;
}

/**
 * Namespace del lock consultivo per-partner: condiviso da attribuzioni,
 * rettifiche, riserve, liquidazioni e modifiche rilevanti del profilo, così da
 * serializzare tutte le operazioni economiche dello stesso partner.
 */
export const PARTNER_LOCK_NAMESPACE = 'partner_ledger';

/** Chiave di idempotenza per una voce di riconciliazione payout (importo ridotto). */
export function payoutReconcileKey(payoutId: string, state: string): string {
  return `reconcile:${payoutId}:${state.toLowerCase()}`;
}

/**
 * Identificativo univoco della vendita con namespace del tipo di origine:
 * evita qualsiasi ambiguità tra Purchase, biglietti evento e abbonamenti.
 */
export type PartnerSaleSource = 'PURCHASE' | 'LIVE_EVENT_TICKET' | 'SUBSCRIPTION_FIRST_PAYMENT';

const SALE_ID_PREFIX: Record<PartnerSaleSource, string> = {
  PURCHASE: 'purchase',
  LIVE_EVENT_TICKET: 'live-event',
  SUBSCRIPTION_FIRST_PAYMENT: 'subscription-first',
};

export function buildSaleId(source: PartnerSaleSource, rawId: string): string {
  const clean = String(rawId).trim();
  return `${SALE_ID_PREFIX[source]}:${clean}`;
}

/** Chiave di idempotenza per l'accredito di una vendita. */
export function accrualKey(saleId: string): string {
  return `accrual:${saleId}`;
}

/** Chiave di idempotenza per una rettifica (rimborso/contestazione). */
export function reversalKey(saleId: string, discriminator: string): string {
  return `reversal:${saleId}:${discriminator}`;
}

/** Chiave di idempotenza per una voce di riserva/sblocco/liquidazione payout. */
export function payoutEntryKey(payoutId: string, kind: string, state: string): string {
  return `${kind.toLowerCase()}:${payoutId}:${state.toLowerCase()}`;
}

/**
 * Confronto identità per il blocco degli autoacquisti: l'acquirente non deve
 * coincidere con il partner titolare dell'attribuzione.
 */
export function isSelfPurchase(
  buyerEmail: string | null | undefined,
  partnerEmails: ReadonlyArray<string | null | undefined>,
): boolean {
  const buyer = normalizeForCompare(buyerEmail);
  if (!buyer) return false;
  return partnerEmails.some((e) => normalizeForCompare(e) === buyer);
}

function normalizeForCompare(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim().toLowerCase();
  return clean.length > 0 ? clean : null;
}
