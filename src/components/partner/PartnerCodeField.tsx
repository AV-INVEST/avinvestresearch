'use client';

import { useState, type ClipboardEvent } from 'react';
import { BadgePercent, ChevronDown, X } from 'lucide-react';
import {
  PARTNER_CODE_PREFIX,
  extractPartnerCodeBody,
  toFullPartnerCode,
  isPartnerCodeValid,
} from '@/lib/partner/code-input';

export { normalizePartnerCode, isPartnerCodeValid } from '@/lib/partner/code-input';

/**
 * Campo facoltativo "Hai un codice Partner?" riusato dai checkout idonei.
 *
 * Il prefisso `AVP-` è fisso e non modificabile: l'utente digita soltanto gli
 * 8 caratteri successivi. Il codice NON è un coupon e non modifica il prezzo:
 * è un semplice riferimento di attribuzione verificato lato server alla
 * creazione della sessione di pagamento. Qui è applicato solo un riscontro
 * locale sul FORMATO (non sull'esistenza del Partner).
 */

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
  const body = extractPartnerCodeBody(value);
  const fullCode = toFullPartnerCode(body);
  const empty = body.length === 0;
  const invalid = !empty && !isPartnerCodeValid(fullCode);

  const handleChange = (raw: string) => {
    const nextBody = extractPartnerCodeBody(raw);
    onChange(nextBody ? toFullPartnerCode(nextBody) : '');
  };

  // L'attributo `maxLength={8}` troncherebbe un codice completo incollato
  // (`AVP-XXXXXXXX`, 12 caratteri) PRIMA della normalizzazione. Intercettiamo
  // l'incolla, leggiamo il testo integrale dagli appunti e lo normalizziamo,
  // così il prefisso e gli 8 caratteri variabili non vengono persi.
  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text');
    if (!pasted) return;
    e.preventDefault();
    const input = e.currentTarget;
    const start = input.selectionStart ?? body.length;
    const end = input.selectionEnd ?? body.length;
    handleChange(`${body.slice(0, start)}${pasted}${body.slice(end)}`);
  };

  return (
    <div className="rounded-xl border border-av-line bg-av-bg-2/40">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-white sm:text-sm">
          <BadgePercent className="h-4 w-4 flex-none text-av-green" />
          <span className="truncate">Hai un codice Partner?</span>
          {!empty ? (
            <span className="flex-none rounded-full border border-av-green-deep/40 bg-av-green/10 px-2 py-0.5 font-mono text-[11px] font-medium text-av-green">
              {fullCode}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={`h-4 w-4 flex-none text-av-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <div id={panelId} className="border-t border-av-line/60 px-3 py-2.5">
          <p id={helpId} className="text-[11px] leading-snug text-av-muted">
            Facoltativo. Supporta un Partner senza costi aggiuntivi. Il codice non modifica il prezzo.
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <div
              className={`flex min-w-0 flex-1 items-center rounded-lg border bg-av-bg/70 transition ${
                invalid
                  ? 'border-red-500/50 focus-within:border-red-400'
                  : 'border-av-line focus-within:border-av-green-deep/60'
              }`}
            >
              <span
                aria-hidden="true"
                className="pl-3 pr-0.5 text-sm font-semibold tracking-wide text-av-muted select-none"
              >
                {PARTNER_CODE_PREFIX}
              </span>
              <input
                id={fieldId}
                aria-label="Codice Partner (8 caratteri dopo AVP-)"
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={8}
                value={body}
                disabled={disabled}
                onChange={(e) => handleChange(e.target.value)}
                onPaste={handlePaste}
                aria-describedby={helpId}
                aria-invalid={invalid}
                placeholder="XXXXXXXX"
                className="min-w-0 flex-1 bg-transparent py-2 pr-3 font-mono text-sm uppercase tracking-wide text-white outline-none placeholder:text-av-muted/60 disabled:opacity-50"
              />
            </div>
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
            className={`mt-1.5 text-[11px] leading-snug ${invalid ? 'text-red-300' : 'text-av-muted/80'}`}
            aria-live="polite"
          >
            {invalid
              ? 'Formato non valido: servono 8 caratteri dopo AVP-.'
              : empty
                ? 'Puoi procedere anche senza codice.'
                : 'Formato valido. La verifica del Partner avviene al momento del pagamento.'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
