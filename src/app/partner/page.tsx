import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeEuro,
  Ban,
  Clock,
  Coins,
  FileText,
  Gift,
  Link2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import { getPartnerProgramStatus, isPartnerSignupOpen } from '@/lib/partner/program';
import {
  PARTNER_COMMISSION_PERCENT,
  PARTNER_PAYOUT_THRESHOLD_EUR,
  PARTNER_PROGRAM_STATUS_DESCRIPTIONS,
  PARTNER_PROGRAM_STATUS_LABELS,
  PARTNER_SIGNUP_OPEN_DESCRIPTION,
  PARTNER_SIGNUP_OPEN_LABEL,
} from '@/lib/partner/program-shared';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Diventa Partner AV Invest Research',
  description:
    'Programma Partner AV Invest Research: iscrizione gratuita, commissione del 10% sulle vendite valide dei prodotti idonei venduti direttamente sul sito, link personale e payout su richiesta al raggiungimento di 100 €.',
  alternates: { canonical: 'https://avinvestresearch.com/partner' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
};

const highlights: Array<{ Icon: typeof Gift; title: string; text: string }> = [
  {
    Icon: Gift,
    title: 'Iscrizione gratuita',
    text: 'Adesione al programma senza alcun costo di ingresso e senza canoni.',
  },
  {
    Icon: BadgeEuro,
    title: `Commissione del ${PARTNER_COMMISSION_PERCENT}%`,
    text: 'Sulle vendite valide dei prodotti idonei venduti direttamente sul sito, tramite il tuo link personale.',
  },
  {
    Icon: TrendingUp,
    title: 'Commissioni senza limiti',
    text: 'Nessun tetto massimo alle commissioni maturabili sulle vendite valide.',
  },
  {
    Icon: Link2,
    title: 'Link personale',
    text: 'Un link dedicato per promuovere i prodotti idonei e tracciare le vendite attribuite.',
  },
  {
    Icon: Clock,
    title: `Payout a partire da ${PARTNER_PAYOUT_THRESHOLD_EUR} €`,
    text: 'Puoi richiedere il pagamento al raggiungimento della soglia minima di maturato.',
  },
  {
    Icon: FileText,
    title: 'Pagamento su richiesta',
    text: 'Il payout viene erogato su tua richiesta tramite bonifico bancario.',
  },
];

const limits: Array<{ Icon: typeof Ban; text: string }> = [
  { Icon: TrendingUp, text: 'Nessuna promessa di guadagno garantito o di risultati economici.' },
  { Icon: Ban, text: 'Gli acquisti effettuati su Amazon sono esclusi dal programma.' },
  { Icon: Coins, text: 'Punti informativi cumulativi: nessun premio, livello o bonus con effetti economici.' },
];

