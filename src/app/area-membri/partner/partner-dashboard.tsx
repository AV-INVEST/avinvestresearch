'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BadgeEuro,
  Banknote,
  Check,
  Clock,
  Coins,
  Copy,
  Handshake,
  Link2,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  PARTNER_PAYOUT_THRESHOLD_CENTS,
  PARTNER_PAYOUT_THRESHOLD_EUR,
  PARTNER_PAYOUT_CONDITIONS_VERSION,
  PARTNER_POINTS_EUR_PER_POINT,
  PARTNER_PROGRAM_STATUS_LABELS,
  PARTNER_REGOLAMENTO_VERSION,
  PARTNER_STATUS_LABELS,
  formatEuroCents,
  type PartnerApplicationInput,
  type PartnerDashboardView,
  type PartnerDetailsInput,
  type PartnerStatus,
} from '@/lib/partner/program-shared';
import { submitPartnerApplication, updateMyPartnerDetails, requestPartnerPayout } from '@/lib/partner/partner-service';

const STATUS_ACCENT: Record<PartnerStatus, string> = {
  PENDING: 'border-av-yellow-deep/50 text-av-yellow',
  ATTIVO: 'border-av-green-deep/60 text-av-green',
  RIFIUTATO: 'border-red-500/40 text-red-300',
  SOSPESO: 'border-av-yellow-deep/50 text-av-yellow',
  BANNATO: 'border-red-500/50 text-red-300',
};

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-av-muted">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-av-muted/80">{hint}</span> : null}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-av-line bg-av-bg-2/60 px-3.5 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-av-muted/60 focus:border-av-green-deep/60';

function Feedback({ result }: { result: { kind: 'ok' | 'error'; text: string } | null }) {
  if (!result) return null;
  return (
    <p
      className={`rounded-xl border px-4 py-3 text-sm ${
        result.kind === 'ok'
          ? 'border-av-green-deep/50 bg-av-green/[0.06] text-av-green'
          : 'border-red-500/40 bg-red-500/[0.06] text-red-300'
      }`}
    >
      {result.text}
    </p>
  );
}

