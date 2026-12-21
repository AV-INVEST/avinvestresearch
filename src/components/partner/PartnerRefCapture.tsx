'use client';

/**
 * Cattura il riferimento referral Partner (`/?ref=CODICE`).
 *
 * Non persiste nulla sul client: invia il codice a un endpoint server che
 * verifica programma, codice e idoneità del partner, e imposta un cookie
 * first-party FIRMATO (HttpOnly) con timestamp stabilito dal server.
 * Nessun servizio esterno, nessun fingerprinting.
 *
 * Un referral non valido non ha alcun effetto sulla navigazione o sull'acquisto;
 * la revoca del consenso marketing elimina il riferimento persistito.
 */
import { useEffect, useRef } from 'react';
import { useCookieConsent } from '@/components/cookie/CookieConsentContext';

const REF_CODE_RE = /^[A-Za-z0-9-]{4,32}$/;

export default function PartnerRefCapture() {
  const { state } = useCookieConsent();
  const marketingAllowed = state?.categories?.marketing === true;
  const previousConsent = useRef<boolean | null>(null);
  const sentCode = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const wasAllowed = previousConsent.current;
    previousConsent.current = marketingAllowed;

    // Revoca del consenso: il riferimento persistito viene eliminato lato server.
    if (wasAllowed === true && !marketingAllowed) {
      sentCode.current = null;
      void fetch('/api/partner/ref', { method: 'DELETE', keepalive: true }).catch(() => {});
      return;
    }
    if (!marketingAllowed) return;

    let code: string | null = null;
    try {
      code = new URLSearchParams(window.location.search).get('ref');
    } catch {
      return;
    }
    if (!code || !REF_CODE_RE.test(code)) return;
    const normalized = code.toUpperCase();
    if (sentCode.current === normalized) return;
    sentCode.current = normalized;

    void fetch('/api/partner/ref', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: normalized, consent: true }),
      keepalive: true,
    }).catch(() => {});
  }, [marketingAllowed]);

  return null;
}
