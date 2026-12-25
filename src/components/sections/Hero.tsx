import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import GridBackground from '@/components/visuals/GridBackground';
import NeonBeams from '@/components/visuals/NeonBeams';
import HeroChartSVG from '@/components/visuals/HeroChartSVG';
import HeroAvailabilityBar from '@/components/sections/HeroAvailabilityBar';
import PromotionBanner from '@/components/sales/PromotionBanner';
import HeroVideoMedia from '@/components/sales/HeroVideoMedia';

export default function Hero() {
  return (
    <section
      id="hero"
      className="relative isolate overflow-hidden pt-24 sm:pt-28 lg:pt-32 lg:pb-24 scroll-mt-28"
      aria-labelledby="hero-heading"
    >
      <GridBackground />
      <NeonBeams />

      <div className="container-page relative">
        <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="animate-fade-in-up">
              <span className="eyebrow whitespace-nowrap">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-av-green opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-av-green" />
                </span>
                Formazione finanziaria
              </span>
            </div>

            <h1
              id="hero-heading"
              className="mt-5 heading-xl animate-fade-in-up [animation-delay:120ms] sm:mt-6"
            >
              Non seguire il mercato.
              <br />
              <span className="text-gradient-green glow-text">Impara a leggerlo.</span>
            </h1>

            <p
              className="mt-4 max-w-2xl body-lg animate-fade-in-up [animation-delay:240ms] sm:mt-6"
            >
              Formazione finanziaria, analisi tecnica e metodo operativo per
              decisioni più consapevoli. Nessun segnale. Nessuna promessa.
            </p>

            <PromotionBanner />

            {/*
              Unica CTA della Hero, condivisa tra mobile e desktop: un solo
              pulsante premium, larghezza naturale (nessun w-full), centrato
              su mobile e allineato a sinistra su desktop (stesso margine di
              titolo e descrizione).
              La prenotazione call resta nella sezione "Trova il tuo percorso".
            */}
            <div className="mt-7 flex justify-center lg:justify-start animate-fade-in-up [animation-delay:360ms] sm:mt-8">
              <Link
                href="/#offerta"
                className="group inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-av-green/70 bg-gradient-to-r from-[#00cc55] via-[#00ff6a] to-[#7dffb4] px-6 text-sm font-bold uppercase tracking-wide text-black shadow-[0_0_18px_-6px_rgba(0,255,106,0.7)] transition-[box-shadow,border-color] duration-200 ease-out hover:border-av-green hover:shadow-[0_0_26px_-4px_rgba(0,255,106,0.85)] focus-visible:outline-av-green"
              >
                SCOPRI I PRODOTTI
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 ease-out motion-safe:group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <HeroAvailabilityBar />
          </div>

          <div className="relative lg:col-span-5">
            <HeroVideoMedia
              fallback={
                <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] animate-fade-in [animation-delay:400ms]">
                  <div className="absolute -inset-1 rounded-3xl bg-gradient-to-br from-av-green/20 via-transparent to-av-green/10 opacity-70 blur-2xl" />
                  <div className="relative glass-card overflow-hidden p-3 sm:p-4">
                    <div className="flex items-center justify-between rounded-xl border border-av-line bg-av-bg-2/70 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-av-green shadow-glow-green-sm" />
                        <span className="font-mono text-[11px] uppercase tracking-widest text-av-muted sm:text-xs">
                          AV · MARKET VIEW
                        </span>
                      </div>
                      <div className="hidden items-center gap-1 text-[10px] font-mono text-av-muted sm:flex">
                        <span className="text-av-green">●</span> LIVE
                      </div>
                    </div>
                    <div className="mt-3 aspect-[16/10] w-full">
                      <HeroChartSVG />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] font-mono">
                      {[
                        { k: 'TREND', v: 'Rialzista', c: 'text-av-green' },
                        { k: 'CONTESTO', v: 'Neutro', c: 'text-white' },
                        { k: 'VOLATILITÀ', v: 'Media', c: 'text-av-muted' },
                      ].map((it) => (
                        <div
                          key={it.k}
                          className="rounded-lg border border-av-line bg-av-bg-2/50 px-3 py-2"
                        >
                          <div className="text-[10px] uppercase tracking-widest text-av-muted/80">
                            {it.k}
                          </div>
                          <div className={`mt-1 text-xs font-semibold ${it.c}`}>{it.v}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              }
            />
          </div>
        </div>
      </div>
    </section>
  );
}
