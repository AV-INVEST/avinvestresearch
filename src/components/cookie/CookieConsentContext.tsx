'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AV_CONSENT_STORAGE_KEY,
  cookieCategories,
  cookieConsentVersion,
  cookieConsentValidityMs,
  type CookieCategory,
} from '@/config/cookieConfig';

export interface ConsentState {
  version: number;
  timestamp: number;
  categories: Record<CookieCategory, boolean>;
}

/** Chiave dello storage locale del consenso (retrocompatibilità export). */
export const AV_CONSENT_KEY = AV_CONSENT_STORAGE_KEY;

const CATEGORY_IDS: CookieCategory[] = cookieCategories.map((c) => c.id);

export const defaultCategories: Record<CookieCategory, boolean> = {
  necessari: true,
  preferenze: false,
  analitici: false,
  esterni: false,
  marketing: false,
};

const defaultState: ConsentState = {
  version: cookieConsentVersion,
  timestamp: 0,
  categories: { ...defaultCategories },
};

interface CookieContextValue {
  open: boolean;
  showPreferences: boolean;
  state: ConsentState;
  /** True quando esiste una scelta valida e non scaduta (persistita). */
  hasValidConsent: boolean;
  /** True dopo aver letto lo storage: evita azioni prima del ripristino. */
  ready: boolean;
  setOpen: (open: boolean, showPrefs?: boolean) => void;
  acceptAll: () => void;
  rejectNonNecessary: () => void;
  savePreferences: (next: Record<CookieCategory, boolean>) => void;
  togglePreferences: () => void;
}

const CookieContext = createContext<CookieContextValue | null>(null);

/** Un timestamp è valido se numerico, non futuro e non oltre la validità di 12 mesi. */
export function isConsentTimestampFresh(timestamp: number, now = Date.now()): boolean {
  if (!Number.isFinite(timestamp) || !Number.isInteger(timestamp) || timestamp <= 0) return false;
  if (timestamp > now) return false;
  return now - timestamp <= cookieConsentValidityMs;
}

/**
 * Valida rigorosamente le categorie: accetta SOLO valori booleani per le
 * categorie note. Una categoria assente (es. finalità nuova non ancora accettata)
 * mantiene il default disattivato, senza invalidare il resto della scelta.
 * Un valore NON booleano rende l'intero consenso non valido.
 */
function sanitizeCategories(input: unknown): Record<CookieCategory, boolean> | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const result: Record<CookieCategory, boolean> = { ...defaultCategories };
  for (const id of CATEGORY_IDS) {
    const value = raw[id];
    if (value === undefined) continue;
    if (typeof value !== 'boolean') return null;
    result[id] = value;
  }
  result.necessari = true;
  return result;
}

/**
 * Legge e valida la scelta memorizzata. Restituisce null (consenso assente,
 * scaduto, malformato, versione/struttura non valida, timestamp non valido) se
 * NON è utilizzabile: in tal caso restano attivi i soli cookie necessari.
 */
function readConsent(now = Date.now()): ConsentState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AV_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== cookieConsentVersion) return null;
    const timestamp = record.timestamp;
    if (typeof timestamp !== 'number' || !isConsentTimestampFresh(timestamp, now)) return null;
    const categories = sanitizeCategories(record.categories);
    if (!categories) return null;
    return { version: cookieConsentVersion, timestamp, categories };
  } catch {
    return null;
  }
}

function writeConsent(categories: Record<CookieCategory, boolean>): ConsentState {
  const state: ConsentState = {
    version: cookieConsentVersion,
    timestamp: Date.now(),
    categories: { ...categories, necessari: true },
  };
  try {
    window.localStorage.setItem(AV_CONSENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota/privacy errors */
  }
  return state;
}

/** Rimuove la scelta memorizzata (usato quando il consenso risulta non valido). */
function clearStoredConsent(): void {
  try {
    window.localStorage.removeItem(AV_CONSENT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function CookieProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ConsentState>(defaultState);
  const [open, setOpenInner] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [ready, setReady] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const stored = readConsent();
    if (stored) {
      setState(stored);
      setOpenInner(false);
    } else {
      // Consenso assente/scaduto/malformato: si riparte dai soli necessari.
      clearStoredConsent();
      setState({ ...defaultState, categories: { ...defaultCategories } });
      setOpenInner(true);
    }
    setReady(true);
  }, []);

  // Sincronizzazione tra schede: nessun polling, solo eventi di storage.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== AV_CONSENT_STORAGE_KEY) return;
      const stored = readConsent();
      if (stored) {
        setState(stored);
        setOpenInner(false);
        setShowPreferences(false);
      } else {
        clearStoredConsent();
        setState({ ...defaultState, categories: { ...defaultCategories } });
        setOpenInner(true);
        setShowPreferences(false);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setOpen = useCallback((nextOpen: boolean, showPrefs?: boolean) => {
    setOpenInner(nextOpen);
    if (nextOpen && typeof showPrefs === 'boolean') setShowPreferences(showPrefs);
  }, []);

  const acceptAll = useCallback(() => {
    const next: Record<CookieCategory, boolean> = {
      necessari: true,
      preferenze: true,
      analitici: true,
      esterni: true,
      marketing: true,
    };
    const saved = writeConsent(next);
    setState(saved);
    setOpenInner(false);
    setShowPreferences(false);
  }, []);

  const rejectNonNecessary = useCallback(() => {
    const saved = writeConsent({ ...defaultCategories });
    setState(saved);
    setOpenInner(false);
    setShowPreferences(false);
  }, []);

  const savePreferences = useCallback((next: Record<CookieCategory, boolean>) => {
    const merged: Record<CookieCategory, boolean> = { ...next, necessari: true };
    const saved = writeConsent(merged);
    setState(saved);
    setOpenInner(false);
    setShowPreferences(false);
  }, []);

  const togglePreferences = useCallback(() => {
    setShowPreferences((p) => !p);
  }, []);

  const hasValidConsent = state.timestamp > 0;

  const value = useMemo<CookieContextValue>(
    () => ({
      open,
      showPreferences,
      state,
      hasValidConsent,
      ready,
      setOpen,
      acceptAll,
      rejectNonNecessary,
      savePreferences,
      togglePreferences,
    }),
    [
      open,
      showPreferences,
      state,
      hasValidConsent,
      ready,
      setOpen,
      acceptAll,
      rejectNonNecessary,
      savePreferences,
      togglePreferences,
    ],
  );

  return <CookieContext.Provider value={value}>{children}</CookieContext.Provider>;
}

export function useCookieConsent(): CookieContextValue {
  const ctx = useContext(CookieContext);
  if (!ctx) {
    throw new Error('useCookieConsent must be used within CookieProvider');
  }
  return ctx;
}

export { cookieCategories };