function ApplicationForm() {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    adultConfirmed: false,
    fiscalResidenceCountry: 'IT',
    fiscalCode: '',
    vatNumber: '',
    address: '',
    streetNumber: '',
    city: '',
    province: '',
    postalCode: '',
    country: '',
  });
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function submit() {
    if (pending) return;
    setFeedback(null);
    const payload: PartnerApplicationInput = {
      firstName: form.firstName,
      lastName: form.lastName,
      adultConfirmed: form.adultConfirmed,
      fiscalResidenceCountry: form.fiscalResidenceCountry,
      fiscalCode: form.fiscalCode.trim() ? form.fiscalCode : null,
      vatNumber: form.vatNumber.trim() ? form.vatNumber : null,
      regolamentoVersion: PARTNER_REGOLAMENTO_VERSION,
      address: form.address || null,
      streetNumber: form.streetNumber || null,
      city: form.city || null,
      province: form.province || null,
      postalCode: form.postalCode || null,
      country: form.country || null,
    };
    startTransition(async () => {
      const res = await submitPartnerApplication(payload);
      setFeedback({ kind: res.ok ? 'ok' : 'error', text: res.message ?? res.error ?? '' });
    });
  }

  return (
    <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-6">
      <div className="flex items-center gap-2">
        <Handshake className="h-5 w-5 text-av-green" aria-hidden="true" />
        <h2 className="font-display text-lg font-semibold text-white">Richiesta di adesione</h2>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-av-muted">
        Compila i dati richiesti. L&apos;email &egrave; quella dell&apos;account Google e non
        &egrave; modificabile. La richiesta sar&agrave; verificata manualmente prima
        dell&apos;attivazione.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Nome">
          <input className={inputClass} value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
        </Field>
        <Field label="Cognome">
          <input className={inputClass} value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
        </Field>
        <Field label="Paese di residenza fiscale (ISO 2 lettere)" hint="Es. IT, FR, DE">
          <input
            className={inputClass}
            maxLength={2}
            value={form.fiscalResidenceCountry}
            onChange={(e) => set('fiscalResidenceCountry', e.target.value.toUpperCase())}
          />
        </Field>
        <Field label="Codice fiscale" hint="Obbligatorio per residenti fiscali in Italia">
          <input className={inputClass} value={form.fiscalCode} onChange={(e) => set('fiscalCode', e.target.value)} />
        </Field>
        <Field label="Partita IVA (se posseduta)">
          <input className={inputClass} value={form.vatNumber} onChange={(e) => set('vatNumber', e.target.value)} />
        </Field>
        <Field label="Indirizzo (opzionale)">
          <input className={inputClass} value={form.address} onChange={(e) => set('address', e.target.value)} />
        </Field>
        <Field label="Citt&agrave; (opzionale)">
          <input className={inputClass} value={form.city} onChange={(e) => set('city', e.target.value)} />
        </Field>
        <Field label="CAP (opzionale)">
          <input className={inputClass} value={form.postalCode} onChange={(e) => set('postalCode', e.target.value)} />
        </Field>
      </div>

      <label className="mt-5 flex items-start gap-2.5 text-sm text-av-muted">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-av-line bg-av-bg-2/60"
          checked={form.adultConfirmed}
          onChange={(e) => set('adultConfirmed', e.target.checked)}
        />
        <span>
          Confermo di essere maggiorenne e di aver letto e accettato il{' '}
          <Link href="/partner/termini" className="link-underline text-av-green" target="_blank">
            Regolamento Partner
          </Link>{' '}
          (versione {PARTNER_REGOLAMENTO_VERSION}).
        </span>
      </label>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-av-muted">
          I campi di residenza e bancari si possono completare anche dopo l&apos;approvazione.
        </p>
        <button
          type="button"
          onClick={submit}
          disabled={pending || !form.adultConfirmed}
          className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm disabled:cursor-not-allowed sm:w-auto"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          Invia richiesta
        </button>
      </div>

      <div className="mt-4">
        <Feedback result={feedback} />
      </div>
    </div>
  );
}

