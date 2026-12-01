import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { LIVE_EVENT_DEFAULT_DURATION_MIN } from '@/lib/admin/live-event-shared';

/**
 * Query pubblica degli Eventi Live Premium.
 *
 * Seleziona deliberatamente solo i campi pubblici: il link privato
 * (`meetUrl`) NON viene mai letto qui, così non può
 * finire nell'HTML pubblico, in API non autorizzate o nei metadata.
 */

export interface PublicLiveEvent {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  /** Inizio in UTC (ISO). */
  startsAtIso: string;
  endsAtIso: string | null;
  priceAmount: number;
  currency: string;
}

export interface PublicLiveEventsResult {
  ongoing: PublicLiveEvent[];
  upcoming: PublicLiveEvent[];
  past: PublicLiveEvent[];
}

const EMPTY: PublicLiveEventsResult = { ongoing: [], upcoming: [], past: [] };

export async function listPublicLiveEvents(now: Date = new Date()): Promise<PublicLiveEventsResult> {
  if (!isDatabaseConfigured()) return EMPTY;
  try {
    const rows = await prisma.liveEvent.findMany({
      where: { status: 'PUBLISHED' },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        startsAt: true,
        endsAt: true,
        priceAmount: true,
        currency: true,
      },
      orderBy: { startsAt: 'asc' },
    });

    const ongoing: PublicLiveEvent[] = [];
    const upcoming: PublicLiveEvent[] = [];
    const past: PublicLiveEvent[] = [];
    const nowMs = now.getTime();

    for (const r of rows) {
      const item: PublicLiveEvent = {
        id: r.id,
        slug: r.slug,
        title: r.title,
        description: r.description,
        startsAtIso: r.startsAt.toISOString(),
        endsAtIso: r.endsAt ? r.endsAt.toISOString() : null,
        priceAmount: r.priceAmount,
        currency: r.currency,
      };
      const startMs = r.startsAt.getTime();
      // Senza fine esplicita si usa la durata predefinita già prevista dal
      // progetto: l'evento resta "in corso" fino a `startsAt + durata`.
      const endMs = r.endsAt
        ? r.endsAt.getTime()
        : startMs + LIVE_EVENT_DEFAULT_DURATION_MIN * 60_000;
      if (nowMs < startMs) upcoming.push(item);
      else if (nowMs > endMs) past.push(item);
      else ongoing.push(item);
    }

    // Storico: evento più recente in cima.
    past.reverse();

    return { ongoing, upcoming, past };
  } catch (err) {
    console.error('[live-events:public] caricamento eventi pubblici fallito', err);
    return EMPTY;
  }
}
