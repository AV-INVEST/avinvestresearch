/**
 * Firma e verifica server-side (HMAC-SHA256) del riferimento referral Partner.
 *
 * Modulo SOLO SERVER (usa `node:crypto` e il segreto applicativo): non deve mai
 * essere importato da componenti client. Sostituisce la persistenza client non
 * firmata con un valore opaco, firmato lato server, non falsificabile dal
 * browser: il timestamp è stabilito dal server e protetto dall'integrità HMAC.
 *
 * Fail-closed: se il segreto non è configurato, firma e verifica falliscono
 * (nessun referral viene persistito né riconosciuto).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

const REFERRAL_COOKIE_VERSION = 'v1';

/** Segreto applicativo server (mai esposto al client). */
function getReferralSecret(): string | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16 || secret.includes('replace-with-strong')) return null;
  return secret;
}

export interface SignedReferralValue {
  code: string;
  tsMs: number;
}

/** Serializza e firma `{ code, ts }`. Restituisce null se il segreto manca. */
export function signReferralValue(code: string, tsMs: number): string | null {
  const secret = getReferralSecret();
  if (!secret) return null;
  const payload = JSON.stringify({
    c: code.trim().toUpperCase(),
    t: Math.floor(tsMs),
    v: REFERRAL_COOKIE_VERSION,
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const signature = createHmac('sha256', secret).update(payloadB64).digest();
  return `${payloadB64}.${signature.toString('base64url')}`;
}

/** Verifica integrità e formato. Restituisce null per valori manomessi/invalidi. */
export function verifyReferralValue(raw: string | null | undefined): SignedReferralValue | null {
  const secret = getReferralSecret();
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
      c?: unknown;
      t?: unknown;
      v?: unknown;
    };
    if (parsed.v !== REFERRAL_COOKIE_VERSION) return null;
    if (typeof parsed.c !== 'string' || !Number.isInteger(parsed.t)) return null;
    return { code: parsed.c, tsMs: parsed.t as number };
  } catch {
    return null;
  }
}
