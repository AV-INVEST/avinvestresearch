'use client';

/**
 * Simulatore pubblico "Scopri il tuo potenziale".
 *
 * Strumento puramente matematico e informativo: TUTTI i calcoli avvengono solo
 * nel browser con stato locale, senza alcuna richiesta di rete, chiamata API o
 * accesso al database. Non costituisce una previsione né una promessa di
 * guadagno: i punti mostrati sono informativi e privi di valore monetario
 * autonomo (nessun premio, sconto, bonus o livello).
 */
import { useState } from 'react';
import { Infinity as InfinityIcon, Info, Sparkles, Target } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import { commissionForBaseCents } from '@/lib/partner/economics';
import {
  PARTNER_COMMISSION_PERCENT,
  PARTNER_PAYOUT_THRESHOLD_CENTS,
  PARTNER_PAYOUT_THRESHOLD_EUR,
  formatEuroCents,
  partnerPointsFromVolumeCents,
} from '@/lib/partner/program-shared';

/** Estremi dello SLIDER: limite della sola simulazione, non del programma. */
const MIN_VOLUME_EUR = 0;
const MAX_VOLUME_EUR = 5000;
const STEP_VOLUME_EUR = 100;
const DEFAULT_VOLUME_EUR = 2500;

const SLIDER_ID = 'partner-sim-volume';
const NOTE_ID = 'partner-sim-note';

