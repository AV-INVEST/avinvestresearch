import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Ban,
  ChevronDown,
  Clock,
  Coins,
  FileText,
  Gift,
  HandCoins,
  Infinity as InfinityIcon,
  Landmark,
  Percent,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import PotentialSimulator from '@/components/partner/PotentialSimulator';
import { getPartnerProgramStatus, isPartnerSignupOpen } from '@/lib/partner/program';
import { getPartnerPublicIdentity } from '@/lib/partner/partner-service';
import {
  PARTNER_COMMISSION_PERCENT,
  PARTNER_PAYOUT_THRESHOLD_EUR,
  PARTNER_PROGRAM_STATUS_DESCRIPTIONS,
  PARTNER_PROGRAM_STATUS_LABELS,
  PARTNER_SIGNUP_OPEN_DESCRIPTION,
  PARTNER_SIGNUP_OPEN_LABEL,
  type PartnerPublicIdentity,
  type PartnerStatus,
} from '@/lib/partner/program-shared';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Diventa Partner AV Invest Research',
  description:
    'Programma Partner AV Invest Research: iscrizione gratuita, commissione del 10% sull\u2019importo pagato al netto dell\u2019IVA sulle vendite valide dei prodotti idonei venduti direttamente sul sito, codice Partner personale (con link dedicato come alternativa) e payout su richiesta al raggiungimento di 100 €.',
  alternates: { canonical: 'https://avinvestresearch.com/partner' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
};

/** Destinazione unica dell'Area Partner (il redirect di login preserva il callback). */
const PARTNER_AREA_HREF = '/area-membri/partner';

/**
 * Etichetta della CTA per gli utenti che hanno GIÀ un profilo Partner: puntano
 * sempre all'Area Partner, così mantengono l'accesso allo storico anche quando
 * le iscrizioni generali sono sospese.
 */
const PROFILE_CTA_LABELS: Record<PartnerStatus, string> = {
  PENDING: 'Visualizza la tua richiesta',
  ATTIVO: 'Accedi alla tua Area Partner',
  RIFIUTATO: 'Correggi la tua richiesta',
  SOSPESO: 'Visualizza la tua affiliazione',
  BANNATO: 'Visualizza stato affiliazione',
};

interface PartnerCta {
  label: string;
  href: string;
}

/**
 * Determina la singola azione mostrata nella CTA superiore e inferiore, così da
 * garantire coerenza. Gli utenti con profilo accedono sempre all'Area Partner;
 * gli utenti senza profilo sono invitati all'adesione solo se le iscrizioni sono
 * aperte, altrimenti vengono indirizzati al Regolamento.
 */
function resolvePartnerCta(identity: PartnerPublicIdentity, signupOpen: boolean): PartnerCta {
  if (identity.hasProfile && identity.status) {
    return { label: PROFILE_CTA_LABELS[identity.status], href: PARTNER_AREA_HREF };
  }
  if (signupOpen) {
    return { label: "Richiedi l'adesione", href: PARTNER_AREA_HREF };
  }
  return { label: 'Scopri come aderire', href: '/partner/termini' };
}

const stats: Array<{ value: string; label: string; Icon: typeof Gift }> = [
  { value: `${PARTNER_COMMISSION_PERCENT}%`, label: 'Commissioni sulle vendite valide', Icon: Percent },
  { value: '0 €', label: 'Costo di adesione', Icon: Gift },
  { value: `${PARTNER_PAYOUT_THRESHOLD_EUR} €`, label: 'Soglia minima di payout', Icon: HandCoins },
  { value: '∞', label: 'Nessun tetto massimo alle commissioni', Icon: InfinityIcon },
];

const fundamentals: Array<{ Icon: typeof Ban; text: string }> = [
  { Icon: Ban, text: 'Nessun compenso fisso' },
  { Icon: Ban, text: 'Nessun obbligo di vendita' },
  { Icon: TrendingUp, text: 'Nessuna garanzia di guadagno' },
  { Icon: ShieldCheck, text: 'Approvazione manuale della richiesta' },
  { Icon: Percent, text: 'Commissioni solo sulle vendite valide' },
];

const limits: Array<{ Icon: typeof Ban; text: string }> = [
  { Icon: Ban, text: 'Gli acquisti effettuati su Amazon sono esclusi dal programma.' },
  {
    Icon: Percent,
    text: 'Commissione del 10% sull\u2019importo effettivamente pagato, al netto dell\u2019IVA rilevata da Stripe e tenendo conto degli sconti. Le commissioni Stripe non vengono sottratte dalla base commissionabile.',
  },
  {
    Icon: Clock,
    text: 'Le commissioni maturano solo su vendite valide concluse tramite il codice Partner o il link dedicato, al netto di rimborsi e contestazioni.',
  },
  {
    Icon: ShieldCheck,
    text: 'Il codice Partner inserito volontariamente prima del pagamento prevale sul referral automatico da link. Il referral automatico da link richiede il consenso ai cookie di marketing ed è valido per 30 giorni dalla registrazione dell\u2019ultimo referral valido.',
  },
  {
    Icon: Coins,
    text: 'Punti informativi cumulativi: 1 punto ogni 10 \u20ac di volume netto valido, arrotondato per difetto. Nessun premio, livello o bonus con effetti economici.',
  },
  {
    Icon: FileText,
    text: 'Research Club: la commissione matura solo sul primo pagamento, non sui rinnovi.',
  },
  {
    Icon: FileText,
    text: `Il payout si richiede su tua iniziativa, tramite bonifico, al raggiungimento di ${PARTNER_PAYOUT_THRESHOLD_EUR} € di saldo liquidabile.`,
  },
];

