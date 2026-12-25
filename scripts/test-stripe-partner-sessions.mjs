// ------------------------------------------------------------------
// TEST ISOLATI — Sessioni Stripe ed attribuzione Partner.
//
// Coprono i due route di checkout REALI (prodotti/abbonamenti e biglietti
// Eventi Live) con Stripe simulato, Prisma in memoria e cookie referral
// firmati realmente (modulo `@/lib/partner/referral-cookie`).
// Nessuna rete, nessun database, nessuna variabile di produzione.
//
// Esecuzione:
//   node --import ./scripts/lib/register-ts-alias.mjs scripts/test-stripe-partner-sessions.mjs
// ------------------------------------------------------------------
import { register } from 'node:module';

register('./lib/stripe-mock-loader.mjs', import.meta.url);

// ---------- ambiente minimo ----------
process.env.STRIPE_SECRET_KEY = 'sk_test_harness';
process.env.STRIPE_PRICE_AV_FOUNDATIONS = 'price_foundations_test';
process.env.STRIPE_PRICE_AV_TRADING_LAB = 'price_trading_lab_test';
process.env.STRIPE_PRICE_AV_COMPLETE_ACADEMY = 'price_complete_academy_test';
process.env.STRIPE_PRICE_AV_RESEARCH_CLUB = 'price_research_club_test';
process.env.STRIPE_PRICE_AV_MARKET_LENS = 'price_market_lens_test';
process.env.STRIPE_PRICE_AV_TRADING_STARTER = 'price_trading_starter_test';
process.env.STRIPE_PRICE_AV_OLTRE_IL_GRAFICO_PDF = 'price_oltre_test';
process.env.STRIPE_PRICE_AV_LIVE_EVENT = 'price_live_event_test';
// Segreto applicativo valido (>= 16 caratteri): abilita la firma HMAC reale
// del cookie referral, come in produzione.
process.env.AUTH_SECRET = 'harness-secret-0123456789abcdef';
delete process.env.MANUAL_GRANTS_ENABLED;

const USER = 'cliente@example.com';

// ---------- utilità ----------
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let uniqSeq = 0;
const uniq = () => 'id_' + (++uniqSeq) + '_' + Math.random().toString(36).slice(2, 8);
const isPlainObject = (v) =>
  v !== null && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v) && !(v instanceof Set);

function stripUndef(o) {
  const r = {};
  for (const k of Object.keys(o || {})) if (o[k] !== undefined) r[k] = o[k];
  return r;
}

const OPERATOR_KEYS = new Set(['in', 'not', 'gte', 'lte', 'gt', 'lt', 'equals', 'contains']);

function compare(a, b) {
  const av = a instanceof Date ? a.getTime() : a;
  const bv = b instanceof Date ? b.getTime() : b;
  if (av === bv) return 0;
  return av > bv ? 1 : -1;
}

function matchOperators(value, op) {
  for (const [k, v] of Object.entries(op)) {
    if (k === 'in') {
      if (!Array.isArray(v) || !v.includes(value)) return false;
    } else if (k === 'not') {
      if (value === v) return false;
    } else if (k === 'equals') {
      if (value !== v) return false;
    } else if (k === 'gte') {
      if (compare(value, v) < 0) return false;
    } else if (k === 'lte') {
      if (compare(value, v) > 0) return false;
    } else if (k === 'gt') {
      if (compare(value, v) <= 0) return false;
    } else if (k === 'lt') {
      if (compare(value, v) >= 0) return false;
    } else if (value !== v) {
      return false;
    }
  }
  return true;
}

/**
 * Supporta: uguaglianza semplice, operatori (`in`/`gte`/`not`/...) e chiavi
 * composte/relazione (es. `userEmail_eventId: { userEmail, eventId }`) applicate
 * allo stesso record.
 */
function matchWhere(rec, where) {
  if (!where) return true;
  if (rec === null || rec === undefined) return false;
  for (const [k, v] of Object.entries(where)) {
    if (v === undefined) continue;
    if (isPlainObject(v)) {
      const keys = Object.keys(v);
      const allOps = keys.length > 0 && keys.every((key) => OPERATOR_KEYS.has(key));
      if (allOps) {
        if (!matchOperators(rec[k], v)) return false;
      } else if (!matchWhere(rec, v)) {
        return false;
      }
    } else if (rec[k] !== v) {
      return false;
    }
  }
  return true;
}

function applyOrder(list, orderBy) {
  if (!orderBy) return list;
  const [f, dir] = Object.entries(orderBy)[0];
  const get = (x) => (x[f] instanceof Date ? x[f].getTime() : x[f]);
  return list.slice().sort((a, b) => {
    const av = get(a);
    const bv = get(b);
    if (av === bv) return 0;
    const cmp = av > bv ? 1 : -1;
    return dir === 'desc' ? -cmp : cmp;
  });
}

function pick(rec, select) {
  if (!rec) return null;
  if (!select) return structuredClone(rec);
  const out = {};
  for (const k of Object.keys(select)) if (select[k]) out[k] = rec[k];
  return out;
}

function cloneArrays(store) {
  const o = {};
  for (const k of Object.keys(store)) o[k] = structuredClone(store[k]);
  return o;
}

// ---------- lock consultivi simulati ----------
function createLocks() {
  const map = new Map();
  return {
    acquire(key) {
      return new Promise((res) => {
        let e = map.get(key);
        if (!e) {
          e = { held: false, waiters: [] };
          map.set(key, e);
        }
        if (!e.held) {
          e.held = true;
          res();
        } else {
          e.waiters.push(res);
        }
      });
    },
    release(key) {
      const e = map.get(key);
      if (!e) return;
      if (e.waiters.length) {
        const next = e.waiters.shift();
        next();
      } else {
        e.held = false;
        map.delete(key);
      }
    },
  };
}

// ---------- stato condiviso / hook ----------
const store = {
  purchase: [],
  subscription: [],
  manualGrant: [],
  partnerProgramSetting: [],
  partnerProfile: [],
  liveEvent: [],
  liveEventTicket: [],
  stripeEvent: [],
  user: [],
};

const counters = {
  sessionCreate: 0,
  sessionExpire: 0,
  sessionList: 0,
  pricesRetrieve: 0,
  purchaseCreate: 0,
  ticketUpsert: 0,
};

const hooks = {
  delayMs: 0,
  sessionCreateDelayMs: 0,
  sessionCreateErrorOnce: false,
  failExpireOnce: false,
  failPurchaseCreateOnce: false,
  failPendingFindManyOnce: false,
  failTicketUpsertOnce: false,
};

