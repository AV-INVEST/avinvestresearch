'use client';

import { useState, useTransition } from 'react';
import {
  AlertTriangle,
  Ban,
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
  type PartnerStatus,
} from '@/lib/partner/program-shared';
import { adminDecidePartner, adminGetPartnerDetail, adminListPartners } from '@/lib/partner/admin-service';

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

export default function PartnerRequests({ initial }: { initial: PartnerAdminListResult }) {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<PartnerAdminListResult>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PartnerAdminDetail | null>(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [listPending, startList] = useTransition();
  const [detailPending, startDetail] = useTransition();
  const [actionPending, startAction] = useTransition();

  function runSearch(q: string) {
    setQuery(q);
    startList(async () => {
      const res = await adminListPartners(q);
      setData(res);
    });
  }

  function openDetail(id: string) {
    setSelectedId(id);
    setDetail(null);
    setReason('');
    setFeedback(null);
    startDetail(async () => {
      const res = await adminGetPartnerDetail(id);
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
    startAction(async () => {
      const res = await adminDecidePartner({ partnerId: selectedId, action: def.action, reason: reason.trim() || null });
      if (!res.ok) {
        setFeedback({ kind: 'error', text: res.error ?? 'Errore durante l\u2019azione.' });
        return;
      }
      setFeedback({ kind: 'ok', text: res.message ?? 'Azione registrata.' });
      const [list, det] = await Promise.all([adminListPartners(query), adminGetPartnerDetail(selectedId)]);
      setData(list);
      if (det.ok && det.detail) setDetail(det.detail);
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

      <div className="grid gap-4 lg:grid-cols-2">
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
              <div>
                <p className="font-display text-lg font-semibold text-white">
                  {detail.firstName} {detail.lastName}
                </p>
                <p className="text-xs text-av-muted">
                  {detail.email} · account: {detail.userEmail}
                </p>
                <p className="mt-1 text-xs text-av-muted">
                  Codice Partner: <span className="font-mono text-white">{detail.partnerCode ?? '—'}</span> ·
                  residenza fiscale: {detail.fiscalResidenceCountry}
                </p>
              </div>

              <div className="grid gap-2 rounded-xl border border-av-line bg-av-bg-2/40 p-3 text-xs text-av-muted">
                <span>Codice fiscale: <strong className="text-white">{detail.fiscalCode ?? '—'}</strong></span>
                <span>Partita IVA: <strong className="text-white">{detail.vatNumber ?? '—'}</strong></span>
                <span>
                  Residenza: {[detail.address, detail.streetNumber, detail.city, detail.province, detail.postalCode, detail.country]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </span>
                <span>IBAN: <strong className="text-white">{detail.iban ?? '—'}</strong></span>
                <span>Intestatario: <strong className="text-white">{detail.accountHolderName ?? '—'}</strong></span>
                <span>Regolamento accettato: v{detail.regolamentoVersion} · {formatDate(detail.regolamentoAcceptedAtIso)}</span>
              </div>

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

              {/* Storico decisioni */}
              <div className="border-t border-av-line pt-3">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-av-muted">
                  <ShieldCheck className="h-3.5 w-3.5 text-av-green" aria-hidden="true" /> Storico decisioni
                </p>
                {detail.decisions.length === 0 ? (
                  <p className="mt-2 text-xs text-av-muted">Nessuna decisione registrata.</p>
                ) : (
                  <ul className="mt-2 space-y-2 text-xs">
                    {detail.decisions.map((d) => (
                      <li key={d.id} className="rounded-lg border border-av-line bg-av-bg-2/40 p-2.5">
                        <p className="text-white">
                          {d.action} · {d.previousStatus ?? '—'} → {d.newStatus}
                        </p>
                        <p className="mt-0.5 text-av-muted">
                          {formatDate(d.createdAtIso)} · {d.adminEmail}
                        </p>
                        {d.reason ? <p className="mt-1 text-av-muted">“{d.reason}”</p> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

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
    </div>
  );
}
