'use client';

import { useState } from 'react';
import { BadgePercent, ChevronDown, X } from 'lucide-react';

/**
 * Campo facoltativo "Hai un codice Partner?" riusato dai checkout idonei.
 *
 * Il codice NON è un coupon e non modifica il prezzo: è un semplice
 * riferimento di attribuzione verificato lato server alla creazione della
 * sessione di pagamento. La verifica autorevole resta sempre sul server;
 * qui è applicato solo un riscontro locale immediato sul formato.
 */

const PARTNER_CODE_RE = /^[A-Z0-9-]{4,32}$/;

/** Normalizza localmente un codice Partner (spazi rimossi, maiuscolo). */
export function normalizePartnerCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

/** Verifica locale del formato del codice Partner (4-32 tra lettere, numeri, trattini). */
export function isPartnerCodeValid(raw: string): boolean {
  return PARTNER_CODE_RE.test(normalizePartnerCode(raw));
}

interface PartnerCodeFieldProps {
  value: string;
  onChange: (next: string) => void;
  /** Prefisso univoco per gli id degli elementi (una pagina può avere più checkout). */
  idPrefix: string;
  disabled?: boolean;
}

export default function PartnerCodeField({
  value,
  onChange,
  idPrefix,
  disabled = false,
}: PartnerCodeFieldProps) {
  const [open, setOpen] = useState(false);
  const fieldId = `${idPrefix}-partner-code`;
  const helpId = `${idPrefix}-partner-code-help`;
  const panelId = `${idPrefix}-partner-code-panel`;
  const normalized = normalizePartnerCode(value);
  const empty = normalized.length === 0;
  const invalid = !empty && !PARTNER_CODE_RE.test(normalized);

  return (
    <div className="rounded-xl border border-av-line bg-av-bg-2/40">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left"
      >
        <span className="flex min-w-0 items-center gap-2 text-sm text-white/90">
          <BadgePercent className="h-4 w-4 flex-none text-av-green" />
          <span className="truncate">Hai un codice Partner?</span>
          {!empty ? (
            <span className="flex-none rounded-full border border-av-green-deep/40 bg-av-green/10 px-2 py-0.5 text-[11px] font-medium text-av-green">
              {normalized}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={`h-4 w-4 flex-none text-av-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <div id={panelId} className="border-t border-av-line/60 px-3.5 py-3">
          <p id={helpId} className="text-xs leading-relaxed text-av-muted">
            Attribuisci volontariamente questo acquisto al Partner indicato, senza alcun costo
            aggiuntivo. Il codice non è un coupon e non modifica il prezzo.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <input
              id={fieldId}
              aria-label="Codice Partner"
              type="text"
              inputMode="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={32}
              value={value}
              disabled={disabled}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
              aria-describedby={helpId}
              aria-invalid={invalid}
              placeholder="Es. AVP-XXXXXXX"
              className={`min-w-0 flex-1 rounded-lg border bg-av-bg/70 px-3 py-2 text-sm text-white outline-none transition placeholder:text-av-muted/60 disabled:opacity-50 ${
                invalid ? 'border-red-500/50 focus:border-red-400' : 'border-av-line focus:border-av-green-deep/60'
              }`}
            />
            {!empty ? (
              <button
                type="button"
                onClick={() => onChange('')}
                disabled={disabled}
                aria-label="Rimuovi codice Partner"
                className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-av-line text-av-muted transition hover:border-white/20 hover:text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          <p
            className={`mt-2 text-xs ${invalid ? 'text-red-300' : 'text-av-muted/80'}`}
            aria-live="polite"
          >
            {invalid
              ? 'Codice non valido: usa 4-32 caratteri tra lettere, numeri e trattini.'
              : empty
                ? 'Codice facoltativo.'
                : 'Codice pronto: verrà verificato al momento del pagamento.'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