const sessions = new Map();
const createdSessions = [];
const expiredSessions = [];
const idempotency = new Map();
let sessionSeq = 0;
let currentUserEmail = USER;

const locks = createLocks();

// ---------- finto Prisma ----------
function makeClient(storeRef, ctx) {
  const model = (name, uniques) => ({
    async findUnique({ where, select } = {}) {
      if (hooks.delayMs) await delay(hooks.delayMs);
      return pick(storeRef[name].find((x) => matchWhere(x, where)) ?? null, select);
    },
    async findFirst({ where, select, orderBy } = {}) {
      if (hooks.delayMs) await delay(hooks.delayMs);
      const list = applyOrder(storeRef[name].filter((x) => matchWhere(x, where)), orderBy);
      return pick(list[0] ?? null, select);
    },
    async findMany({ where, select, orderBy } = {}) {
      if (hooks.delayMs) await delay(hooks.delayMs);
      if (name === 'purchase' && hooks.failPendingFindManyOnce && where?.status === 'pending') {
        hooks.failPendingFindManyOnce = false;
        throw new Error('database_read_failed');
      }
      const list = applyOrder(storeRef[name].filter((x) => matchWhere(x, where)), orderBy);
      return list.map((x) => pick(x, select));
    },
    async create({ data, select } = {}) {
      if (hooks.delayMs) await delay(hooks.delayMs);
      if (name === 'purchase') {
        counters.purchaseCreate++;
        if (hooks.failPurchaseCreateOnce) {
          hooks.failPurchaseCreateOnce = false;
          throw new Error('database_write_failed');
        }
      }
      const rec = { id: uniq(), createdAt: new Date(), ...stripUndef(data) };
      for (const u of uniques) {
        if (!u.every((f) => rec[f] !== undefined)) continue;
        if (storeRef[name].find((x) => u.every((f) => x[f] === rec[f]))) {
          const e = new Error('Unique constraint failed');
          e.code = 'P2002';
          throw e;
        }
      }
      storeRef[name].push(rec);
      return pick(rec, select);
    },
    async upsert({ where, create, update, select } = {}) {
      if (hooks.delayMs) await delay(hooks.delayMs);
      if (name === 'liveEventTicket') counters.ticketUpsert++;
      let rec = storeRef[name].find((x) => matchWhere(x, where));
      if (rec) {
        Object.assign(rec, stripUndef(update));
        return pick(rec, select);
      }
      if (name === 'liveEventTicket' && hooks.failTicketUpsertOnce) {
        hooks.failTicketUpsertOnce = false;
        throw new Error('database_write_failed');
      }
      rec = { id: uniq(), createdAt: new Date(), ...stripUndef(create) };
      storeRef[name].push(rec);
      return pick(rec, select);
    },
    async update({ where, data, select } = {}) {
      const rec = storeRef[name].find((x) => matchWhere(x, where));
      if (!rec) throw new Error('Record to update not found.');
      Object.assign(rec, stripUndef(data));
      return pick(rec, select);
    },
    async updateMany({ where, data } = {}) {
      const list = storeRef[name].filter((x) => matchWhere(x, where));
      for (const rec of list) Object.assign(rec, stripUndef(data));
      return { count: list.length };
    },
  });

  const client = {
    user: model('user', [['email']]),
    purchase: model('purchase', [['checkoutSessionId']]),
    subscription: model('subscription', [['stripeSubscriptionId']]),
    manualGrant: model('manualGrant', [['id']]),
    partnerProgramSetting: model('partnerProgramSetting', [['id']]),
    partnerProfile: model('partnerProfile', [['partnerCode'], ['id']]),
    liveEvent: model('liveEvent', [['id']]),
    liveEventTicket: model('liveEventTicket', [['userEmail', 'eventId'], ['checkoutSessionId']]),
    stripeEvent: model('stripeEvent', [['eventId']]),
  };
  if (ctx.transactional) {
    client.$queryRaw = async (strings, ...values) => {
      const sql = Array.isArray(strings) ? strings.join('?') : String(strings);
      if (sql.includes('pg_advisory_xact_lock')) {
        const key = values.join('|');
        await locks.acquire(key);
        ctx.held.push(key);
      }
      return [];
    };
  }
  return client;
}

const baseClient = makeClient(store, { transactional: false, held: [] });
const prisma = {
  ...baseClient,
  async $transaction(fn) {
    const snapshot = cloneArrays(store);
    const held = [];
    const tx = makeClient(store, { transactional: true, held });
    try {
      return await fn(tx);
    } catch (e) {
      for (const k of Object.keys(store)) {
        store[k].length = 0;
        store[k].push(...snapshot[k]);
      }
      throw e;
    } finally {
      for (const k of held) locks.release(k);
    }
  },
};

