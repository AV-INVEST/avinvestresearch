import { Eye, Compass, Shield } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

const steps = [
  {
    icon: Eye,
    num: '01',
    title: 'Leggi il contesto',
    text: 'Analizziamo struttura, trend, tempi e volumi per capire in quale ambiente operiamo, prima di prendere qualsiasi decisione.',
  },
  {
    icon: Compass,
    num: '02',
    title: 'Costruisci la tesi',
    text: 'Definiamo scenari, livelli chiave, trigger e condizioni di conferma o invalidazione: una mappa chiara prima di agire.',
  },
  {
    icon: Shield,
    num: '03',
    title: 'Gestisci il rischio',
    text: 'Dimensioniamo, impostiamo uscite e regole per proteggere il capitale. Il profitto è conseguenza, non obiettivo.',
  },
];

export default function Method() {
  return (
    <section id="metodo" className="relative py-10 sm:py-32 scroll-mt-28" aria-labelledby="metodo-heading">
      <div className="container-page">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">Il metodo</span>
          <h2 id="metodo-heading" className="mt-4 heading-lg sm:mt-5">
            Tre passi, una sola logica:{' '}
            <span className="text-av-green">decidere con criterio.</span>
          </h2>
          <p className="mt-4 body-lg sm:mt-5">
            L&apos;obiettivo non è prevedere ogni movimento. È sapere cosa fare quando il
            mercato si muove.
          </p>
        </div>

        <div className="relative mt-8 sm:mt-16">
          <div
            aria-hidden="true"
            className="absolute left-[1.75rem] top-10 z-0 hidden h-px w-[calc(100%-3.5rem)] bg-gradient-to-r from-transparent via-av-green-deep/70 to-transparent md:block"
          />
          <div className="relative z-10 grid auto-rows-fr gap-3 sm:gap-5 md:grid-cols-3">
            {steps.map((s) => (
              <GlassCard key={s.num} hover className="h-full relative p-4 sm:p-7">
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3.5 md:grid-cols-[1fr_auto] md:items-start md:gap-x-0">
                  <div className="col-start-1 row-start-1 row-span-2 grid h-10 w-10 place-items-center rounded-xl border border-av-green-deep/50 bg-av-green/10 text-av-green sm:h-12 sm:w-12 md:row-span-1">
                    <s.icon className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                  <h3 className="col-start-2 row-start-1 min-w-0 font-display text-base font-semibold leading-snug text-white sm:text-lg md:col-span-2 md:col-start-1 md:row-start-2 md:mt-6 md:text-2xl">
                    {s.title}
                  </h3>
                  <p className="col-start-2 row-start-2 min-w-0 text-[13px] leading-snug text-av-muted sm:text-sm md:col-span-2 md:col-start-1 md:row-start-3 md:mt-3 md:text-base md:leading-relaxed">
                    {s.text}
                  </p>
                  <span
                    aria-hidden="true"
                    className="col-start-3 row-start-1 row-span-2 self-center justify-self-end font-mono text-lg font-semibold text-av-green/40 sm:text-xl md:col-start-2 md:row-start-1 md:row-span-1 md:self-start md:text-3xl"
                  >
                    {s.num}
                  </span>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
