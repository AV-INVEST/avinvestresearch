'use client';

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Ban,
  Banknote,
  CheckCircle2,
  Loader2,
  PauseCircle,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  PARTNER_PAYOUT_THRESHOLD_EUR,
  PARTNER_STATUS_LABELS,
  formatEuroCents,
  type PartnerAdminDecision,
  type PartnerAdminDetail,
  type PartnerAdminListResult,
  type PartnerAdminPayoutAction,
  type PartnerAdminPayoutRow,
  type PartnerCommissionHistoryItem,
  type PartnerPayoutHistoryItem,
  type PartnerStatus,
} from '@/lib/partner/program-shared';
import {
  adminActOnPayout,
  adminDecidePartner,
  adminGetPartnerDetail,
  adminListPartners,
  adminListPayouts,
  adminProcessPartnerJobs,
} from '@/lib/partner/admin-service';

const STATUS_ACCENT: Record<PartnerStatus, string> = {
  PENDING: 'border-av-yellow-deep/50 text-av-yellow',
  ATTIVO: 'border-av-green-deep/60 text-av-green',
  RIFIUTATO: 'border-red-500/40 text-red-300',
  SOSPESO: 'border-av-yellow-deep/50 text-av-yellow',
  BANNATO: 'border-red-500/50 text-red-300',
};

const COUNTER_ORDER: PartnerStatus[] = ['PENDING', 'ATTIVO', 'RIFIUTATO', 'SOSPESO', 'BANNATO'];

interface ActionDef {
  action: PartnerAdminDecision;
  label: string;
  Icon: typeof CheckCircle2;
  requireReason: boolean;
  danger?: boolean;
}

