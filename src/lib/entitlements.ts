import type { Subscription } from '@prisma/client';
import { siteConfig } from '@/config/siteConfig';
import { prisma, isDatabaseConfigured } from '@/lib/db/prisma';
import { normalizeEmail } from '@/lib/stripe/normalize';
import { repairSubscriptionStateFromStripe } from '@/lib/stripe/subscription-sync';
import { loadActiveManualGrants, type ActiveManualGrant } from '@/lib/entitlements-grants';
import { BUNDLE_INCLUDED_COURSES, COURSE_BUNDLE_SLUG } from '@/lib/stripe/course-bundle';
import {
  buildLessonHref,
  fetchProgressSummary,
  fetchPublishedCoursesStructureForSlugs,
} from '@/lib/db/course-queries';

export type ResearchClubStatus =
  | 'none'
  | 'active'
  | 'cancel_at_period_end'
  | 'payment_problem'
  | 'ended';

export interface ResearchClubEntitlement {
  status: ResearchClubStatus;
  accessGranted: boolean;
  message: string;
  nextDate: Date | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscription: Subscription | null;
}

const RESEARCH_CLUB_DEFAULT: ResearchClubEntitlement = {
  status: 'none',
  accessGranted: false,
  message: 'Nessun abbonamento AV Research Club attivo.',
  nextDate: null,
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  subscription: null,
};

export type MarketLensStatus =
  | 'locked'
  | 'payment_pending'
  | 'owned';

export interface MarketLensEntitlement {
  status: MarketLensStatus;
  purchasedAt: Date | null;
  createdAt: Date | null;
  message: string;
}

const MARKET_LENS_DEFAULT: MarketLensEntitlement = {
  status: 'locked',
  purchasedAt: null,
  createdAt: null,
  message: 'AV Market Lens non ancora acquistato.',
};

export type TradingStarterStatus =
  | 'locked'
  | 'payment_pending'
  | 'owned';

export interface TradingStarterEntitlement {
  status: TradingStarterStatus;
  purchasedAt: Date | null;
  createdAt: Date | null;
  message: string;
}

const TRADING_STARTER_DEFAULT: TradingStarterEntitlement = {
  status: 'locked',
  purchasedAt: null,
  createdAt: null,
  message: 'AV Trading Starter non ancora acquistato.',
};

export type OltreIlGraficoStatus =
  | 'locked'
  | 'payment_pending'
  | 'owned';

export interface OltreIlGraficoEntitlement {
  status: OltreIlGraficoStatus;
  purchasedAt: Date | null;
  createdAt: Date | null;
  message: string;
}

const OLTRE_IL_GRAFICO_DEFAULT: OltreIlGraficoEntitlement = {
  status: 'locked',
  purchasedAt: null,
  createdAt: null,
  message: 'Oltre il Grafico (PDF) non ancora acquistato.',
};

export type CourseStatus =
  | 'locked'
  | 'payment_pending'
  | 'owned_not_started'
  | 'owned_in_progress'
  | 'owned_completed';

export interface CourseEntitlement {
  slug: string;
  title: string;
  status: CourseStatus;
  progressPct: number;
  purchasedAt: Date | null;
  latestLessonHref: string | null;
  latestLessonSlug: string | null;
  latestModuleSlug: string | null;
  totalPublishedLessons: number;
  completedLessonsCount: number;
}

export interface EntitlementsState {
  courses: Record<string, CourseEntitlement>;
  anyAvailable: boolean;
  anyPending: boolean;
  /**
   * Il bundle AV Complete Academy ha un checkout in sospeso. Stato distinto
   * dai corsi inclusi: il bundle pending non rende pending i videocorsi.
   */
  bundlePending: boolean;
  researchClub: ResearchClubEntitlement;
  marketLens: MarketLensEntitlement;
  tradingStarter: TradingStarterEntitlement;
  oltreIlGrafico: OltreIlGraficoEntitlement;
}

