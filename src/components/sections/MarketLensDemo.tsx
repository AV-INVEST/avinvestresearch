'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Activity,
  ChartCandlestick,
  ChartColumn,
  ChartLine,
  Clock,
  Crosshair,
  Gauge,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import SwipeCarousel from '@/components/ui/SwipeCarousel';
import GlassCard from '@/components/ui/GlassCard';

/** Funzionalità mostrate nella colonna destra della sezione. */
export type MarketLensFeature = { key: string; title: string; text: string };

/** Evidenziazioni SVG realmente identificabili negli screenshot. */
type OverlayId = 'sessions' | 'trend' | 'confluences' | 'breakout';

const featureIcons: Record<string, typeof TrendingUp> = {
  trend: TrendingUp,
  ema: ChartLine,
  candles: ChartCandlestick,
  'volume-profile': ChartColumn,
  sessions: Clock,
  atr: Gauge,
};

/** Collega le card delle funzionalità alle evidenziazioni del grafico. */
const featureOverlay: Record<string, OverlayId> = {
  sessions: 'sessions',
  trend: 'trend',
  ema: 'confluences',
};

const overlays: { id: OverlayId; label: string; icon: typeof TrendingUp; caption: string }[] = [
  {
    id: 'sessions',
    label: 'Sessioni',
    icon: Clock,
    caption:
      'Sydney, Tokyo, Europa e New York sono tracciate direttamente sul grafico: vedi dove si muove il mercato e in quali fasce orarie nascono i movimenti.',
  },
  {
    id: 'trend',
    label: 'Struttura',
    icon: Activity,
    caption:
      'La struttura dinamica cambia colore con il regime: verde nei tratti rialzisti, rosso in quelli ribassisti. I marker segnano i cambi di direzione.',
  },
  {
    id: 'confluences',
    label: 'Confluenze',
    icon: Crosshair,
    caption:
      'Le medie mobili 9/21/200 mostrano la dinamica del prezzo. Dove le linee si incrociano nasce una confluenza tecnica e il contesto diventa più leggibile.',
  },
  {
    id: 'breakout',
    label: 'Breakout',
    icon: Zap,
    caption:
      'Il breakout è la rottura di una struttura precedente. L\u2019indicatore evidenzia il punto in cui il prezzo esce dal range e cambia passo.',
  },
];

/*
 * Coordinate normalizzate sul grafico originale (viewBox 1024×712), ricavate
 * direttamente dallo screenshot reale. Evidenziano solo componenti autentiche.
 */

const sessionRects: { x: number; y: number; w: number; h: number }[] = [
  // Cluster in alto a destra
  { x: 790, y: 40, w: 135, h: 165 }, // EU
  { x: 905, y: 40, w: 46, h: 93 }, // NY
  { x: 670, y: 192, w: 176, h: 70 }, // SY
  { x: 720, y: 215, w: 205, h: 86 }, // TO
  // Cluster centrale
  { x: 518, y: 278, w: 83, h: 152 }, // NY
  { x: 418, y: 418, w: 182, h: 144 }, // EU
  // Cluster a sinistra
  { x: 58, y: 462, w: 192, h: 228 }, // EU
  { x: 165, y: 525, w: 118, h: 165 }, // NY
  { x: 283, y: 487, w: 142, h: 203 }, // SY
  { x: 330, y: 508, w: 95, h: 182 }, // TO
];

const sessionTags: { x: number; y: number; label: string }[] = [
  { x: 794, y: 18, label: 'EU' },
  { x: 909, y: 18, label: 'NY' },
  { x: 674, y: 170, label: 'SY' },
  { x: 724, y: 193, label: 'TO' },
];

// Linea di struttura (SuperTrend) ricalcata sui tratti realmente visibili.
const greenTrend =
  '0,516 40,518 70,530 150,600 250,662 300,672 360,666 405,618 460,612 505,606 515,588 560,572 590,556 612,532 640,480 660,436 668,400 668,378 762,378 800,355 840,322 862,292 880,250 900,208 906,180 940,178 975,178';
const redTrend = '62,392 78,435 100,462 118,486 180,489 260,491 330,492 390,505 415,522';

