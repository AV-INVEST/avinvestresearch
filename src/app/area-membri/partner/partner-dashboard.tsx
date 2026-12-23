'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BadgeEuro,
  BadgePercent,
  Banknote,
  Check,
  ChevronDown,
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
  PARTNER_SUPPORTED_COUNTRIES,
  formatEuroCents,
  partnerBeneficiaryName,
  type PartnerApplicationInput,
  type PartnerDashboardView,
  type PartnerDetailsInput,
  type PartnerStatus,
} from '@/lib/partner/program-shared';
import {
  normalizeFiscalCode,
  normalizeIban,
  normalizeVatNumber,
} from '@/lib/partner/validation';
import { PARTNER_CODE_PREFIX, extractPartnerCodeBody } from '@/lib/partner/code-input';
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
  error,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  error?: string | null;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-av-muted">
        {label}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-[11px] font-medium text-red-300">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-[11px] text-av-muted/80">{hint}</span>
      ) : null}
    </label>
  );
}

const inputBase =
  'w-full rounded-xl bg-av-bg-2/60 px-3.5 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-av-muted/60';

function inputCls(error?: string | null): string {
  return `${inputBase} ${
    error
      ? 'border border-red-500/60 focus:border-red-500/60'
      : 'border border-av-line focus:border-av-green-deep/60'
  }`;
}

const inputClass = inputCls();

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