export default async function PartnerPage() {
  const [status, signupOpen, identity] = await Promise.all([
    getPartnerProgramStatus(),
    isPartnerSignupOpen(),
    getPartnerPublicIdentity(),
  ]);

  // L'apertura effettiva delle adesioni richiede lo stato ATTIVO e
  // l'autorizzazione esplicita di rilascio registrata dall'amministratore:
  // il gate è comunque applicato lato server (fail-closed).
  const canJoin = signupOpen;
  // Lo stato pubblico riflette l'apertura EFFETTIVA delle iscrizioni: quando
  // operative (stato ATTIVO e rilascio registrato) viene evidenziato in verde.
  const statusLabel = canJoin ? PARTNER_SIGNUP_OPEN_LABEL : PARTNER_PROGRAM_STATUS_LABELS[status];
  const statusDescription = canJoin
    ? PARTNER_SIGNUP_OPEN_DESCRIPTION
    : PARTNER_PROGRAM_STATUS_DESCRIPTIONS[status];

  const cta = resolvePartnerCta(identity, signupOpen);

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
            Condividi il tuo codice Partner personale e accumula punti e commissioni sulle vendite
            valide, calcolate al netto dell&apos;IVA rilevata da Stripe. Iscrizione gratuita, nessun
            compenso fisso e nessun obbligo di vendita.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href={cta.href}
              className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm sm:w-auto"
            >
              {cta.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/#faq-partner"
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

        {/* Indicatori compatti */}
        <section className="mt-12 sm:mt-14" aria-labelledby="partner-punti-chiave">
          <h2 id="partner-punti-chiave" className="sr-only">
            Punti chiave del Programma Partner
          </h2>
          <ul className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {stats.map(({ value, label, Icon }) => (
              <li key={label}>
                <GlassCard hover className="h-full p-4 text-center sm:p-5">
                  <span className="inline-grid h-9 w-9 place-items-center rounded-lg border border-av-green-deep/50 bg-av-green/10 text-av-green">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <p className="mt-3 font-display text-3xl font-semibold leading-none tabular-nums text-av-green sm:text-4xl">
                    {value}
                  </p>
                  <p className="mt-2 text-xs leading-snug text-av-muted sm:text-sm">{label}</p>
                </GlassCard>
              </li>
            ))}
          </ul>

          {/* Informazioni integrative, senza schede ingombranti */}
          <ul className="mx-auto mt-4 flex max-w-4xl flex-wrap items-center justify-center gap-2">
            <li className="chip">
              <Tag className="h-3.5 w-3.5 text-av-green" aria-hidden="true" />
              Codice Partner personale per le vendite
            </li>
            <li className="chip">
              <ShieldCheck className="h-3.5 w-3.5 text-av-green" aria-hidden="true" />
              Approvazione manuale della richiesta
            </li>
            <li className="chip">
              <Landmark className="h-3.5 w-3.5 text-av-green" aria-hidden="true" />
              Bonifico su richiesta
            </li>
          </ul>
        </section>

        {/* Simulatore pubblico */}
        <PotentialSimulator />

        {/* Trasparenza e limiti */}
        <section className="mt-12 sm:mt-14" aria-labelledby="partner-trasparenza">
          <div className="mx-auto max-w-3xl">
            <h2 id="partner-trasparenza" className="heading-md text-center">
              Trasparenza e limiti
            </h2>

            {/* Condizioni fondamentali sempre visibili (mai nascoste) */}
            <ul className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {fundamentals.map(({ Icon, text }) => (
                <li key={text} className="chip">
                  <Icon className="h-3.5 w-3.5 text-av-green" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>

            {/* Informazioni secondarie, espandibili e chiuse di default */}
            <details className="group mt-6 overflow-hidden rounded-2xl border border-av-line bg-av-surface/50 backdrop-blur-xl">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
                <span className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 flex-none text-av-green" aria-hidden="true" />
                  Approfondisci: cosa non è incluso e dove leggere le condizioni complete
                </span>
                <ChevronDown
                  className="h-4 w-4 flex-none text-av-green transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="border-t border-av-line px-5 py-4">
                <ul className="space-y-3">
                  {limits.map(({ Icon, text }) => (
                    <li key={text} className="flex items-start gap-3">
                      <span className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-lg border border-av-line bg-av-bg-2/60 text-av-muted">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <p className="text-sm leading-relaxed text-av-muted">{text}</p>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex justify-center">
                  <Link
                    href="/partner/termini"
                    className="btn-ghost justify-center gap-2 text-sm"
                  >
                    <FileText className="h-4 w-4 text-av-green" aria-hidden="true" />
                    Regolamento Partner
                  </Link>
                </div>
              </div>
            </details>
          </div>
        </section>

        {/* CTA finale */}
        <section className="mt-12 sm:mt-14">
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
              <Link
                href={cta.href}
                className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm sm:w-auto"
              >
                {cta.label}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/#faq-partner"
                className="btn-ghost w-full justify-center gap-2 text-sm sm:w-auto"
              >
                FAQ Partner
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