export default function PotentialSimulator() {
  const [volumeEur, setVolumeEur] = useState(DEFAULT_VOLUME_EUR);

  // Calcoli interamente locali (nessuna rete): centesimi interi, nessun float.
  const volumeCents = volumeEur * 100;
  const commissionCents = commissionForBaseCents(volumeCents);
  const points = partnerPointsFromVolumeCents(volumeCents);

  const maxCommissionCents = commissionForBaseCents(MAX_VOLUME_EUR * 100);
  const fillPct =
    maxCommissionCents > 0 ? Math.min(100, (commissionCents / maxCommissionCents) * 100) : 0;
  const thresholdPct =
    maxCommissionCents > 0 ? (PARTNER_PAYOUT_THRESHOLD_CENTS / maxCommissionCents) * 100 : 0;

  const thresholdReached = commissionCents >= PARTNER_PAYOUT_THRESHOLD_CENTS;
  const remainingCents = Math.max(0, PARTNER_PAYOUT_THRESHOLD_CENTS - commissionCents);

  const results = [
    { label: 'Volume ipotetico', value: formatEuroCents(volumeCents), highlight: false },
    {
      label: `Commissioni (${PARTNER_COMMISSION_PERCENT}%)`,
      value: formatEuroCents(commissionCents),
      highlight: true,
    },
    { label: 'Punti informativi', value: String(points), highlight: false },
  ];

  return (
    <section aria-labelledby="partner-sim-title" className="mt-12 sm:mt-14">
      <GlassCard className="mx-auto max-w-3xl animate-fade-in-up p-5 motion-reduce:animate-none sm:p-7">
        <div className="text-center">
          <span className="eyebrow">
            <Sparkles className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
            Simulatore
          </span>
          <h2 id="partner-sim-title" className="mt-4 heading-md">
            Scopri il tuo <span className="text-av-green">potenziale</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-av-muted">
            Sposta il cursore per simulare le commissioni teoriche sul volume delle vendite valide
            commissionabili.
          </p>
        </div>

        {/* Slider */}
        <div className="mt-6">
          <label
            htmlFor={SLIDER_ID}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
          >
            <span className="text-sm font-medium text-white">
              Volume ipotetico di vendite valide
            </span>
            <span className="font-display text-xl font-semibold tabular-nums text-av-green">
              {formatEuroCents(volumeCents)}
            </span>
          </label>
          <input
            id={SLIDER_ID}
            type="range"
            min={MIN_VOLUME_EUR}
            max={MAX_VOLUME_EUR}
            step={STEP_VOLUME_EUR}
            value={volumeEur}
            onChange={(event) => setVolumeEur(Number(event.target.value))}
            aria-describedby={NOTE_ID}
            className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-av-surface accent-av-green [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-av-green [&::-webkit-slider-thumb]:shadow-glow-green-sm [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-av-green"
          />
          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-av-muted">
            <span>{MIN_VOLUME_EUR} €</span>
            <span>{MAX_VOLUME_EUR} €</span>
          </div>
        </div>

        {/* Risultati */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {results.map(({ label, value, highlight }) => (
            <div
              key={label}
              className={
                highlight
                  ? 'rounded-xl border border-av-green-deep/60 bg-av-green/10 px-4 py-3'
                  : 'rounded-xl border border-av-line bg-av-bg-2/50 px-4 py-3'
              }
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-av-muted">
                {label}
              </p>
              <p
                className={
                  highlight
                    ? 'mt-1 font-display text-2xl font-semibold tabular-nums break-words text-av-green'
                    : 'mt-1 font-display text-2xl font-semibold tabular-nums break-words text-white'
                }
              >
                {value}
              </p>
            </div>
          ))}
        </div>

        {/* Barra di avanzamento con soglia minima e assenza di tetto massimo */}
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3 text-[11px] font-medium uppercase tracking-wider text-av-muted">
            <span>Avanzamento verso la soglia di liquidazione</span>
            <span className="flex items-center gap-1 text-av-green">
              <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" />
              nessun tetto
            </span>
          </div>
          <div
            className="relative mt-2 h-3 w-full overflow-hidden rounded-full border border-av-line bg-av-bg-2"
            role="img"
            aria-label={`Avanzamento delle commissioni teoriche verso la soglia di liquidazione di ${PARTNER_PAYOUT_THRESHOLD_EUR} euro`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-av-green-deep via-av-green to-av-green"
              style={{ width: `${fillPct}%` }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-white/70"
              style={{ left: `${thresholdPct}%` }}
            />
          </div>
          <div className="relative mt-1 h-4 text-[11px] text-av-muted">
            <span
              className="absolute -translate-x-1/2 whitespace-nowrap"
              style={{ left: `${thresholdPct}%` }}
            >
              Soglia {PARTNER_PAYOUT_THRESHOLD_EUR} €
            </span>
          </div>
        </div>

        {/* Stato rispetto alla soglia */}
        <p
          className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
          aria-live="polite"
        >
          {thresholdReached ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-av-green-deep/60 bg-av-green/10 px-3 py-1 text-xs font-semibold text-av-green">
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              Soglia raggiunta
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-av-line bg-av-surface/50 px-3 py-1 text-xs font-semibold text-av-muted">
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              Mancano {formatEuroCents(remainingCents)}
            </span>
          )}
          <span className="text-av-muted">
            saldo teorico liquidabile rispetto alla soglia minima di {PARTNER_PAYOUT_THRESHOLD_EUR} €.
          </span>
        </p>

        {/* Esempio illustrativo e note */}
        <div
          id={NOTE_ID}
          className="mt-5 rounded-xl border border-av-line bg-av-bg-2/50 px-4 py-3 text-xs leading-relaxed text-av-muted"
        >
          <p>
            Esempio illustrativo: 2.500 € di vendite valide → 250 € di commissioni → 250 punti →
            soglia di liquidazione raggiunta.
          </p>
          <p className="mt-2 flex items-start gap-2">
            <Info className="mt-0.5 h-3.5 w-3.5 flex-none text-av-green" aria-hidden="true" />
            <span>
              Il limite dello slider ({MAX_VOLUME_EUR.toLocaleString('it-IT')} €) riguarda solo
              questa simulazione: il programma non prevede un tetto massimo alle commissioni.
            </span>
          </p>
          <p className="mt-2">
            È una simulazione matematica, non una previsione né una promessa di guadagno. I punti
            sono informativi e non hanno valore monetario autonomo: nessun premio, sconto, bonus o
            livello.
          </p>
        </div>
      </GlassCard>
    </section>
  );
}
