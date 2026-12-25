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
  BarChart3,
  BookOpen,
  CalendarDays,
  ChartCandlestick,
  Check,
  Globe,
  Infinity as InfinityIcon,
  LineChart,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

/* --- Confronto commerciale sincronizzato con lo switch --------------------- */

type Benefit = { title: string; text: string };

/**
 * Sei benefici che cambiano con lo stato dell'indicatore.
 * `with` descrive cosa si ottiene con AV Market Lens attivo,
 * `without` il lavoro di analisi richiesto dal grafico di base.
 */
const comparison: { icon: typeof TrendingUp; with: Benefit; without: Benefit }[] = [
  {
    icon: Globe,
    with: {
      title: 'Mercati in evidenza',
      text: 'Vedi quando iniziano e terminano le principali sessioni.',
    },
    without: {
      title: 'Orari da cercare',
      text: 'Devi individuare gli orari delle sessioni.',
    },
  },
  {
    icon: CalendarDays,
    with: {
      title: 'Fino a 16 giorni',
      text: 'Osserva più giornate senza cambiare grafico.',
    },
    without: {
      title: 'Una sola prospettiva',
      text: 'Devi cambiare grafico.',
    },
  },
  {
    icon: BarChart3,
    with: {
      title: 'Prezzi da osservare',
      text: 'Vedi dove si sono concentrati i volumi disponibili.',
    },
    without: {
      title: 'Livelli da ricercare',
      text: 'Devi analizzare separatamente i volumi.',
    },
  },
  {
    icon: Activity,
    with: {
      title: 'Movimento giornaliero',
      text: 'Confronta il movimento di oggi con quello medio.',
    },
    without: {
      title: 'Movimento da misurare',
      text: 'Devi calcolare quanto si è già mosso il mercato.',
    },
  },
  {
    icon: TrendingUp,
    with: {
      title: 'Direzione in evidenza',
      text: 'Visualizza il trend e i suoi cambiamenti.',
    },
    without: {
      title: 'Trend da riconoscere',
      text: 'Devi interpretare la direzione del prezzo.',
    },
  },
  {
    icon: LineChart,
    with: {
      title: 'Tre medie disponibili',
      text: 'Osserva il prezzo nel breve, medio e lungo periodo.',
    },
    without: {
      title: 'Configurazione manuale',
      text: 'Devi aggiungere e configurare le medie.',
    },
  },
];

/** Contenuto sempre incluso nell'acquisto, indipendente dallo switch. */
const included: { icon: typeof TrendingUp; label: string }[] = [
  { icon: ChartCandlestick, label: 'Indicatore TradingView' },
  { icon: BookOpen, label: 'Guida PDF' },
  { icon: ShieldCheck, label: 'Licenza personale' },
  { icon: InfinityIcon, label: 'Accesso illimitato' },
];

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
 * `MarketLensDemoPanel` e `MarketLensComparison`.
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
            {/*
              Le due diciture occupano la stessa cella di griglia: la larghezza
              del badge resta quella della dicitura più lunga in entrambi gli
              stati, quindi lo switch non sposta il bordo né refluisce l'header.
            */}
            <span className="grid">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1"
              >
                Indicatore disattivato
              </span>
              <span className="col-start-1 row-start-1">
                {revealed ? 'Indicatore attivo' : 'Indicatore disattivato'}
              </span>
            </span>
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
            className={`flex min-h-[2.5rem] items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-semibold leading-tight transition-colors duration-200 sm:text-sm ${
              revealed ? 'text-av-muted hover:text-white' : 'bg-av-green text-black'
            }`}
          >
            Senza indicatore
          </button>
          <button
            type="button"
            aria-pressed={revealed}
            onClick={() => setIndicator(true)}
            className={`flex min-h-[2.5rem] items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-semibold leading-tight transition-colors duration-200 sm:text-sm ${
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

/**
 * Confronto commerciale delle sei funzionalità, sincronizzato con lo switch.
 * Con indicatore: accenti verdi e benefici concreti.
 * Senza indicatore: accenti rossi attenuati e lavoro di analisi richiesto.
 */
export function MarketLensComparison() {
  const { revealed } = useExperience();
  const Mark = revealed ? Check : X;

  const tone = revealed
    ? {
        header: 'text-av-green',
        card: 'border-av-green-deep/40 bg-av-green/[0.07]',
        icon: 'border-av-green-deep/50 bg-av-green/10 text-av-green',
        mark: 'text-av-green',
      }
    : {
        header: 'text-[#f87171]',
        card: 'border-[#f87171]/25 bg-[#f87171]/[0.06]',
        icon: 'border-[#f87171]/35 bg-[#f87171]/10 text-[#f87171]',
        mark: 'text-[#f87171]',
      };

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
        <p
          className={`text-center font-display text-[13px] font-semibold leading-tight whitespace-nowrap transition-colors duration-300 sm:text-[15px] ${tone.header}`}
        >
          {revealed ? 'Più informazioni, meno passaggi.' : 'Solo il grafico di base.'}
        </p>

        <div className="mt-3.5 grid auto-rows-fr grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          {comparison.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.with.title}
                className={`flex h-full flex-col rounded-xl border p-2.5 transition-colors duration-300 sm:p-3.5 ${tone.card}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`grid h-8 w-8 flex-none place-items-center rounded-lg border transition-colors duration-300 ${tone.icon}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <Mark
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 flex-none transition-colors duration-300 ${tone.mark}`}
                  />
                </div>
                {/*
                  Le due varianti (con/senza indicatore) restano impilate nella
                  stessa cella di griglia: l'altezza della card è sempre quella
                  del testo più lungo, quindi lo switch non genera salti verticali
                  né sposta i contenuti successivi.
                */}
                <div className="mt-2 grid">
                  <div className={`col-start-1 row-start-1 ${revealed ? '' : 'invisible'}`}>
                    <h3 className="font-display text-[13px] font-semibold leading-tight text-white break-words sm:text-sm">
                      {item.with.title}
                    </h3>
                    <p className="mt-1 text-[11px] leading-snug text-av-muted/95 break-words sm:text-xs">
                      {item.with.text}
                    </p>
                  </div>
                  <div className={`col-start-1 row-start-1 ${revealed ? 'invisible' : ''}`}>
                    <h3 className="font-display text-[13px] font-semibold leading-tight text-white break-words sm:text-sm">
                      {item.without.title}
                    </h3>
                    <p className="mt-1 text-[11px] leading-snug text-av-muted/95 break-words sm:text-xs">
                      {item.without.text}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="relative mt-3.5 w-full min-w-0 border-t border-av-line pt-3.5 sm:mt-4 sm:pt-4">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-av-muted sm:text-xs">
            Incluso nell&apos;acquisto
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
            {included.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex min-h-[2.75rem] items-center gap-2 rounded-xl border border-av-line bg-av-bg-2/40 px-2.5 py-2 sm:justify-center lg:whitespace-nowrap"
              >
                <Icon className="h-4 w-4 flex-none text-av-green" />
                <span className="text-[11px] font-medium leading-tight text-white/90 sm:text-xs">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
