'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Cookie, X, ChevronRight, Settings, CheckCircle2, ShieldCheck } from 'lucide-react';
import { cookieCategories, type CookieCategory } from '@/config/cookieConfig';
import { useCookieConsent } from './CookieConsentContext';

export default function CookieConsent() {
  const {
    open,
    showPreferences,
    state,
    hasValidConsent,
    setOpen,
    acceptAll,
    rejectNonNecessary,
    savePreferences,
    togglePreferences,
  } = useCookieConsent();

  const [selected, setSelected] = useState<Record<CookieCategory, boolean>>(
    state.categories,
  );
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  // Le selezioni locali seguono lo stato memorizzato quando cambia o alla riapertura.
  useEffect(() => {
    setSelected(state.categories);
  }, [state.categories, open]);

  /**
   * Chiusura tramite X / Escape / click sullo sfondo.
   * - Se esiste già una scelta valida: chiude senza modificarla.
   * - Al primo accesso, senza scelta valida: equivale al rifiuto di tutti i
   *   cookie facoltativi, e la scelta viene memorizzata.
   * In nessun caso un click generico, lo scroll o la navigazione valgono come
   * consenso.
   */
  const dismiss = useCallback(() => {
    if (hasValidConsent) {
      setOpen(false, false);
      triggerRef.current?.focus?.();
      return;
    }
    rejectNonNecessary();
    triggerRef.current?.focus?.();
  }, [hasValidConsent, setOpen, rejectNonNecessary]);

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismiss();
      }
      if (e.key === 'Tab') {
        const root = panelRef.current;
        if (!root) return;
        const focusable = root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', onKey);

    const root = panelRef.current;
    if (root) {
      const focusable = root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length) {
        requestAnimationFrame(() => focusable[0].focus());
      }
    }

    return () => document.removeEventListener('keydown', onKey);
  }, [open, dismiss]);

  const handleSavePreferences = useCallback(() => {
    savePreferences(selected);
  }, [savePreferences, selected]);

  // Rifiuto e accettazione: stessa larghezza, altezza e rilevanza visiva.
  const choiceActionClass =
    'inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-av-green-deep/60 bg-av-green/10 px-3 text-center text-sm font-semibold leading-tight text-av-green transition-colors hover:border-av-green-deep hover:bg-av-green/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-av-green';

  const linkClass =
    'text-white underline decoration-av-green/50 underline-offset-4 hover:text-av-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-av-green rounded';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true, false)}
        className="fixed bottom-28 right-3 z-30 hidden h-11 w-11 items-center justify-center rounded-xl border border-av-green-deep/40 bg-av-bg/85 text-av-green shadow-glow-green-sm backdrop-blur lg:grid"
        aria-label="Apri le impostazioni cookie"
      >
        <Cookie className="h-5 w-5" />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[60] flex h-[100dvh] w-full items-center justify-center px-4 py-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-title"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={dismiss}
          />
          <div
            ref={panelRef}
            className="relative z-10 flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-av-line bg-av-bg/95 shadow-[0_20px_80px_rgba(0,0,0,0.7)] backdrop-blur-xl animate-fade-in-up"
          >
            <div className="flex flex-none items-center justify-between gap-3 border-b border-av-line px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-av-green-deep/60 bg-av-green/10 text-av-green">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h2 id="cookie-title" className="truncate font-display text-base font-semibold text-white sm:text-lg">
                  Cookie e preferenze
                </h2>
              </div>
              <button
                type="button"
                onClick={dismiss}
                className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-av-line bg-av-surface/50 text-av-muted transition-colors hover:bg-av-surface hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-av-green"
                aria-label="Chiudi il pannello cookie"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {showPreferences ? (
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
                  Categorie
                </p>
                <ul className="space-y-3">
                  {cookieCategories.map((cat) => {
                    const checked = !!selected[cat.id];
                    return (
                      <li key={cat.id} className="rounded-xl border border-av-line bg-av-surface/40 p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white">{cat.label}</p>
                            <p className="mt-1 text-xs leading-relaxed text-av-muted sm:text-sm">
                              {cat.description}
                            </p>
                          </div>
                          <label className="relative inline-flex flex-none cursor-pointer items-center">
                            <input
                              type="checkbox"
                              className="peer sr-only"
                              checked={checked}
                              disabled={!!cat.alwaysActive}
                              onChange={(e) =>
                                setSelected((s) => ({
                                  ...s,
                                  [cat.id]: cat.alwaysActive ? true : e.target.checked,
                                }))
                              }
                              aria-label={`Abilita categoria ${cat.label}`}
                            />
                            <div className="h-6 w-11 rounded-full border border-av-line bg-av-bg-2 transition-colors peer-checked:border-av-green-deep peer-checked:bg-av-green/20 peer-disabled:opacity-60 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-av-green" />
                            <div className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-av-muted transition-all peer-checked:translate-x-5 peer-checked:bg-av-green peer-disabled:opacity-60" />
                          </label>
                        </div>
                        {cat.alwaysActive ? (
                          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-av-green">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Sempre attivi
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-between">
                  <button
                    type="button"
                    onClick={togglePreferences}
                    className="btn-ghost !py-2.5 w-full justify-center sm:w-auto"
                  >
                    Indietro
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePreferences}
                    className="btn-primary !py-2.5 w-full justify-center sm:w-auto"
                  >
                    Salva preferenze
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
                <p className="text-sm leading-relaxed text-av-muted">
                  Utilizziamo cookie necessari e, con il tuo consenso, strumenti
                  facoltativi per preferenze, analisi, contenuti esterni e marketing.
                </p>
                <p className="text-xs leading-relaxed text-av-muted">
                  Al primo accesso, chiudendo con la X mantieni solo i cookie necessari.
                </p>
                <div className="flex flex-col items-center gap-1 text-xs text-av-muted">
                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                    <a href="/cookie" className={linkClass}>
                      Cookie Policy
                    </a>
                    <span aria-hidden="true">·</span>
                    <a href="/privacy" className={linkClass}>
                      Privacy Policy
                    </a>
                  </div>
                  <p className="text-center">
                    Puoi modificare le preferenze dal footer.
                  </p>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={rejectNonNecessary}
                    className={choiceActionClass}
                  >
                    Rifiuta facoltativi
                  </button>
                  <button
                    type="button"
                    onClick={acceptAll}
                    className={choiceActionClass}
                  >
                    Accetta tutti
                  </button>
                </div>
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={togglePreferences}
                    className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-av-muted transition-colors hover:text-av-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-av-green"
                  >
                    <Settings className="h-4 w-4" />
                    Personalizza
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
