'use client';

import { useState, useTransition } from 'react';
import { AlertTriangle, Check, KeyRound, Loader2, PauseCircle, Rocket, Save, ShieldCheck, Timer } from 'lucide-react';
import {
  PARTNER_PROGRAM_STATUS_DESCRIPTIONS,
  PARTNER_PROGRAM_STATUS_LABELS,
  PARTNER_PROGRAM_STATUS_ORDER,
  PARTNER_RELEASE_CONDITIONS,
  isPartnerSignupEnabled,
  type PartnerProgramAdminState,
  type PartnerProgramStatus,
} from '@/lib/partner/program-shared';
import { actionSetPartnerProgramStatus, actionSetPartnerSignupRelease } from './actions';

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
  const [signupReleased, setSignupReleased] = useState<boolean>(initial.signupReleased);
  const [releasedBy, setReleasedBy] = useState<string | null>(initial.signupReleasedBy);
  const [releasedAtIso, setReleasedAtIso] = useState<string | null>(initial.signupReleasedAtIso);
  const [releaseAck, setReleaseAck] = useState(false);
  const [releaseFeedback, setReleaseFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [releasePending, startRelease] = useTransition();

  const signupEnabled = isPartnerSignupEnabled(current, signupReleased);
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

  function toggleRelease(enable: boolean) {
    if (releasePending) return;
    setReleaseFeedback(null);
    startRelease(async () => {
      const res = await actionSetPartnerSignupRelease(enable);
      if (res.ok) {
        setSignupReleased(res.signupReleased ?? enable);
        setReleasedBy(null);
        setReleasedAtIso(enable ? new Date().toISOString() : null);
        setReleaseAck(false);
        setReleaseFeedback({ kind: 'ok', text: res.message ?? 'Aggiornato.' });
      } else {
        setReleaseFeedback({ kind: 'error', text: res.error ?? 'Errore durante il salvataggio.' });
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
          <p className="font-semibold text-av-yellow">Apertura effettiva: gate fail-closed a due condizioni</p>
          <p className="mt-1">
            Iscrizioni e attribuzioni diventano operative lato server solo quando lo stato è{' '}
            <strong>Attivo</strong> <em>e</em> l&apos;autorizzazione di rilascio &egrave; stata
            registrata qui sotto. Il gate &egrave; fail-closed: senza entrambe le condizioni
            nulla viene aperto, e nessun cambio di stato o variabile d&apos;ambiente pu&ograve;
            attivare il programma.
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

      {/* Autorizzazione di rilascio definitivo (fail-closed) */}
      <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
              Autorizzazione di rilascio definitivo
            </p>
            <p className="mt-2 flex items-center gap-2 font-display text-lg font-semibold text-white">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
                  signupReleased
                    ? 'border-av-green-deep/60 text-av-green'
                    : 'border-av-yellow-deep/50 text-av-yellow'
                }`}
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {signupReleased ? 'Rilascio autorizzato' : 'Rilascio non autorizzato'}
              </span>
            </p>
            <p className="mt-2 text-xs text-av-muted">
              {signupReleased
                ? `Autorizzato il ${formatDate(releasedAtIso)}${releasedBy ? ` · da ${releasedBy}` : ''}`
                : 'Il programma resta bloccato finché non viene autorizzato esplicitamente.'}
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2">
          {PARTNER_RELEASE_CONDITIONS.map((condition) => (
            <li key={condition} className="flex items-start gap-2 text-xs leading-relaxed text-av-muted">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none text-av-green" aria-hidden="true" />
              <span>{condition}</span>
            </li>
          ))}
        </ul>

        {!signupReleased ? (
          <label className="mt-4 flex items-start gap-2 text-xs text-av-muted">
            <input
              type="checkbox"
              checked={releaseAck}
              onChange={(e) => setReleaseAck(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-av-green"
            />
            <span>
              Confermo che le condizioni di rilascio sopra elencate sono soddisfatte e che
              l&apos;apertura &egrave; autorizzata. Registro la mia autorizzazione come
              amministratore.
            </span>
          </label>
        ) : null}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          {!signupReleased ? (
            <button
              type="button"
              onClick={() => toggleRelease(true)}
              disabled={!releaseAck || releasePending || current !== 'ATTIVO'}
              title={current !== 'ATTIVO' ? 'Imposta prima lo stato su Attivo.' : undefined}
              className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm disabled:cursor-not-allowed sm:w-auto"
            >
              {releasePending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              Autorizza apertura definitiva
            </button>
          ) : (
            <button
              type="button"
              onClick={() => toggleRelease(false)}
              disabled={releasePending}
              className="btn-ghost w-full justify-center gap-2 text-sm disabled:cursor-not-allowed sm:w-auto"
            >
              {releasePending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
              )}
              Revoca rilascio
            </button>
          )}
        </div>

        {current !== 'ATTIVO' && !signupReleased ? (
          <p className="mt-3 text-xs text-av-yellow">
            Lo stato del programma non &egrave; &laquo;Attivo&raquo;: il rilascio pu&ograve; essere
            autorizzato solo dopo aver impostato lo stato su Attivo.
          </p>
        ) : null}

        {releaseFeedback ? (
          <p
            className={`mt-3 rounded-xl border px-4 py-3 text-sm ${
              releaseFeedback.kind === 'ok'
                ? 'border-av-green-deep/50 bg-av-green/[0.06] text-av-green'
                : 'border-red-500/40 bg-red-500/[0.06] text-red-300'
            }`}
          >
            {releaseFeedback.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}