// ---------- finto Stripe ----------
// Confronto canonico dei parametri (chiavi ordinate) usato per riprodurre il
// comportamento REALE di Stripe: una Idempotency-Key riusata con parametri
// diversi genera un errore `idempotency_error`.
function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return '{' + entries.map(([k, v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
}

function idempotencyError() {
  const e = new Error(
    'Keys for idempotent requests can only be used with the same parameters they were first used with.',
  );
  e.type = 'idempotency_error';
  e.code = 'idempotency_key_in_use';
  e.statusCode = 400;
  return e;
}

const stripe = {
  prices: {
    async retrieve(id) {
      counters.pricesRetrieve++;
      return { id, object: 'price', type: 'one_time', unit_amount: 990, currency: 'eur', active: true, livemode: false };
    },
  },
  checkout: {
    sessions: {
      async retrieve(id) {
        const s = sessions.get(id);
        if (!s) {
          const e = new Error('No such checkout session: ' + id);
          e.code = 'resource_missing';
          e.statusCode = 404;
          throw e;
        }
        return s;
      },
      async expire(id) {
        counters.sessionExpire++;
        if (hooks.failExpireOnce) {
          hooks.failExpireOnce = false;
          const e = new Error('stripe_unavailable');
          e.type = 'StripeAPIError';
          throw e;
        }
        const s = sessions.get(id);
        if (!s) {
          const e = new Error('No such checkout session: ' + id);
          e.code = 'resource_missing';
          e.statusCode = 404;
          throw e;
        }
        if (s.status !== 'open') {
          const e = new Error('Only open sessions can be expired.');
          e.type = 'StripeInvalidRequestError';
          e.code = 'session_not_open';
          e.statusCode = 400;
          throw e;
        }
        s.status = 'expired';
        expiredSessions.push(id);
        return s;
      },
      async list(params = {}) {
        counters.sessionList++;
        const email = params.customer_details?.email;
        const status = params.status;
        const limit = typeof params.limit === 'number' ? params.limit : 100;
        // Stripe elenca dal più recente al più vecchio.
        let data = [...sessions.values()].reverse().filter((s) => {
          if (email && s.customer_email !== email) return false;
          if (status && s.status !== status) return false;
          return true;
        });
        if (params.starting_after) {
          const idx = data.findIndex((s) => s.id === params.starting_after);
          data = idx >= 0 ? data.slice(idx + 1) : [];
        }
        const page = data.slice(0, limit);
        return { object: 'list', data: page, has_more: data.length > limit };
      },
      async create(params, opts) {
        if (opts && opts.idempotencyKey) {
          const cached = idempotency.get(opts.idempotencyKey);
          if (cached) {
            if (canonical(cached.params) !== canonical(params)) throw idempotencyError();
            return cached.session;
          }
        }
        if (hooks.sessionCreateErrorOnce) {
          hooks.sessionCreateErrorOnce = false;
          throw new Error('stripe_create_failed');
        }
        counters.sessionCreate++;
        if (hooks.sessionCreateDelayMs) await delay(hooks.sessionCreateDelayMs);
        const id = 'cs_test_' + ++sessionSeq;
        const session = {
          id,
          object: 'checkout.session',
          url: 'https://checkout.stripe.test/' + id,
          status: 'open',
          mode: params.mode,
          amount_total: 3990,
          currency: 'eur',
          customer_email: params.customer_email ?? null,
          metadata: params.metadata || {},
          payment_status: 'unpaid',
          payment_intent: null,
          customer: null,
          subscription: params.mode === 'subscription' ? 'sub_' + id : null,
        };
        sessions.set(id, session);
        createdSessions.push({ params, opts, session });
        if (opts && opts.idempotencyKey) idempotency.set(opts.idempotencyKey, { params, session });
        return session;
      },
    },
  },
};

const auth = async () => ({ user: { email: currentUserEmail } });

// ---------- cookie referral (firma reale) ----------
const cookieJar = new Map();
const cookieStore = {
  get: (k) => {
    const v = cookieJar.get(k);
    return v === undefined ? undefined : { name: k, value: v };
  },
  getAll: () => [...cookieJar.entries()].map(([name, value]) => ({ name, value })),
  has: (k) => cookieJar.has(k),
};

globalThis.__STRIPE_MOCK__ = { prisma, stripe, auth, cookieStore };

// ---------- import moduli REALI ----------
const { signReferralValue } = await import('@/lib/partner/referral-cookie');
const { signConsentState } = await import('@/lib/consent/consent-state-cookie');
const { POST: productPost } = await import('@/app/api/stripe/checkout/route');
const { POST: eventPost } = await import('@/app/api/stripe/events/checkout/route');

// ---------- helper di test ----------
const passes = [];
const failures = [];
function check(name, cond, detail = '') {
  if (cond) {
    passes.push(name);
    console.log('  [PASS]', name, detail);
  } else {
    failures.push(name);
    console.log('  [FAIL]', name, detail);
  }
}

function reset() {
  for (const k of Object.keys(store)) store[k].length = 0;
  sessions.clear();
  createdSessions.length = 0;
  expiredSessions.length = 0;
  idempotency.clear();
  cookieJar.clear();
  sessionSeq = 0;
  counters.sessionCreate = 0;
  counters.sessionExpire = 0;
  counters.sessionList = 0;
  counters.pricesRetrieve = 0;
  counters.purchaseCreate = 0;
  counters.ticketUpsert = 0;
  hooks.delayMs = 0;
  hooks.sessionCreateDelayMs = 0;
  hooks.sessionCreateErrorOnce = false;
  hooks.failExpireOnce = false;
  hooks.failPurchaseCreateOnce = false;
  hooks.failPendingFindManyOnce = false;
  hooks.failTicketUpsertOnce = false;
  currentUserEmail = USER;
}

// --- seed attribuzione Partner ---
function seedProgramOpen() {
  store.partnerProgramSetting.length = 0;
  store.partnerProgramSetting.push({
    id: 'singleton',
    status: 'ATTIVO',
    signupReleased: true,
    updatedBy: null,
    updatedAt: new Date(),
  });
}
function setProgramStatus(status, released = true) {
  store.partnerProgramSetting.length = 0;
  store.partnerProgramSetting.push({
    id: 'singleton',
    status,
    signupReleased: released,
    updatedBy: null,
    updatedAt: new Date(),
  });
}
function seedPartner(id, code, opts = {}) {
  store.partnerProfile.push({
    id,
    partnerCode: code,
    status: opts.status ?? 'ATTIVO',
    fiscalVerifiedAt: opts.fiscalVerifiedAt ?? new Date(),
  });
}
function setReferralCookie(code) {
  const signed = signReferralValue(code, Date.now());
  if (!signed) throw new Error('impossibile firmare il cookie referral');
  cookieJar.set('av-partner-ref', signed);
  // In produzione il cookie di riferimento esiste solo insieme a un consenso
  // marketing valido e verificabile lato server: lo stato del consenso viene
  // impostato insieme al riferimento (stessa origine, stesso timestamp logico).
  const state = signConsentState(true, Date.now());
  if (!state) throw new Error('impossibile firmare lo stato del consenso');
  cookieJar.set('av-consent-state', state);
}
function clearMarketingConsentState() {
  cookieJar.delete('av-consent-state');
}
function partnerMeta(partnerId, partnerCode) {
  return {
    partner_id: partnerId,
    partner_code: partnerCode,
    partner_ref_at: new Date().toISOString(),
  };
}
// Metadata di consenso come li scrive la route per i prodotti digitali.
function consentMeta() {
  return { consent_terms_v: 'v1', consent_digital_withdrawal_v: 'v1' };
}

// --- seed dati dominio ---
function seedPendingPurchase(o = {}) {
  store.purchase.push({
    id: uniq(),
    createdAt: new Date(),
    userEmail: USER,
    productSlug: 'market-lens',
    checkoutSessionId: 'cs_seed',
    amountTotal: 3990,
    currency: 'EUR',
    status: 'pending',
    consentTermsVersion: 'v1',
    consentDigitalWithdrawalVersion: 'v1',
    consentAcceptedAt: new Date(),
    ...o,
  });
}
function seedSucceededPurchase(o = {}) {
  seedPendingPurchase({ status: 'succeeded', ...o });
}
function seedSubscription(o = {}) {
  store.subscription.push({
    id: uniq(),
    createdAt: new Date(),
    updatedAt: new Date(),
    userEmail: USER,
    product: 'AV_RESEARCH_CLUB',
    status: 'ACTIVE',
    stripeSubscriptionId: 'sub_seed',
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 3600_000),
    cancelAtPeriodEnd: false,
    ...o,
  });
}
function seedEvent(id, opts = {}) {
  const startsAt = opts.startsAt ?? new Date(Date.now() + 3600_000);
  store.liveEvent.push({
    id,
    status: opts.status ?? 'PUBLISHED',
    startsAt,
    endsAt: new Date(startsAt.getTime() + 3600_000),
    priceAmount: opts.priceAmount ?? 990,
    currency: opts.currency ?? 'EUR',
  });
}
function seedTicket(o = {}) {
  store.liveEventTicket.push({
    id: uniq(),
    createdAt: new Date(),
    userEmail: USER,
    eventId: 'evt_1',
    checkoutSessionId: 'cs_ticket_seed',
    paymentIntentId: null,
    customerId: null,
    amountTotal: 990,
    currency: 'EUR',
    status: 'pending',
    refundedAmount: 0,
    refundedAt: null,
    consentTermsVersion: 'v1',
    consentAcceptedAt: new Date(),
    ...o,
  });
}

// --- sessioni Stripe finte ---
function makeSession(o) {
  const s = {
    id: o.id,
    object: 'checkout.session',
    mode: o.mode ?? 'payment',
    status: o.status ?? 'open',
    url: o.url !== undefined ? o.url : 'https://checkout.stripe.test/' + o.id,
    customer_email: o.customer_email !== undefined ? o.customer_email : USER,
    amount_total: o.amount_total ?? 3990,
    currency: o.currency ?? 'eur',
    payment_status: o.payment_status ?? 'unpaid',
    payment_intent: o.payment_intent ?? null,
    customer: o.customer ?? null,
    metadata: o.metadata ?? {},
  };
  sessions.set(s.id, s);
  return s;
}

// --- richieste ---
function productRequest(payload) {
  return new Request('https://app.local/api/stripe/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      consentTermsVersion: 'v1',
      consentDigitalWithdrawalVersion: 'v1',
      consentAcceptedAt: new Date().toISOString(),
      ...payload,
    }),
  });
}
function eventRequest(payload) {
  return new Request('https://app.local/api/stripe/events/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      consentTermsVersion: 'v1',
      consentAcceptedAt: new Date().toISOString(),
      ...payload,
    }),
  });
}

