'use client';

/**
 * Cattura il riferimento referral Partner (`/?ref=CODICE`) e lo persiste in un
 * cookie first-party, SOLO con consenso dell'utente e SOLO se il codice è
 * formalmente valido. Nessun servizio esterno, nessun fingerprinting.
 *
 * Un referral non valido non ha alcun effetto sulla navigazione o sull'acquisto.
 */
import { useEffect } from 'react';
import { useCookieConsent } from '@/components/cookie/CookieConsentContext';
import { PARTNER_REFERRAL_COOKIE_KEY } from '@/lib/partner/program-shared';
import { PARTNER_REFERRAL_WINDOW_DAYS } from '@/lib/partner/economics';

const REF_CODE_RE = /^[A-Za-z0-9-]{4,32}$/;

export default function PartnerRefCapture() {
  const { state } = useCookieConsent();
  const marketingAllowed = state?.categories?.marketing === true;

  useEffect(() => {
    if (!marketingAllowed) return;
    if (typeof window === 'undefined') return;

    let code: string | null = null;
    try {
      code = new URLSearchParams(window.location.search).get('ref');
    } catch {
      return;
    }
    if (!code || !REF_CODE_RE.test(code)) return;

    const payload = JSON.stringify({ code: code.toUpperCase(), ts: new Date().toISOString() });
    const maxAge = PARTNER_REFERRAL_WINDOW_DAYS * 24 * 60 * 60;
    const secure = window.location.protocol === 'https:' ? '; secure' : '';
    try {
      document.cookie = `${PARTNER_REFERRAL_COOKIE_KEY}=${encodeURIComponent(
        payload,
      )}; path=/; max-age=${maxAge}; samesite=lax${secure}`;
    } catch {
      /* la persistenza è best-effort: non deve mai bloccare la navigazione */
    }
  }, [marketingAllowed]);

  return null;
}
