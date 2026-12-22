import { Phone, Clock } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import NeonBeams from '@/components/visuals/NeonBeams';
import CallBookingButton from '@/components/ui/CallBookingButton';

export default function CallMe() {
  return (
    <section
      id="call-me"
      className="relative isolate overflow-hidden py-12 sm:py-24 scroll-mt-28"
      aria-labelledby="call-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-av-green/[0.04] to-transparent"
      />
      <NeonBeams />

      <div className="container-page relative">
        <GlassCard className="relative overflow-hidden border-av-green-deep/30 p-5 sm:p-10">
          <div
            aria-hidden="true"
            className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-av-green/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-av-green/10 blur-3xl"
          />

          <div className="relative mx-auto max-w-xl text-center">
            <span className="eyebrow whitespace-nowrap">
              <Phone className="h-3.5 w-3.5" />
              Call orientativa
            </span>

            <h2 id="call-heading" className="mt-4 heading-lg sm:mt-5">
              Trova il tuo percorso.
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-av-muted sm:mt-4 sm:text-base">
              Un confronto con Andrea per individuare il percorso formativo più adatto
              a te, senza impegno.
            </p>

            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-av-muted sm:text-sm">
              <Clock className="h-3.5 w-3.5 text-av-green" aria-hidden="true" />
              Circa 20 minuti
            </p>

            <div className="mt-6 flex justify-center sm:mt-8">
              <CallBookingButton
                variant="lg"
                className="btn-primary-lg inline-flex items-center justify-center gap-2 shadow-glow-green-lg"
                ariaLabel="Prenota una call: scegli data e ora (link esterno)"
              />
            </div>

            <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-av-muted/90 sm:mt-5">
              Solo orientamento formativo. Nessuna consulenza finanziaria
              personalizzata, raccomandazione di investimento, segnale operativo o
              promessa di rendimento.
            </p>
          </div>
        </GlassCard>
      </div>
    </section>
  );
}