const lastCreated = () => createdSessions.at(-1);

// ==================================================================
// P. PRODOTTI — transizioni di attribuzione
// ==================================================================
console.log('\n=== P. Prodotti: sessioni e attribuzione ===');

// P0 — regressione: nessun codice, nessun cookie
{
  reset();
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  const b = await r.json();
  const params = lastCreated().params;
  check('P0 acquisto normale -> 200 con URL', r.status === 200 && typeof b.url === 'string', 'status=' + r.status);
  check('P0 una sola sessione creata', createdSessions.length === 1);
  check('P0 mode payment + managed_payments + coupon', params.mode === 'payment' && params.managed_payments?.enabled === true && params.allow_promotion_codes === true);
  check('P0 metadata prodotto presente, nessuna attribuzione Partner', params.metadata.product_slug === 'market-lens' && params.metadata.partner_id === undefined);
  check('P0 Purchase pending registrata con consensi', store.purchase.length === 1 && store.purchase[0].status === 'pending' && store.purchase[0].consentTermsVersion === 'v1');
}

// P1 — nessun codice → Partner A
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  const r1 = await productPost(productRequest({ slug: 'market-lens' }));
  const s1 = lastCreated().session;
  check('P1 primo acquisto senza codice', r1.status === 200 && s1.metadata.partner_id === undefined);
  const r2 = await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const b2 = await r2.json();
  const s2 = lastCreated().session;
  check('P1 codice Partner A -> nuova sessione con attribuzione', r2.status === 200 && createdSessions.length === 2 && s2.metadata.partner_id === 'pa' && s2.metadata.partner_code === 'PARTNERA');
  check('P1 sessione precedente fatta scadere su Stripe', sessions.get(s1.id).status === 'expired' && expiredSessions.includes(s1.id));
  check('P1 risposta non marcata come riuso', b2.reused !== true);
}

// P2 — Partner A → Partner B
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedPartner('pb', 'PARTNERB');
  await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const s1 = lastCreated().session;
  const r2 = await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERB' }));
  const s2 = lastCreated().session;
  check('P2 A -> B: nuova sessione con Partner B', r2.status === 200 && createdSessions.length === 2 && s2.metadata.partner_id === 'pb');
  check('P2 sessione con Partner A scaduta', sessions.get(s1.id).status === 'expired');
}

// P3 — Partner A → nessuna attribuzione
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const s1 = lastCreated().session;
  const r2 = await productPost(productRequest({ slug: 'market-lens' }));
  const s2 = lastCreated().session;
  check('P3 A -> nessuna: nuova sessione senza attribuzione', r2.status === 200 && createdSessions.length === 2 && s2.metadata.partner_id === undefined);
  check('P3 sessione con Partner A scaduta', sessions.get(s1.id).status === 'expired');
}

// P4 — referral automatico (cookie) → codice volontario
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedPartner('pb', 'PARTNERB');
  setReferralCookie('PARTNERA');
  await productPost(productRequest({ slug: 'market-lens' }));
  const s1 = lastCreated().session;
  check('P4 referral da cookie applicato automaticamente', s1.metadata.partner_id === 'pa');
  const r2 = await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERB' }));
  const s2 = lastCreated().session;
  check('P4 codice volontario prevale sul referral', r2.status === 200 && s2.metadata.partner_id === 'pb');
  check('P4 sessione con referral scaduta', sessions.get(s1.id).status === 'expired');
}

