import { NextResponse } from 'next/server';
import { PARTNER_REFERRAL_COOKIE_KEY } from '@/lib/partner/program-shared';
import { PARTNER_REFERRAL_WINDOW_DAYS } from '@/lib/partner/economics';
import { signReferralValue } from '@/lib/partner/referral-cookie';
import { resolvePartnerReferral } from '@/lib/partner/attribution';
import { AV_CONSENT_COOKIE_KEY } from '@/config/cookieConfig';
import {
  consentStateRemainingMs,
  isFreshConsentTimestamp,
  signConsentState,
} from '@/lib/consent/consent-state-cookie';

export const dynamic = 'force-dynamic';

/** Formato accettato per il codice referral (stessa regola del client). */
const REF_CODE_RE = /^[A-Za-z0-9-]{4,32}$/;

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

/**
 * Rende verificabile LATO SERVER la presenza di un consenso marketing valido e
 * persiste un riferimento referral first-party. Riutilizza l'endpoint esistente
 * senza introdurre nuove API:
 *
 * - Consenso marketing assente/scaduto/non valido: nessun referral automatico e
 *   rimozione di eventuali residui (stato del consenso e cookie di riferimento).
 * - Consenso marketing valido: registra lo stato (`av-consent-state`, cookie
 *   tecnico HttpOnly firmato, stessa versione e stessa validità del consenso) e,
 *   SE il codice è formalmente valido e il partner è idoneo, persiste il
 *   riferimento (`av-partner-ref`). Un codice non valido non sovrascrive mai un
 *   riferimento già presente.
 *
 * Il timestamp è quello della scelta di consenso inviato dal client e viene
 * validato (non futuro, entro 12 mesi): la semplice navigazione non rinnova la
 * durata, perché il residuo è ricalcolato dal timestamp originale.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: { code?: unknown; consent?: unknown; consentAt?: unknown } | null = null;
  try {
    body = (await request.json()) as { code?: unknown; consent?: unknown; consentAt?: unknown };
  } catch {
    body = null;
  }

  const consent = body?.consent === true;
  const rawConsentAt = body?.consentAt;
  const consentAt = typeof rawConsentAt === 'number' ? Math.floor(rawConsentAt) : Number.NaN;
  const consentValid = consent && isFreshConsentTimestamp(consentAt);

  const response = new NextResponse(null, { status: 204 });

  if (!consentValid) {
    response.cookies.set(PARTNER_REFERRAL_COOKIE_KEY, '', cookieOptions(0));
    response.cookies.set(AV_CONSENT_COOKIE_KEY, '', cookieOptions(0));
    return response;
  }

  // Stato del consenso verificabile lato server (record minimale firmato).
  const stateValue = signConsentState(true, consentAt);
  if (stateValue) {
    const remainingSec = Math.max(0, Math.floor(consentStateRemainingMs(consentAt) / 1000));
    response.cookies.set(AV_CONSENT_COOKIE_KEY, stateValue, cookieOptions(remainingSec));
  }

  const code = body && typeof body.code === 'string' ? body.code : null;
  if (code && REF_CODE_RE.test(code)) {
    const resolved = await resolvePartnerReferral(code, new Date().toISOString());
    if (resolved) {
      const value = signReferralValue(resolved.partnerCode, Date.now());
      if (value) {
        response.cookies.set(
          PARTNER_REFERRAL_COOKIE_KEY,
          value,
          cookieOptions(PARTNER_REFERRAL_WINDOW_DAYS * 24 * 60 * 60),
        );
      }
    }
  }

  return response;
}

/** Revoca del consenso: elimina stato del consenso e riferimento persistito. */
export async function DELETE(): Promise<NextResponse> {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(PARTNER_REFERRAL_COOKIE_KEY, '', cookieOptions(0));
  response.cookies.set(AV_CONSENT_COOKIE_KEY, '', cookieOptions(0));
  return response;
}
