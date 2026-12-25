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
  ChartCandlestick,
  ChartColumn,
  ChartLine,
  Clock,
  Gauge,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import SwipeCarousel from '@/components/ui/SwipeCarousel';
import GlassCard from '@/components/ui/GlassCard';

/** Funzionalità mostrate nella colonna destra della sezione. */
export type MarketLensFeature = { key: string; title: string; text: string };

const featureIcons: Record<string, typeof TrendingUp> = {
  trend: TrendingUp,
  ema: ChartLine,
  candles: ChartCandlestick,
  'volume-profile': ChartColumn,
  sessions: Clock,
  atr: Gauge,
};

/* --- Stato condiviso tra pannello demo e lista funzionalità ---------------- */

interface ExperienceValue {
  revealed: boolean;
  scanning: boolean;
  /** Attivazione/disattivazione manuale: prevale sempre sull'animazione automatica. */
  setIndicator: (next: boolean) => void;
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
  const [loaded, setLoaded] = useState({ before: false, after: false });
  const chartRef = useRef<HTMLDivElement | null>(null);
  const scanTimer = useRef<number | null>(null);
  const delayTimer = useRef<number | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const autoDone = useRef(false);
  const reduceRef = useRef(false);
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
        setIndicator: selectIndicator,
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
  const { revealed, scanning, setIndicator, chartRef, reportLoaded } = useExperience();
  const beforeRef = useRef<HTMLImageElement | null>(null);
  const afterRef = useRef<HTMLImageElement | null>(null);

  // Immagini già in cache al mount: l'evento onLoad potrebbe non scattare.
  useEffect(() => {
    if (beforeRef.current?.complete) reportLoaded('before');
    if (afterRef.current?.complete) reportLoaded('after');
  }, [reportLoaded]);

  return (
    <GlassCard className="relative overflow-hidden border border-white/5 w-full min-w-0">
      <div className="relative p-3.5 sm:p-5 w-full min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-av-green">
              <span aria-hidden="true" className="h-3 w-px bg-av-green/60" />
              Interactive Experience
            </span>
            <h3 className="mt-2.5 font-display text-xl font-semibold leading-tight text-white sm:text-2xl">
              Stesso mercato. Una prospettiva diversa.
            </h3>
            <p className="mt-1.5 text-xs leading-snug text-av-muted sm:text-sm">
              Attiva e disattiva l&apos;indicatore per confrontare il grafico.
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
      </div>
    </GlassCard>
  );
}

/** Lista compatta delle funzionalità. */
export function MarketLensFeatureList({ features }: { features: readonly MarketLensFeature[] }) {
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
          itemClassName="basis-[100%] max-w-[100%] sm:basis-auto sm:max-w-none sm:w-full"
          items={features.map((f) => {
            const Icon = featureIcons[f.key] ?? Sparkles;
            return (
              <div
                key={f.key}
                className="group h-full w-full rounded-xl border border-av-line bg-av-bg-2/40 p-2.5 transition-colors duration-300 hover:border-av-green-deep/40 hover:bg-av-surface sm:p-3.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-av-green-deep/50 bg-av-green/10 text-av-green transition-all group-hover:shadow-glow-green-sm">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-display text-[13px] sm:text-sm font-semibold text-white leading-tight break-words">
                    {f.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-[11px] sm:text-xs leading-snug text-av-muted/95 break-words">
                  {f.text}
                </p>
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