// P5 — revoca consenso marketing: stato consenso rimosso, riferimento residuo ignorato
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  setReferralCookie('PARTNERA');
  await productPost(productRequest({ slug: 'market-lens' }));
  const s1 = lastCreated().session;
  // Revoca del consenso marketing: lo stato del consenso viene eliminato. Il
  // cookie di riferimento può restare residuo ma NON deve essere più utilizzato
  // (verifica server-side, senza affidarsi al solo comportamento client).
  clearMarketingConsentState();
  const r2 = await productPost(productRequest({ slug: 'market-lens' }));
  const s2 = lastCreated().session;
  check('P5 revoca consenso -> nessuna attribuzione (referral residuo ignorato)', r2.status === 200 && s2.metadata.partner_id === undefined);
  check('P5 sessione con referral scaduta', sessions.get(s1.id).status === 'expired');
}

// P6 — stessa attribuzione ripetuta (nessuna sostituzione inutile)
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const s1 = lastCreated().session;
  const r2 = await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const b2 = await r2.json();
  check('P6 stessa attribuzione -> riuso', r2.status === 200 && b2.reused === true && b2.sessionId === s1.id);
  check('P6 nessuna nuova sessione', createdSessions.length === 1);
  check('P6 sessione precedente NON scaduta', sessions.get(s1.id).status === 'open' && counters.sessionExpire === 0);
}

// P7 — programma Partner sospeso
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const s1 = lastCreated().session;
  setProgramStatus('SOSPESO');
  const r2 = await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const b2 = await r2.json();
  check('P7 programma sospeso -> codice volontario rifiutato (400)', r2.status === 400 && typeof b2.error === 'string');
  check('P7 nessuna nuova sessione e sessione precedente intatta', createdSessions.length === 1 && sessions.get(s1.id).status === 'open');

  const r3 = await productPost(productRequest({ slug: 'market-lens' }));
  const s2 = lastCreated().session;
  check('P7 sospeso + nessun codice -> attribuzione rimossa (nuova sessione senza partner)', r3.status === 200 && createdSessions.length === 2 && s2.metadata.partner_id === undefined);
  check('P7 sessione con Partner A scaduta', sessions.get(s1.id).status === 'expired');
}

// P8 — sessione già completata
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedPendingPurchase({ checkoutSessionId: 'cs_done' });
  makeSession({ id: 'cs_done', status: 'complete', url: null, metadata: partnerMeta('pa', 'PARTNERA') });
  const r = await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const b = await r.json();
  check('P8 sessione completata -> 409 blocked', r.status === 409 && typeof b.redirectTo === 'string');
  check('P8 nessuna nuova sessione e nessuna scadenza', createdSessions.length === 0 && counters.sessionExpire === 0);
  check('P8 sessione completata intatta', sessions.get('cs_done').status === 'complete');
}

// P9 — errore durante la scadenza
{
  reset();
  seedPendingPurchase({ checkoutSessionId: 'cs_old' });
  makeSession({ id: 'cs_old', status: 'open', metadata: partnerMeta('pa', 'PARTNERA') });
  hooks.failExpireOnce = true;
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  const b = await r.json();
  check('P9 errore in scadenza -> 502 (fail-closed)', r.status === 502 && typeof b.error === 'string');
  check('P9 nessuna nuova sessione pagabile', createdSessions.length === 0);
  check('P9 sessione incoerente invariata', sessions.get('cs_old').status === 'open');
}

// P10 — richieste concorrenti
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  hooks.sessionCreateDelayMs = 15;
  const [ra, rb] = await Promise.all([
    productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' })),
    productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' })),
  ]);
  const ba = await ra.clone().json();
  const bb = await rb.clone().json();
  check('P10 entrambe 200', ra.status === 200 && rb.status === 200, `${ra.status}/${rb.status}`);
  check('P10 una sola sessione Stripe creata', createdSessions.length === 1, 'created=' + createdSessions.length);
  check('P10 stessa sessione per entrambe', ba.sessionId === bb.sessionId, `${ba.sessionId} == ${bb.sessionId}`);
  check('P10 una sola Purchase pending', store.purchase.length === 1, 'rows=' + store.purchase.length);
}

// P11 — errore di persistenza (e retry idempotente)
{
  reset();
  hooks.failPurchaseCreateOnce = true;
  const r1 = await productPost(productRequest({ slug: 'market-lens' }));
  check('P11 persistenza fallita -> 500 (nessun URL pagabile)', r1.status === 500);
  check('P11 nessuna Purchase pending persistita', store.purchase.length === 0, 'rows=' + store.purchase.length);
  const firstSessionId = createdSessions.length ? createdSessions[0].session.id : null;
  const r2 = await productPost(productRequest({ slug: 'market-lens' }));
  const b2 = await r2.json();
  check('P11 retry -> 200 con la STESSA sessione (idempotenza Stripe)', r2.status === 200 && b2.sessionId === firstSessionId, `${b2.sessionId} == ${firstSessionId}`);
  check('P11 una sola sessione effettiva creata', counters.sessionCreate === 1, 'creates=' + counters.sessionCreate);
  check('P11 Purchase pending ora presente', store.purchase.length === 1);
}

// P12 — errore di lettura delle sessioni pendenti (fail-closed)
{
  reset();
  hooks.failPendingFindManyOnce = true;
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  check('P12 lettura sessioni pendenti fallita -> 500 (fail-closed)', r.status === 500, 'status=' + r.status);
  check('P12 nessuna nuova sessione pagabile', createdSessions.length === 0);
}

// ==================================================================
// S. RESEARCH CLUB (abbonamento)
// ==================================================================
console.log('\n=== S. Research Club ===');

{
  reset();
  const r = await productPost(productRequest({ slug: 'research-club' }));
  const b = await r.json();
  const params = lastCreated().params;
  check('S1 abbonamento -> 200 con URL', r.status === 200 && typeof b.url === 'string');
  check('S1 mode subscription + managed_payments', params.mode === 'subscription' && params.managed_payments?.enabled === true);
  check('S1 nessuna Purchase pending (semantica contabile invariata)', store.purchase.length === 0, 'rows=' + store.purchase.length);
  check('S1 metadata abbonamento con consenso, senza partner', params.subscription_data?.metadata?.product_slug === 'research-club' && params.subscription_data?.metadata?.partner_id === undefined && typeof params.subscription_data?.metadata?.consent_terms_v === 'string');
}

{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  const r = await productPost(productRequest({ slug: 'research-club', partnerCode: 'PARTNERA' }));
  const params = lastCreated().params;
  check('S2 abbonamento con codice Partner -> metadata partner', r.status === 200 && params.metadata.partner_id === 'pa' && params.subscription_data?.metadata?.partner_id === 'pa');
}

