import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, Package, Sparkles } from 'lucide-react';
import { siteConfig } from '@/config/siteConfig';
import GlassCard from '@/components/ui/GlassCard';
import TradingStarterCheckoutButton from '@/components/sections/TradingStarterCheckoutButton';
import TradingStarterPreview from '@/components/sections/TradingStarterPreview';
import { DEFAULT_ENTITLEMENT_STATE, type TradingStarterEntitlement } from '@/lib/entitlements';

export default function TradingStarter({
  entitlement,
}: {
  entitlement?: TradingStarterEntitlement;
}) {
  const ts = siteConfig.tradingStarter;
  const ent = entitlement ?? DEFAULT_ENTITLEMENT_STATE.tradingStarter;
  const owned = ent.status === 'owned';

  return (
    <section
      id="trading-starter"
      className="relative py-12 sm:py-16 scroll-mt-28"
      aria-labelledby="trading-starter-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(0,255,106,0.06),transparent_60%)]"
      />
      <div className="container-page">
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-10">
          <div className="order-2 lg:order-none lg:col-span-5 lg:col-start-8 lg:row-start-1">
            <GlassCard
              className="relative overflow-hidden border border-white/5"
              style={{
                backgroundImage:
                  'radial-gradient(700px 300px at 100% 0%, rgba(0,255,106,0.06), transparent 60%)',
              }}
            >
              <TradingStarterPreview />
            </GlassCard>
          </div>

          <div className="contents lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:flex lg:flex-col">
            <div className="order-1">
              <span className="eyebrow">
                <Sparkles className="h-3.5 w-3.5" />
                ENTRY-LEVEL · GUIDA ONE-TIME
              </span>
              <h2 id="trading-starter-heading" className="mt-4 heading-md">
                {ts.title}
              </h2>
              <p className="mt-3 text-base sm:text-lg text-av-muted font-medium leading-snug">
                {ts.tagline}
              </p>
              <p className="mt-3 text-sm text-av-muted/95 sm:text-base leading-relaxed max-w-xl">
                Una guida PDF per imparare a leggere i grafici, riconoscere i trend e comprendere la gestione del rischio.
              </p>
            </div>

            <div className="order-3 lg:mt-6">
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-4xl sm:text-5xl font-semibold text-av-green">
                  9,90
                </span>
                <span className="text-sm sm:text-base text-av-muted">
                  € una tantum · IVA inclusa
                </span>
              </div>
              <ul className="space-y-1.5 max-w-sm text-xs sm:text-sm text-av-muted/95">
                {ts.notes.slice(0, 2).map((note) => (
                  <li key={note} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-none text-av-green" />
                    <span className="leading-relaxed">{note}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6">
              {owned ? (
                <div className="flex flex-wrap items-center gap-3 w-full max-w-md">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-av-green-deep/40 bg-av-green/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-av-green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Nel tuo account
                  </span>
                  <Link
                    href="/area-membri/prodotti#trading-starter"
                    className="btn-primary items-center gap-2 shadow-glow-green-sm"
                  >
                    <Package className="h-4 w-4" />
                    Scarica la guida
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : ent.status === 'payment_pending' ? (
                <div className="w-full max-w-md space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow-400/40 bg-yellow-400/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-yellow-300">
                      <Clock className="h-3.5 w-3.5 animate-pulse" />
                      Pagamento in corso
                    </span>
                    <Link
                      href="/area-membri/prodotti#trading-starter"
                      className="btn-ghost items-center gap-2 !py-2.5 !px-4 text-sm"
                    >
                      Controlla lo stato
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                  <TradingStarterCheckoutButton label="resume" />
                </div>
              ) : (
                <div className="w-full max-w-md">
                  <TradingStarterCheckoutButton />
                </div>
              )}
            </div>
            </div>
          </div>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-av-muted/90 max-w-3xl">
          AV Trading Starter è materiale esclusivamente educativo e informativo,
          studiato per l&apos;apprendimento dei concetti base. Non costituisce
          consulenza finanziaria, non è una raccomandazione o un segnale operativo
          e non promette alcun risultato o profitto.
        </p>
      </div>
    </section>
  );
}