export const DEFAULT_ENTITLEMENT_STATE: EntitlementsState = {
  courses: {},
  anyAvailable: false,
  anyPending: false,
  bundlePending: false,
  researchClub: RESEARCH_CLUB_DEFAULT,
  marketLens: MARKET_LENS_DEFAULT,
  tradingStarter: TRADING_STARTER_DEFAULT,
  oltreIlGrafico: OLTRE_IL_GRAFICO_DEFAULT,
};

export interface OneTimeProductEntitlements {
  marketLens: MarketLensEntitlement;
  tradingStarter: TradingStarterEntitlement;
  oltreIlGrafico: OltreIlGraficoEntitlement;
  anyPending: boolean;
}

export const DEFAULT_ONE_TIME_ENTITLEMENTS: OneTimeProductEntitlements = {
  marketLens: MARKET_LENS_DEFAULT,
  tradingStarter: TRADING_STARTER_DEFAULT,
  oltreIlGrafico: OLTRE_IL_GRAFICO_DEFAULT,
  anyPending: false,
};

function lockedEntitlement(slug: string, title: string): CourseEntitlement {
  return {
    slug,
    title,
    status: 'locked',
    progressPct: 0,
    purchasedAt: null,
    latestLessonHref: null,
    latestLessonSlug: null,
    latestModuleSlug: null,
    totalPublishedLessons: 0,
    completedLessonsCount: 0,
  };
}

export function buildLockedEntitlements(): EntitlementsState {
  const courses: Record<string, CourseEntitlement> = {};
  for (const key of Object.keys(siteConfig.courses) as Array<
    keyof typeof siteConfig.courses
  >) {
    const cfg = siteConfig.courses[key];
    courses[cfg.slug] = lockedEntitlement(cfg.slug, cfg.title);
  }
  return {
    courses,
    anyAvailable: false,
    anyPending: false,
    bundlePending: false,
    researchClub: RESEARCH_CLUB_DEFAULT,
    marketLens: MARKET_LENS_DEFAULT,
    tradingStarter: TRADING_STARTER_DEFAULT,
    oltreIlGrafico: OLTRE_IL_GRAFICO_DEFAULT,
  };
}

interface PurchaseRow {
  productSlug: string;
  purchasedAt: Date | null;
  status: 'succeeded' | 'pending';
  createdAt: Date;
}

async function resolveUserEmail(
  userId: string | undefined,
  email: string | undefined | null,
): Promise<string | null> {
  if (!isDatabaseConfigured()) return null;
  const direct = normalizeEmail(email);
  if (direct) return direct;
  if (!userId) return null;
  try {
    const user = await prisma.user.findUnique({
      where: { googleId: userId },
      select: { email: true },
    });
    if (user) return normalizeEmail(user.email);
  } catch {
    return null;
  }
  return null;
}

async function loadPurchases(userEmail: string): Promise<PurchaseRow[]> {
  try {
    const now = Date.now();
    const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
    const rows = await prisma.purchase.findMany({
      where: {
        userEmail,
        OR: [
          { status: 'succeeded' },
          { status: 'pending', createdAt: { gte: new Date(now - TWO_HOURS_MS) } },
        ],
      },
      select: {
        productSlug: true,
        purchasedAt: true,
        status: true,
        createdAt: true,
      },
      orderBy: [{ purchasedAt: 'desc' }, { createdAt: 'desc' }],
    });
    return rows as PurchaseRow[];
  } catch {
    return [];
  }
}

async function loadResearchClubSubscription(userEmail: string): Promise<Subscription | null> {
  try {
    const row = await prisma.subscription.findFirst({
      where: {
        userEmail,
        product: 'AV_RESEARCH_CLUB',
      },
      orderBy: { updatedAt: 'desc' },
    });
    return row;
  } catch {
    return null;
  }
}