{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  await productPost(productRequest({ slug: 'research-club', partnerCode: 'PARTNERA' }));
  const s1 = lastCreated().session;
  const r2 = await productPost(productRequest({ slug: 'research-club', partnerCode: 'PARTNERA' }));
  const b2 = await r2.json();
  check('S3 stessa attribuzione -> riuso della sessione aperta', r2.status === 200 && b2.reused === true && b2.sessionId === s1.id && createdSessions.length === 1);
}

{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  await productPost(productRequest({ slug: 'research-club', partnerCode: 'PARTNERA' }));
  const s1 = lastCreated().session;
  const r2 = await productPost(productRequest({ slug: 'research-club' }));
  const s2 = lastCreated().session;
  check('S4 attribuzione cambiata -> sessione aperta scaduta e nuova creata', r2.status === 200 && createdSessions.length === 2 && sessions.get(s1.id).status === 'expired' && s2.metadata.partner_id === undefined);
}

{
  reset();
  seedSubscription();
  const r = await productPost(productRequest({ slug: 'research-club' }));
  const b = await r.json();
  check('S5 abbonamento attivo -> 409 con redirect (regressione)', r.status === 409 && b.redirectTo === '/area-membri/research-club');
  check('S5 nessuna sessione creata', createdSessions.length === 0);
}

// ==================================================================
// E. EVENTI LIVE
// ==================================================================
console.log('\n=== E. Eventi Live ===');

{
  reset();
  seedEvent('evt_1');
  const r = await eventPost(eventRequest({ eventId: 'evt_1' }));
  const b = await r.json();
  const params = lastCreated().params;
  check('E0 acquisto biglietto normale -> 200', r.status === 200 && typeof b.url === 'string');
  check('E0 metadata evento presente, nessun partner', params.metadata.live_event_id === 'evt_1' && params.metadata.partner_id === undefined);
  check('E0 biglietto pending registrato', store.liveEventTicket.length === 1 && store.liveEventTicket[0].status === 'pending');
}

{
  reset();
  seedEvent('evt_1');
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedPartner('pb', 'PARTNERB');
  seedTicket({ checkoutSessionId: 'cs_old' });
  makeSession({ id: 'cs_old', metadata: { live_event_id: 'evt_1', user_email: USER, ...partnerMeta('pa', 'PARTNERA') } });
  const r = await eventPost(eventRequest({ eventId: 'evt_1', partnerCode: 'PARTNERB' }));
  const s2 = lastCreated().session;
  check('E1 attribuzione cambiata -> nuova sessione con Partner B', r.status === 200 && createdSessions.length === 1 && s2.metadata.partner_id === 'pb');
  check('E1 sessione precedente scaduta', sessions.get('cs_old').status === 'expired');
  check('E1 biglietto aggiornato alla nuova sessione', store.liveEventTicket[0].checkoutSessionId === s2.id);
}

{
  reset();
  seedEvent('evt_1');
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedTicket({ checkoutSessionId: 'cs_same' });
  makeSession({ id: 'cs_same', metadata: { live_event_id: 'evt_1', user_email: USER, ...partnerMeta('pa', 'PARTNERA') } });
  const r = await eventPost(eventRequest({ eventId: 'evt_1', partnerCode: 'PARTNERA' }));
  const b = await r.json();
  check('E2 stessa attribuzione -> riuso', r.status === 200 && b.reused === true && b.sessionId === 'cs_same' && createdSessions.length === 0);
  check('E2 nessuna scadenza', counters.sessionExpire === 0);
}

{
  reset();
  seedEvent('evt_1');
  seedTicket({ checkoutSessionId: 'cs_done' });
  makeSession({ id: 'cs_done', status: 'complete', url: null });
  const r = await eventPost(eventRequest({ eventId: 'evt_1' }));
  const b = await r.json();
  check('E3 sessione completata -> 409 processing', r.status === 409 && b.redirectTo === '/area-membri/biglietti');
  check('E3 nessuna seconda sessione', createdSessions.length === 0 && sessions.get('cs_done').status === 'complete');
}

{
  reset();
  seedEvent('evt_1');
  hooks.sessionCreateDelayMs = 15;
  const [ra, rb] = await Promise.all([
    eventPost(eventRequest({ eventId: 'evt_1' })),
    eventPost(eventRequest({ eventId: 'evt_1' })),
  ]);
  const ba = await ra.clone().json();
  const bb = await rb.clone().json();
  check('E4 concorrenti: entrambe 200', ra.status === 200 && rb.status === 200, `${ra.status}/${rb.status}`);
  check('E4 una sola sessione creata', createdSessions.length === 1, 'created=' + createdSessions.length);
  check('E4 stessa sessione per entrambe', ba.sessionId === bb.sessionId);
  check('E4 un solo biglietto', store.liveEventTicket.length === 1);
}

{
  reset();
  seedEvent('evt_1');
  hooks.failTicketUpsertOnce = true;
  const r1 = await eventPost(eventRequest({ eventId: 'evt_1' }));
  check('E5 persistenza fallita -> 500', r1.status === 500);
  check('E5 nessun biglietto persistito', store.liveEventTicket.length === 0);
  const firstSessionId = createdSessions.length ? createdSessions[0].session.id : null;
  const r2 = await eventPost(eventRequest({ eventId: 'evt_1' }));
  const b2 = await r2.json();
  check('E5 retry -> 200 con la STESSA sessione (idempotenza)', r2.status === 200 && b2.sessionId === firstSessionId, `${b2.sessionId} == ${firstSessionId}`);
  check('E5 una sola sessione effettiva creata', counters.sessionCreate === 1, 'creates=' + counters.sessionCreate);
  check('E5 biglietto pending registrato', store.liveEventTicket.length === 1);
}

{
  reset();
  seedEvent('evt_1');
  seedTicket({ checkoutSessionId: 'cs_oldx' });
  makeSession({ id: 'cs_oldx', metadata: { live_event_id: 'evt_1', user_email: USER, ...partnerMeta('pa', 'PARTNERA') } });
  hooks.failExpireOnce = true;
  const r = await eventPost(eventRequest({ eventId: 'evt_1' }));
  check('E6 errore in scadenza -> 502 (fail-closed)', r.status === 502);
  check('E6 nessuna nuova sessione pagabile', createdSessions.length === 0);
  check('E6 sessione incoerente invariata', sessions.get('cs_oldx').status === 'open');
}

