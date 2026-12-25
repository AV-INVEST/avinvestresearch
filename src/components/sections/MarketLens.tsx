import Link from 'next/link';
import {
  Clock,
  ArrowRight,
  CheckCircle2,
  Eye,
  Package,
} from 'lucide-react';
import { siteConfig } from '@/config/siteConfig';
import MarketLensCheckoutButton from '@/components/sections/MarketLensCheckoutButton';
import MarketLensDemo, {
  MarketLensDemoPanel,
  MarketLensComparison,
} from '@/components/sections/MarketLensDemo';
import { DEFAULT_ENTITLEMENT_STATE, type MarketLensEntitlement } from '@/lib/entitlements';

export default function MarketLens({
  entitlement,
}: {
  entitlement?: MarketLensEntitlement;
}) {
  const ml = siteConfig.marketLens;
  const ent = entitlement ?? DEFAULT_ENTITLEMENT_STATE.marketLens;
  const owned = ent.status === 'owned';

  return (
    <section
      id="market-lens"
      className="relative py-12 sm:py-20 scroll-mt-28"
      aria-labelledby="market-lens-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(0,255,106,0.08),transparent_58%),radial-gradient(ellipse_at_bottom_left,rgba(76,29,149,0.06),transparent_55%)]"
      />
      <div className="container-page">
        {/*
          Un'unica griglia responsive con una sola istanza della demo.
          Su mobile i wrapper `contents` si sciolgono nel flusso a colonna
          singola e gli `order` impongono l'ordine: titolo → demo → confronto
          (sei card + "Incluso nell'acquisto") → prezzo/commerciale → disclaimer.
          Da `lg` la prima riga dispone due colonne (presentazione + acquisto a
          sinistra, demo a destra) e il confronto occupa una seconda riga a
          tutta larghezza (`col-span-12`), così non resta spazio vuoto sotto la
          colonna sinistra.
        */}
        <div className="grid min-w-0 gap-8 sm:gap-10 lg:grid-cols-12 lg:items-start">
          <MarketLensDemo>
            {/* Prima riga – colonna sinistra (desktop): presentazione + acquisto */}
            <div className="contents lg:col-span-5 lg:block lg:min-w-0">
              <div className="order-1 min-w-0">
                <span className="eyebrow">
                  <Eye className="h-3.5 w-3.5" />
                  PRODOTTO ONE-TIME
                </span>
                <h2 id="market-lens-heading" className="mt-5 heading-lg">
                  {ml.title}
                </h2>
                <p className="mt-4 sm:mt-5 body-lg">
                  Tutte le informazioni essenziali, in un unico indicatore
                  TradingView.
                </p>
                <p className="mt-3 sm:mt-4 text-sm text-av-muted sm:text-base leading-relaxed">
                  Personalizzabile. Modalità Classic e Premium.
                </p>
              </div>

              <div className="order-4 min-w-0 lg:mt-8">
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-display text-4xl sm:text-5xl font-semibold text-av-green">
                      39,90
                    </span>
                    <span className="text-sm sm:text-base text-av-muted">€ una tantum · IVA inclusa</span>
                  </div>
                  <ul className="space-y-1.5 sm:space-y-2 max-w-md text-sm text-av-muted/95">
                    {ml.notes.map((note) => (
                      <li key={note} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-av-green" />
                        <span className="leading-relaxed">{note}</span>
                      </li>
                    ))}
                  </ul>

                  {owned ? (
                    <div className="flex flex-wrap items-center gap-3 pt-0.5 sm:pt-1 w-full max-w-md">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-av-green-deep/40 bg-av-green/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-av-green">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Nel tuo account
                      </span>
                      <Link
                        href="/area-membri/prodotti"
                        className="btn-primary items-center gap-2 shadow-glow-green-sm"
                      >
                        <Package className="h-4 w-4" />
                        Vai ai tuoi prodotti
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  ) : ent.status === 'payment_pending' ? (
                    <div className="w-full max-w-md pt-0.5 sm:pt-1 space-y-2.5 sm:space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow-400/40 bg-yellow-400/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-yellow-300">
                          <Clock className="h-3.5 w-3.5 animate-pulse" />
                          Pagamento in corso
                        </span>
                        <Link
                          href="/area-membri/prodotti"
                          className="btn-ghost items-center gap-2 !py-2.5 !px-4 text-sm"
                        >
                          Controlla lo stato
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                      <MarketLensCheckoutButton label="resume" />
                    </div>
                  ) : (
                    <div className="w-full max-w-md pt-0.5 sm:pt-1">
                      <MarketLensCheckoutButton />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Prima riga – colonna destra (desktop): demo interattiva */}
            <div className="contents lg:col-span-7 lg:block lg:min-w-0">
              <div className="order-2 w-full min-w-0">
                <MarketLensDemoPanel />
              </div>
            </div>

            {/* Seconda riga: confronto a tutta larghezza, sotto entrambe le colonne */}
            <div className="order-3 w-full min-w-0 lg:col-span-12">
              <MarketLensComparison />
            </div>

            {/* Disclaimer a chiusura dell'intera sezione commerciale */}
            <div className="order-5 w-full min-w-0 lg:col-span-12">
              <p className="mx-auto max-w-3xl text-center text-xs leading-relaxed text-av-muted/90">
                AV Market Lens è uno strumento di supporto all&apos;analisi tecnica e
                non fornisce segnali personalizzati di acquisto o vendita. I marker
                evidenziati derivano da condizioni tecniche predefinite, non
                garantiscono risultati e non sostituiscono una valutazione personale.
              </p>
            </div>
          </MarketLensDemo>
        </div>
      </div>
    </section>
  );
}