export function researchClubEntitlementFromSubscription(
  sub: Subscription | null,
): ResearchClubEntitlement {
  if (!sub) return RESEARCH_CLUB_DEFAULT;
  const now = new Date();
  const periodEnd = sub.currentPeriodEnd ?? null;
  const hasPeriodEnd = periodEnd !== null;
  const withinPeriod = hasPeriodEnd ? periodEnd.getTime() > now.getTime() : false;
  const paymentProblem = sub.paymentProblem === true;
  const status = sub.status;

  if (status === 'ENDED') {
    return {
      status: 'ended',
      accessGranted: false,
      message: 'Abbonamento terminato. Rinnova per continuare ad accedere alle ricerche.',
      nextDate: periodEnd,
      stripeCustomerId: sub.stripeCustomerId ?? null,
      stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
      subscription: sub,
    };
  }

  if (sub.cancelAtPeriodEnd) {
    // Disdetta programmata: lo stato resta `cancel_at_period_end`. L'accesso è
    // concesso SOLO se il periodo pagato è ancora valido (`withinPeriod`).
    // Se la scadenza è certa e già trascorsa l'abbonamento è di fatto concluso
    // (`ended`, nessun accesso). Se la scadenza è ignota NON si presume né la
    // fine né un accesso: nessuna data di scadenza inesistente viene mostrata.
    const expired = hasPeriodEnd && !withinPeriod;
    return {
      status: expired ? 'ended' : 'cancel_at_period_end',
      accessGranted: withinPeriod,
      message: expired
        ? 'Abbonamento terminato. Rinnova per continuare ad accedere alle ricerche.'
        : withinPeriod
          ? 'Rinnovo automatico disattivato. L\u2019accesso resta attivo fino alla fine del periodo pagato.'
          : 'Rinnovo automatico disattivato. La scadenza del periodo non è nota: l\u2019accesso non è disponibile.',
      nextDate: hasPeriodEnd ? periodEnd : null,
      stripeCustomerId: sub.stripeCustomerId ?? null,
      stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
      subscription: sub,
    };
  }

  if (paymentProblem) {
    return {
      status: 'payment_problem',
      accessGranted: withinPeriod,
      message: withinPeriod
        ? 'Problema con l\u2019ultimo pagamento. Aggiorna il metodo di pagamento per mantenere l\u2019accesso.'
        : 'Accesso sospeso per problemi di pagamento.',
      nextDate: periodEnd,
      stripeCustomerId: sub.stripeCustomerId ?? null,
      stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
      subscription: sub,
    };
  }

  if (status === 'ACTIVE' || status === 'TRIALING') {
    return {
      status: 'active',
      accessGranted: true,
      message: 'Abbonamento attivo.',
      nextDate: periodEnd,
      stripeCustomerId: sub.stripeCustomerId ?? null,
      stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
      subscription: sub,
    };
  }

  if (status === 'PAST_DUE') {
    return {
      status: 'payment_problem',
      accessGranted: withinPeriod,
      message: withinPeriod
        ? 'Pagamento in ritardo. Mantieni il metodo di pagamento aggiornato per non perdere l\u2019accesso.'
        : 'Accesso sospeso per pagamento in ritardo.',
      nextDate: periodEnd,
      stripeCustomerId: sub.stripeCustomerId ?? null,
      stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
      subscription: sub,
    };
  }

  if (status === 'CANCELED') {
    return {
      status: withinPeriod ? 'cancel_at_period_end' : 'ended',
      accessGranted: withinPeriod,
      message: withinPeriod
        ? 'Rinnovo automatico disattivato. L\u2019accesso resta attivo fino alla fine del periodo pagato.'
        : 'Abbonamento terminato.',
      nextDate: periodEnd,
      stripeCustomerId: sub.stripeCustomerId ?? null,
      stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
      subscription: sub,
    };
  }

  if (status === 'INCOMPLETE') {
    return {
      status: 'payment_problem',
      accessGranted: false,
      message: 'Pagamento non completato. Completa l\u2019acquisto per attivare l\u2019abbonamento.',
      nextDate: periodEnd,
      stripeCustomerId: sub.stripeCustomerId ?? null,
      stripeSubscriptionId: sub.stripeSubscriptionId ?? null,
      subscription: sub,
    };
  }

  return RESEARCH_CLUB_DEFAULT;
}

