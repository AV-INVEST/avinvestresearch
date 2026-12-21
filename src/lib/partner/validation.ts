/**
 * Validazione e normalizzazione (lato server) dei dati fiscali e bancari
 * del Programma Partner. Modulo puro, senza dipendenze esterne e senza
 * servizi di verifica remoti: le funzioni sono importabili anche lato client
 * per un riscontro immediato sull'interfaccia, ma la validazione autorevole
 * resta comunque applicata lato server all'invio o al salvataggio.
 */

const CF_ODD_MAP: Record<string, number> = {
  '0': 1, '1': 0, '2': 5, '3': 7, '4': 9, '5': 13, '6': 15, '7': 17, '8': 19, '9': 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21,
  K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14,
  U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
};

/** Sostituzioni di omocodia: cifra → lettera. */
const OMOCODIA_MAP: Record<string, string> = {
  L: '0', M: '1', N: '2', P: '3', Q: '4', R: '5', S: '6', T: '7', U: '8', V: '9',
};

/**
 * Struttura di un codice fiscale italiano di persona fisica (16 caratteri).
 * Le posizioni numeriche ammettono anche le lettere di omocodia.
 */
const CF_STRUCTURE = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;

/**
 * Posizioni (0-based) che possono subire omocodia: anno (6,7), giorno (9,10) e
 * le tre cifre del codice catastale (12,13,14). Il carattere del mese (8) e la
 * lettera del catastale (11) NON sono coinvolti: decodificarli corromperebbe il
 * checksum di codici fiscali validi.
 */
const OMOCODIA_POSITIONS = [6, 7, 9, 10, 12, 13, 14] as const;

/** Decodifica le cifre sostituite da omocodia, riportando le cifre reali. */
function decodeOmocodia(cf: string): string {
  const chars = cf.split('');
  for (const pos of OMOCODIA_POSITIONS) {
    const c = chars[pos];
    if (OMOCODIA_MAP[c]) chars[pos] = OMOCODIA_MAP[c];
  }
  return chars.join('');
}

/**
 * Verifica un codice fiscale italiano di persona fisica: struttura a 16
 * caratteri e carattere di controllo calcolato sui caratteri effettivamente
 * presenti (dopo la decodifica dell'omocodia).
 */
export function isValidItalianFiscalCode(cf: string): boolean {
  if (typeof cf !== 'string' || !CF_STRUCTURE.test(cf)) return false;
  const decoded = decodeOmocodia(cf);
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    const ch = decoded[i];
    if (i % 2 === 0) {
      // posizioni dispari (1-based)
      const v = CF_ODD_MAP[ch];
      if (v === undefined) return false;
      sum += v;
    } else {
      // posizioni pari (1-based): cifra = valore, lettera = indice alfabetico
      const v = /[0-9]/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 65;
      sum += v;
    }
  }
  const expected = String.fromCharCode(65 + (sum % 26));
  return decoded[15] === expected;
}

/**
 * Normalizza un codice fiscale di persona fisica italiana: rimuove spazi,
 * converte in maiuscolo e richiede 16 caratteri con carattere di controllo
 * valido (gestendo l'omocodia). Restituisce il valore normalizzato oppure null.
 * Un valore di 11 cifre NON è accettato: quello è un identificativo di partita
 * IVA e non un codice fiscale di persona fisica.
 */
export function normalizeFiscalCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  if (clean.length === 0) return null;
  return isValidItalianFiscalCode(clean) ? clean : null;
}

/**
 * Forma canonica del codice fiscale: identica al valore normalizzato ma con le
 * cifre di omocodia ricondotte alla cifra reale (es. L→0). Usata come chiave
 * anti-elusione, così le varianti di omocodia della stessa persona collassano
 * allo stesso identificativo. Restituisce null se il codice non è valido.
 */
export function canonicalFiscalCode(raw: string | null | undefined): string | null {
  const clean = normalizeFiscalCode(raw);
  if (!clean) return null;
  return decodeOmocodia(clean);
}

/** Verifica una partita IVA italiana: 11 cifre con carattere di controllo. */
export function isValidItalianVat(v: string): boolean {
  if (typeof v !== 'string' || !/^\d{11}$/.test(v)) return false;
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    const n = Number(v[i]);
    if (i % 2 === 1) {
      const doubled = n * 2;
      sum += doubled > 9 ? doubled - 9 : doubled;
    } else {
      sum += n;
    }
  }
  return sum % 10 === 0;
}

/**
 * Normalizza una partita IVA. Per l'Italia richiede 11 cifre con verifica del
 * carattere di controllo; per gli altri Paesi accetta un codice alfanumerico
 * di 5-15 caratteri. Restituisce il valore normalizzato oppure null.
 */
export function normalizeVatNumber(
  raw: string | null | undefined,
  countryCode?: string | null,
): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  if (clean.length === 0) return null;
  const country = (countryCode || '').toUpperCase();
  if (country === 'IT' || /^\d{11}$/.test(clean)) {
    return isValidItalianVat(clean) ? clean : null;
  }
  if (/^[A-Z0-9]{5,15}$/.test(clean)) return clean;
  return null;
}