// Marker bianchi realmente presenti sugli screenshot (flip di struttura).
const flipPoints: [number, number][] = [
  [62, 392],
  [258, 493],
  [408, 617],
];

// Incroci tra le medie mobili visibili sul grafico.
const confluences: [number, number][] = [
  [610, 540],
  [460, 568],
  [890, 150],
];

// Rotture strutturali riconoscibili: ripresa del rialzo e nuovi massimi.
const breakouts: [number, number][] = [
  [628, 428],
  [863, 80],
];

function OverlayTag({ x, y, label }: { x: number; y: number; label: string }) {
  const width = label.length * 9 + 16;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={22}
        rx={5}
        fill="rgba(0,0,0,0.72)"
        stroke="rgba(0,255,106,0.55)"
        vectorEffect="non-scaling-stroke"
      />
      <text
        x={x + 8}
        y={y + 15}
        fill="#cfffe1"
        fontSize={13}
        fontWeight={700}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        letterSpacing="0.5"
      >
        {label}
      </text>
    </g>
  );
}

function MarketLensOverlay({ overlay }: { overlay: OverlayId | null }) {
  if (!overlay) return null;

  if (overlay === 'sessions') {
    return (
      <g className="animate-fade-in">
        {sessionRects.map((r, i) => (
          <rect
            key={i}
            x={r.x}
            y={r.y}
            width={r.w}
            height={r.h}
            rx={3}
            fill="rgba(0,255,106,0.05)"
            stroke="rgba(0,255,106,0.75)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {sessionTags.map((t) => (
          <OverlayTag key={t.label} x={t.x} y={t.y} label={t.label} />
        ))}
      </g>
    );
  }

  if (overlay === 'trend') {
    return (
      <g className="animate-fade-in">
        <polyline
          points={redTrend}
          fill="none"
          stroke="rgba(255,66,88,0.28)"
          strokeWidth={10}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={redTrend}
          fill="none"
          stroke="rgba(255,80,100,0.95)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={greenTrend}
          fill="none"
          stroke="rgba(0,255,106,0.28)"
          strokeWidth={10}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={greenTrend}
          fill="none"
          stroke="rgba(0,255,106,0.95)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {flipPoints.map(([cx, cy], i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={7}
            fill="rgba(0,0,0,0.35)"
            stroke="#ffffff"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <OverlayTag x={676} y={348} label="SUPERTREND" />
      </g>
    );
  }

  if (overlay === 'confluences') {
    return (
      <g className="animate-fade-in">
        {confluences.map(([cx, cy], i) => (
          <g key={i}>
            <circle
              cx={cx}
              cy={cy}
              r={16}
              fill="rgba(0,255,106,0.06)"
              stroke="rgba(0,255,106,0.85)"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={cx - 26}
              y1={cy}
              x2={cx + 26}
              y2={cy}
              stroke="rgba(0,255,106,0.6)"
              strokeWidth={1}
              strokeDasharray="3 4"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={cx}
              y1={cy - 26}
              x2={cx}
              y2={cy + 26}
              stroke="rgba(0,255,106,0.6)"
              strokeWidth={1}
              strokeDasharray="3 4"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
        <OverlayTag x={470} y={512} label="CONFLUENZE" />
      </g>
    );
  }

  return (
    <g className="animate-fade-in">
      {breakouts.map(([cx, cy], i) => (
        <g key={i}>
          <circle
            cx={cx}
            cy={cy}
            r={18}
            fill="rgba(0,255,106,0.07)"
            stroke="rgba(0,255,106,0.85)"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M ${cx - 7} ${cy + 6} L ${cx} ${cy - 7} L ${cx + 7} ${cy + 6}`}
            fill="none"
            stroke="rgba(0,255,106,0.95)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      ))}
      <OverlayTag x={790} y={58} label="BREAKOUT" />
    </g>
  );
}

/* --- Stato condiviso tra pannello demo e lista funzionalità ---------------- */

interface ExperienceValue {
  revealed: boolean;
  scanning: boolean;
  overlay: OverlayId | null;
  /** Attivazione/disattivazione manuale: prevale sempre sull'animazione automatica. */
  setIndicator: (next: boolean) => void;
  selectOverlay: (id: OverlayId) => void;
  /** Contenitore del grafico: l'observer automatico osserva questo nodo. */
  chartRef: RefObject<HTMLDivElement | null>;
  /** Segnala il caricamento di ciascuna immagine (il reveal parte solo con entrambe). */
  reportLoaded: (which: 'before' | 'after') => void;
}

const ExperienceContext = createContext<ExperienceValue | null>(null);

function useExperience(): ExperienceValue {
  const value = useContext(ExperienceContext);
  if (!value) throw new Error('MarketLensDemo deve avvolgere i suoi pannelli.');
  return value;
}

/**
 * Contenitore cliente dell'esperienza interattiva AV Market Lens.
 * Possiede observer, timeout e stato: così l'interazione manuale può annullare
 * l'animazione automatica in modo affidabile. Espone lo stato condiviso a
 * `MarketLensDemoPanel` e `MarketLensFeatureList`.
 */
export default function MarketLensDemo({ children }: { children: ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [overlay, setOverlay] = useState<OverlayId | null>(null);
  const [loaded, setLoaded] = useState({ before: false, after: false });
  const chartRef = useRef<HTMLDivElement | null>(null);
  const scanTimer = useRef<number | null>(null);
  const delayTimer = useRef<number | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const autoDone = useRef(false);
  const reduceRef = useRef(false);
  const revealedRef = useRef(false);
  const bothLoaded = loaded.before && loaded.after;

  useEffect(() => {
    reduceRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return () => {
      if (scanTimer.current) window.clearTimeout(scanTimer.current);
      if (delayTimer.current) window.clearTimeout(delayTimer.current);
      observerRef.current?.disconnect();
    };
  }, []);

  const reportLoaded = useCallback((which: 'before' | 'after') => {
    setLoaded((prev) => (prev[which] ? prev : { ...prev, [which]: true }));
  }, []);

  const setIndicator = useCallback((next: boolean) => {
    revealedRef.current = next;
    setRevealed(next);
    if (reduceRef.current) return;
    setScanning(true);
    if (scanTimer.current) window.clearTimeout(scanTimer.current);
    scanTimer.current = window.setTimeout(() => setScanning(false), 1600);
  }, []);

  // Annulla observer + timeout dell'automatico: l'utente ha priorità assoluta.
  const cancelAuto = useCallback(() => {
    autoDone.current = true;
    if (delayTimer.current) {
      window.clearTimeout(delayTimer.current);
      delayTimer.current = null;
    }
    observerRef.current?.disconnect();
    observerRef.current = null;
  }, []);

  const selectIndicator = useCallback(
    (next: boolean) => {
      cancelAuto();
      setIndicator(next);
    },
    [cancelAuto, setIndicator],
  );

  const selectOverlay = useCallback(
    (id: OverlayId) => {
      cancelAuto();
      setOverlay((prev) => (prev === id ? null : id));
      if (!revealedRef.current) setIndicator(true);
    },
    [cancelAuto, setIndicator],
  );

  // Reveal automatico una sola volta, solo dopo il caricamento di entrambe le immagini.
  useEffect(() => {
    if (!bothLoaded || autoDone.current) return;
    const el = chartRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      autoDone.current = true;
      setIndicator(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        observerRef.current = null;
        if (autoDone.current) return;
        autoDone.current = true;
        if (reduceRef.current) {
          setIndicator(true);
          return;
        }
        delayTimer.current = window.setTimeout(() => setIndicator(true), 300);
      },
      { threshold: 0.35 },
    );
    observerRef.current = observer;
    observer.observe(el);
    return () => observer.disconnect();
  }, [bothLoaded, setIndicator]);

  return (
    <ExperienceContext.Provider
      value={{
        revealed,
        scanning,
        overlay,
        setIndicator: selectIndicator,
        selectOverlay,
        chartRef,
        reportLoaded,
      }}
    >
      {children}
    </ExperienceContext.Provider>
  );
}

/** Pannello: header, grafico interattivo e controlli. */
export function MarketLensDemoPanel() {
  const { revealed, scanning, overlay, setIndicator, selectOverlay, chartRef, reportLoaded } =
    useExperience();
  const beforeRef = useRef<HTMLImageElement | null>(null);
  const afterRef = useRef<HTMLImageElement | null>(null);

  // Immagini già in cache al mount: l'evento onLoad potrebbe non scattare.
  useEffect(() => {
    if (beforeRef.current?.complete) reportLoaded('before');
    if (afterRef.current?.complete) reportLoaded('after');
  }, [reportLoaded]);

  const activeCaption = overlay ? overlays.find((o) => o.id === overlay)?.caption : null;

  return (
    <GlassCard className="relative overflow-hidden border border-white/5 w-full min-w-0">
      <div className="relative p-3.5 sm:p-5 w-full min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-av-green">
              <span aria-hidden="true" className="h-3 w-px bg-av-green/60" />
              AV Market Lens · Interactive Experience
            </span>
            <h3 className="mt-2.5 font-display text-xl font-semibold leading-tight text-white sm:text-2xl">
              Stesso mercato. Una prospettiva diversa.
            </h3>
            <p className="mt-1.5 text-xs leading-snug text-av-muted sm:text-sm">
              Attiva AV Market Lens e scopri come cambia la lettura del mercato.
            </p>
          </div>

          <span
            aria-live="polite"
            className="inline-flex flex-none items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors duration-300 sm:text-[11px]"
            style={{
              borderColor: revealed ? 'rgba(0,255,106,0.4)' : 'rgba(255,255,255,0.12)',
              background: revealed ? 'rgba(0,255,106,0.1)' : 'rgba(255,255,255,0.03)',
              color: revealed ? '#00ff6a' : '#8b928d',
            }}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{
                background: revealed ? '#00ff6a' : '#8b928d',
                boxShadow: revealed ? '0 0 8px #00ff6a' : 'none',
              }}
            />
            {revealed ? 'Indicatore attivo' : 'Indicatore disattivato'}
          </span>
        </div>

        <div
          ref={chartRef}
          className="relative mt-3.5 w-full overflow-hidden rounded-xl border border-av-line bg-black"
          style={{ aspectRatio: '1024 / 712' }}
        >
          <img
            ref={beforeRef}
            src="/assets/market-lens-before.webp"
            alt="Grafico di mercato senza AV Market Lens"
            width={1024}
            height={712}
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={() => reportLoaded('before')}
            className="absolute inset-0 h-full w-full select-none object-cover"
          />
          <img
            ref={afterRef}
            src="/assets/market-lens-after.webp"
            alt="Lo stesso grafico con AV Market Lens attivo"
            width={1024}
            height={712}
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={() => reportLoaded('after')}
            className="absolute inset-0 h-full w-full select-none object-cover transition-[clip-path] duration-[1500ms] ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none"
            style={{ clipPath: revealed ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)' }}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 transition-[left,opacity] duration-[1500ms] ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none"
            style={{
              left: revealed ? '100%' : '0%',
              opacity: scanning ? 1 : 0,
              background: 'linear-gradient(to bottom, transparent, rgba(0,255,106,0.95), transparent)',
              boxShadow: '0 0 18px 3px rgba(0,255,106,0.5)',
            }}
          />

          <svg
            viewBox="0 0 1024 712"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <MarketLensOverlay overlay={revealed ? overlay : null} />
          </svg>
        </div>

        <p className="mt-2 text-[10px] leading-snug text-av-muted/80 sm:text-[11px]">
          Esempio su grafico storico. Finalità illustrative.
        </p>

        <div
          role="group"
          aria-label="Indicatore AV Market Lens"
          className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-av-line bg-av-bg-2/60 p-1"
        >
          <button
            type="button"
            aria-pressed={!revealed}
            onClick={() => setIndicator(false)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm ${
              revealed ? 'text-av-muted hover:text-white' : 'bg-av-green text-black'
            }`}
          >
            Senza indicatore
          </button>
          <button
            type="button"
            aria-pressed={revealed}
            onClick={() => setIndicator(true)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm ${
              revealed ? 'bg-av-green text-black' : 'text-av-muted hover:text-white'
            }`}
          >
            Con AV Market Lens
          </button>
        </div>

        <div
          role="group"
          aria-label="Esplora le funzionalità sul grafico"
          className="mt-2.5 flex flex-wrap gap-2"
        >
          {overlays.map((o) => {
            const Icon = o.icon;
            const active = overlay === o.id;
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={active}
                onClick={() => selectOverlay(o.id)}
                className={`chip !py-1 !text-[11px] transition-colors duration-200 focus-visible:outline-av-green sm:!text-xs ${
                  active
                    ? 'border-av-green-deep/60 bg-av-green/10 text-av-green'
                    : 'hover:border-av-green-deep/40 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {o.label}
              </button>
            );
          })}
        </div>

        <p
          aria-live="polite"
          className="mt-2.5 min-h-[3.5rem] text-[11px] leading-snug text-av-muted/95 sm:min-h-[2.75rem] sm:text-xs"
        >
          {activeCaption ??
            'Attiva l\u2019indicatore con il controllo qui sopra, oppure esplora le singole funzionalità per vederle evidenziate sul grafico reale.'}
        </p>
      </div>
    </GlassCard>
  );
}

/** Lista delle funzionalità esistenti, con card interattive dove c'è corrispondenza. */
export function MarketLensFeatureList({ features }: { features: readonly MarketLensFeature[] }) {
  const { overlay, selectOverlay } = useExperience();

  return (
    <GlassCard
      className="relative overflow-hidden border border-white/5 w-full min-w-0"
      style={{
        backgroundImage:
          'radial-gradient(1000px 400px at 100% 0%, rgba(0,255,106,0.06), transparent 60%)',
      }}
    >
      <div
        aria-hidden="true"
        className="absolute -right-24 -top-24 h-52 w-52 rounded-full bg-av-green/10 blur-3xl"
      />
      <div className="relative p-3.5 sm:p-5 w-full min-w-0">
        <SwipeCarousel
          ariaLabel="Funzionalità AV Market Lens"
          viewportClassName="gap-2.5"
          smViewportClassName="sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible"
          itemClassName="basis-[85%] max-w-[85%] sm:basis-auto sm:max-w-none sm:w-full"
          items={features.map((f) => {
            const Icon = featureIcons[f.key] ?? Sparkles;
            const ov = featureOverlay[f.key];
            const active = ov ? overlay === ov : false;
            const body = (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <div className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-av-green-deep/50 bg-av-green/10 text-av-green transition-all group-hover:shadow-glow-green-sm">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-display text-[13px] sm:text-sm font-semibold text-white leading-tight break-words">
                    {f.title}
                  </h3>
                  {ov ? (
                    <Crosshair className="ml-auto h-3.5 w-3.5 flex-none text-av-green/70" />
                  ) : null}
                </div>
                <p className="mt-1.5 text-[11px] sm:text-xs leading-snug text-av-muted/95 break-words">
                  {f.text}
                </p>
              </>
            );
            const className = `group h-full w-full rounded-xl border p-2.5 sm:p-3.5 transition-all duration-300 min-w-0 ${
              active
                ? 'border-av-green-deep/60 bg-av-surface shadow-glow-green-sm'
                : 'border-av-line bg-av-bg-2/40 hover:border-av-green-deep/40 hover:bg-av-surface'
            } ${ov ? 'text-left focus-visible:outline-av-green' : ''}`;

            return ov ? (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => selectOverlay(ov)}
                className={className}
              >
                {body}
              </button>
            ) : (
              <div key={f.key} className={className}>
                {body}
              </div>
            );
          })}
        />

        <div className="relative mt-3.5 sm:mt-4 flex flex-wrap items-center gap-1.5 sm:gap-2 border-t border-av-line pt-3.5 sm:pt-4 w-full min-w-0">
          <span className="text-xs font-medium text-av-muted sm:text-sm shrink-0">
            Cosa ricevi dopo il pagamento:
          </span>
          <span className="chip !py-1 border border-av-green-deep/40 bg-av-green/10 text-av-green">
            Pine Script
          </span>
          <span className="chip !py-1">Guida PDF</span>
          <span className="chip !py-1">Licenza personale</span>
          <span className="chip !py-1">Accesso illimitato</span>
        </div>
      </div>
    </GlassCard>
  );
}