export default async function PartnerPage() {
  const status = await getPartnerProgramStatus();
  // L'apertura effettiva delle adesioni richiede lo stato ATTIVO e
  // l'autorizzazione esplicita di rilascio registrata dall'amministratore:
  // il gate è comunque applicato lato server (fail-closed).
  const canJoin = await isPartnerSignupOpen();
  // Lo stato pubblico riflette l'apertura EFFETTIVA delle iscrizioni: quando
  // operative (stato ATTIVO e rilascio registrato) viene evidenziato in verde.
  const statusLabel = canJoin ? PARTNER_SIGNUP_OPEN_LABEL : PARTNER_PROGRAM_STATUS_LABELS[status];
  const statusDescription = canJoin
    ? PARTNER_SIGNUP_OPEN_DESCRIPTION
    : PARTNER_PROGRAM_STATUS_DESCRIPTIONS[status];

  return (
    <div className="relative min-h-screen pt-24 sm:pt-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(0,255,106,0.10),transparent_55%)]"
      />
      <div className="container-page pb-20 sm:pb-28">
        {/* Hero */}
        <header className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">
            <Sparkles className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
            Programma Partner
          </span>
          <h1 className="mt-5 heading-lg">
            Diventa Partner <span className="text-av-green">AV Invest Research</span>
          </h1>
          <p className="mt-5 body-lg">
            Promuovi i prodotti idonei con il tuo link personale. Iscrizione gratuita, nessun
            compenso fisso e nessun obbligo di vendita: guadagni una commissione solo sulle
            vendite valide effettivamente concluse.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            {canJoin ? (
              <Link
                href="/area-membri/partner"
                className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm sm:w-auto"
              >
                Richiedi l&apos;adesione
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href="/partner/termini"
                className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm sm:w-auto"
              >
                Scopri come aderire
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
            <Link
              href="/#faq"
              className="btn-ghost w-full justify-center gap-2 text-sm sm:w-auto"
            >
              <FileText className="h-4 w-4 text-av-green" aria-hidden="true" />
              Domande frequenti
            </Link>
          </div>

          <p className="mt-4 flex items-center justify-center">
            <span
              className={
                canJoin
                  ? 'inline-flex items-center gap-1.5 rounded-full border border-av-green-deep/60 bg-av-green/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-av-green'
                  : 'inline-flex items-center gap-1.5 rounded-full border border-av-line bg-av-surface/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-av-muted'
              }
            >
              <Clock className="h-3.5 w-3.5 text-av-green" aria-hidden="true" />
              Stato programma: {statusLabel}
            </span>
          </p>
          <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-av-muted sm:text-sm">
            {statusDescription}
          </p>
        </header>

        {/* Punti chiave */}
        <section className="mt-14 sm:mt-16" aria-labelledby="partner-come-funziona">
          <h2 id="partner-come-funziona" className="heading-md text-center">
            Come funziona il programma
          </h2>
          <div className="mx-auto mt-8 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map(({ Icon, title, text }) => (
              <GlassCard key={title} hover className="h-full p-5 sm:p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-av-green-deep/50 bg-av-green/10 text-av-green">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-av-muted">{text}</p>
              </GlassCard>
            ))}
          </div>
          <p className="mx-auto mt-6 max-w-2xl text-center text-sm leading-relaxed text-av-muted">
            Nessun compenso fisso, nessun obbligo di vendita e nessuna garanzia di guadagno.
          </p>
        </section>

        {/* Trasparenza e limiti */}
        <section className="mt-14 sm:mt-16" aria-labelledby="partner-trasparenza">
          <div className="mx-auto max-w-3xl">
            <h2 id="partner-trasparenza" className="heading-md text-center">
              Trasparenza e limiti
            </h2>
            <p className="mt-4 text-center text-sm leading-relaxed text-av-muted sm:text-base">
              Il programma è pensato per essere chiaro e senza promesse. Ecco cosa non fa parte
              del Programma Partner.
            </p>
            <ul className="mt-8 space-y-3">
              {limits.map(({ Icon, text }, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-2xl border border-av-line bg-av-bg-2/50 px-4 py-3.5"
                >
                  <span className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-lg border border-av-line bg-av-surface/70 text-av-muted">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <p className="text-sm leading-relaxed text-av-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Riepilogo commissione */}
        <section className="mt-14 sm:mt-16">
          <GlassCard className="mx-auto max-w-3xl p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
                  In sintesi
                </p>
                <h2 className="mt-2 font-display text-xl font-semibold text-white sm:text-2xl">
                  {PARTNER_COMMISSION_PERCENT}% sulle vendite valide
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-av-muted">
                  Il maturato viene riconosciuto solo su vendite valide dei prodotti idonei vendute
                  direttamente sul sito tramite il tuo link personale. Il payout si richiede al
                  raggiungimento di {PARTNER_PAYOUT_THRESHOLD_EUR} €.
                </p>
              </div>
              <span className="grid h-16 w-16 flex-none place-items-center rounded-2xl border border-av-green-deep/50 bg-av-green/10 font-display text-2xl font-semibold text-av-green">
                {PARTNER_COMMISSION_PERCENT}%
              </span>
            </div>
          </GlassCard>
        </section>

        {/* CTA finale + link */}
        <section className="mt-14 sm:mt-16">
          <div className="mx-auto max-w-3xl rounded-2xl border border-av-line bg-av-surface/50 p-6 text-center backdrop-blur-xl sm:p-8">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-av-green-deep/50 bg-av-green/10 text-av-green">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-white sm:text-2xl">
              Vuoi saperne di più?
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-av-muted">
              Consulta il Regolamento Partner per condizioni, obblighi e tutele, oppure leggi le
              risposte alle domande più comuni.
            </p>
            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              {canJoin ? (
                <Link
                  href="/area-membri/partner"
                  className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm sm:w-auto"
                >
                  Richiedi l&apos;adesione
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <Link href="/partner/termini" className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm sm:w-auto">
                  Leggi il Regolamento
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              <Link href="/#faq" className="btn-ghost w-full justify-center gap-2 text-sm sm:w-auto">
                FAQ Partner
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