// ==================================================================
// R. REGRESSIONI dei comportamenti preesistenti
// ==================================================================
console.log('\n=== R. Regressioni ===');

// R1 — consenso marketing rifiutato (nessun cookie referral)
{
  reset();
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  const params = lastCreated().params;
  check('R1 consenso marketing rifiutato -> acquisto ok senza attribuzione', r.status === 200 && params.metadata.partner_id === undefined);
}

// R2 — coupon (flag applicazione codici promozionali invariato)
{
  reset();
  await productPost(productRequest({ slug: 'market-lens' }));
  check('R2 allow_promotion_codes attivo', lastCreated().params.allow_promotion_codes === true);
}

// R3 — prodotti digitali e videocorsi
{
  reset();
  const r = await productPost(productRequest({ slug: 'foundations' }));
  const p = lastCreated().params;
  check('R3 videocorso acquistabile -> 200', r.status === 200 && p.mode === 'payment' && p.line_items[0].price === 'price_foundations_test');
  reset();
  const r2 = await productPost(productRequest({ slug: 'market-lens' }));
  check('R3 prodotto digitale acquistabile -> 200', r2.status === 200);
  check('R3 metadata contrattuali presenti', lastCreated().params.metadata.consent_terms_v === 'v1' && lastCreated().params.metadata.consent_digital_withdrawal_v === 'v1');
}

// R4 — prodotto già acquistato (riconoscimento)
{
  reset();
  seedSucceededPurchase({ productSlug: 'market-lens' });
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  const b = await r.json();
  check('R4 prodotto già acquistato -> 409 con redirect', r.status === 409 && b.redirectTo === '/area-membri/prodotti');
  check('R4 nessuna sessione creata', createdSessions.length === 0);
}

// R5 — regola commerciale del bundle
{
  reset();
  seedSucceededPurchase({ productSlug: 'foundations' });
  const r = await productPost(productRequest({ slug: 'complete-academy' }));
  const b = await r.json();
  check('R5 bundle non acquistabile se possiedi un corso incluso -> 409', r.status === 409 && typeof b.error === 'string');
}

// R6 — consenso digitale mancante su prodotto digitale
{
  reset();
  const req = new Request('https://app.local/api/stripe/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ slug: 'market-lens' }),
  });
  const r = await productPost(req);
  check('R6 consenso digitale mancante -> 400', r.status === 400);
  check('R6 nessuna sessione creata', createdSessions.length === 0);
}

// R7 — Stripe Managed Payments invariato
{
  reset();
  await productPost(productRequest({ slug: 'foundations' }));
  check('R7 managed_payments abilitato', lastCreated().params.managed_payments?.enabled === true);
}

// ==================================================================
// X. CRITICITÀ RESIDUE (scansione completa, idempotenza, paginazione)
// ==================================================================
console.log('\n=== X. Criticità residue ===');

// X1 — più sessioni aperte per (utente, prodotto): solo una compatibile riusata
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedPartner('pb', 'PARTNERB');
  makeSession({ id: 'cs_pa', metadata: { user_email: USER, product_slug: 'market-lens', ...consentMeta(), ...partnerMeta('pa', 'PARTNERA') } });
  makeSession({ id: 'cs_pb1', metadata: { user_email: USER, product_slug: 'market-lens', ...consentMeta(), ...partnerMeta('pb', 'PARTNERB') } });
  makeSession({ id: 'cs_pb2', metadata: { user_email: USER, product_slug: 'market-lens', ...consentMeta(), ...partnerMeta('pb', 'PARTNERB') } });
  const r = await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  const b = await r.json();
  check('X1 riusa l\'unica sessione compatibile', r.status === 200 && b.reused === true && b.sessionId === 'cs_pa');
  check('X1 le altre sessioni aperte vengono fatte scadere', sessions.get('cs_pb1').status === 'expired' && sessions.get('cs_pb2').status === 'expired');
  check('X1 nessuna nuova sessione pagabile', createdSessions.length === 0);
}

// X2 — sessione completata + sessione aperta: nessun secondo pagamento, aperta scaduta
{
  reset();
  seedPendingPurchase({ checkoutSessionId: 'cs_done' });
  makeSession({ id: 'cs_done', status: 'complete', url: null, metadata: { user_email: USER, product_slug: 'market-lens' } });
  makeSession({ id: 'cs_openx', metadata: { user_email: USER, product_slug: 'market-lens' } });
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  check('X2 completata -> 409 blocked', r.status === 409);
  check('X2 aperta residua scaduta', sessions.get('cs_openx').status === 'expired');
  check('X2 nessuna nuova sessione', createdSessions.length === 0);
}

// X3 — sessione precedente scaduta -> riacquisto legittimo (nuova sessione)
{
  reset();
  seedPendingPurchase({ checkoutSessionId: 'cs_exp' });
  makeSession({ id: 'cs_exp', status: 'expired', metadata: { user_email: USER, product_slug: 'market-lens' } });
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  check('X3 sessione scaduta -> nuova sessione creata', r.status === 200 && createdSessions.length === 1);
  check('X3 la sessione scaduta non viene riusata', lastCreated().session.id !== 'cs_exp');
}

// X4 — nessun tocco a sessioni di altri utenti o altri prodotti
{
  reset();
  makeSession({ id: 'cs_other_user', customer_email: 'altro@example.com', metadata: { user_email: 'altro@example.com', product_slug: 'market-lens' } });
  makeSession({ id: 'cs_other_prod', metadata: { user_email: USER, product_slug: 'foundations' } });
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  check('X4 sessione di altro utente non toccata', sessions.get('cs_other_user').status === 'open');
  check('X4 sessione di altro prodotto non toccata', sessions.get('cs_other_prod').status === 'open');
  check('X4 nuova sessione creata per il prodotto richiesto', r.status === 200 && createdSessions.length === 1);
}

// X5 — sessione aperta senza Customer Stripe associato -> riusata
{
  reset();
  makeSession({ id: 'cs_nocust', customer: null, metadata: { user_email: USER, product_slug: 'market-lens', ...consentMeta() } });
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  const b = await r.json();
  check('X5 sessione senza Customer -> riutilizzata', r.status === 200 && b.reused === true && b.sessionId === 'cs_nocust');
}

