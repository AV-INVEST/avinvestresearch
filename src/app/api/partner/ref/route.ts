import { NextResponse } from 'next/server';
import { PARTNER_REFERRAL_COOKIE_KEY } from '@/lib/partner/program-shared';
import { PARTNER_REFERRAL_WINDOW_DAYS } from '@/lib/partner/economics';
import { signReferralValue } from '@/lib/partner/referral-cookie';
import { resolvePartnerReferral } from '@/lib/partner/attribution';

export const dynamic = 'force-dynamic';

/** Formato accettato per il codice referral (stessa regola del client). */
const REF_CODE_RE = /^[A-Za-z0-9-]{4,32}$/;

function referralCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

/**
 * Persiste un riferimento referral first-party SOLO se: consenso marketing
 * dichiarato, codice formalmente valido, programma operativo e partner idoneo.
 * In ogni altro caso risponde 204 senza toccare il cookie esistente, così un
 * referral valido non viene mai sovrascritto da codici inesistenti o scaduti.
 * Il timestamp è stabilito qui (server), non dal browser.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: { code?: unknown; consent?: unknown } | null = null;
  try {
    body = (await request.json()) as { code?: unknown; consent?: unknown };
  } catch {
    body = null;
  }
  const code = body && typeof body.code === 'string' ? body.code : null;
  const consent = body?.consent === true;
  if (!consent || !code || !REF_CODE_RE.test(code)) {
    return new NextResponse(null, { status: 204 });
  }

  const resolved = await resolvePartnerReferral(code, new Date().toISOString());
  if (!resolved) return new NextResponse(null, { status: 204 });

  const value = signReferralValue(resolved.partnerCode, Date.now());
  if (!value) return new NextResponse(null, { status: 204 });

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(
    PARTNER_REFERRAL_COOKIE_KEY,
    value,
    referralCookieOptions(PARTNER_REFERRAL_WINDOW_DAYS * 24 * 60 * 60),
  );
  return response;
}

/** Revoca del consenso: elimina il riferimento persistito. */
export async function DELETE(): Promise<NextResponse> {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(PARTNER_REFERRAL_COOKIE_KEY, '', referralCookieOptions(0));
  return response;
}
