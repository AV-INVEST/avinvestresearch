'use client';

import { useState } from 'react';
import { ChartCandlestick, LineChart, Target } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

/**
 * Tre livelli progressivi di analisi dello stesso scenario di mercato.
 * Ogni fase è un'immagine statica già presente in /public/assets:
 * nessun ridisegno, nessuna deformazione, nessuna libreria grafica.
 */
const phases = [
  {
    n: '01',
    label: 'Prezzo',
    icon: ChartCandlestick,
    img: '/assets/trading-01-neutro.webp',
    alt: 'Grafico di mercato neutro: il solo movimento del prezzo',
    text: 'Il prezzo si muove. Ma cosa sta succedendo?',
  },
  {
    n: '02',
    label: 'Analisi',
    icon: LineChart,
    img: '/assets/trading-02-contesto.webp',
    alt: 'Lo stesso grafico con struttura di mercato e livelli chiave evidenziati',
    text: 'Individua la struttura del mercato e i livelli chiave.',
  },
  {
    n: '03',
    label: 'Operatività',
    icon: Target,
    img: '/assets/trading-03-gestione-rischio.webp',
    alt: 'Lo stesso grafico con ingresso, stop loss e obiettivo definiti',
    text: 'Definisci ingresso, stop loss e obiettivo prima di agire.',
  },
] as const;

export default function Positioning() {
  const [active, setActive] = useState(0);

  return (
    <section id="posizionamento" className="relative py-14 sm:py-32 scroll-mt-28" aria-labelledby="pos-heading">
      <div className="container-page">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">Perché AV‑INVEST</span>
          <h2 id="pos-heading" className="mt-5 heading-lg">
            Stesso grafico.
            <br />
            <span className="text-av-green">Un altro modo di leggerlo.</span>
          </h2>
        </div>

        <GlassCard
          className="mx-auto mt-10 w-full min-w-0 max-w-4xl overflow-hidden border border-white/5 sm:mt-14"
          style={{
            backgroundImage:
              'radial-gradient(1000px 400px at 50% 0%, rgba(0,255,106,0.06), transparent 60%)',
          }}
        >
          <div aria-hidden="true" className="absolute -right-24 -top-24 h-52 w-52 rounded-full bg-av-green/10 blur-3xl" />

          <div className="relative p-3.5 w-full min-w-0 sm:p-6">
            {/* Contenitore grafico: aspect-ratio intrinseco 1448×1086, quindi nessun ritaglio né layout shift. */}
            <div
              className="relative w-full overflow-hidden rounded-xl border border-av-line bg-black"
              style={{ aspectRatio: '1448 / 1086' }}
            >
              {phases.map((phase, i) => (
                <img
                  key={phase.n}
                  src={phase.img}
                  alt={phase.alt}
                  width={1448}
                  height={1086}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className={`absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none ${
                    i === active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              ))}
            </div>

            {/* Tre controlli simmetrici: stessa larghezza, numerati, con icona e stato attivo verde. */}
            <div
              role="group"
              aria-label="Livelli di analisi del grafico"
              className="mt-3.5 grid grid-cols-3 gap-1.5 sm:mt-4 sm:gap-2.5"
            >
              {phases.map(({ n, label, icon: Icon }, i) => {
                const on = i === active;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={on}
                    aria-controls="pos-phase-desc"
                    onClick={() => setActive(i)}
                    className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-colors duration-200 focus-visible:outline-av-green sm:flex-row sm:justify-center sm:gap-2.5 sm:px-3 sm:py-3 ${
                      on
                        ? 'border-av-green-deep/60 bg-av-green/10 text-av-green'
                        : 'border-av-line bg-av-bg-2/40 text-av-muted hover:border-av-green-deep/40 hover:text-white'
                    }`}
                  >
                    <span
                      className={`grid h-7 w-7 flex-none place-items-center rounded-lg border transition-colors duration-200 sm:h-8 sm:w-8 ${
                        on ? 'border-av-green-deep/50 bg-av-green/10 text-av-green' : 'border-av-line text-av-muted'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block font-mono text-[10px] leading-tight ${on ? 'text-av-green' : 'text-av-muted/70'}`}>
                        {n}
                      </span>
                      <span className="block text-xs font-semibold leading-tight sm:text-sm">{label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/*
              Descrizione della fase attiva. Le tre varianti restano impilate
              nella stessa cella di griglia: l'altezza è sempre quella del testo
              più lungo, quindi il cambio di fase non muove i contenuti vicini.
            */}
            <div id="pos-phase-desc" aria-live="polite" className="mt-4 grid sm:mt-5">
              {phases.map((phase, i) => (
                <p
                  key={phase.n}
                  className={`col-start-1 row-start-1 text-center text-sm leading-relaxed text-av-muted sm:text-base ${
                    i === active ? '' : 'invisible'
                  }`}
                >
                  {phase.text}
                </p>
              ))}
            </div>
          </div>
        </GlassCard>

        <p className="mx-auto mt-5 max-w-2xl text-center text-[11px] leading-relaxed text-av-muted/80 sm:text-xs">
          Esempio didattico illustrativo. Non costituisce un segnale operativo né una promessa di rendimento.
        </p>
      </div>
    </section>
  );
}