function ProfileForm({ view }: { view: PartnerDashboardView }) {
  const self = view.self;
  const [form, setForm] = useState({
    address: self?.address ?? '',
    streetNumber: self?.streetNumber ?? '',
    city: self?.city ?? '',
    province: self?.province ?? '',
    postalCode: self?.postalCode ?? '',
    country: self?.country ?? '',
    fiscalCode: '',
    vatNumber: '',
    iban: '',
    accountHolderName: self?.accountHolderName ?? '',
  });
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function submit() {
    if (pending) return;
    setFeedback(null);
    const payload: PartnerDetailsInput = {
      address: form.address,
      streetNumber: form.streetNumber,
      city: form.city,
      province: form.province,
      postalCode: form.postalCode,
      country: form.country,
      fiscalCode: form.fiscalCode.trim() ? form.fiscalCode : undefined,
      vatNumber: form.vatNumber.trim() ? form.vatNumber : undefined,
      iban: form.iban.trim() ? form.iban : undefined,
      accountHolderName: form.accountHolderName.trim() ? form.accountHolderName : undefined,
    };
    startTransition(async () => {
      const res = await updateMyPartnerDetails(payload);
      setFeedback({ kind: res.ok ? 'ok' : 'error', text: res.message ?? res.error ?? '' });
      if (res.ok) setForm((f) => ({ ...f, fiscalCode: '', vatNumber: '', iban: '' }));
    });
  }

  return (
    <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-6">
      <div className="flex items-center gap-2">
        <Lock className="h-5 w-5 text-av-green" aria-hidden="true" />
        <h2 className="font-display text-lg font-semibold text-white">Dati fiscali e di liquidazione</h2>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-av-muted">
        I dati fiscali e bancari sono visibili solo a te e all&apos;amministratore. La modifica degli
        identificativi fiscali richiede una nuova verifica; la modifica dell&apos;IBAN aggiorna la
        data dei dati bancari.
      </p>

      {self?.fiscalCodeMasked || self?.vatNumberMasked || self?.ibanMasked ? (
        <div className="mt-4 grid gap-2 rounded-xl border border-av-line bg-av-bg-2/40 p-3 text-xs text-av-muted sm:grid-cols-3">
          <span>Codice fiscale: <strong className="text-white">{self?.fiscalCodeMasked ?? '—'}</strong></span>
          <span>Partita IVA: <strong className="text-white">{self?.vatNumberMasked ?? '—'}</strong></span>
          <span>IBAN: <strong className="text-white">{self?.ibanMasked ?? '—'}</strong></span>
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Indirizzo">
          <input className={inputClass} value={form.address} onChange={(e) => set('address', e.target.value)} />
        </Field>
        <Field label="Numero civico">
          <input className={inputClass} value={form.streetNumber} onChange={(e) => set('streetNumber', e.target.value)} />
        </Field>
        <Field label="Citt&agrave;">
          <input className={inputClass} value={form.city} onChange={(e) => set('city', e.target.value)} />
        </Field>
        <Field label="Provincia / Stato">
          <input className={inputClass} value={form.province} onChange={(e) => set('province', e.target.value)} />
        </Field>
        <Field label="CAP">
          <input className={inputClass} value={form.postalCode} onChange={(e) => set('postalCode', e.target.value)} />
        </Field>
        <Field label="Paese">
          <input className={inputClass} value={form.country} onChange={(e) => set('country', e.target.value)} />
        </Field>
        <Field label="Nuovo codice fiscale" hint="Lascia vuoto per non modificare">
          <input className={inputClass} value={form.fiscalCode} onChange={(e) => set('fiscalCode', e.target.value)} />
        </Field>
        <Field label="Nuova partita IVA" hint="Lascia vuoto per non modificare">
          <input className={inputClass} value={form.vatNumber} onChange={(e) => set('vatNumber', e.target.value)} />
        </Field>
        <Field label="IBAN" hint="Lascia vuoto per non modificare">
          <input className={inputClass} value={form.iban} onChange={(e) => set('iban', e.target.value)} />
        </Field>
        <Field label="Intestatario del conto">
          <input
            className={inputClass}
            value={form.accountHolderName}
            onChange={(e) => set('accountHolderName', e.target.value)}
          />
        </Field>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm disabled:cursor-not-allowed sm:w-auto"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salva dati
        </button>
      </div>

      <div className="mt-4">
        <Feedback result={feedback} />
      </div>
    </div>
  );
}

function CopyLink({ link }: { link: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!link) {
    return <p className="text-sm text-av-muted">Il link personale sar&agrave; disponibile dopo l&apos;attivazione.</p>;
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link as string);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <code className="min-w-0 flex-1 truncate rounded-xl border border-av-line bg-av-bg-2/60 px-3.5 py-2.5 text-xs text-av-green">
        {link}
      </code>
      <button type="button" onClick={copy} className="btn-ghost !py-2.5 !px-4 text-sm items-center justify-center gap-2">
        {copied ? <Check className="h-4 w-4 text-av-green" /> : <Copy className="h-4 w-4 text-av-green" />}
        {copied ? 'Copiato' : 'Copia'}
      </button>
    </div>
  );
}

function StatCard({ Icon, label, value }: { Icon: typeof Coins; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-av-line bg-av-bg-2/40 p-4">
      <span className="grid h-9 w-9 place-items-center rounded-lg border border-av-green-deep/40 bg-av-green/10 text-av-green">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-av-muted">{label}</p>
      <p className="mt-1 font-display text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

function PayoutRequestPanel({ view }: { view: PartnerDashboardView }) {
  const [accepted, setAccepted] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (pending || !accepted) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await requestPartnerPayout({ conditionsAccepted: accepted });
      setFeedback({ kind: res.ok ? 'ok' : 'error', text: res.message ?? res.error ?? '' });
    });
  }

  if (!view.canRequestPayout) {
    return (
      <p className="mt-2 text-xs text-av-muted">
        {view.payoutBlockReason ?? 'Il payout si richiede al raggiungimento della soglia minima.'}
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      <label className="flex items-start gap-2.5 text-xs text-av-muted">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-av-line bg-av-bg-2/60 accent-av-green"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
        />
        <span>
          Accetto le condizioni di liquidazione (versione {PARTNER_PAYOUT_CONDITIONS_VERSION}): il
          bonifico è erogato manualmente dall&apos;amministratore ed è riferito all&apos;intero saldo
          disponibile.
        </span>
      </label>
      <button
        type="button"
        onClick={submit}
        disabled={pending || !accepted}
        className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm disabled:cursor-not-allowed sm:w-auto"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}
        Richiedi liquidazione
      </button>
      <Feedback result={feedback} />
    </div>
  );
}

export default function PartnerDashboard({ view }: { view: PartnerDashboardView }) {
  const { self, stats } = view;

  if (!view.hasProfile) {
    return (
      <div className="space-y-5">
        <header>
          <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl">Programma Partner</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-av-muted">
            Programma di affiliazione AV Invest Research: iscrizione gratuita, approvazione manuale,
            commissione del 10% sulle vendite valide e payout su richiesta al raggiungimento di{' '}
            {PARTNER_PAYOUT_THRESHOLD_EUR} €.
          </p>
        </header>

        {view.canApply ? (
          <ApplicationForm />
        ) : (
          <div className="rounded-2xl border border-av-yellow-deep/40 bg-av-yellow/[0.06] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 flex-none text-av-yellow" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold text-av-yellow">
                  Programma {PARTNER_PROGRAM_STATUS_LABELS[view.programStatus].toLowerCase()}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-av-yellow/90">
                  Le iscrizioni al Programma Partner non sono al momento aperte. Potrai inviare la
                  richiesta di adesione da questa sezione quando il programma sar&agrave; attivo.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href="/partner" className="btn-ghost !py-2.5 !px-4 text-sm">
                    Pagina Partner
                  </Link>
                  <Link href="/partner/termini" className="btn-ghost !py-2.5 !px-4 text-sm">
                    Regolamento Partner
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const progressPct = Math.min(
    100,
    Math.round((stats.availableCommissionCents / PARTNER_PAYOUT_THRESHOLD_CENTS) * 100),
  );
  const reachable = stats.availableCommissionCents >= PARTNER_PAYOUT_THRESHOLD_CENTS;
  const isActive = self?.status === 'ATTIVO';

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl">Programma Partner</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-av-muted">
          Stato della tua affiliazione, link personale e commissioni maturate sulle vendite valide.
        </p>
      </header>

      {view.statsUnavailable ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-500/[0.06] p-4 text-sm text-red-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
          <p>
            I dati contabili non sono temporaneamente disponibili. Saldi, storico e punti non
            vengono mostrati per non esibire valori incompleti: riprova più tardi.
          </p>
        </div>
      ) : null}

      {/* Stato affiliazione */}
      <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">Stato affiliazione</p>
            <span
              className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
                self ? STATUS_ACCENT[self.status] : 'border-av-line text-av-muted'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {self ? PARTNER_STATUS_LABELS[self.status] : '—'}
            </span>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-muted">Codice Partner</p>
            <p className="mt-2 font-mono text-sm text-white">{self?.partnerCode ?? '—'}</p>
          </div>
        </div>
        <div className="mt-4 border-t border-av-line pt-4">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-av-muted">
            <Link2 className="h-3.5 w-3.5 text-av-green" aria-hidden="true" /> Link personale
          </p>
          <div className="mt-2">
            <CopyLink link={self?.personalLink ?? null} />
          </div>
        </div>
      </div>

      {!view.statsUnavailable ? (
        <>
      {/* Dashboard economica */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard Icon={TrendingUp} label="Vendite valide" value={String(stats.validSalesCount)} />
        <StatCard Icon={BadgeEuro} label="Volume complessivo" value={formatEuroCents(stats.validSalesVolumeCents, stats.currency)} />
        <StatCard
          Icon={Coins}
          label={`Punti informativi (1 ogni ${PARTNER_POINTS_EUR_PER_POINT} €)`}
          value={String(stats.points)}
        />
        <StatCard Icon={Wallet} label="Saldo commissioni disponibile" value={formatEuroCents(stats.availableCommissionCents, stats.currency)} />
        <StatCard Icon={Clock} label="Importo in attesa" value={formatEuroCents(stats.pendingCommissionCents, stats.currency)} />
        <StatCard Icon={Banknote} label="Totale liquidato" value={formatEuroCents(stats.paidCommissionCents, stats.currency)} />
      </section>

      {/* Soglia minima payout */}
      <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-white">
            Soglia minima di payout: {PARTNER_PAYOUT_THRESHOLD_EUR} €
          </p>
          <p className="text-sm text-av-muted">
            {formatEuroCents(stats.availableCommissionCents, stats.currency)} / {PARTNER_PAYOUT_THRESHOLD_EUR} €
          </p>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-av-bg-2/70">
          <div
            className="h-full rounded-full bg-av-green transition-all"
            style={{ width: `${progressPct}%` }}
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 text-xs text-av-muted">
          {reachable
            ? 'Nessun tetto massimo alle commissioni: l’intero saldo disponibile può essere richiesto in liquidazione.'
            : 'Il payout si richiede al raggiungimento della soglia minima. Nessun tetto massimo alle commissioni.'}
        </p>
        <PayoutRequestPanel view={view} />
      </div>

      {/* Storico */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
          <h2 className="font-display text-base font-semibold text-white">Storico commissioni</h2>
          {view.commissionHistory.length === 0 ? (
            <p className="mt-3 text-sm text-av-muted">Nessuna commissione registrata.</p>
          ) : (
            <ul className="mt-3 divide-y divide-av-line text-sm">
              {view.commissionHistory.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-av-muted">
                    {new Date(c.dateIso).toLocaleDateString('it-IT')} · {c.description}
                  </span>
                  <span className="flex-none text-white">{formatEuroCents(c.amountCents, c.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
          <h2 className="font-display text-base font-semibold text-white">Storico payout</h2>
          {view.payoutHistory.length === 0 ? (
            <p className="mt-3 text-sm text-av-muted">Nessun payout registrato.</p>
          ) : (
            <ul className="mt-3 divide-y divide-av-line text-sm">
              {view.payoutHistory.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-av-muted">
                    {new Date(p.dateIso).toLocaleDateString('it-IT')} · {p.status}
                  </span>
                  <span className="flex-none text-white">{formatEuroCents(p.amountCents, p.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
        </>
      ) : null}

      {self?.status === 'PENDING' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-av-yellow-deep/40 bg-av-yellow/[0.06] p-4 text-sm text-av-yellow/90">
          <Clock className="mt-0.5 h-5 w-5 flex-none text-av-yellow" aria-hidden="true" />
          <p>La tua richiesta &egrave; in attesa di approvazione manuale. Il link personale e il codice saranno assegnati dopo l&apos;approvazione.</p>
        </div>
      ) : null}

      {self?.status === 'SOSPESO' || self?.status === 'BANNATO' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-500/[0.06] p-4 text-sm text-red-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
          <p>
            L&apos;affiliazione non &egrave; operativa in questo stato: non vengono attribuite nuove
            vendite. Lo storico e i saldi gi&agrave; consolidati restano conservati.
          </p>
        </div>
      ) : null}

      <ProfileForm view={view} />

      {!isActive ? null : (
        <p className="text-xs text-av-muted">
          Payout su richiesta: il bonifico viene erogato manualmente dall&apos;amministratore previa
          verifica dei dati fiscali e bancari.
        </p>
      )}
    </div>
  );
}
