'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Cookie, X, ChevronRight, Settings, CheckCircle2, ShieldCheck, Info } from 'lucide-react';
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

  // Rifiuto e accettazione hanno la stessa rilevanza visiva e le stesse dimensioni.
  const primaryActionClass =
    'btn-primary !py-3 w-full justify-center text-center leading-tight';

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
          className="fixed inset-0 z-[60] flex items-end justify-center px-3 pb-24 pt-10 sm:items-center sm:px-6 sm:pb-0"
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
            className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-av-line bg-av-bg/95 shadow-[0_20px_80px_rgba(0,0,0,0.7)] backdrop-blur-xl animate-fade-in-up"
          >
            <div className="flex items-start justify-between gap-4 border-b border-av-line p-4 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-av-green-deep/60 bg-av-green/10 text-av-green">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 id="cookie-title" className="font-display text-lg font-semibold text-white sm:text-xl">
                    Cookie e preferenze
                  </h2>
                  <p className="mt-1 text-sm text-av-muted">
                    Usiamo cookie e tecnologie simili per garantire il corretto
                    funzionamento del sito e, solo con il tuo consenso, per
                    funzionalità aggiuntive, analisi, contenuti esterni e marketing.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={dismiss}
                className="grid h-10 w-10 flex-none place-items-center rounded-lg border border-av-line bg-av-surface/50 text-av-muted transition-colors hover:bg-av-surface hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-av-green"
                aria-label="Chiudi il pannello cookie"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {showPreferences ? (
              <div className="space-y-3 p-4 sm:p-6">
                <div className="rounded-xl border border-av-line bg-av-surface/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
                    Categorie
                  </p>
                  <ul className="mt-4 space-y-4">
                    {cookieCategories.map((cat) => {
                      const checked = !!selected[cat.id];
                      return (
                        <li key={cat.id} className="rounded-xl border border-av-line bg-av-bg/60 p-4">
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
                </div>
                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
                  <button
                    type="button"
                    onClick={togglePreferences}
                    className="btn-ghost !py-3 w-full justify-center sm:w-auto"
                  >
                    Indietro
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePreferences}
                    className="btn-primary !py-3 w-full justify-center sm:w-auto"
                  >
                    Salva preferenze
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 sm:p-6">
                <div className="grid gap-2 text-xs text-av-muted sm:text-sm">
                  <p>
                    Per maggiori dettagli consulta la{' '}
                    <a
                      href="/cookie"
                      className="text-white underline decoration-av-green/50 underline-offset-4 hover:text-av-green"
                    >
                      Cookie Policy
                    </a>{' '}
                    e l&apos;
                    <a
                      href="/privacy"
                      className="text-white underline decoration-av-green/50 underline-offset-4 hover:text-av-green"
                    >
                      Privacy Policy
                    </a>
                    . Puoi modificare le preferenze in qualsiasi momento dal
                    footer o dall&apos;icona in basso a destra.
                  </p>
                  <p className="flex items-start gap-2 rounded-xl border border-av-line bg-av-surface/40 p-3 text-av-muted">
                    <Info className="mt-0.5 h-3.5 w-3.5 flex-none text-av-green" />
                    <span>
                      Chiudendo con la X (o premendo Esc) senza esprimerti, verranno
                      mantenuti solo i cookie necessari e questa scelta sarà
                      memorizzata. La semplice navigazione o la chiusura del pannello
                      non valgono come consenso ai cookie facoltativi.
                    </span>
                  </p>
                </div>
                <div className="mt-5 grid gap-2 sm:grid-cols-3 sm:items-stretch">
                  <button
                    type="button"
                    onClick={rejectNonNecessary}
                    className={primaryActionClass}
                  >
                    Rifiuta facoltativi
                  </button>
                  <button
                    type="button"
                    onClick={togglePreferences}
                    className={primaryActionClass}
                  >
                    <Settings className="h-4 w-4" />
                    Personalizza
                  </button>
                  <button
                    type="button"
                    onClick={acceptAll}
                    className={primaryActionClass}
                  >
                    Accetta tutti
                    <ChevronRight className="h-4 w-4" />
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
