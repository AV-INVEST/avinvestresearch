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

/**
 * Aliquota IVA usata SOLO per la simulazione (il motore economico reale usa
 * l'IVA effettiva rilevata da Stripe). Il volume è espresso al LORDO: il netto
 * si ottiene dividendo per 1,22 con aritmetica intera (nessun float).
 */
const SIMULATED_VAT_PERCENT = 22;

/** Netto (centesimi) dal volume lordo ipotetico, scorporando l'IVA simulata. */
function netFromGrossCents(grossCents: number): number {
  return Math.round((grossCents * 100) / (100 + SIMULATED_VAT_PERCENT));
}

const SLIDER_ID = 'partner-sim-volume';
const NOTE_ID = 'partner-sim-note';

export default function PotentialSimulator() {
  const [volumeEur, setVolumeEur] = useState(DEFAULT_VOLUME_EUR);

  // Calcoli interamente locali (nessuna rete): centesimi interi, nessun float.
  // Il volume lordo viene scorporato dell'IVA simulata; compensi e punti sono
  // calcolati sul netto risultante (coerenti con il motore economico reale).
  const volumeCents = volumeEur * 100;
  const netVolumeCents = netFromGrossCents(volumeCents);
  const commissionCents = commissionForBaseCents(netVolumeCents);
  const points = partnerPointsFromVolumeCents(netVolumeCents);

  const maxCommissionCents = commissionForBaseCents(netFromGrossCents(MAX_VOLUME_EUR * 100));
  const fillPct =
    maxCommissionCents > 0 ? Math.min(100, (commissionCents / maxCommissionCents) * 100) : 0;
  const thresholdPct =
    maxCommissionCents > 0 ? (PARTNER_PAYOUT_THRESHOLD_CENTS / maxCommissionCents) * 100 : 0;

  const thresholdReached = commissionCents >= PARTNER_PAYOUT_THRESHOLD_CENTS;
  const remainingCents = Math.max(0, PARTNER_PAYOUT_THRESHOLD_CENTS - commissionCents);

  const results = [
    {
      label: `Compensi stimati (${PARTNER_COMMISSION_PERCENT}%)`,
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
            Sposta il cursore per simulare le commissioni teoriche sul volume delle vendite.
          </p>
        </div>

        {/* Slider */}
        <div className="mt-6">
          <label
            htmlFor={SLIDER_ID}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
          >
            <span className="text-sm font-medium text-white">
              Volume ipotetico di vendite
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

        {/* Risultati: due colonne simmetriche anche su mobile */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {results.map(({ label, value, highlight }) => (
            <div
              key={label}
              className={
                highlight
                  ? 'flex h-full flex-col items-center justify-center rounded-xl border border-av-green-deep/60 bg-av-green/10 px-3 py-3 text-center'
                  : 'flex h-full flex-col items-center justify-center rounded-xl border border-av-line bg-av-bg-2/50 px-3 py-3 text-center'
              }
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-av-muted">
                {label}
              </p>
              <p
                className={
                  highlight
                    ? 'mt-1 font-display text-xl font-semibold tabular-nums break-words text-av-green sm:text-2xl'
                    : 'mt-1 font-display text-xl font-semibold tabular-nums break-words text-white sm:text-2xl'
                }
              >
                {value}
              </p>
            </div>
          ))}
        </div>

        {/* Barra di avanzamento con soglia minima e assenza di tetto massimo */}
        <div className="mt-5">
          <div className="flex items-center justify-between gap-3 text-[11px] font-medium uppercase tracking-wider text-av-muted">
            <span>Soglia payout</span>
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

        {/* Stato rispetto alla soglia: testo dinamico e breve */}
        <p className="mt-2 text-center text-sm" aria-live="polite">
          {thresholdReached ? (
            <span className="font-medium text-av-green">Puoi richiedere il payout</span>
          ) : (
            <span className="text-av-muted">
              Mancano{' '}
              <span className="font-semibold tabular-nums text-white">
                {formatEuroCents(remainingCents)}
              </span>{' '}
              al payout
            </span>
          )}
        </p>

        {/* Elemento visivo premium (solo estetico, non interattivo) mostrato
            esclusivamente al raggiungimento della soglia di payout. */}
        {thresholdReached && (
          <span
            aria-hidden="true"
            className="mx-auto mt-3 flex w-full max-w-xs items-center justify-center gap-2 rounded-xl border border-[#C9A961]/60 bg-gradient-to-b from-[#C9A961]/25 to-[#C9A961]/5 px-4 py-2.5 text-sm font-semibold uppercase tracking-wider text-[#EBD9A8] shadow-glow-gold-sm sm:w-auto sm:px-6"
          >
            <Target className="h-4 w-4" aria-hidden="true" />
            Richiedi payout
          </span>
        )}

        {/* Note essenziali */}
        <div
          id={NOTE_ID}
          className="mt-4 space-y-2 rounded-xl border border-av-line bg-av-bg-2/50 px-4 py-3 text-xs leading-relaxed text-av-muted"
        >
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 h-3.5 w-3.5 flex-none text-av-green" aria-hidden="true" />
            <span>Il tuo potenziale non si ferma a {MAX_VOLUME_EUR.toLocaleString('it-IT')} € di vendite.</span>
          </p>
          <p>
            Simulazione con IVA al 22%. Compensi e punti sono calcolati sulle vendite al netto
            dell&apos;IVA effettiva.
          </p>
          <p>
            Simulazione matematica, non promessa di guadagno. I punti sono solo informativi. I
            compensi non prevedono un tetto massimo.
          </p>
        </div>
      </GlassCard>
    </section>
  );
}