export async function getResearchClubEntitlement(
  userId?: string,
  email?: string | null,
): Promise<ResearchClubEntitlement> {
  if (!isDatabaseConfigured()) return RESEARCH_CLUB_DEFAULT;
  const userEmail = await resolveUserEmail(userId, email);
  if (!userEmail) return RESEARCH_CLUB_DEFAULT;
  let sub = await loadResearchClubSubscription(userEmail);
  if (sub?.stripeSubscriptionId) {
    const lastUpdated = (sub as any).updatedAt instanceof Date ? (sub as any).updatedAt.getTime() : 0;
    const now = Date.now();
    const FIFTEEN_MIN = 15 * 60 * 1000;
    if (now - lastUpdated > FIFTEEN_MIN) {
      try {
        await repairSubscriptionStateFromStripe(sub.stripeSubscriptionId);
        const refreshed = await loadResearchClubSubscription(userEmail);
        if (refreshed) sub = refreshed;
      } catch {
      }
    }
  }
  return researchClubEntitlementFromSubscription(sub);
}

type ResolvedPurchaseMap = Map<
  string,
  { type: 'succeeded' | 'pending'; purchasedAt: Date | null; createdAt: Date }
>;

function buildResolvedPurchaseMap(purchases: PurchaseRow[]): ResolvedPurchaseMap {
  const map: ResolvedPurchaseMap = new Map();
  for (const p of purchases) {
    const entry: { type: 'succeeded' | 'pending'; purchasedAt: Date | null; createdAt: Date } = {
      type: p.status,
      purchasedAt: p.status === 'succeeded' ? p.purchasedAt : null,
      createdAt: p.createdAt,
    };

    const existing = map.get(p.productSlug);
    if (!existing) {
      map.set(p.productSlug, entry);
      continue;
    }

    if (existing.type === 'succeeded') {
      if (p.status === 'succeeded') {
        const existingTs = (existing.purchasedAt ?? existing.createdAt).getTime();
        const newTs = (p.purchasedAt ?? p.createdAt).getTime();
        if (newTs > existingTs) {
          map.set(p.productSlug, entry);
        }
      }
      continue;
    }

    if (existing.type === 'pending') {
      if (p.status === 'succeeded') {
        map.set(p.productSlug, entry);
      } else if (p.status === 'pending') {
        if (p.createdAt.getTime() > existing.createdAt.getTime()) {
          map.set(p.productSlug, entry);
        }
      }
      continue;
    }
  }
  return map;
}

/**
 * Unisce i grant manuali attivi alla mappa degli acquisti.
 * Un acquisto riuscito ha sempre precedenza: il grant non declassa mai un
 * diritto esistente e non introduce alcuna distinzione visibile al cliente.
 */
function mergeManualGrants(
  resolvedBySlug: ResolvedPurchaseMap,
  grants: ActiveManualGrant[],
): ResolvedPurchaseMap {
  if (grants.length === 0) return resolvedBySlug;
  const merged = new Map(resolvedBySlug);
  for (const grant of grants) {
    const existing = merged.get(grant.productSlug);
    if (existing && existing.type === 'succeeded') continue;
    merged.set(grant.productSlug, {
      type: 'succeeded',
      purchasedAt: grant.grantedAt,
      createdAt: grant.grantedAt,
    });
  }
  return merged;
}

/**
 * Espande in memoria l'eventuale bundle "AV Complete Academy" sui corsi inclusi.
 * Non crea acquisti: una sola transazione bundle abilita entrambi i corsi.
 * Gli accessi derivati restano tali (un rimborso del bundle non tocca i
 * diritti ottenuti autonomamente, perché quelli restano nel map originale).
 *
 * Solo un bundle realmente `succeeded` propaga l'accesso ai corsi inclusi:
 * un checkout bundle `pending` resta uno stato proprio del bundle e non
 * rende "in pagamento" i videocorsi, che vengono venduti anche singolarmente.
 */
function expandBundleInMap(map: ResolvedPurchaseMap): ResolvedPurchaseMap {
  const bundle = map.get(COURSE_BUNDLE_SLUG);
  if (!bundle || bundle.type !== 'succeeded') return map;
  const out = new Map(map);
  for (const courseSlug of BUNDLE_INCLUDED_COURSES) {
    const existing = out.get(courseSlug);
    if (!existing || existing.type === 'pending') {
      out.set(courseSlug, {
        type: 'succeeded',
        purchasedAt: bundle.purchasedAt,
        createdAt: bundle.createdAt,
      });
    }
  }
  return out;
}

