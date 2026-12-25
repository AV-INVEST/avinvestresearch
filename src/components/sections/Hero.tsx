import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import GridBackground from '@/components/visuals/GridBackground';
import NeonBeams from '@/components/visuals/NeonBeams';
import HeroChartSVG from '@/components/visuals/HeroChartSVG';
import HeroAvailabilityBar from '@/components/sections/HeroAvailabilityBar';
import CallBookingButton from '@/components/ui/CallBookingButton';
import PromotionBanner from '@/components/sales/PromotionBanner';
import HeroVideoMedia from '@/components/sales/HeroVideoMedia';

export default function Hero() {
  return (
    <section
      id="hero"
      className="relative isolate overflow-hidden pt-24 sm:pt-28 lg:pt-32 scroll-mt-28"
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
              CTA: su mobile una colonna compatta (primaria verde full-width +
              azione secondaria discreta); da `sm` il layout desktop preesistente,
              invariato. Nessun pulsante affiancato su mobile.
            */}
            <div className="mt-7 animate-fade-in-up [animation-delay:360ms] sm:mt-8">
              <div className="flex flex-col gap-3 sm:hidden">
                <Link
                  href="/#offerta"
                  className="btn-primary min-h-[46px] w-full"
                >
                  SCOPRI I PRODOTTI
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <CallBookingButton
                  variant="inline"
                  className=""
                  ariaLabel="Prenota una call orientativa (link esterno, si apre in nuova scheda)"
                />
              </div>

              <div className="hidden sm:flex sm:flex-row sm:flex-wrap sm:gap-3">
                <Link
                  href="/#offerta"
                  className="btn-ghost-lg inline-flex items-center justify-center gap-2"
                >
                  SCOPRI I PRODOTTI
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <CallBookingButton
                  variant="lg"
                  className="btn-primary-lg shadow-glow-green inline-flex items-center justify-center gap-2"
                  ariaLabel="Prenota una call orientativa (link esterno, si apre in nuova scheda)"
                />
              </div>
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
