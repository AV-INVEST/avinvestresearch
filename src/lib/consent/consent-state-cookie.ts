/**
 * Firma e verifica server-side (HMAC-SHA256) dello stato del consenso, reso
 * verificabile LATO SERVER tramite un cookie tecnico first-party HttpOnly
 * (`av-consent-state`, vedi `@/config/cookieConfig`).
 *
 * Perché esiste: la scelta dell'utente è memorizzata nel browser; alcuni
 * controlli (es. attribuzione del referral automatico del Programma Partner)
 * devono poter essere verificati anche dal server, senza affidarsi a un
 * comportamento client. Questo record minimale contiene SOLO la categoria
 * marketing e il timestamp della scelta, con la stessa versione delle finalità
 * e la stessa validità (12 mesi): nessun dato ulteriore, nessun servizio
 * esterno, nessun fingerprinting.
 *
 * Modulo SOLO SERVER (usa `node:crypto` e il segreto applicativo): non deve mai
 * essere importato da componenti client.
 *
 * Fail-closed: se il segreto non è configurato, firma e verifica falliscono
 * (nessuno stato di consenso viene registrato né riconosciuto).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  AV_CONSENT_COOKIE_KEY,
  cookieConsentValidityMs,
  cookieConsentVersion,
} from '@/config/cookieConfig';

const CONSENT_STATE_VERSION = 'v1';

/** Segreto applicativo server (mai esposto al client). */
function getConsentSecret(): string | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16 || secret.includes('replace-with-strong')) return null;
  return secret;
}

/**
 * Il timestamp di una scelta è utilizzabile se numerico, intero, non futuro e
 * non oltre la validità di 12 mesi. Stessa regola applicata nel contesto client.
 */
export function isFreshConsentTimestamp(tsMs: number, now = Date.now()): boolean {
  if (!Number.isFinite(tsMs) || !Number.isInteger(tsMs) || tsMs <= 0) return false;
  if (tsMs > now) return false;
  return now - tsMs <= cookieConsentValidityMs;
}

/** Millisecondi residui di validità della scelta (mai negativo). */
export function consentStateRemainingMs(tsMs: number, now = Date.now()): number {
  return Math.max(0, cookieConsentValidityMs - Math.max(0, now - tsMs));
}

/** Serializza e firma `{ marketing, ts, versione finalità }`. */
export function signConsentState(marketing: boolean, tsMs: number): string | null {
  const secret = getConsentSecret();
  if (!secret) return null;
  const payload = JSON.stringify({
    m: marketing === true,
    t: Math.floor(tsMs),
    cv: cookieConsentVersion,
    v: CONSENT_STATE_VERSION,
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const signature = createHmac('sha256', secret).update(payloadB64).digest();
  return `${payloadB64}.${signature.toString('base64url')}`;
}

/** Verifica integrità, versione, validità temporale e tipo del flag marketing. */
export function verifyConsentState(
  raw: string | null | undefined,
  now = Date.now(),
): { marketing: boolean; tsMs: number } | null {
  const secret = getConsentSecret();
  if (!secret || !raw) return null;
  const separator = raw.indexOf('.');
  if (separator <= 0 || separator === raw.length - 1) return null;

  const payloadB64 = raw.slice(0, separator);
  const signatureB64 = raw.slice(separator + 1);

  let provided: Buffer;
  try {
    provided = Buffer.from(signatureB64, 'base64url');
  } catch {
    return null;
  }
  const expected = createHmac('sha256', secret).update(payloadB64).digest();
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      m?: unknown;
      t?: unknown;
      cv?: unknown;
      v?: unknown;
    };
    if (parsed.v !== CONSENT_STATE_VERSION) return null;
    if (parsed.cv !== cookieConsentVersion) return null;
    if (typeof parsed.m !== 'boolean') return null;
    if (!Number.isInteger(parsed.t) || !isFreshConsentTimestamp(parsed.t as number, now)) return null;
    return { marketing: parsed.m, tsMs: parsed.t as number };
  } catch {
    return null;
  }
}

export { AV_CONSENT_COOKIE_KEY };