function actionsFor(status: PartnerStatus): ActionDef[] {
  switch (status) {
    case 'PENDING':
      return [
        { action: 'APPROVE', label: 'Approva', Icon: CheckCircle2, requireReason: false },
        { action: 'REJECT', label: 'Rifiuta', Icon: XCircle, requireReason: true, danger: true },
        { action: 'BAN', label: 'Escludi', Icon: Ban, requireReason: true, danger: true },
      ];
    case 'ATTIVO':
      return [
        { action: 'SUSPEND', label: 'Sospendi', Icon: PauseCircle, requireReason: true },
        { action: 'BAN', label: 'Escludi', Icon: Ban, requireReason: true, danger: true },
      ];
    case 'SOSPESO':
      return [
        { action: 'REACTIVATE', label: 'Riattiva', Icon: RotateCcw, requireReason: false },
        { action: 'BAN', label: 'Escludi', Icon: Ban, requireReason: true, danger: true },
      ];
    case 'RIFIUTATO':
      return [
        { action: 'APPROVE', label: 'Approva', Icon: CheckCircle2, requireReason: false },
        { action: 'BAN', label: 'Escludi', Icon: Ban, requireReason: true, danger: true },
      ];
    case 'BANNATO':
      return [];
    default:
      return [];
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' }).format(d);
}

const PAYOUT_STATUS_LABELS: Record<PartnerAdminPayoutRow['status'], string> = {
  REQUESTED: 'Richiesta',
  PROCESSING: 'In lavorazione',
  PAID: 'Liquidata',
  REJECTED: 'Rifiutata',
};

/** Traduzione delle azioni tecniche dello storico decisioni amministrative. */
const DECISION_ACTION_LABELS: Record<string, string> = {
  SUBMITTED: 'Richiesta inviata',
  APPROVED: 'Partner approvato',
  REJECTED: 'Richiesta rifiutata',
  IDENTITY_RECHECK: 'Identità ri-verificata',
  SUSPENDED: 'Partner sospeso',
  REACTIVATED: 'Partner riattivato',
  BANNED: 'Partner escluso',
};

const COMMISSION_STATE_LABELS: Record<PartnerCommissionHistoryItem['state'], string> = {
  AVAILABLE: 'Disponibile',
  PENDING: 'In attesa',
  PAID: 'Liquidata',
  REVERSED: 'Rettificata',
};

function statusLabel(status: PartnerStatus | null): string {
  return status ? PARTNER_STATUS_LABELS[status] : '—';
}

/** Sezione richiudibile nativa (<details>), chiusa di default, con contatore. */
function ExpandableSection({
  title,
  Icon,
  count,
  children,
}: {
  title: string;
  Icon: typeof CheckCircle2;
  count?: number;
  children: ReactNode;
}) {
  return (
    <details className="border-t border-av-line pt-3">
      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-av-muted marker:text-av-green">
        <span className="inline-flex items-center gap-2">
          <Icon className="h-3.5 w-3.5 flex-none text-av-green" aria-hidden="true" />
          {title}
          {typeof count === 'number' ? <span className="font-normal normal-case">({count})</span> : null}
        </span>
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

/**
 * Elenco lungo con rivelazione incrementale lato client: mostra i primi `initial`
 * elementi e, su richiesta esplicita, ne aggiunge altri `step`. Nessuna richiesta
 * di rete: i dati sono già contenuti nel dettaglio.
 */
function IncrementalList<T>({
  items,
  emptyLabel,
  initial = 8,
  step = 8,
  renderItem,
}: {
  items: T[];
  emptyLabel: string;
  initial?: number;
  step?: number;
  renderItem: (item: T) => ReactNode;
}) {
  const [visible, setVisible] = useState(initial);
  if (items.length === 0) {
    return <p className="text-xs text-av-muted">{emptyLabel}</p>;
  }
  const shown = items.slice(0, visible);
  const remaining = items.length - shown.length;
  return (
    <div>
      <ul className="space-y-2 text-xs">{shown.map(renderItem)}</ul>
      {remaining > 0 ? (
        <button
          type="button"
          onClick={() => setVisible((v) => v + step)}
          className="mt-2 rounded-lg border border-av-line px-3 py-1.5 text-xs font-medium text-av-muted transition-colors hover:text-white"
        >
          Mostra altri ({remaining})
        </button>
      ) : null}
    </div>
  );
}

function PayoutManager() {
  const [rows, setRows] = useState<PartnerAdminPayoutRow[]>([]);
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [editing, setEditing] = useState<{ id: string; kind: 'REJECT' | 'MARK_PAID' } | null>(null);
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');
  const [transferDate, setTransferDate] = useState('');
  const [pending, startTransition] = useTransition();

  const load = useCallback((q: string) => {
    startTransition(async () => {
      const res = await adminListPayouts(q);
      setRows(res.rows);
      if (!res.ok) setFeedback({ kind: 'error', text: res.error ?? 'Errore durante il caricamento.' });
    });
  }, []);

  useEffect(() => {
    load('');
  }, [load]);

  function act(id: string, action: PartnerAdminPayoutAction) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminActOnPayout({
        payoutId: id,
        action,
        reason: action === 'REJECT' ? reason.trim() : null,
        reference: action === 'MARK_PAID' ? reference.trim() : null,
        bankTransferDate: action === 'MARK_PAID' ? transferDate : null,
      });
      setFeedback({
        kind: res.ok ? 'ok' : 'error',
        text: res.message ?? res.error ?? 'Azione registrata.',
      });
      if (res.ok) {
        setEditing(null);
        setReason('');
        setReference('');
        setTransferDate('');
      }
      load(query);
    });
  }

  return (
    <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl">
      <p className="flex items-center gap-2 text-sm font-semibold text-white">
        <Banknote className="h-4 w-4 text-av-green" aria-hidden="true" /> Richieste di liquidazione
      </p>
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-av-line bg-av-bg-2/40 p-2">
        <Search className="ml-1.5 h-4 w-4 flex-none text-av-green" aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            load(e.target.value);
          }}
          placeholder="Cerca liquidazioni per partner"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-white outline-none placeholder:text-av-muted/60"
        />
        {pending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-av-muted" /> : null}
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-av-muted">Nessuna richiesta di liquidazione.</p>
      ) : (
        <ul className="mt-3 divide-y divide-av-line">
          {rows.map((row) => (
            <li key={row.id} className="py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">
                    {row.partnerName} · {formatEuroCents(row.amountCents, row.currency)}
                  </p>
                  <p className="truncate text-xs text-av-muted">
                    {row.partnerEmail} · {formatDate(row.requestedAtIso)} · IBAN {row.ibanMasked ?? '—'} ·{' '}
                    {row.accountHolder ?? '—'}
                  </p>
                </div>
                <span className="flex-none rounded-full border border-av-line px-2.5 py-0.5 text-[11px] font-semibold text-av-muted">
                  {PAYOUT_STATUS_LABELS[row.status]}
                </span>
              </div>
              {row.verificationRequired ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-av-yellow">
                  <AlertTriangle className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
                  Rettifica sopraggiunta: verificare prima di registrare il bonifico.
                </p>
              ) : null}
              {row.bankVerifiedAtIso ? (
                <p className="mt-1 text-xs text-av-muted">
                  Dati bancari verificati il {formatDate(row.bankVerifiedAtIso)}
                  {row.bankVerifiedBy ? ` da ${row.bankVerifiedBy}` : ''}.
                </p>
              ) : null}
              {row.reference ? (
                <p className="mt-1 text-xs text-av-muted">Riferimento bonifico: {row.reference}</p>
              ) : null}
              {row.rejectionReason ? (
                <p className="mt-1 text-xs text-av-muted">Motivo rifiuto: {row.rejectionReason}</p>
              ) : null}

              {row.status === 'REQUESTED' || row.status === 'PROCESSING' ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {row.status === 'REQUESTED' ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => act(row.id, 'TAKE')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-av-green-deep/50 bg-av-green/10 px-3 py-1.5 text-xs font-medium text-av-green disabled:opacity-50"
                    >
                      Prendi in carico
                    </button>
                  ) : (
                    <>
                      {!row.bankVerifiedAtIso || row.verificationRequired ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => act(row.id, 'VERIFY')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-av-green-deep/50 bg-av-green/10 px-3 py-1.5 text-xs font-medium text-av-green disabled:opacity-50"
                        >
                          Verifica dati bancari
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={pending || !row.bankVerifiedAtIso || row.verificationRequired}
                        onClick={() => setEditing({ id: row.id, kind: 'MARK_PAID' })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-av-green-deep/50 bg-av-green/10 px-3 py-1.5 text-xs font-medium text-av-green disabled:opacity-50"
                      >
                        Registra bonifico
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setEditing({ id: row.id, kind: 'REJECT' })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/[0.06] px-3 py-1.5 text-xs font-medium text-red-300 disabled:opacity-50"
                  >
                    Rifiuta
                  </button>
                </div>
              ) : null}

              {editing?.id === row.id && editing.kind === 'REJECT' ? (
                <div className="mt-2 space-y-2">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={2}
                    placeholder="Motivo del rifiuto (obbligatorio)"
                    className="w-full rounded-lg border border-av-line bg-av-bg-2/60 px-3 py-2 text-xs text-white outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pending || reason.trim().length < 3}
                      onClick={() => act(row.id, 'REJECT')}
                      className="rounded-lg border border-red-500/40 bg-red-500/[0.12] px-3 py-1.5 text-xs font-medium text-red-300 disabled:opacity-50"
                    >
                      Conferma rifiuto
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="rounded-lg border border-av-line px-3 py-1.5 text-xs text-av-muted"
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              ) : null}

              {editing?.id === row.id && editing.kind === 'MARK_PAID' ? (
                <div className="mt-2 space-y-2">
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Riferimento del bonifico (obbligatorio)"
                    className="w-full rounded-lg border border-av-line bg-av-bg-2/60 px-3 py-2 text-xs text-white outline-none"
                  />
                  <label className="block text-[11px] text-av-muted">
                    Data effettiva del bonifico (obbligatoria)
                    <input
                      type="date"
                      value={transferDate}
                      onChange={(e) => setTransferDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-av-line bg-av-bg-2/60 px-3 py-2 text-xs text-white outline-none"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pending || reference.trim().length === 0 || transferDate.length === 0}
                      onClick={() => act(row.id, 'MARK_PAID')}
                      className="rounded-lg border border-av-green-deep/50 bg-av-green/15 px-3 py-1.5 text-xs font-medium text-av-green disabled:opacity-50"
                    >
                      Conferma liquidazione
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="rounded-lg border border-av-line px-3 py-1.5 text-xs text-av-muted"
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {feedback ? (
        <p
          className={`mt-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.kind === 'ok'
              ? 'border-av-green-deep/50 bg-av-green/[0.06] text-av-green'
              : 'border-red-500/40 bg-red-500/[0.06] text-red-300'
          }`}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}

function PartnerJobReconciler() {
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminProcessPartnerJobs();
      setFeedback({
        kind: res.ok ? 'ok' : 'error',
        text: res.message ?? res.error ?? 'Elaborazione completata.',
      });
    });
  }

  return (
    <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-av-green" aria-hidden="true" /> Riconciliazione lavori Partner
          </p>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-av-muted">
            Riesegue i lavori economici in attesa o falliti (attribuzioni, rettifiche, rimborsi).
            L&apos;operazione &egrave; idempotente e non elimina alcun evento: recupera le
            elaborazioni non completate senza polling continuo.
          </p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={run}
          className="btn-ghost !py-2.5 !px-4 text-sm disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Elabora coda
        </button>
      </div>
      {feedback ? (
        <p
          className={`mt-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.kind === 'ok'
              ? 'border-av-green-deep/50 bg-av-green/[0.06] text-av-green'
              : 'border-red-500/40 bg-red-500/[0.06] text-red-300'
          }`}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}

export default function PartnerRequests({ initial }: { initial: PartnerAdminListResult }) {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<PartnerAdminListResult>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Contatore delle richieste di dettaglio: invalida le risposte asincrone obsolete.
  const detailRequestRef = useRef(0);
  const [detail, setDetail] = useState<PartnerAdminDetail | null>(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [listPending, startList] = useTransition();
  const [detailPending, startDetail] = useTransition();
  const [actionPending, startAction] = useTransition();

  const router = useRouter();
  // Riferimento all'ultimo `initial` ricevuto dal server: permette di adottare
  // elenco e contatori aggiornati solo a fronte di props effettivamente nuove,
  // senza sovrascrivere la ricerca attiva né il dettaglio selezionato.
  const serverInitialRef = useRef(initial);

  useEffect(() => {
    if (serverInitialRef.current === initial) return;
    serverInitialRef.current = initial;
    // Se è attiva una ricerca, i nuovi dati non filtrati non vanno applicati:
    // l'elenco già filtrato e il dettaglio aperto restano invariati.
    if (query.trim() === '') setData(initial);
  }, [initial, query]);

  // Aggiornamento all'accesso e al ritorno del focus sulla pagina Admin, senza
  // polling continuo: `router.refresh()` ri-esegue il componente server e
  // fornisce nuovi `initial`, che l'effetto precedente sincronizza nell'elenco.
  useEffect(() => {
    function onFocus() {
      router.refresh();
    }
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [router]);

  function runSearch(q: string) {
    setQuery(q);
    startList(async () => {
      const res = await adminListPartners(q);
      setData(res);
    });
  }

  function openDetail(id: string) {
    // Secondo click sullo stesso Partner: chiude il dettaglio senza chiamate server.
    if (selectedId === id) {
      detailRequestRef.current += 1;
      setSelectedId(null);
      setDetail(null);
      setReason('');
      setFeedback(null);
      return;
    }
    const requestId = ++detailRequestRef.current;
    setSelectedId(id);
    setDetail(null);
    setReason('');
    setFeedback(null);
    startDetail(async () => {
      const res = await adminGetPartnerDetail(id);
      // Ignora risposte obsolete (dettaglio chiuso o altro Partner selezionato).
      if (detailRequestRef.current !== requestId) return;
      if (res.ok && res.detail) setDetail(res.detail);
      else setFeedback({ kind: 'error', text: res.error ?? 'Errore durante il caricamento.' });
    });
  }

  function runAction(def: ActionDef) {
    if (!selectedId || actionPending) return;
    if (def.requireReason && reason.trim().length < 3) {
      setFeedback({ kind: 'error', text: 'Inserisci una motivazione (minimo 3 caratteri).' });
      return;
    }
    setFeedback(null);
    const requestId = detailRequestRef.current;
    startAction(async () => {
      const res = await adminDecidePartner({ partnerId: selectedId, action: def.action, reason: reason.trim() || null });
      if (!res.ok) {
        setFeedback({ kind: 'error', text: res.error ?? 'Errore durante l\u2019azione.' });
        return;
      }
      setFeedback({ kind: 'ok', text: res.message ?? 'Azione registrata.' });
      const [list, det] = await Promise.all([adminListPartners(query), adminGetPartnerDetail(selectedId)]);
      setData(list);
      // Aggiorna il dettaglio solo se non è stato chiuso o cambiato nel frattempo.
      if (detailRequestRef.current === requestId && det.ok && det.detail) setDetail(det.detail);
      setReason('');
    });
  }

  const busy = listPending || detailPending || actionPending;

  return (
    <div className="space-y-4">
      {/* Contatori */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {COUNTER_ORDER.map((s) => (
          <div key={s} className="rounded-2xl border border-av-line bg-av-bg-2/40 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-av-muted">
              {PARTNER_STATUS_LABELS[s]}
            </p>
            <p className="mt-1 font-display text-xl font-semibold text-white">{data.counters[s]}</p>
          </div>
        ))}
      </div>

      {/* Ricerca */}
      <div className="flex items-center gap-2 rounded-2xl border border-av-line bg-av-surface/60 p-2 backdrop-blur-xl">
        <Search className="ml-1.5 h-4 w-4 flex-none text-av-green" aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => runSearch(e.target.value)}
          placeholder="Cerca per nome, cognome, email o codice Partner"
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white outline-none placeholder:text-av-muted/60"
        />
        {listPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-av-muted" /> : null}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Elenco */}
        <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <Users className="h-4 w-4 text-av-green" aria-hidden="true" /> Richieste e profili
          </p>
          {data.rows.length === 0 ? (
            <p className="mt-3 text-sm text-av-muted">
              {data.ok ? 'Nessun partner o richiesta presente.' : data.error}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-av-line">
              {data.rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => openDetail(row.id)}
                    className={`flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-white ${
                      selectedId === row.id ? 'text-white' : 'text-av-muted'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-white">
                        {row.firstName} {row.lastName}
                      </span>
                      <span className="block truncate text-xs text-av-muted">
                        {row.email} · {row.partnerCode ?? 'senza codice'} · {formatDate(row.requestedAtIso)}
                      </span>
                    </span>
                    <span className={`flex-none rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_ACCENT[row.status]}`}>
                      {PARTNER_STATUS_LABELS[row.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Dettaglio */}
        <div className="rounded-2xl border border-av-line bg-av-surface/60 p-4 backdrop-blur-xl">
          {!selectedId ? (
            <p className="text-sm text-av-muted">Seleziona una richiesta per vedere il dettaglio.</p>
          ) : detailPending && !detail ? (
            <p className="flex items-center gap-2 text-sm text-av-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> Caricamento dettaglio…
            </p>
          ) : detail ? (
            <div className="space-y-4">
              {/* Intestazione essenziale (sempre visibile) */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold text-white">
                    {detail.firstName} {detail.lastName}
                  </p>
                  <p className="text-xs text-av-muted">
                    {detail.email} · account: {detail.userEmail}
                  </p>
                </div>
                <span
                  className={`flex-none rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_ACCENT[detail.status]}`}
                >
                  {PARTNER_STATUS_LABELS[detail.status]}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-av-muted">
                <span>
                  Codice Partner: <span className="font-mono text-white">{detail.partnerCode ?? '—'}</span>
                </span>
                <span>Residenza fiscale: {detail.fiscalResidenceCountry}</span>
              </div>

              {/* Stato della verifica dell'identità */}
              {detail.fiscalVerifiedAtIso ? (
                <div className="rounded-xl border border-av-green-deep/50 bg-av-green/[0.06] px-3 py-2.5 text-xs">
                  <p className="flex items-center gap-2 font-semibold text-av-green">
                    <ShieldCheck className="h-4 w-4 flex-none" aria-hidden="true" /> Identità verificata
                  </p>
                  <p className="mt-1 text-av-muted">
                    Conferma amministrativa dell&apos;identità fiscale registrata il{' '}
                    {formatDate(detail.fiscalVerifiedAtIso)}. Non &egrave; una verifica automatica presso enti
                    pubblici n&eacute; una verifica dei dati bancari: quest&apos;ultima &egrave; tracciata a parte nelle
                    liquidazioni.
                  </p>
                </div>
              ) : detail.status === 'BANNATO' ? (
                <div className="rounded-xl border border-red-500/40 bg-red-500/[0.06] px-3 py-2.5 text-xs text-red-300">
                  <p className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 flex-none" aria-hidden="true" /> Identità non confermata
                  </p>
                  <p className="mt-1 text-av-muted">
                    Profilo escluso dal programma: la conferma dell&apos;identità non &egrave; disponibile.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-av-yellow-deep/50 bg-av-yellow/[0.06] px-3 py-2.5 text-xs">
                  <p className="flex items-center gap-2 font-semibold text-av-yellow">
                    <AlertTriangle className="h-4 w-4 flex-none" aria-hidden="true" /> Identità da verificare
                  </p>
                  <p className="mt-1 text-av-muted">
                    L&apos;identità fiscale del partner non risulta ancora confermata dall&apos;amministratore.
                    {detail.status === 'RIFIUTATO'
                      ? ' Il profilo è rifiutato: la conferma è disponibile solo per profili attivi o in attesa.'
                      : ' Finché non è verificata, le richieste di liquidazione restano bloccate.'}
                  </p>
                  {detail.status === 'RIFIUTATO' ? null : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction({
                          action: 'RECHECK_IDENTITY',
                          label: 'Conferma identità',
                          Icon: ShieldCheck,
                          requireReason: false,
                        })
                      }
                      className="mt-2 inline-flex items-center gap-2 rounded-xl border border-av-green-deep/50 bg-av-green/10 px-3.5 py-2 text-sm font-medium text-av-green transition-colors hover:bg-av-green/15 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      )}
                      Conferma identità
                    </button>
                  )}
                </div>
              )}

              {detail.statsUnavailable ? (
                <p className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/[0.06] px-3 py-2 text-xs text-red-300">
                  <AlertTriangle className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
                  Dati contabili non disponibili: saldi e storico non sono attendibili in questo momento.
                </p>
              ) : null}
              {detail.statsUnavailable ? null : (
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-xl border border-av-line bg-av-bg-2/40 p-2.5">
                  <p className="text-av-muted">Vendite valide</p>
                  <p className="text-white">{detail.stats.validSalesCount}</p>
                </div>
                <div className="rounded-xl border border-av-line bg-av-bg-2/40 p-2.5">
                  <p className="text-av-muted">Volume</p>
                  <p className="text-white">{formatEuroCents(detail.stats.validSalesVolumeCents, detail.stats.currency)}</p>
                </div>
                <div className="rounded-xl border border-av-line bg-av-bg-2/40 p-2.5">
                  <p className="text-av-muted">Saldo disponibile</p>
                  <p className="text-white">{formatEuroCents(detail.stats.availableCommissionCents, detail.stats.currency)}</p>
                </div>
                <div className="rounded-xl border border-av-line bg-av-bg-2/40 p-2.5">
                  <p className="text-av-muted">In attesa</p>
                  <p className="text-white">{formatEuroCents(detail.stats.pendingCommissionCents, detail.stats.currency)}</p>
                </div>
                <div className="rounded-xl border border-av-line bg-av-bg-2/40 p-2.5">
                  <p className="text-av-muted">Liquidato</p>
                  <p className="text-white">{formatEuroCents(detail.stats.paidCommissionCents, detail.stats.currency)}</p>
                </div>
                <div className="rounded-xl border border-av-line bg-av-bg-2/40 p-2.5">
                  <p className="text-av-muted">Soglia payout</p>
                  <p className="text-white">{PARTNER_PAYOUT_THRESHOLD_EUR} €</p>
                </div>
              </div>
              )}

              {/* Azioni */}
              <div className="space-y-3 border-t border-av-line pt-3">
                {actionsFor(detail.status).length === 0 ? (
                  <p className="text-xs text-av-muted">Nessuna azione disponibile per lo stato attuale.</p>
                ) : (
                  <>
                    <textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      rows={2}
                      placeholder="Motivazione (obbligatoria per rifiuto, sospensione ed esclusione)"
                      className="w-full rounded-xl border border-av-line bg-av-bg-2/60 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-av-muted/60 focus:border-av-green-deep/60"
                    />
                    <div className="flex flex-wrap gap-2">
                      {actionsFor(detail.status).map((def) => {
                        const Icon = def.Icon;
                        return (
                          <button
                            key={def.action}
                            type="button"
                            disabled={busy}
                            onClick={() => runAction(def)}
                            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed ${
                              def.danger
                                ? 'border-red-500/40 bg-red-500/[0.06] text-red-300 hover:bg-red-500/[0.12]'
                                : 'border-av-green-deep/50 bg-av-green/10 text-av-green hover:bg-av-green/15'
                            }`}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            {def.label}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Sezioni espandibili (chiuse di default) */}
              <ExpandableSection title="Dati anagrafici e fiscali" Icon={Users}>
                <div className="grid gap-2 rounded-xl border border-av-line bg-av-bg-2/40 p-3 text-xs text-av-muted">
                  <span>Codice fiscale: <strong className="text-white">{detail.fiscalCode ?? '—'}</strong></span>
                  <span>Partita IVA: <strong className="text-white">{detail.vatNumber ?? '—'}</strong></span>
                  <span>
                    Residenza: {[detail.address, detail.streetNumber, detail.city, detail.province, detail.postalCode, detail.country]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </span>
                  <span>Regolamento accettato: v{detail.regolamentoVersion} · {formatDate(detail.regolamentoAcceptedAtIso)}</span>
                </div>
              </ExpandableSection>

              <ExpandableSection title="Dati bancari" Icon={Banknote}>
                <div className="grid gap-2 rounded-xl border border-av-line bg-av-bg-2/40 p-3 text-xs text-av-muted">
                  <span>IBAN: <strong className="text-white">{detail.iban ?? '—'}</strong></span>
                  <span>Intestatario: <strong className="text-white">{detail.accountHolderName ?? '—'}</strong></span>
                </div>
              </ExpandableSection>

              <ExpandableSection title="Commissioni" Icon={Banknote} count={detail.commissionHistory.length}>
                <IncrementalList
                  items={detail.commissionHistory}
                  emptyLabel="Nessun movimento commissioni registrato."
                  renderItem={(c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-av-line bg-av-bg-2/40 p-2.5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-white">{c.description}</span>
                        <span className="block text-av-muted">
                          {formatDate(c.dateIso)} · {COMMISSION_STATE_LABELS[c.state]}
                        </span>
                      </span>
                      <span className="flex-none text-white">{formatEuroCents(c.amountCents, c.currency)}</span>
                    </li>
                  )}
                />
              </ExpandableSection>

              <ExpandableSection title="Liquidazioni" Icon={Banknote} count={detail.payoutHistory.length}>
                <IncrementalList
                  items={detail.payoutHistory}
                  emptyLabel="Nessuna liquidazione registrata."
                  renderItem={(p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-av-line bg-av-bg-2/40 p-2.5"
                    >
                      <span className="min-w-0">
                        <span className="block text-white">{formatDate(p.dateIso)}</span>
                        <span className="block text-av-muted">{PAYOUT_STATUS_LABELS[p.status]}</span>
                      </span>
                      <span className="flex-none text-white">{formatEuroCents(p.amountCents, p.currency)}</span>
                    </li>
                  )}
                />
              </ExpandableSection>

              <ExpandableSection title="Storico decisioni" Icon={ShieldCheck} count={detail.decisions.length}>
                <IncrementalList
                  items={detail.decisions}
                  emptyLabel="Nessuna decisione registrata."
                  renderItem={(d) => (
                    <li key={d.id} className="rounded-lg border border-av-line bg-av-bg-2/40 p-2.5">
                      <p className="text-white">
                        {DECISION_ACTION_LABELS[d.action] ?? d.action} · {statusLabel(d.previousStatus)} →{' '}
                        {statusLabel(d.newStatus)}
                      </p>
                      <p className="mt-0.5 text-av-muted">
                        {formatDate(d.createdAtIso)} · {d.adminEmail}
                      </p>
                      {d.reason ? <p className="mt-1 text-av-muted">“{d.reason}”</p> : null}
                    </li>
                  )}
                />
              </ExpandableSection>

              <div className="border-t border-av-line pt-3">
                <p className="flex items-center gap-2 text-xs text-av-muted">
                  <AlertTriangle className="h-3.5 w-3.5 flex-none text-av-yellow" aria-hidden="true" />
                  I dati fiscali e bancari sono visibili solo in questo dettaglio protetto.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-av-muted">Dettaglio non disponibile.</p>
          )}

          {feedback ? (
            <p
              className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                feedback.kind === 'ok'
                  ? 'border-av-green-deep/50 bg-av-green/[0.06] text-av-green'
                  : 'border-red-500/40 bg-red-500/[0.06] text-red-300'
              }`}
            >
              {feedback.text}
            </p>
          ) : null}
        </div>
      </div>

      {/* Liquidazioni */}
      <PayoutManager />

      {/* Riconciliazione lavori economici */}
      <PartnerJobReconciler />
    </div>
  );
}
