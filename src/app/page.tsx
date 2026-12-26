import { auth } from '@/auth';
import { getEntitlements } from '@/lib/entitlements';
import Hero from '@/components/sections/Hero';
import Positioning from '@/components/sections/Positioning';
import OfferOverview from '@/components/sections/OfferOverview';
import TradingStarter from '@/components/sections/TradingStarter';
import MarketLens from '@/components/sections/MarketLens';
import Courses from '@/components/sections/Courses';
import OltreIlGrafico from '@/components/sections/OltreIlGrafico';
import Method from '@/components/sections/Method';
import ResearchClub from '@/components/sections/ResearchClub';
import About from '@/components/sections/About';
import CallMe from '@/components/sections/CallMe';
import FAQ from '@/components/sections/FAQ';
import FinalCTA from '@/components/sections/FinalCTA';
import PerformanceSection from '@/components/sections/PerformanceSection';
import Testimonials from '@/components/sections/Testimonials';
import MarketLine from '@/components/visuals/MarketLine';
import CandlestickShowcase from '@/components/visuals/CandlestickShowcase';
import { SalesProvider } from '@/lib/sales/sales-client';
import { getSalesState } from '@/lib/sales/sales-store';
import { buildDefaultSalesState } from '@/lib/sales/sales-shared';

export const dynamic = 'force-dynamic';

/**
 * Separatore premium riutilizzabile tra le sezioni della homepage.
 * Centralizza altezza, centratura e tonalità delle ondine MarketLine:
 * un solo stile su desktop e mobile, senza margini negativi.
 */
function SectionDivider({
  tone = 'green',
  className = '',
}: {
  tone?: 'green' | 'gold';
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={`container-page ${className}`}>
      <MarketLine tone={tone} heightClassName="h-10 sm:h-12" />
    </div>
  );
}

export default async function HomePage() {
  const session = await auth().catch(() => null);
  const entitlements = session?.user
    ? await getEntitlements(session.user.id, session.user.email).catch(() => null)
    : null;
  const salesState = await getSalesState().catch(() => null);

  return (
    <>
      <SalesProvider initialState={salesState ?? buildDefaultSalesState()}>
        <Hero />
        <SectionDivider className="mt-8 sm:mt-12" />
        <Positioning />
        {/* Ondina verde tra "Perché AV-INVEST" e "Strumenti e formazione":
            margini negativi che annullano l'altezza del separatore, così non
            si somma spazio verticale al vuoto già presente tra le sezioni. */}
        <SectionDivider className="-my-5 sm:-my-6" />
        <OfferOverview />
        <SectionDivider />
        <TradingStarter entitlement={entitlements?.tradingStarter} />
        <SectionDivider />
        <MarketLens entitlement={entitlements?.marketLens} />
        <SectionDivider />
        <Courses
          entitlements={entitlements ?? undefined}
          isAuthenticated={Boolean(session?.user)}
        />
        <SectionDivider tone="gold" />
        <OltreIlGrafico entitlement={entitlements?.oltreIlGrafico} />
        <SectionDivider tone="gold" />
        <Method />
        {/* Ondine verdi negli spazi già disponibili: margini negativi che
            annullano l'altezza del separatore senza aggiungere spazio verticale. */}
        <SectionDivider className="-my-5 sm:-my-6" />
        <section
          aria-label="Candlestick showcase: scenari educativi"
          className="relative py-4 sm:py-0 sm:mt-4 scroll-mt-28"
        >
          <div className="container-page">
            <CandlestickShowcase />
          </div>
        </section>
        <SectionDivider className="-my-5 sm:-my-6" />
        <PerformanceSection />
        <SectionDivider tone="gold" />
        <ResearchClub />
        <SectionDivider tone="gold" />
        <About />
        <SectionDivider className="-my-5 sm:-my-6" />
        <Testimonials />
        <SectionDivider className="-my-5 sm:-my-6" />
        <CallMe />
      </SalesProvider>
      <SectionDivider className="-my-5 sm:-my-6" />
      <FAQ />
      <FinalCTA />
    </>
  );
}
