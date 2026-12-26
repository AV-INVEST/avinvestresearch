'use client';

import { useState } from 'react';
import { Lock } from 'lucide-react';

type PreviewTab = 'preview' | 'full';

/** Geometria della candela rialzista (viewBox 340 × 260). */
const CANDLE = {
  cx: 170,
  bodyW: 38,
  high: 40,
  close: 94,
  open: 166,
  low: 224,
} as const;

const V_GRID = Array.from({ length: 11 }, (_, i) => 20 + i * 30);
const H_GRID = Array.from({ length: 9 }, (_, i) => 20 + i * 28);

/** Etichette anatomiche: lato destro per massimo/chiusura, sinistro per apertura/minimo. */
const LABELS: { key: string; text: string; y: number; side: 'left' | 'right' }[] = [
  { key: 'massimo', text: 'MASSIMO', y: CANDLE.high, side: 'right' },
  { key: 'chiusura', text: 'CHIUSURA', y: CANDLE.close, side: 'right' },
  { key: 'apertura', text: 'APERTURA', y: CANDLE.open, side: 'left' },
  { key: 'minimo', text: 'MINIMO', y: CANDLE.low, side: 'left' },
];

export default function TradingStarterPreview() {
  const [tab, setTab] = useState<PreviewTab>('preview');
  const isPreview = tab === 'preview';

  return (
    <div className="relative p-5 sm:p-6">
      {/* Header compatto */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="eyebrow">Anteprima della guida</span>
          <p className="mt-3 font-display text-lg font-semibold leading-tight text-white sm:text-xl">
            Impara a leggere le candele.
          </p>
        </div>
        <span className="chip flex-none border-av-green-deep/40 bg-av-green/10 text-av-green">
          20 pagine
        </span>
      </div>

      {/* Switch interattivo */}
      <div
        role="group"
        aria-label="Modalità di visualizzazione della guida"
        className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-av-line bg-av-bg-2/60 p-1"
      >
        {(
          [
            { id: 'preview', label: 'Anteprima' },
            { id: 'full', label: 'Guida completa' },
          ] as const
        ).map((opt) => {
          const active = tab === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(opt.id)}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors duration-200 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-av-green sm:text-sm ${
                active
                  ? 'bg-av-green text-black'
                  : 'text-av-muted hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Area dei due stati: altezza fissa, nessun salto di layout */}
      <div className="relative mt-4 h-[300px] sm:h-[400px]">
        {/* STATO 1 — Anteprima didattica */}
        <div
          aria-hidden={!isPreview}
          className={`absolute inset-0 flex flex-col gap-3 transition-opacity duration-300 ease-out ${
            isPreview ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <div className="relative mx-auto min-h-0 w-full max-w-[420px] flex-1 overflow-hidden rounded-2xl border border-av-line bg-av-bg">
            <svg
              viewBox="0 0 340 260"
              className="h-full w-full"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Candela giapponese rialzista con etichette tecniche: massimo, chiusura, apertura, minimo"
            >
              <defs>
                <linearGradient id="tsCandleBody" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00ff6a" stopOpacity="0.98" />
                  <stop offset="100%" stopColor="#00b352" stopOpacity="0.9" />
                </linearGradient>
              </defs>

              <rect x={0} y={0} width={340} height={260} rx={14} fill="#050705" />

              {/* Griglia finanziaria discreta */}
              <g opacity={0.45}>
                {V_GRID.map((x) => (
                  <line
                    key={`v${x}`}
                    x1={x}
                    x2={x}
                    y1={16}
                    y2={244}
                    stroke="#00ff6a"
                    strokeOpacity={0.06}
                    strokeWidth={1}
                  />
                ))}
                {H_GRID.map((y) => (
                  <line
                    key={`h${y}`}
                    x1={16}
                    x2={324}
                    y1={y}
                    y2={y}
                    stroke="#00ff6a"
                    strokeOpacity={0.06}
                    strokeWidth={1}
                  />
                ))}
              </g>

              {/* Candela rialzista */}
              <line
                x1={CANDLE.cx}
                x2={CANDLE.cx}
                y1={CANDLE.high}
                y2={CANDLE.low}
                stroke="#00ff6a"
                strokeWidth={2.4}
                strokeLinecap="round"
              />
              <rect
                x={CANDLE.cx - CANDLE.bodyW / 2}
                y={CANDLE.close}
                width={CANDLE.bodyW}
                height={CANDLE.open - CANDLE.close}
                rx={2}
                fill="url(#tsCandleBody)"
                stroke="#00ff6a"
                strokeWidth={1.4}
              />

              {/* Connettori ed etichette */}
              {LABELS.map((l) => {
                const right = l.side === 'right';
                const xEnd = right ? 236 : 104;
                const labelX = right ? 244 : 96;
                return (
                  <g key={l.key}>
                    <line
                      x1={CANDLE.cx}
                      x2={xEnd}
                      y1={l.y}
                      y2={l.y}
                      stroke="#7dffb4"
                      strokeOpacity={0.5}
                      strokeWidth={1}
                    />
                    <circle
                      cx={CANDLE.cx}
                      cy={l.y}
                      r={2.4}
                      fill="#00ff6a"
                    />
                    <circle
                      cx={xEnd}
                      cy={l.y}
                      r={2.2}
                      fill="#7dffb4"
                      fillOpacity={0.85}
                    />
                    <text
                      x={labelX}
                      y={l.y + 4}
                      fontSize={12}
                      fontFamily="ui-monospace, Menlo, monospace"
                      letterSpacing="1"
                      fill="#b9ffd6"
                      textAnchor={right ? 'start' : 'end'}
                    >
                      {l.text}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="text-center">
            <p className="text-xs font-medium text-white/90 sm:text-sm">
              &ldquo;Ogni candela racconta come si è mosso il prezzo.&rdquo;
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-av-muted/80">
              Anteprima didattica illustrativa · non è una pagina del PDF
            </p>
          </div>
        </div>

        {/* STATO 2 — Guida completa */}
        <div
          aria-hidden={isPreview}
          className={`absolute inset-0 flex flex-col items-center justify-center gap-5 text-center transition-opacity duration-300 ease-out ${
            isPreview ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <div className="relative h-[152px] w-[176px]">
            <div
              className="absolute inset-0 rounded-lg border border-av-line/70 bg-av-bg-2/60"
              style={{ transform: 'rotate(-7deg) translate(-10px, 8px)' }}
            />
            <div
              className="absolute inset-0 rounded-lg border border-av-line/80 bg-av-bg-2/80"
              style={{ transform: 'rotate(4deg) translate(9px, 2px)' }}
            />
            <div
              className="absolute inset-0 overflow-hidden rounded-lg border border-av-line bg-av-surface/90 p-4"
              style={{ boxShadow: '0 18px 40px -20px rgba(0,0,0,0.9)' }}
            >
              <div className="h-2 w-1/2 rounded bg-av-line" />
              <div className="mt-3 space-y-2 opacity-70">
                <div className="h-1.5 w-full rounded bg-av-line blur-[1.5px]" />
                <div className="h-1.5 w-4/5 rounded bg-av-line blur-[1.5px]" />
                <div className="h-1.5 w-11/12 rounded bg-av-line blur-[1.5px]" />
                <div className="h-1.5 w-2/3 rounded bg-av-line blur-[1.5px]" />
                <div className="h-1.5 w-5/6 rounded bg-av-line blur-[1.5px]" />
              </div>
            </div>
            <div className="absolute inset-0 grid place-items-center">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-av-green-deep/60 bg-av-bg/85 text-av-green shadow-glow-green-sm">
                <Lock className="h-5 w-5" />
              </span>
            </div>
          </div>

          <div>
            <p className="font-display text-base font-semibold text-white sm:text-lg">
              Il resto è nella guida.
            </p>
            <p className="mt-1 text-sm text-av-muted">
              20 pagine per imparare a leggere i mercati.
            </p>
          </div>
        </div>
      </div>

      {/* Info essenziali, senza duplicazioni */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-av-line pt-5">
        <span className="chip">Licenza personale</span>
        <span className="chip">Accesso illimitato</span>
      </div>
    </div>
  );
}
