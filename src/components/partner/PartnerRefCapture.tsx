'use client';

/**
 * Sincronizza lato server lo stato del consenso marketing e cattura il
 * riferimento referral Partner (`/?ref=CODICE`).
 *
 * Non persiste nulla sul client: invia al server (riutilizzando l'endpoint
 * esistente `/api/partner/ref`) il flag di consenso marketing e il timestamp
 * della scelta. Il server rende così verificabile LATO SERVER la presenza di un
 * consenso valido (`av-consent-state`) e imposta un cookie first-party FIRMATO
 * (HttpOnly) con timestamp stabilito dal server per il riferimento.
 * Nessun servizio esterno, nessun fingerprinting.
 *
 * - Consenso marketing assente/scaduto/revocato: il riferimento e lo stato di
 *   consenso vengono eliminati lato server (nessun referral automatico).
 * - Consenso valido: lo stato viene registrato e, se è presente un `?ref=`
 *   formalmente valido, viene persistito il riferimento.
 *
 * Il codice Partner inserito volontariamente in checkout NON dipende da questo
 * flusso e resta valido anche senza consenso marketing.
 */
import { useEffect, useRef } from 'react';
import { useCookieConsent } from '@/components/cookie/CookieConsentContext';

const REF_CODE_RE = /^[A-Za-z0-9-]{4,32}$/;

export default function PartnerRefCapture() {
  const { state, ready } = useCookieConsent();
  const marketingAllowed = state?.categories?.marketing === true;
  const consentAt = state?.timestamp ?? 0;
  const lastSynced = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !ready) return;

    // Evita richieste duplicate finché consenso e timestamp non cambiano.
    const syncKey = `${marketingAllowed ? 1 : 0}:${consentAt}`;
    if (lastSynced.current === syncKey) return;
    lastSynced.current = syncKey;

    // Nessun consenso marketing valido: elimina stato e riferimento lato server.
    if (!marketingAllowed) {
      void fetch('/api/partner/ref', { method: 'DELETE', keepalive: true }).catch(() => {});
      return;
    }

    let code: string | null = null;
    try {
      const raw = new URLSearchParams(window.location.search).get('ref');
      code = raw && REF_CODE_RE.test(raw) ? raw.toUpperCase() : null;
    } catch {
      code = null;
    }

    void fetch('/api/partner/ref', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ consent: true, consentAt, code }),
      keepalive: true,
    }).catch(() => {});
  }, [marketingAllowed, consentAt, ready]);

  return null;
}