function ApplicationForm({ view }: { view?: PartnerDashboardView }) {
  const self = view?.self ?? null;
  const hasExistingFiscal = Boolean(self?.fiscalCodeMasked);
  const [form, setForm] = useState({
    firstName: self?.firstName ?? '',
    lastName: self?.lastName ?? '',
    adultConfirmed: false,
    fiscalResidenceCountry: 'IT',
    fiscalCode: '',
    vatNumber: '',
    address: self?.address ?? '',
    streetNumber: self?.streetNumber ?? '',
    city: self?.city ?? '',
    province: self?.province ?? '',
    postalCode: self?.postalCode ?? '',
    country: self?.country ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      if (!(key in e)) return e;
      const next = { ...e };
      delete next[key as string];
      return next;
    });
  }

  // Validazione locale leggera per un riscontro immediato sui campi fiscali.
  // La validazione autorevole resta comunque applicata lato server all'invio.
  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!form.firstName.trim()) errs.firstName = 'Il nome è obbligatorio.';
    if (!form.lastName.trim()) errs.lastName = 'Il cognome è obbligatorio.';
    if (!form.fiscalCode.trim()) {
      if (!hasExistingFiscal) errs.fiscalCode = 'Il codice fiscale è obbligatorio';
    } else if (!normalizeFiscalCode(form.fiscalCode)) {
      errs.fiscalCode = 'Il codice fiscale inserito non è valido';
    }
    if (
      form.vatNumber.trim() &&
      !normalizeVatNumber(form.vatNumber, form.fiscalResidenceCountry)
    ) {
      errs.vatNumber = 'La partita IVA inserita non è valida';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function submit() {
    if (pending) return;
    setFeedback(null);
    if (!form.adultConfirmed) {
      setFeedback({
        kind: 'error',
        text: 'Conferma di essere maggiorenne e di aver letto e accettato il Regolamento Partner.',
      });
      return;
    }
    if (!validate()) return;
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
        <Field label="Nome" error={errors.firstName}>
          <input
            className={inputCls(errors.firstName)}
            value={form.firstName}
            onChange={(e) => set('firstName', e.target.value)}
          />
        </Field>
        <Field label="Cognome" error={errors.lastName}>
          <input
            className={inputCls(errors.lastName)}
            value={form.lastName}
            onChange={(e) => set('lastName', e.target.value)}
          />
        </Field>
        <Field label="Paese di residenza fiscale">
          <select
            className={inputClass}
            value={form.fiscalResidenceCountry}
            onChange={(e) => set('fiscalResidenceCountry', e.target.value)}
          >
            {PARTNER_SUPPORTED_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Codice fiscale"
          error={errors.fiscalCode}
          hint={hasExistingFiscal ? 'Lascia vuoto per conservare il codice già registrato' : 'Obbligatorio per residenti fiscali in Italia'}
        >
          <input
            className={inputCls(errors.fiscalCode)}
            value={form.fiscalCode}
            onChange={(e) => set('fiscalCode', e.target.value)}
          />
        </Field>
        <Field label="Partita IVA (se presente)" error={errors.vatNumber}>
          <input
            className={inputCls(errors.vatNumber)}
            value={form.vatNumber}
            onChange={(e) => set('vatNumber', e.target.value)}
          />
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
          </Link>
          .
        </span>
      </label>

      <p className="mt-2 text-xs leading-relaxed text-av-muted">
        I tuoi dati personali saranno trattati secondo quanto previsto dalla{' '}
        <Link href="/privacy" className="link-underline text-av-green" target="_blank">
          Privacy Policy
        </Link>
        .
      </p>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-av-muted">
          I dati bancari e di residenza si possono completare anche dopo l&apos;approvazione.
        </p>
        <button
          type="button"
          onClick={submit}
          disabled={pending || !form.adultConfirmed}
          className="btn-primary w-full justify-center gap-2 shadow-glow-green-sm disabled:cursor-not-allowed sm:w-auto"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {self ? 'Invia nuovamente' : 'Invia richiesta'}
        </button>
      </div>

      <div className="mt-4">
        <Feedback result={feedback} />
      </div>
    </div>
  );
}

function ProfileForm({ view, includeBank }: { view: PartnerDashboardView; includeBank: boolean }) {
  const self = view.self;
  const [form, setForm] = useState({
    firstName: self?.firstName ?? '',
    lastName: self?.lastName ?? '',
    address: self?.address ?? '',
    streetNumber: self?.streetNumber ?? '',
    city: self?.city ?? '',
    province: self?.province ?? '',
    postalCode: self?.postalCode ?? '',
    country: self?.country ?? '',
    fiscalCode: '',
    vatNumber: '',
    iban: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  // Il beneficiario del bonifico è derivato dall'identità verificata del
  // titolare: nessun beneficiario terzo, campo non modificabile dal partner.
  const beneficiary = partnerBeneficiaryName(self?.firstName ?? '', self?.lastName ?? '');

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      if (!(key in e)) return e;
      const next = { ...e };
      delete next[key as string];
      return next;
    });
  }

  // Validazione locale leggera: riscontro immediato sull'interfaccia.
  // La validazione autorevole resta applicata lato server al salvataggio.
  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!form.firstName.trim()) errs.firstName = 'Il nome è obbligatorio.';
    if (!form.lastName.trim()) errs.lastName = 'Il cognome è obbligatorio.';
    if (form.fiscalCode.trim() && !normalizeFiscalCode(form.fiscalCode)) {
      errs.fiscalCode = 'Il codice fiscale inserito non è valido';
    }
    if (
      form.vatNumber.trim() &&
      !normalizeVatNumber(form.vatNumber, self?.fiscalResidenceCountry ?? 'IT')
    ) {
      errs.vatNumber = 'La partita IVA inserita non è valida';
    }
    if (includeBank && form.iban.trim() && !normalizeIban(form.iban)) {
      errs.iban = "L'IBAN inserito non è valido";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function submit() {
    if (pending) return;
    setFeedback(null);
    if (!validate()) return;
    const payload: PartnerDetailsInput = {
      firstName: form.firstName.trim() ? form.firstName : undefined,
      lastName: form.lastName.trim() ? form.lastName : undefined,
      address: form.address,
      streetNumber: form.streetNumber,
      city: form.city,
      province: form.province,
      postalCode: form.postalCode,
      country: form.country,
      fiscalCode: form.fiscalCode.trim() ? form.fiscalCode : undefined,
      vatNumber: form.vatNumber.trim() ? form.vatNumber : undefined,
      iban: includeBank && form.iban.trim() ? form.iban : undefined,
    };
    startTransition(async () => {
      const res = await updateMyPartnerDetails(payload);
      setFeedback({ kind: res.ok ? 'ok' : 'error', text: res.message ?? res.error ?? '' });
      if (res.ok) setForm((f) => ({ ...f, fiscalCode: '', vatNumber: '', iban: '' }));
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-av-muted">
        I dati fiscali e bancari sono visibili solo a te e all&apos;amministratore. La modifica
        dell&apos;identit&agrave;, degli identificativi fiscali o dell&apos;IBAN richiede una nuova
        verifica amministrativa.
      </p>

      <Disclosure
        title="Dati anagrafici e fiscali"
        subtitle="Nome, residenza e identificativi fiscali"
        icon={<Lock className="h-4 w-4 text-av-green" aria-hidden="true" />}
        badge={self?.fiscalCodeMasked ? 'Codice fiscale registrato' : 'Da completare'}
      >
        {self?.fiscalCodeMasked || self?.vatNumberMasked ? (
          <div className="mb-4 grid gap-2 rounded-xl border border-av-line bg-av-bg-2/40 p-3 text-xs text-av-muted sm:grid-cols-2">
            <span>
              Codice fiscale: <strong className="text-white">{self?.fiscalCodeMasked ?? '—'}</strong>
            </span>
            <span>
              Partita IVA: <strong className="text-white">{self?.vatNumberMasked ?? '—'}</strong>
            </span>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" error={errors.firstName}>
            <input
              className={inputCls(errors.firstName)}
              value={form.firstName}
              onChange={(e) => set('firstName', e.target.value)}
            />
          </Field>
          <Field label="Cognome" error={errors.lastName}>
            <input
              className={inputCls(errors.lastName)}
              value={form.lastName}
              onChange={(e) => set('lastName', e.target.value)}
            />
          </Field>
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
          <Field
            label="Codice fiscale"
            error={errors.fiscalCode}
            hint="Lascia vuoto per conservare il valore gi\u00e0 registrato"
          >
            <input
              className={inputCls(errors.fiscalCode)}
              value={form.fiscalCode}
              onChange={(e) => set('fiscalCode', e.target.value)}
            />
          </Field>
          <Field
            label="Partita IVA (se presente)"
            error={errors.vatNumber}
            hint="Lascia vuoto per conservare il valore gi\u00e0 registrato"
          >
            <input
              className={inputCls(errors.vatNumber)}
              value={form.vatNumber}
              onChange={(e) => set('vatNumber', e.target.value)}
            />
          </Field>
        </div>
      </Disclosure>

      {includeBank ? (
        <Disclosure
          title="Dati bancari"
          subtitle="Coordinate bancarie per i pagamenti"
          icon={<Banknote className="h-4 w-4 text-av-green" aria-hidden="true" />}
          badge={self?.hasIban ? 'IBAN registrato' : 'Da completare'}
          badgeTone={self?.hasIban ? 'default' : 'warning'}
        >
          {self?.hasIban && self?.ibanMasked ? (
            <div className="mb-4 grid gap-2 rounded-xl border border-av-line bg-av-bg-2/40 p-3 text-xs text-av-muted sm:grid-cols-2">
              <span>
                IBAN: <strong className="text-white">{self.ibanMasked}</strong>
              </span>
              <span>
                Beneficiario:{' '}
                <strong className="text-white">{self.accountHolderName ?? beneficiary ?? '—'}</strong>
              </span>
            </div>
          ) : (
            <p className="mb-4 flex items-start gap-2 rounded-xl border border-av-yellow-deep/40 bg-av-yellow/[0.06] px-3 py-2 text-xs text-av-yellow/90">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-av-yellow" aria-hidden="true" />
              <span>Nessun IBAN registrato: inseriscilo per poter ricevere le liquidazioni.</span>
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="IBAN del conto bancario"
              error={errors.iban}
              hint="Lascia vuoto per conservare il valore gi\u00e0 registrato"
            >
              <input
                className={inputCls(errors.iban)}
                value={form.iban}
                onChange={(e) => set('iban', e.target.value)}
              />
            </Field>
            <Field
              label="Beneficiario del pagamento"
              hint="Coincide con il titolare verificato: non modificabile autonomamente."
            >
              <input
                className={`${inputBase} border border-av-line opacity-70`}
                value={beneficiary || '\u2014'}
                readOnly
                disabled
                aria-readonly="true"
              />
            </Field>
          </div>
        </Disclosure>
      ) : null}

      <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-av-muted">
            Aggiorna i dati che ti interessano e conferma: i campi lasciati invariati mantengono i
            valori gi&agrave; registrati.
          </p>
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
    </div>
  );
}

function CopyCode({ code }: { code: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!code) {
    return (
      <p className="text-sm text-av-muted">Il codice Partner sar&agrave; disponibile dopo l&apos;attivazione.</p>
    );
  }
  // Si copiano esclusivamente gli 8 caratteri personali, senza il prefisso `AVP-`.
  const body = extractPartnerCodeBody(code);
  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <code className="min-w-0 flex-1 truncate rounded-xl border border-av-green-deep/40 bg-av-green/[0.06] px-3.5 py-2.5 font-mono text-base font-semibold tracking-wide sm:text-lg">
        <span className="text-av-muted/70">{PARTNER_CODE_PREFIX}</span>
        <span className="text-av-green">{body}</span>
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label="Copia il codice Partner (8 caratteri senza prefisso)"
        className="btn-primary !py-2.5 !px-4 justify-center gap-2 text-sm shadow-glow-green-sm"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copied ? 'Copiato' : 'Copia codice'}
      </button>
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
    <div className="min-w-0 rounded-2xl border border-av-line bg-av-bg-2/40 p-3.5 sm:p-4">
      <span className="grid h-8 w-8 place-items-center rounded-lg border border-av-green-deep/40 bg-av-green/10 text-av-green sm:h-9 sm:w-9">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="mt-2.5 text-[11px] font-semibold uppercase leading-tight tracking-wider text-av-muted">
        {label}
      </p>
      <p className="mt-1 break-words font-display text-lg font-semibold tabular-nums text-white sm:text-xl">
        {value}
      </p>
    </div>
  );
}

function Disclosure({
  title,
  subtitle,
  icon,
  badge,
  badgeTone = 'default',
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: string;
  badgeTone?: 'default' | 'warning';
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-2xl border border-av-line bg-av-surface/60 backdrop-blur-xl">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 marker:content-none sm:p-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2.5">
          {icon}
          <span className="min-w-0">
            <span className="block truncate font-display text-base font-semibold text-white">{title}</span>
            {subtitle ? <span className="mt-0.5 block truncate text-xs text-av-muted">{subtitle}</span> : null}
          </span>
        </span>
        <span className="flex flex-none items-center gap-2">
          {badge ? (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${
                badgeTone === 'warning'
                  ? 'border-av-yellow-deep/50 bg-av-yellow/[0.08] text-av-yellow'
                  : 'border-av-line bg-av-bg-2/60 text-av-muted'
              }`}
            >
              {badge}
            </span>
          ) : null}
          <ChevronDown
            className="h-4 w-4 flex-none text-av-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </span>
      </summary>
      <div className="border-t border-av-line p-4 sm:p-5">{children}</div>
    </details>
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
        <span>Richiedi liquidazione</span>
        <span className="tabular-nums">
          {formatEuroCents(view.stats.availableCommissionCents, view.stats.currency)}
        </span>
      </button>
      <Feedback result={feedback} />
    </div>
  );
}

// Posizione della soglia minima sulla barra (percentuale, non un tetto massimo):
// oltre la soglia l'avanzamento continua a crescere in modo asintotico.
const PAYOUT_MARKER_POS = 50;

function PayoutProgressCard({ view }: { view: PartnerDashboardView }) {
  const { stats } = view;
  const [animated, setAnimated] = useState(false);

  // Animazione di ingresso eseguita UNA SOLA volta (solo transform/opacity).
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimated(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const threshold = PARTNER_PAYOUT_THRESHOLD_CENTS;
  const available = stats.availableCommissionCents;
  const reached = available >= threshold;
  const missingCents = Math.max(threshold - available, 0);
  const barPct = (() => {
    if (!Number.isFinite(available) || available <= 0) return 0;
    if (available < threshold) {
      return Math.max(0, Math.min(PAYOUT_MARKER_POS, (available / threshold) * PAYOUT_MARKER_POS));
    }
    // Oltre la soglia: crescita continua che tende a 100% senza mai rappresentare un tetto.
    const beyond = 1 - threshold / available;
    return Math.max(PAYOUT_MARKER_POS, Math.min(100, PAYOUT_MARKER_POS + beyond * (100 - PAYOUT_MARKER_POS)));
  })();

  return (
    <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-muted">
            Saldo commissioni disponibile
          </p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-white sm:text-3xl">
            {formatEuroCents(available, stats.currency)}
          </p>
        </div>
        <span className="inline-flex flex-none items-center gap-1.5 rounded-full border border-av-green-deep/40 bg-av-green/10 px-3 py-1 text-xs font-medium text-av-green">
          <span aria-hidden="true" className="text-base leading-none">
            &infin;
          </span>
          Nessun tetto massimo
        </span>
      </div>

      {/* Barra di liquidazione */}
      <div className="relative mt-4 h-3 w-full overflow-hidden rounded-full bg-av-surface ring-1 ring-av-line">
        <div
          className="h-full origin-left rounded-full bg-gradient-to-r from-av-green-deep via-av-green to-av-green transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${animated ? barPct / 100 : 0})` }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-y-0 w-px bg-white/70"
          style={{ left: `${PAYOUT_MARKER_POS}%` }}
          aria-hidden="true"
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium text-av-muted">
        <span>0 &euro;</span>
        <span className="text-av-green">Soglia {PARTNER_PAYOUT_THRESHOLD_EUR} &euro;</span>
        <span>&infin;</span>
      </div>

      <p className="mt-2 text-xs text-av-muted">
        {reached ? (
          <span className="font-medium text-av-green">Soglia minima raggiunta.</span>
        ) : (
          <>
            Ti mancano{' '}
            <strong className="tabular-nums text-white">{formatEuroCents(missingCents, stats.currency)}</strong>{' '}
            per raggiungere la soglia minima di {PARTNER_PAYOUT_THRESHOLD_EUR} &euro;.
          </>
        )}
      </p>

      {/* Punti cumulativi: valore informativo, separato dal saldo liquidabile */}
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-av-line bg-av-bg-2/40 px-3 py-2">
        <Coins className="h-4 w-4 flex-none text-av-green" aria-hidden="true" />
        <p className="text-xs text-av-muted">
          Punti cumulativi: <strong className="tabular-nums text-white">{stats.points}</strong> &middot; 1 punto
          ogni {PARTNER_POINTS_EUR_PER_POINT} &euro; di volume netto valido, arrotondato per difetto (valore
          informativo, non convertibile in premi o livelli).
        </p>
      </div>

      <p className="mt-3 text-xs text-av-muted">Nessun limite massimo alle commissioni.</p>

      <PayoutRequestPanel view={view} />
    </div>
  );
}

export default function PartnerDashboard({ view }: { view: PartnerDashboardView }) {
  const { self, stats } = view;
  const [resubmitOpen, setResubmitOpen] = useState(false);

  if (!view.hasProfile) {
    return (
      <div className="space-y-5">
        <header>
          <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl">Programma Partner</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-av-muted">
            Programma di affiliazione AV Invest Research: iscrizione gratuita, approvazione manuale,
            commissione del 10% sull&apos;importo pagato al netto dell&apos;IVA sulle vendite valide
            e payout su richiesta al raggiungimento di {PARTNER_PAYOUT_THRESHOLD_EUR} €.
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

  const status = self?.status ?? null;
  const isActive = status === 'ATTIVO';
  const hasEconomicActivity =
    stats.validSalesCount > 0 ||
    stats.validSalesVolumeCents > 0 ||
    stats.availableCommissionCents > 0 ||
    stats.pendingCommissionCents > 0 ||
    stats.paidCommissionCents > 0 ||
    view.commissionHistory.length > 0 ||
    view.payoutHistory.length > 0;
  // La dashboard economica è riservata ai profili approvati (o già approvati,
  // come sospesi/esclusi con diritti maturati): mai dashboard vuote a chi non è
  // stato approvato.
  const showEconomics =
    !view.statsUnavailable &&
    (isActive || ((status === 'SOSPESO' || status === 'BANNATO') && hasEconomicActivity));

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl">Programma Partner</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-av-muted">
          Stato della tua affiliazione, codice Partner e commissioni maturate sulle vendite valide.
        </p>
      </header>

      {view.statsUnavailable && isActive ? (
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
        <div className="mt-4 border-t border-av-line pt-4">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-av-green">
            <BadgePercent className="h-3.5 w-3.5" aria-hidden="true" /> Codice Partner
          </p>
          <div className="mt-2">
            <CopyCode code={self?.partnerCode ?? null} />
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

      {showEconomics ? (
        <>
      {/* Indicatori economici compatti (griglia 2x3 su mobile, 3x2 da desktop) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard Icon={TrendingUp} label="Vendite valide" value={String(stats.validSalesCount)} />
        <StatCard
          Icon={BadgeEuro}
          label="Volume commissionabile"
          value={formatEuroCents(stats.validSalesVolumeCents, stats.currency)}
        />
        <StatCard Icon={Coins} label="Punti cumulativi" value={String(stats.points)} />
        <StatCard
          Icon={Wallet}
          label="Commissioni disponibili"
          value={formatEuroCents(stats.availableCommissionCents, stats.currency)}
        />
        <StatCard
          Icon={Clock}
          label="Importo in attesa"
          value={formatEuroCents(stats.pendingCommissionCents, stats.currency)}
        />
        <StatCard
          Icon={Banknote}
          label="Totale liquidato"
          value={formatEuroCents(stats.paidCommissionCents, stats.currency)}
        />
      </section>

      {/* Liquidazione: barra premium con soglia minima (nessun tetto massimo) */}
      <PayoutProgressCard view={view} />

      {/* Storico */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Disclosure
          title="Storico commissioni"
          subtitle="Movimenti maturati e relativo importo"
          icon={<Coins className="h-4 w-4 text-av-green" aria-hidden="true" />}
          badge={`${view.commissionHistory.length} movimenti`}
        >
          {view.commissionHistory.length === 0 ? (
            <p className="text-sm text-av-muted">Nessuna commissione registrata.</p>
          ) : (
            <ul className="divide-y divide-av-line text-sm">
              {view.commissionHistory.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-av-muted">
                    {new Date(c.dateIso).toLocaleDateString('it-IT')} · {c.description}
                  </span>
                  <span className="flex-none tabular-nums text-white">
                    {formatEuroCents(c.amountCents, c.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Disclosure>
        <Disclosure
          title="Storico liquidazioni"
          subtitle="Payout richiesti ed erogati"
          icon={<Banknote className="h-4 w-4 text-av-green" aria-hidden="true" />}
          badge={`${view.payoutHistory.length} movimenti`}
        >
          {view.payoutHistory.length === 0 ? (
            <p className="text-sm text-av-muted">Nessun payout registrato.</p>
          ) : (
            <ul className="divide-y divide-av-line text-sm">
              {view.payoutHistory.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-av-muted">
                    {new Date(p.dateIso).toLocaleDateString('it-IT')} · {p.status}
                  </span>
                  <span className="flex-none tabular-nums text-white">
                    {formatEuroCents(p.amountCents, p.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Disclosure>
      </section>
        </>
      ) : null}

      {/* Contenuti coerenti con lo stato individuale */}
      {status === 'RIFIUTATO' ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/[0.06] p-4 text-sm text-red-300 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold text-red-300">Richiesta non approvata</p>
              {self?.statusReason ? (
                <p className="mt-1 leading-relaxed text-red-200/90">
                  Motivazione: {self.statusReason}
                </p>
              ) : (
                <p className="mt-1 leading-relaxed text-red-200/90">
                  La richiesta di adesione non &egrave; stata approvata. Puoi correggere i dati e
                  inviarla nuovamente.
                </p>
              )}
              {self?.statusReasonAtIso ? (
                <p className="mt-1 text-xs text-red-200/70">
                  Decisione del {new Date(self.statusReasonAtIso).toLocaleDateString('it-IT')}
                </p>
              ) : null}
              {view.canApply ? (
                <button
                  type="button"
                  onClick={() => setResubmitOpen((v) => !v)}
                  className="btn-primary mt-4 w-full justify-center gap-2 shadow-glow-green-sm sm:w-auto"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  Correggi e invia nuovamente
                </button>
              ) : (
                <p className="mt-3 text-xs text-red-200/70">
                  Le iscrizioni al Programma Partner non sono al momento aperte: la ripresentazione
                  sar&agrave; possibile quando il programma sar&agrave; attivo.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {status === 'PENDING' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-av-yellow-deep/40 bg-av-yellow/[0.06] p-4 text-sm text-av-yellow/90">
          <Clock className="mt-0.5 h-5 w-5 flex-none text-av-yellow" aria-hidden="true" />
          <p>
            Richiesta inviata: &egrave; in attesa di revisione manuale. Il codice Partner e il link
            personale saranno assegnati dopo l&apos;approvazione. Puoi correggere i dati anagrafici
            e fiscali nel modulo sottostante.
          </p>
        </div>
      ) : null}

      {status === 'SOSPESO' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-av-yellow-deep/40 bg-av-yellow/[0.06] p-4 text-sm text-av-yellow/90">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-av-yellow" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-av-yellow">Affiliazione sospesa</p>
            {self?.statusReason ? <p className="mt-1">Motivazione: {self.statusReason}</p> : null}
            <p className="mt-1">
              Non vengono attribuite nuove vendite. Storico e saldi gi&agrave; consolidati restano
              conservati.
            </p>
          </div>
        </div>
      ) : null}

      {status === 'BANNATO' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-500/50 bg-red-500/[0.06] p-4 text-sm text-red-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-red-300">Profilo escluso dal programma</p>
            {self?.statusReason ? (
              <p className="mt-1 text-red-200/90">Motivazione: {self.statusReason}</p>
            ) : null}
            <p className="mt-1 text-red-200/80">
              Non &egrave; possibile presentare una nuova adesione. Eventuali importi gi&agrave;
              maturati restano registrati nello storico.
            </p>
          </div>
        </div>
      ) : null}

      {/* Ripresentazione dell'adesione dopo un rifiuto */}
      {status === 'RIFIUTATO' && resubmitOpen && view.canApply ? <ApplicationForm view={view} /> : null}

      {/* Correzione dei dati prima dell'approvazione (nessun dato bancario) */}
      {status === 'PENDING' ? <ProfileForm view={view} includeBank={false} /> : null}

      {/* Correzione dei dati dopo l'approvazione (con dati bancari) */}
      {status === 'ATTIVO' || status === 'SOSPESO' ? <ProfileForm view={view} includeBank /> : null}

      {isActive ? (
        <p className="text-xs text-av-muted">
          Payout su richiesta: il bonifico viene erogato manualmente dall&apos;amministratore previa
          verifica dei dati fiscali e bancari.
        </p>
      ) : null}
    </div>
  );
}