async function resolvePurchaseMapWithGrants(
  userEmail: string | null,
): Promise<ResolvedPurchaseMap> {
  const purchased = userEmail ? await loadPurchases(userEmail) : [];
  const resolved = buildResolvedPurchaseMap(purchased);
  if (!userEmail) return expandBundleInMap(resolved);
  const grants = await loadActiveManualGrants(userEmail);
  return expandBundleInMap(mergeManualGrants(resolved, grants));
}

function resolveOneTimeProducts(
  resolvedBySlug: ResolvedPurchaseMap,
): {
  marketLens: MarketLensEntitlement;
  tradingStarter: TradingStarterEntitlement;
  oltreIlGrafico: OltreIlGraficoEntitlement;
  anyPending: boolean;
} {
  let anyPending = false;

  const mlResolved = resolvedBySlug.get('market-lens');
  let marketLens: MarketLensEntitlement = MARKET_LENS_DEFAULT;
  if (mlResolved && mlResolved.type === 'succeeded') {
    marketLens = {
      status: 'owned',
      purchasedAt: mlResolved.purchasedAt,
      createdAt: mlResolved.createdAt,
      message: 'Hai acquistato AV Market Lens. Puoi scaricare i file dall\'area membri.',
    };
  } else if (mlResolved && mlResolved.type === 'pending') {
    marketLens = {
      status: 'payment_pending',
      purchasedAt: null,
      createdAt: mlResolved.createdAt,
      message: 'Pagamento AV Market Lens in corso. Completa la conferma da parte di Stripe.',
    };
    anyPending = true;
  }

  const tsResolved = resolvedBySlug.get('trading-starter');
  let tradingStarter: TradingStarterEntitlement = TRADING_STARTER_DEFAULT;
  if (tsResolved && tsResolved.type === 'succeeded') {
    tradingStarter = {
      status: 'owned',
      purchasedAt: tsResolved.purchasedAt,
      createdAt: tsResolved.createdAt,
      message: 'Hai acquistato AV Trading Starter. Puoi scaricare la guida PDF dall\'area membri.',
    };
  } else if (tsResolved && tsResolved.type === 'pending') {
    tradingStarter = {
      status: 'payment_pending',
      purchasedAt: null,
      createdAt: tsResolved.createdAt,
      message: 'Pagamento AV Trading Starter in corso. Completa la conferma da parte di Stripe.',
    };
    anyPending = true;
  }

  const ogResolved = resolvedBySlug.get('oltre-il-grafico-pdf');
  let oltreIlGrafico: OltreIlGraficoEntitlement = OLTRE_IL_GRAFICO_DEFAULT;
  if (ogResolved && ogResolved.type === 'succeeded') {
    oltreIlGrafico = {
      status: 'owned',
      purchasedAt: ogResolved.purchasedAt,
      createdAt: ogResolved.createdAt,
      message: 'Hai acquistato Oltre il Grafico. Puoi scaricare il PDF dall\'area membri.',
    };
  } else if (ogResolved && ogResolved.type === 'pending') {
    oltreIlGrafico = {
      status: 'payment_pending',
      purchasedAt: null,
      createdAt: ogResolved.createdAt,
      message: 'Pagamento di Oltre il Grafico in corso. Completa la conferma da parte di Stripe.',
    };
    anyPending = true;
  }

  return { marketLens, tradingStarter, oltreIlGrafico, anyPending };
}

export async function getOneTimeProductEntitlements(
  userId?: string,
  email?: string | null,
): Promise<OneTimeProductEntitlements> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_ONE_TIME_ENTITLEMENTS;
  }
  const userEmail = await resolveUserEmail(userId, email);
  const resolvedBySlug = await resolvePurchaseMapWithGrants(userEmail);

  return resolveOneTimeProducts(resolvedBySlug);
}

