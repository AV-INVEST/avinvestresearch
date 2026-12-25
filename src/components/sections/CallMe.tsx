import { Phone, Clock } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import NeonBeams from '@/components/visuals/NeonBeams';
import CallBookingButton from '@/components/ui/CallBookingButton';

export default function CallMe() {
  return (
    <section
      id="call-me"
      className="relative isolate overflow-hidden py-12 sm:py-14 scroll-mt-28"
      aria-labelledby="call-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-av-green/[0.04] to-transparent"
      />
      <NeonBeams />

      <div className="container-page relative">
        <GlassCard className="relative overflow-hidden border-av-green-deep/30 p-5 sm:p-8">
          <div
            aria-hidden="true"
            className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-av-green/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-av-green/10 blur-3xl"
          />

          {/* Desktop: fascia orizzontale (contenuto a sinistra, CTA a destra). Mobile: colonna. */}
          <div className="relative flex flex-col gap-5 sm:gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
            <div className="min-w-0 text-center lg:flex-1 lg:text-left">
              <span className="eyebrow whitespace-nowrap">
                <Phone className="h-3.5 w-3.5" />
                Call orientativa
              </span>

              <h2 id="call-heading" className="mt-3 heading-lg sm:mt-4">
                Trova il tuo percorso.
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-av-muted sm:mt-3 sm:text-base">
                Un confronto con Andrea per individuare il percorso formativo più adatto
                a te.
              </p>

              <p className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-av-muted sm:text-sm lg:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-av-green" aria-hidden="true" />
                  Circa 20 minuti
                </span>
                <span aria-hidden="true" className="h-3.5 w-px bg-av-line" />
                <span>Senza impegno</span>
              </p>
            </div>

            <div className="flex justify-center lg:flex-none lg:justify-end">
              <CallBookingButton
                variant="lg"
                className="btn-primary-lg inline-flex items-center justify-center gap-2 shadow-glow-green-lg"
                ariaLabel="Prenota una call: scegli data e ora (link esterno)"
              />
            </div>
          </div>

          {/* Disclaimer integrale sotto il contenuto principale */}
          <p className="relative mx-auto mt-4 max-w-2xl text-center text-xs leading-relaxed text-av-muted/90 sm:mt-5 lg:mx-0 lg:max-w-3xl lg:text-left">
            Solo orientamento formativo. Nessuna consulenza finanziaria
            personalizzata, raccomandazione di investimento, segnale operativo o
            promessa di rendimento.
          </p>
        </GlassCard>
      </div>
    </section>
  );
}