// X6 — sessione orfana (senza persistenza locale) -> riusata e registrata
{
  reset();
  makeSession({ id: 'cs_orphan', metadata: { user_email: USER, product_slug: 'market-lens', ...consentMeta() } });
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  const b = await r.json();
  check('X6 sessione senza persistenza locale -> riusata', b.reused === true && b.sessionId === 'cs_orphan');
  check('X6 ora persistita localmente', store.purchase.length === 1 && store.purchase[0].checkoutSessionId === 'cs_orphan');
}

// X7 — pagamento in elaborazione (sessione completa con pagamento non ancora saldato)
{
  reset();
  seedPendingPurchase({ checkoutSessionId: 'cs_proc' });
  makeSession({ id: 'cs_proc', status: 'complete', payment_status: 'unpaid', url: null, metadata: { user_email: USER, product_slug: 'market-lens' } });
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  check('X7 pagamento in elaborazione -> 409 blocked', r.status === 409);
  check('X7 nessuna nuova sessione pagabile', createdSessions.length === 0);
}

// X8 — paginazione reale (has_more / starting_after): sessione compatibile oltre la prima pagina
{
  reset();
  // La sessione compatibile è la più vecchia: finisce oltre la prima pagina.
  makeSession({ id: 'cs_deep', metadata: { user_email: USER, product_slug: 'market-lens', ...consentMeta() } });
  for (let i = 0; i < 120; i += 1) {
    makeSession({ id: 'cs_fill_' + i, metadata: { user_email: USER, product_slug: 'foundations' } });
  }
  const r = await productPost(productRequest({ slug: 'market-lens' }));
  const b = await r.json();
  check('X8 trova la sessione compatibile oltre la prima pagina', r.status === 200 && b.reused === true && b.sessionId === 'cs_deep');
  check('X8 è stata seguita la paginazione (>= 2 pagine)', counters.sessionList >= 2, 'list=' + counters.sessionList);
}

// X9 — nuove sottoscrizioni legittime dopo cessazione dell'abbonamento
{
  reset();
  seedSubscription({ status: 'CANCELED', currentPeriodEnd: new Date(Date.now() - 3600_000) });
  const r = await productPost(productRequest({ slug: 'research-club' }));
  check('X9 abbonamento cessato -> nuovo checkout possibile', r.status === 200 && createdSessions.length === 1);
}

// X10 — chiavi di idempotenza distinte per tentativi con parametri diversi
{
  reset();
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedPartner('pb', 'PARTNERB');
  await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERA' }));
  await productPost(productRequest({ slug: 'market-lens', partnerCode: 'PARTNERB' }));
  check('X10 due tentativi distinti -> due sessioni e chiavi diverse',
    createdSessions.length === 2 && createdSessions[0].opts.idempotencyKey !== createdSessions[1].opts.idempotencyKey);
}

// X11 — mock Stripe: idempotenza reale (stessa chiave + parametri diversi -> errore)
{
  reset();
  const key = 'unit_idem_key';
  const p1 = { mode: 'payment', customer_email: USER, line_items: [{ price: 'price_x', quantity: 1 }] };
  const s1 = await stripe.checkout.sessions.create(p1, { idempotencyKey: key });
  const s1b = await stripe.checkout.sessions.create(p1, { idempotencyKey: key });
  let diverged = false;
  try {
    await stripe.checkout.sessions.create({ ...p1, customer_email: 'altro@example.com' }, { idempotencyKey: key });
  } catch (e) {
    diverged = e.code === 'idempotency_key_in_use' && e.type === 'idempotency_error';
  }
  check('X11 mock: stessa chiave + stessi parametri -> stessa sessione', s1.id === s1b.id);
  check('X11 mock: stessa chiave + parametri diversi -> idempotency_error', diverged);
}

// X12 — mock Stripe: expire rifiutato su sessione non aperta
{
  reset();
  makeSession({ id: 'cs_notopen', status: 'complete', url: null });
  let res = null;
  try {
    await stripe.checkout.sessions.expire('cs_notopen');
  } catch (e) {
    res = e.code;
  }
  check('X12 mock: expire su sessione non aperta -> session_not_open', res === 'session_not_open');
}

// X13 — Eventi Live: più sessioni aperte, una compatibile
{
  reset();
  seedEvent('evt_1');
  seedProgramOpen();
  seedPartner('pa', 'PARTNERA');
  seedPartner('pb', 'PARTNERB');
  makeSession({ id: 'evt_pa', metadata: { live_event_id: 'evt_1', user_email: USER, ...partnerMeta('pa', 'PARTNERA') } });
  makeSession({ id: 'evt_pb', metadata: { live_event_id: 'evt_1', user_email: USER, ...partnerMeta('pb', 'PARTNERB') } });
  const r = await eventPost(eventRequest({ eventId: 'evt_1', partnerCode: 'PARTNERA' }));
  const b = await r.json();
  check('X13 riusa la sessione compatibile', b.reused === true && b.sessionId === 'evt_pa');
  check('X13 l\'altra sessione aperta scade', sessions.get('evt_pb').status === 'expired');
  check('X13 nessuna nuova sessione', createdSessions.length === 0);
}

// X14 — Eventi Live: sessione orfana (senza persistenza locale) -> riusata e registrata
{
  reset();
  seedEvent('evt_1');
  makeSession({ id: 'evt_orphan', metadata: { live_event_id: 'evt_1', user_email: USER } });
  const r = await eventPost(eventRequest({ eventId: 'evt_1' }));
  const b = await r.json();
  check('X14 sessione orfana evento -> riusata', b.reused === true && b.sessionId === 'evt_orphan');
  check('X14 biglietto persistito localmente', store.liveEventTicket.length === 1 && store.liveEventTicket[0].checkoutSessionId === 'evt_orphan');
}

// X15 — Eventi Live: nessun tocco a sessioni di altri eventi
{
  reset();
  seedEvent('evt_1');
  seedEvent('evt_2');
  makeSession({ id: 'evt_other', metadata: { live_event_id: 'evt_2', user_email: USER } });
  const r = await eventPost(eventRequest({ eventId: 'evt_1' }));
  check('X15 sessione di altro evento non toccata', sessions.get('evt_other').status === 'open');
  check('X15 nuova sessione per l\'evento richiesto', r.status === 200 && createdSessions.length === 1);
}

// ---------- riepilogo ----------
console.log(`\n----- RISULTATO: ${passes.length} PASS, ${failures.length} FAIL -----`);
if (failures.length) {
  for (const f of failures) console.log('  FAIL:', f);
  process.exitCode = 1;
}
