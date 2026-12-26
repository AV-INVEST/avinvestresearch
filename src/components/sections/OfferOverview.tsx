import Link from 'next/link';
import { ArrowRight, BookOpen, CandlestickChart, CirclePlay, GraduationCap } from 'lucide-react';

const shortcuts = [
  {
    href: '/#trading-starter',
    icon: BookOpen,
    need: 'Impara le basi',
    type: 'Guida PDF per iniziare',
    name: 'AV Trading Starter',
    iconClass: 'text-av-green border-av-green-deep/40 bg-av-green/10',
    nameClass: 'text-av-green',
    cardClass:
      'border-av-line bg-av-surface/50 hover:border-av-green-deep/50 hover:bg-av-surface/80',
  },
  {
    href: '/#market-lens',
    icon: CandlestickChart,
    need: 'Analizza meglio i grafici',
    type: 'Indicatore per TradingView',
    name: 'AV Market Lens',
    iconClass: 'text-av-green border-av-green-deep/40 bg-av-green/10',
    nameClass: 'text-av-green',
    cardClass:
      'border-av-line bg-av-surface/50 hover:border-av-green-deep/50 hover:bg-av-surface/80',
  },
  {
    href: '/#percorsi',
    icon: GraduationCap,
    need: "Formati da zero all'avanzato",
    type: 'Percorso completo di videocorsi',
    name: 'AV Complete Academy',
    iconClass: 'text-[#EBD9A8] border-[#C9A961]/45 bg-[#C9A961]/10',
    nameClass: 'text-[#EBD9A8]',
    cardClass:
      'border-[#C9A961]/35 bg-[#C9A961]/[0.04] hover:border-[#C9A961]/55 hover:bg-[#C9A961]/[0.08]',
  },
];

export default function OfferOverview() {
  return (
    <section
      id="offerta"
      className="relative py-14 sm:py-24 scroll-mt-28"
      aria-labelledby="offerta-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[480px] bg-[radial-gradient(ellipse_at_top,rgba(0,255,106,0.08),transparent_60%)]"
      />
      <div className="container-page">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">
            <CirclePlay className="h-3.5 w-3.5" />
            Strumenti e formazione
          </span>
          <h2 id="offerta-heading" className="mt-5 heading-lg">
            Da dove vuoi <span className="text-av-green">iniziare</span>?
          </h2>
          <p className="mt-4 sm:mt-5 body-lg max-w-2xl mx-auto">
            Scegli ciò che ti serve per il tuo prossimo passo.
          </p>
        </div>

        <nav
          aria-label="Collegamenti alle sezioni prodotto"
          className="mt-8 sm:mt-10 grid gap-3 sm:grid-cols-3 max-w-4xl mx-auto"
        >
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={`group flex items-center gap-3 rounded-2xl border px-4 py-3.5 transition-colors sm:h-full sm:flex-col sm:items-start sm:gap-4 sm:px-5 sm:py-6 ${item.cardClass}`}
              >
                <span
                  className={`grid h-10 w-10 flex-none place-items-center rounded-xl border sm:h-11 sm:w-11 ${item.iconClass}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 sm:w-full">
                  <span className="block text-sm font-semibold leading-snug text-white sm:text-base">
                    {item.need}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-av-muted">
                    {item.type}
                  </span>
                  <span
                    className={`mt-1.5 block text-[11px] font-medium uppercase tracking-wider sm:mt-2 ${item.nameClass}`}
                  >
                    {item.name}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 flex-none text-av-muted transition-transform group-hover:translate-x-0.5 group-hover:text-av-green sm:hidden" />
              </Link>
            );
          })}
        </nav>
      </div>
    </section>
  );
}
