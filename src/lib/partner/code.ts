/**
 * Generazione del codice Partner.
 * Il codice è generato automaticamente solo dopo l'approvazione amministrativa
 * e non è modificabile dal partner. L'unicità è garantita dal vincolo unique
 * sul database; in caso di collisione il chiamante rigenera il candidato.
 * Modulo server-only (usa `node:crypto`): non importare da Client Component.
 */
import { randomBytes } from 'node:crypto';

const PARTNER_CODE_PREFIX = 'AVP';
/** Alfabeto senza caratteri ambigui (0/O, 1/I/L). */
const PARTNER_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PARTNER_CODE_LENGTH = 8;

/** Genera un candidato di codice Partner (non garantito univoco). */
export function generatePartnerCodeCandidate(): string {
  const bytes = randomBytes(PARTNER_CODE_LENGTH);
  let body = '';
  for (let i = 0; i < PARTNER_CODE_LENGTH; i += 1) {
    body += PARTNER_CODE_ALPHABET[bytes[i] % PARTNER_CODE_ALPHABET.length];
  }
  return `${PARTNER_CODE_PREFIX}-${body}`;
}
