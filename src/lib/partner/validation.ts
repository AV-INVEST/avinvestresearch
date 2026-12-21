/**
 * Validazione e normalizzazione (lato server) dei dati fiscali e bancari
 * del Programma Partner. Modulo puro, senza dipendenze esterne.
 */

const CF_ODD_MAP: Record<string, number> = {
  '0': 1, '1': 0, '2': 5, '3': 7, '4': 9, '5': 13, '6': 15, '7': 17, '8': 19, '9': 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21,
  K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14,
  U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
};

const OMOCodia_MAP: Record<string, string> = {
  L: '0', M: '1', N: '2', P: '3', Q: '4', R: '5', S: '6', T: '7', U: '8', V: '9',
};

const CF_STRUCTURE = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;

function decodeOmocodia(cf: string): string {
  const positions = [6, 7, 9, 10, 11, 12, 13, 14];
  const chars = cf.split('');
  for (const pos of positions) {
    const c = chars[pos];
    if (OMOCodia_MAP[c]) chars[pos] = OMOCodia_MAP[c];
  }
  return chars.join('');
}

function isValidItalianFiscalCode(cf: string): boolean {
  if (!CF_STRUCTURE.test(cf)) return false;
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
 * Normalizza un codice fiscale. Accetta codici fiscali italiani a 16 caratteri
 * (con verifica del carattere di controllo) e codici numerici a 11 cifre.
 * Restituisce il valore normalizzato (maiuscolo, senza spazi) oppure null.
 */
export function normalizeFiscalCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  if (clean.length === 0) return null;
  if (/^\d{11}$/.test(clean)) return clean;
  return isValidItalianFiscalCode(clean) ? clean : null;
}

function isValidItalianVat(v: string): boolean {
  if (!/^\d{11}$/.test(v)) return false;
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
 * Normalizza un IBAN: rimuove spazi, converte in maiuscolo e verifica il
 * carattere di controllo con l'algoritmo MOD-97. Restituisce l'IBAN
 * normalizzato oppure null.
 */
export function normalizeIban(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  if (clean.length < 15 || clean.length > 34) return null;
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(clean)) return null;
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