export async function getEntitlements(
  userId?: string,
  email?: string | null,
): Promise<EntitlementsState> {
  if (!isDatabaseConfigured()) {
    return buildLockedEntitlements();
  }
  const userEmail = await resolveUserEmail(userId, email);
  const resolvedBySlug = await resolvePurchaseMapWithGrants(userEmail);
  const ownedSlugs: string[] = [];
  for (const [slug, entry] of resolvedBySlug) {
    if (entry.type === 'succeeded') {
      ownedSlugs.push(slug);
    }
  }

  const structures = await fetchPublishedCoursesStructureForSlugs(ownedSlugs);

  const courses: Record<string, CourseEntitlement> = {};
  let anyAvailable = false;
  let anyPending = false;

  for (const key of Object.keys(siteConfig.courses) as Array<
    keyof typeof siteConfig.courses
  >) {
    const cfg = siteConfig.courses[key];
    const resolved = resolvedBySlug.get(cfg.slug);
    if (!resolved) {
      courses[cfg.slug] = lockedEntitlement(cfg.slug, cfg.title);
      continue;
    }

    if (resolved.type === 'pending') {
      anyPending = true;
      courses[cfg.slug] = {
        slug: cfg.slug,
        title: cfg.title,
        status: 'payment_pending',
        progressPct: 0,
        purchasedAt: null,
        latestLessonHref: null,
        latestLessonSlug: null,
        latestModuleSlug: null,
        totalPublishedLessons: 0,
        completedLessonsCount: 0,
      };
      continue;
    }

    anyAvailable = true;
    const struct = structures[cfg.slug];
    let progressPct = 0;
    let totalPublishedLessons = 0;
    let completedCount = 0;
    let latestLessonHref: string | null = null;
    let latestLessonSlug: string | null = null;
    let latestModuleSlug: string | null = null;

    if (struct && userEmail) {
      const summary = await fetchProgressSummary(userEmail, struct);
      progressPct = summary.progressPct;
      totalPublishedLessons = summary.totalPublished;
      completedCount = summary.completedCount;
      latestLessonSlug = summary.latestLessonSlug;
      latestModuleSlug = summary.latestModuleSlug;
      if (latestLessonSlug && latestModuleSlug) {
        latestLessonHref = buildLessonHref(cfg.slug, latestModuleSlug, latestLessonSlug);
      } else if (totalPublishedLessons === 0) {
        latestLessonHref = null;
      }
    }

    let status: CourseStatus = 'owned_not_started';
    if (totalPublishedLessons > 0 && completedCount >= totalPublishedLessons) {
      status = 'owned_completed';
    } else if (progressPct > 0 || completedCount > 0) {
      status = 'owned_in_progress';
    }

    courses[cfg.slug] = {
      slug: cfg.slug,
      title: cfg.title,
      status,
      progressPct,
      purchasedAt: resolved.purchasedAt,
      latestLessonHref,
      latestLessonSlug,
      latestModuleSlug,
      totalPublishedLessons,
      completedLessonsCount: completedCount,
    };
  }

  // Il bundle ha uno stato proprio: se il checkout è solo avviato (pending)
  // lo segnaliamo separatamente senza toccare lo stato dei corsi inclusi.
  const bundleEntry = resolvedBySlug.get(COURSE_BUNDLE_SLUG);
  const bundlePending = bundleEntry?.type === 'pending';
  if (bundlePending) anyPending = true;

  const researchClubSub = userEmail ? await loadResearchClubSubscription(userEmail) : null;
  const researchClub = researchClubEntitlementFromSubscription(researchClubSub);

  const oneTime = resolveOneTimeProducts(resolvedBySlug);
  const marketLens = oneTime.marketLens;
  const tradingStarter = oneTime.tradingStarter;
  const oltreIlGrafico = oneTime.oltreIlGrafico;
  if (
    marketLens.status === 'owned' ||
    tradingStarter.status === 'owned' ||
    oltreIlGrafico.status === 'owned'
  ) {
    anyAvailable = true;
  }
  if (oneTime.anyPending) {
    anyPending = true;
  }

  return {
    courses,
    anyAvailable,
    anyPending,
    bundlePending,
    researchClub,
    marketLens,
    tradingStarter,
    oltreIlGrafico,
  };
}

export function getCourseEntitlement(
  state: EntitlementsState,
  slug: string,
): CourseEntitlement | undefined {
  return state.courses[slug];
}