/**
 * Tabella locale dei formati IBAN supportati: lunghezza nazionale e struttura
 * del BBAN (dopo il prefisso Paese + cifre di controllo). Nessun servizio
 * esterno: la verifica è matematica e strutturale, non prova di intestazione.
 */
const PARTNER_IBAN_FORMATS: Record<string, { length: number; bban: RegExp }> = {
  AD: { length: 24, bban: /^\d{8}[A-Z0-9]{12}$/ },
  AT: { length: 20, bban: /^\d{16}$/ },
  BE: { length: 16, bban: /^\d{12}$/ },
  BG: { length: 22, bban: /^[A-Z]{4}\d{6}[A-Z0-9]{8}$/ },
  CH: { length: 21, bban: /^\d{5}[A-Z0-9]{12}$/ },
  CY: { length: 28, bban: /^\d{8}[A-Z0-9]{16}$/ },
  CZ: { length: 24, bban: /^\d{20}$/ },
  DE: { length: 22, bban: /^\d{18}$/ },
  DK: { length: 18, bban: /^\d{14}$/ },
  EE: { length: 20, bban: /^\d{16}$/ },
  ES: { length: 24, bban: /^\d{20}$/ },
  FI: { length: 18, bban: /^\d{14}$/ },
  FR: { length: 27, bban: /^\d{10}[A-Z0-9]{11}\d{2}$/ },
  GB: { length: 22, bban: /^[A-Z]{4}\d{14}$/ },
  GR: { length: 27, bban: /^\d{7}[A-Z0-9]{16}$/ },
  HR: { length: 21, bban: /^\d{17}$/ },
  HU: { length: 28, bban: /^\d{24}$/ },
  IE: { length: 22, bban: /^[A-Z]{4}\d{14}$/ },
  IS: { length: 26, bban: /^\d{22}$/ },
  IT: { length: 27, bban: /^[A-Z]\d{10}[A-Z0-9]{12}$/ },
  LI: { length: 21, bban: /^\d{5}[A-Z0-9]{12}$/ },
  LT: { length: 20, bban: /^\d{16}$/ },
  LU: { length: 20, bban: /^\d{3}[A-Z0-9]{13}$/ },
  LV: { length: 21, bban: /^[A-Z]{4}[A-Z0-9]{13}$/ },
  MC: { length: 27, bban: /^\d{10}[A-Z0-9]{11}\d{2}$/ },
  MT: { length: 31, bban: /^[A-Z]{4}\d{5}[A-Z0-9]{18}$/ },
  NL: { length: 18, bban: /^[A-Z]{4}\d{10}$/ },
  NO: { length: 15, bban: /^\d{11}$/ },
  PL: { length: 28, bban: /^\d{24}$/ },
  PT: { length: 25, bban: /^\d{21}$/ },
  RO: { length: 24, bban: /^[A-Z]{4}[A-Z0-9]{16}$/ },
  SE: { length: 24, bban: /^\d{20}$/ },
  SI: { length: 19, bban: /^\d{15}$/ },
  SK: { length: 24, bban: /^\d{20}$/ },
  SM: { length: 27, bban: /^[A-Z]\d{10}[A-Z0-9]{12}$/ },
};

/** Indica se il formato IBAN del Paese indicato è supportato localmente. */
export function isSupportedIbanCountry(countryCode: string): boolean {
  return Object.prototype.hasOwnProperty.call(PARTNER_IBAN_FORMATS, countryCode.toUpperCase());
}

/**
 * Normalizza un IBAN: rimuove spazi, converte in maiuscolo e verifica codice
 * Paese, lunghezza nazionale, struttura del BBAN e carattere di controllo
 * (algoritmo MOD-97). Restituisce l'IBAN normalizzato oppure null.
 */
export function normalizeIban(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  if (clean.length < 4) return null;
  const country = clean.slice(0, 2);
  const check = clean.slice(2, 4);
  if (!/^[A-Z]{2}$/.test(country)) return null;
  if (!/^[0-9]{2}$/.test(check)) return null;
  const format = PARTNER_IBAN_FORMATS[country];
  if (!format) return null;
  if (clean.length !== format.length) return null;
  if (!format.bban.test(clean.slice(4))) return null;
  const rearranged = clean.slice(4) + clean.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = /[0-9]/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const digit of code) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
  }
  return remainder === 1 ? clean : null;
}

/** Normalizza un codice paese ISO 3166-1 alpha-2 (maiuscolo). */
export function normalizeCountryCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  return /^[A-Z]{2}$/.test(clean) ? clean : null;
}

/** Normalizza un nome o cognome: trim e collasso degli spazi interni. */
export function normalizePersonName(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (clean.length === 0 || clean.length > 120) return null;
  return clean;
}

/** Normalizza un campo testuale generico (trim), restituendo null se vuoto. */
export function normalizeOptionalText(
  raw: string | null | undefined,
  maxLength = 255,
): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim();
  if (clean.length === 0) return null;
  return clean.slice(0, maxLength);
}
