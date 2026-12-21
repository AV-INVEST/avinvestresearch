'use client';

import { useState, useTransition } from 'react';
import { AlertTriangle, Check, Loader2, PauseCircle, Rocket, Save, ShieldCheck, Timer } from 'lucide-react';
import {
  PARTNER_PROGRAM_STATUS_DESCRIPTIONS,
  PARTNER_PROGRAM_STATUS_LABELS,
  PARTNER_PROGRAM_STATUS_ORDER,
  isPartnerSignupEnabled,
  type PartnerProgramAdminState,
  type PartnerProgramStatus,
} from '@/lib/partner/program-shared';
import { actionSetPartnerProgramStatus } from './actions';

const STATUS_ICON: Record<PartnerProgramStatus, typeof Timer> = {
  IN_ARRIVO: Timer,
  ATTIVO: Rocket,
  SOSPESO: PauseCircle,
};

const STATUS_ACCENT: Record<PartnerProgramStatus, string> = {
  IN_ARRIVO: 'border-av-yellow-deep/50 text-av-yellow',
  ATTIVO: 'border-av-green-deep/60 text-av-green',
  SOSPESO: 'border-red-500/40 text-red-300',
};

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('it-IT', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Rome',
  }).format(d);
}

export default function PartnerManager({ initial }: { initial: PartnerProgramAdminState }) {
  const [current, setCurrent] = useState<PartnerProgramStatus>(initial.status);
  const [selected, setSelected] = useState<PartnerProgramStatus>(initial.status);
  const [updatedBy, setUpdatedBy] = useState<string | null>(initial.updatedBy);
  const [updatedAtIso, setUpdatedAtIso] = useState<string | null>(initial.updatedAtIso);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const signupEnabled = isPartnerSignupEnabled(current);
  const dirty = selected !== current;
  const CurrentIcon = STATUS_ICON[current];

  function apply() {
    if (!dirty || pending) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await actionSetPartnerProgramStatus(selected);
      if (res.ok && res.status) {
        setCurrent(res.status);
        setSelected(res.status);
        setUpdatedBy(null);
        setUpdatedAtIso(new Date().toISOString());
        setFeedback({ kind: 'ok', text: res.message ?? 'Stato aggiornato.' });
      } else {
        setFeedback({ kind: 'error', text: res.error ?? 'Errore durante il salvataggio.' });
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Stato corrente */}
      <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
              Stato attuale del programma
            </p>
            <p className="mt-2 flex items-center gap-2 font-display text-xl font-semibold text-white">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${STATUS_ACCENT[current]}`}>
                <CurrentIcon className="h-4 w-4" aria-hidden="true" />
                {PARTNER_PROGRAM_STATUS_LABELS[current]}
              </span>
            </p>
            <p className="mt-2 text-xs text-av-muted">
              Ultima modifica: {formatDate(updatedAtIso)}
              {updatedBy ? ` · da ${updatedBy}` : ''}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
              signupEnabled
                ? 'border-av-green-deep/50 bg-av-green/10 text-av-green'
                : 'border-av-line bg-av-bg-2/60 text-av-muted'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {signupEnabled ? 'Iscrizioni attive' : 'Iscrizioni bloccate'}
          </span>
        </div>
      </div>

      {/* Avviso apertura */}
      <div className="flex items-start gap-3 rounded-2xl border border-av-yellow-deep/40 bg-av-yellow/[0.06] p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-av-yellow" aria-hidden="true" />
        <div className="min-w-0 text-sm leading-relaxed text-av-yellow/90">
          <p className="font-semibold text-av-yellow">Apertura effettiva subordinata ai controlli lato server</p>
          <p className="mt-1">
            Le iscrizioni e le attribuzioni delle vendite restano bloccate lato server finch&eacute;
            il sistema operativo completo non sar&agrave; implementato e verificato. Anche
            impostando lo stato su <strong>Attivo</strong>, nessuna iscrizione o commissione
            diventa operativa finch&eacute; tale condizione non &egrave; soddisfatta. Questo
            pannello gestisce esclusivamente lo stato persistente del programma.
          </p>
        </div>
      </div>

      {/* Selezione stato */}
      <div className="grid gap-3 sm:grid-cols-3">
        {PARTNER_PROGRAM_STATUS_ORDER.map((status) => {
          const Icon = STATUS_ICON[status];
          const isSelected = selected === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setSelected(status)}
              aria-pressed={isSelected}
              className={`flex flex-col rounded-2xl border p-4 text-left transition-all duration-200 ${
                isSelected
                  ? 'border-av-green-deep/60 bg-av-green/[0.06] shadow-glow-green-sm'
                  : 'border-av-line bg-av-bg-2/40 hover:border-av-green-deep/40 hover:bg-av-surface/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-2 text-sm font-semibold ${STATUS_ACCENT[status]}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {PARTNER_PROGRAM_STATUS_LABELS[status]}
                </span>
                <span
                  className={`grid h-5 w-5 flex-none place-items-center rounded-full border ${
                    isSelected ? 'border-av-green bg-av-green text-black' : 'border-av-line text-transparent'
                  }`}
                  aria-hidden="true"
                >
                  <Check className="h-3 w-3" />
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-av-muted">
                {PARTNER_PROGRAM_STATUS_DESCRIPTIONS[status]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Azione */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-av-muted">
          {dirty
            ? `Selezionato: ${PARTNER_PROGRAM_STATUS_LABELS[selected]}. Applica per confermare.`
            : 'Lo stato selezionato corrisponde a quello attuale.'}
        </p>
        <button
          type="button"
          onClick={apply}
          disabled={!dirty || pending}
          className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm disabled:cursor-not-allowed sm:w-auto"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          Applica stato
        </button>
      </div>

      {feedback ? (
        <p
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.kind === 'ok'
              ? 'border-av-green-deep/50 bg-av-green/[0.06] text-av-green'
              : 'border-red-500/40 bg-red-500/[0.06] text-red-300'
          }`}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}
