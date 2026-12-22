/**
 * Normalizzazione e verifica FORMALE del codice Partner lato client.
 *
 * Modulo puro e client-safe: nessuna dipendenza server-only, nessun `node:crypto`.
 * La verifica autorevole dell'esistenza e dell'attribuzione del Partner resta
 * sempre sul server al momento della creazione della sessione di pagamento.
 *
 * Formato canonico del codice completo: `AVP-` + 8 caratteri alfanumerici.
 */

export const PARTNER_CODE_PREFIX = 'AVP-';

/** Prefisso senza trattino, per riconoscere incolli tipo `AVPXXXXXXXX`. */
const PARTNER_CODE_PREFIX_BARE = 'AVP';

const PARTNER_CODE_BODY_LENGTH = 8;

const PARTNER_CODE_FULL_RE = /^AVP-[A-Z0-9]{8}$/;

/**
 * Estrae la parte variabile (8 caratteri) da un input utente o da un codice
 * completo: rimuove spazi, converte in maiuscolo, elimina un eventuale prefisso
 * `AVP-` (o `AVP`) già presente e tiene solo i primi 8 caratteri alfanumerici.
 *
 * Il prefisso `AVP-` (con trattino) è sempre rimosso: identifica senza ambiguità
 * un codice completo incollato. Il prefisso nudo `AVP` viene invece rimosso solo
 * se fa parte di un codice completo più lungo degli 8 caratteri variabili: se
 * resta entro gli 8 caratteri, `AVP` è parte integrante del suffisso digitato e
 * viene preservato.
 */
export function extractPartnerCodeBody(raw: string): string {
  if (typeof raw !== 'string') return '';
  let value = raw.replace(/\s+/g, '').toUpperCase();
  if (value.startsWith(PARTNER_CODE_PREFIX)) {
    value = value.slice(PARTNER_CODE_PREFIX.length);
  } else if (
    value.startsWith(PARTNER_CODE_PREFIX_BARE) &&
    value.replace(/[^A-Z0-9]/g, '').length > PARTNER_CODE_BODY_LENGTH
  ) {
    value = value.slice(PARTNER_CODE_PREFIX_BARE.length);
  }
  return value.replace(/[^A-Z0-9]/g, '').slice(0, PARTNER_CODE_BODY_LENGTH);
}

/** Ricompone il codice completo `AVP-XXXXXXXX` dalla sola parte variabile. */
export function toFullPartnerCode(body: string): string {
  const clean = extractPartnerCodeBody(body);
  return clean ? `${PARTNER_CODE_PREFIX}${clean}` : '';
}

/** Normalizza un codice Partner (spazi rimossi, maiuscolo). */
export function normalizePartnerCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

/**
 * Verifica FORMALE del codice completo (`AVP-` + 8 alfanumerici).
 * NON prova l'esistenza del Partner: quella verifica avviene solo sul server.
 */
export function isPartnerCodeValid(raw: string): boolean {
  return PARTNER_CODE_FULL_RE.test(normalizePartnerCode(raw));
}
