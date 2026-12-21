import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Handshake, ScrollText } from 'lucide-react';
import { auth } from '@/auth';
import { isAdminSession } from '@/lib/auth/admin';
import { isDatabaseConfigured } from '@/lib/db/prisma';
import { getPartnerProgramAdminState } from '@/lib/partner/program';
import { adminListPartners } from '@/lib/partner/admin-service';
import GlassCard from '@/components/ui/GlassCard';
import PartnerManager from './partner-manager';
import PartnerRequests from './partner-requests';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Programma Partner',
  description: 'Gestione del Programma Partner: stato, richieste di adesione e profili.',
  robots: { index: false, follow: false },
};

export default async function AdminPartnerPage() {
  const session = await auth().catch(() => null);
  if (!session?.user) redirect('/login?callbackUrl=' + encodeURIComponent('/admin/partner'));
  if (!isAdminSession(session)) notFound();

  const dbConfigured = isDatabaseConfigured();
  const state = await getPartnerProgramAdminState();
  const requests = dbConfigured
    ? await adminListPartners('')
    : { ok: false as const, error: 'Database non configurato.', rows: [], counters: { PENDING: 0, ATTIVO: 0, RIFIUTATO: 0, SOSPESO: 0, BANNATO: 0 } };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 text-sm font-medium text-av-muted transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Torna a dashboard admin
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl">
            <span className="flex items-center gap-2">
              <Handshake className="h-7 w-7 text-av-green" aria-hidden="true" />
              Programma Partner
            </span>
          </h1>
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-av-muted/90">
          Definisci lo stato persistente del Programma Partner. Lo stato &egrave; gestito dal
          database e non richiede modifiche alle variabili d&apos;ambiente n&eacute; nuovi deploy.
          Il valore iniziale &egrave; <strong className="text-white">In arrivo</strong>.
        </p>
      </div>

      {!dbConfigured ? (
        <GlassCard className="border-av-yellow-deep/30 bg-av-yellow/5 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 flex-none text-av-yellow" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-av-yellow">Database non configurato</p>
              <p className="mt-1 text-xs leading-relaxed text-av-yellow/85">
                La variabile <code className="font-mono">DATABASE_URL</code> non &egrave; impostata.
                Lo stato del programma non pu&ograve; essere caricato n&eacute; salvato finch&eacute;
                il database non &egrave; disponibile.
              </p>
            </div>
          </div>
        </GlassCard>
      ) : null}

      <PartnerManager initial={state} />

      <div>
        <h2 className="font-display text-xl font-semibold text-white">
          Richieste di adesione e profili Partner
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-av-muted/90">
          Verifica manualmente le richieste, approva o rifiuta con motivazione, sospendi o escludi.
          Ogni modifica &egrave; registrata con amministratore, data e stato precedente. I dati
          fiscali e bancari sono consultabili solo nel dettaglio protetto.
        </p>
      </div>

      <PartnerRequests initial={requests} />

      <div className="rounded-2xl border border-av-line bg-av-bg-2/40 p-4 sm:p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-white">
          <ScrollText className="h-4 w-4 text-av-green" aria-hidden="true" />
          Pagine pubbliche collegate
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <Link
            href="/partner"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost !py-2.5 !px-4 text-sm"
          >
            Pagina Partner
          </Link>
          <Link
            href="/partner/termini"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost !py-2.5 !px-4 text-sm"
          >
            Regolamento Partner
          </Link>
        </div>
      </div>
    </div>
  );
}
