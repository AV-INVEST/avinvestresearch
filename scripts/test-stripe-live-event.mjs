// ------------------------------------------------------------------
// TEST ISOLATI — criticità Stripe (checkout eventi, webhook, sync biglietti)
// Nessun database reale, nessuna rete, nessuna variabile di produzione:
// un finto Prisma in memoria (con lock consultivi simulati) e un finto
// client Stripe. I moduli REALI dell'app vengono importati tramite loader.
//
// Esecuzione:
//   node --import ./scripts/lib/register-ts-alias.mjs scripts/test-stripe-live-event.mjs
//   (il register-ts-alias non è necessario: questo file registra il proprio
//    loader mock in cima.)
// ------------------------------------------------------------------
import { register } from 'node:module';

register('./lib/stripe-mock-loader.mjs', import.meta.url);

// ---------- ambiente minimo ----------
process.env.STRIPE_SECRET_KEY = 'sk_test_harness';
process.env.STRIPE_PRICE_AV_LIVE_EVENT = 'price_live_event_test';

// ---------- utilità ----------
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const uniq = () => 'id_' + Math.random().toString(36).slice(2, 10);
const isPlainObject = (v) =>
  v !== null && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v);

function stripUndef(o) {
  const r = {};
  for (const k of Object.keys(o || {})) if (o[k] !== undefined) r[k] = o[k];
  return r;
}

// Serializzazione canonica dei parametri (chiavi ordinate, senza `undefined`),
// usata per confrontare le richieste con la stessa chiave di idempotenza.
function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return '{' + entries.map(([k, v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
}

// Errore reale di idempotenza Stripe (riuso della chiave con parametri diversi).
function idempotencyError() {
  const e = new Error('Keys for idempotent requests can only be used with the same parameters they were first used with.');
  e.code = 'idempotency_key_in_use';
  e.type = 'idempotency_error';
  e.statusCode = 400;
  return e;
}

function matchWhere(rec, where) {
  if (!where) return true;
  for (const [k, v] of Object.entries(where)) {
    if (v === undefined) continue;
    if (isPlainObject(v)) {
      for (const [sk, sv] of Object.entries(v)) if (rec[sk] !== sv) return false;
    } else if (rec[k] !== v) return false;
  }
  return true;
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
  user: [],
  liveEvent: [],
  liveEventTicket: [],
  purchase: [],
  subscription: [],
  stripeEvent: [],
};
const counters = {
  ticketUpsert: 0,
  stripeEventCreate: 0,
  pricesRetrieve: 0,
  sessionCreate: 0,
  sessionList: 0,
};
const hooks = {
  delayMs: 0,
  sessionCreateDelayMs: 0,
  pricesRetrieve: null,
  failStripeEventCreateOnce: false,
  failTicketUpsertOnce: false,
  ticketConflictOnce: false,
};
const sessions = new Map();
const createdSessions = [];
const expiredSessions = [];
const idempotency = new Map();
let sessionSeq = 0;
let currentUserEmail = 'mario@example.com';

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
      let list = storeRef[name].filter((x) => matchWhere(x, where));
      if (orderBy) {
        const [f, dir] = Object.entries(orderBy)[0];
        list = list.slice().sort((a, b) => {
          const av = a[f] instanceof Date ? a[f].getTime() : a[f];
          const bv = b[f] instanceof Date ? b[f].getTime() : b[f];
          return dir === 'desc' ? (bv > av ? 1 : bv < av ? -1 : 0) : av > bv ? 1 : av < bv ? -1 : 0;
        });
      }
      return pick(list[0] ?? null, select);
    },
    async create({ data, select } = {}) {
      if (hooks.delayMs) await delay(hooks.delayMs);
      if (name === 'stripeEvent') {
        counters.stripeEventCreate++;
        if (hooks.failStripeEventCreateOnce) {
          hooks.failStripeEventCreateOnce = false;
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
      if (name === 'liveEventTicket' && hooks.ticketConflictOnce) {
        hooks.ticketConflictOnce = false;
        storeRef[name].push({
          id: uniq(),
          createdAt: new Date(),
          ...stripUndef(create),
          status: 'succeeded',
        });
        const e = new Error('Unique constraint failed');
        e.code = 'P2002';
        throw e;
      }
      rec = { id: uniq(), createdAt: new Date(), ...stripUndef(create) };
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
    liveEvent: model('liveEvent', [['id']]),
    liveEventTicket: model('liveEventTicket', [['userEmail', 'eventId'], ['checkoutSessionId']]),
    purchase: model('purchase', [['checkoutSessionId']]),
    subscription: model('subscription', [['stripeSubscriptionId']]),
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
const stripe = {
  webhooks: { constructEvent: (raw) => JSON.parse(raw) },
  prices: {
    async retrieve(id) {
      counters.pricesRetrieve++;
      if (hooks.pricesRetrieve) return hooks.pricesRetrieve(id);
      return { id, object: 'price', type: 'one_time', unit_amount: 990, currency: 'eur', active: true, livemode: false };
    },
  },
  invoices: {
    async retrieve(id) {
      return { id, object: 'invoice', hosted_invoice_url: null, invoice_pdf: null };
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
        const s = sessions.get(id);
        if (!s) {
          const e = new Error('No such checkout session: ' + id);
          e.code = 'resource_missing';
          e.statusCode = 404;
          throw e;
        }
        if (s.status !== 'open') {
          const e = new Error('Only open sessions can be expired: ' + id);
          e.code = 'session_not_open';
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
        // Ordine "più recente prima", come l'API reale.
        let data = [...sessions.values()].reverse().filter((s) => {
          if (email && s.customer_email !== email) return false;
          if (status && s.status !== status) return false;
          return true;
        });
        if (params.starting_after) {
          const idx = data.findIndex((s) => s.id === params.starting_after);
          data = idx >= 0 ? data.slice(idx + 1) : [];
        }
        return { object: 'list', data: data.slice(0, limit), has_more: data.length > limit };
      },
      async create(params, opts) {
        if (opts && opts.idempotencyKey) {
          const cached = idempotency.get(opts.idempotencyKey);
          if (cached) {
            if (canonical(cached.params) !== canonical(params)) throw idempotencyError();
            return cached.session;
          }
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
          amount_total: 990,
          currency: 'eur',
          customer_email: params.customer_email ?? null,
          metadata: params.metadata || {},
          payment_status: 'unpaid',
          payment_intent: null,
          customer: null,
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

globalThis.__STRIPE_MOCK__ = { prisma, stripe, auth };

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
  sessionSeq = 0;
  counters.ticketUpsert = 0;
  counters.stripeEventCreate = 0;
  counters.pricesRetrieve = 0;
  counters.sessionCreate = 0;
  counters.sessionList = 0;
  hooks.delayMs = 0;
  hooks.sessionCreateDelayMs = 0;
  hooks.pricesRetrieve = null;
  hooks.failStripeEventCreateOnce = false;
  hooks.failTicketUpsertOnce = false;
  hooks.ticketConflictOnce = false;
  currentUserEmail = 'mario@example.com';
  process.env.STRIPE_PRICE_AV_LIVE_EVENT = 'price_live_event_test';
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL_URL;
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;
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

function seedTicket(o) {
  store.liveEventTicket.push({
    id: uniq(),
    createdAt: new Date(),
    userEmail: 'mario@example.com',
    eventId: 'evt_1',
    checkoutSessionId: 'cs_seed',
    paymentIntentId: null,
    customerId: null,
    amountTotal: 990,
    currency: 'EUR',
    status: 'pending',
    refundedAmount: 0,
    refundedAt: null,
    consentTermsVersion: null,
    consentAcceptedAt: null,
    ...o,
  });
}

const putSession = (s) => sessions.set(s.id, s);

function checkoutRequest(payload, headers = {}) {
  return new Request('https://app.local/api/stripe/events/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({
      consentTermsVersion: 'v1',
      consentAcceptedAt: new Date().toISOString(),
      ...payload,
    }),
  });
}

function webhookRequest(event) {
  return new Request('https://app.local/api/stripe/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=test' },
    body: JSON.stringify(event),
  });
}

function paidLiveEvent(email = 'mario@example.com') {
  const id = 'cs_' + uniq();
  const session = {
    id,
    object: 'checkout.session',
    mode: 'payment',
    payment_status: 'paid',
    metadata: { live_event_id: 'evt_1', user_email: email },
    customer_email: email,
    customer: 'cus_test',
    payment_intent: 'pi_' + uniq(),
    amount_total: 990,
    currency: 'eur',
  };
  putSession(session);
  return session;
}

// ---------- import dei moduli REALI ----------
const { POST: checkoutPost } = await import('@/app/api/stripe/events/checkout/route');
const { POST: webhookPost } = await import('@/app/api/stripe/webhook/route');
const { syncLiveEventTicket } = await import('@/lib/stripe/live-event-sync');

// ==================================================================
// A. Validazione prezzo Stripe (fail-closed + cache) — Task 4
// ==================================================================
console.log('\n=== A. Validazione prezzo Stripe ===');
{
  reset();
  seedEvent('evt_1');
  process.env.STRIPE_PRICE_AV_LIVE_EVENT = 'price_err';
  hooks.pricesRetrieve = async () => {
    throw new Error('stripe_network_down');
  };
  const r1 = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  check('A1 Stripe non risponde -> 503 (fail-closed)', r1.status === 503, 'status=' + r1.status);
  check('A1 nessun URL pagabile restituito', createdSessions.length === 0);
  await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  check('A2 errore NON memorizzato in cache (Stripe richiamato)', counters.pricesRetrieve === 2, 'calls=' + counters.pricesRetrieve);

  process.env.STRIPE_PRICE_AV_LIVE_EVENT = 'price_bad';
  hooks.pricesRetrieve = async (id) => ({ id, type: 'one_time', unit_amount: 1000, currency: 'eur', active: true, livemode: false });
  const r3 = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  check('A3 prezzo 10,00 € non conforme -> 503', r3.status === 503 && createdSessions.length === 0);

  process.env.STRIPE_PRICE_AV_LIVE_EVENT = 'price_good';
  hooks.pricesRetrieve = null;
  const r4 = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  check('A4 prezzo conforme -> 200 con URL', r4.status === 200 && typeof (await r4.json()).url === 'string');
  const callsAfterFirst = counters.pricesRetrieve;
  const r5 = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  check('A5 cache valida: nessuna nuova verifica Stripe', r5.status === 200 && counters.pricesRetrieve === callsAfterFirst, 'calls=' + counters.pricesRetrieve);
}

// ==================================================================
// B. Checkout concorrenti stesso utente/evento — Task 1 (caso 1)
// ==================================================================
console.log('\n=== B. Due checkout simultanei ===');
{
  reset();
  seedEvent('evt_1');
  hooks.sessionCreateDelayMs = 15;
  const [ra, rb] = await Promise.all([
    checkoutPost(checkoutRequest({ eventId: 'evt_1' })),
    checkoutPost(checkoutRequest({ eventId: 'evt_1' })),
  ]);
  const ba = await ra.json();
  const bb = await rb.json();
  check('B1 entrambe 200', ra.status === 200 && rb.status === 200, `${ra.status}/${rb.status}`);
  check('B1 una sola sessione Stripe creata', createdSessions.length === 1, 'created=' + createdSessions.length);
  check('B1 stessa sessione restituita (riuso lock)', ba.sessionId === bb.sessionId, `${ba.sessionId} == ${bb.sessionId}`);
  check('B1 esattamente un biglietto pending', store.liveEventTicket.length === 1 && store.liveEventTicket[0].status === 'pending');
}

// ==================================================================
// C. Stato reale sessione precedente — Task 1 (caso 4)
// ==================================================================
console.log('\n=== C. Sessione precedente (open/complete/expired) ===');
{
  reset();
  seedEvent('evt_1');
  putSession({ id: 'cs_open', status: 'open', url: 'https://checkout.stripe.test/cs_open', amount_total: 990, currency: 'eur' });
  seedTicket({ checkoutSessionId: 'cs_open', status: 'pending' });
  const r = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  const b = await r.json();
  check('C1 sessione open -> riuso, nessuna nuova sessione', r.status === 200 && b.reused === true && createdSessions.length === 0, 'url=' + b.url);

  reset();
  seedEvent('evt_1');
  putSession({ id: 'cs_complete', status: 'complete', url: null, amount_total: 990, currency: 'eur' });
  seedTicket({ checkoutSessionId: 'cs_complete', status: 'pending' });
  const r2 = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  const b2 = await r2.json();
  check('C2 sessione complete -> 409 processing, nessuna seconda sessione', r2.status === 409 && b2.redirectTo === '/area-membri/biglietti' && createdSessions.length === 0);

  reset();
  seedEvent('evt_1');
  putSession({ id: 'cs_expired', status: 'expired', url: null, amount_total: 990, currency: 'eur' });
  seedTicket({ checkoutSessionId: 'cs_expired', status: 'pending' });
  const r3 = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  const b3 = await r3.json();
  check('C3 sessione expired -> nuova sessione creata', r3.status === 200 && createdSessions.length === 1 && b3.sessionId !== 'cs_expired');
  check('C3 biglietto aggiornato alla nuova sessione', store.liveEventTicket.length === 1 && store.liveEventTicket[0].checkoutSessionId === b3.sessionId);
}

// ==================================================================
// D. Fallimento persistenza checkout — Task 1
// ==================================================================
console.log('\n=== D. Persistenza checkout fallita ===');
{
  reset();
  seedEvent('evt_1');
  hooks.failTicketUpsertOnce = true;
  const r = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  check('D1 persistenza fallita -> 500 (nessun URL pagabile)', r.status === 500, 'status=' + r.status);
  check('D1 nessun biglietto pendente persistito', store.liveEventTicket.length === 0, 'rows=' + store.liveEventTicket.length);
}

// ==================================================================
// E. Webhook: idempotenza e concorrenza — Task 2 (caso 2)
// ==================================================================
console.log('\n=== E. Webhook idempotenza/concorrenza ===');
{
  reset();
  seedEvent('evt_1');
  const session = paidLiveEvent();
  const event = { id: 'evt_stripe_dup', type: 'checkout.session.completed', data: { object: session } };
  const r1 = await webhookPost(webhookRequest(event));
  const b1 = await r1.json();
  const r2 = await webhookPost(webhookRequest(event));
  const b2 = await r2.json();
  check('E1 primo webhook elaborato', r1.status === 200 && b1.received === true && b1.eventId === 'evt_stripe_dup');
  check('E1 secondo webhook duplicato', r2.status === 200 && b2.duplicate === true);
  check('E1 una sola riga StripeEvent', store.stripeEvent.length === 1, 'rows=' + store.stripeEvent.length);
  check('E1 un solo biglietto succeeded', store.liveEventTicket.length === 1 && store.liveEventTicket[0].status === 'succeeded');
  check('E1 handler eseguito una sola volta (no effetti duplicati)', counters.ticketUpsert === 1, 'upserts=' + counters.ticketUpsert);
}
{
  reset();
  seedEvent('evt_1');
  const session = paidLiveEvent();
  const event = { id: 'evt_stripe_sim', type: 'checkout.session.completed', data: { object: session } };
  hooks.delayMs = 15;
  const [r1, r2] = await Promise.all([webhookPost(webhookRequest(event)), webhookPost(webhookRequest(event))]);
  const b1 = await r1.json();
  const b2 = await r2.json();
  const duplicates = [b1, b2].filter((b) => b.duplicate === true).length;
  const processed = [b1, b2].filter((b) => b.received === true && b.duplicate !== true).length;
  check('E2 webhook simultanei: uno elaborato, uno duplicato', processed === 1 && duplicates === 1, `proc=${processed} dup=${duplicates}`);
  check('E2 una sola riga StripeEvent', store.stripeEvent.length === 1);
  check('E2 handler eseguito una sola volta', counters.ticketUpsert === 1, 'upserts=' + counters.ticketUpsert);
}

// ==================================================================
// F. Webhook: retry dopo fallimento — Task 2 (caso 3)
// ==================================================================
console.log('\n=== F. Retry dopo fallimento ===');
{
  reset();
  seedEvent('evt_1');
  const session = paidLiveEvent();
  const event = { id: 'evt_stripe_retry', type: 'checkout.session.completed', data: { object: session } };
  hooks.failStripeEventCreateOnce = true;
  const r1 = await webhookPost(webhookRequest(event));
  check('F1 registrazione stato fallita -> 500 (non silenziosa)', r1.status === 500);
  check('F1 nessuna riga StripeEvent (ritentabile)', store.stripeEvent.length === 0);
  const r2 = await webhookPost(webhookRequest(event));
  const b2 = await r2.json();
  check('F1 retry Stripe -> 200 elaborato', r2.status === 200 && b2.received === true);
  check('F1 ora una sola riga StripeEvent', store.stripeEvent.length === 1);
  check('F1 un solo biglietto succeeded (nessun duplicato)', store.liveEventTicket.length === 1 && store.liveEventTicket[0].status === 'succeeded');
}
{
  reset();
  seedEvent('evt_1');
  const session = paidLiveEvent();
  const event = { id: 'evt_stripe_retry2', type: 'checkout.session.completed', data: { object: session } };
  hooks.failTicketUpsertOnce = true;
  const r1 = await webhookPost(webhookRequest(event));
  check('F2 fallimento handler -> 500', r1.status === 500);
  check('F2 nessuna registrazione + nessun biglietto', store.stripeEvent.length === 0 && store.liveEventTicket.length === 0);
  const r2 = await webhookPost(webhookRequest(event));
  check('F2 retry -> 200 con biglietto succeeded', r2.status === 200 && store.liveEventTicket.length === 1 && store.liveEventTicket[0].status === 'succeeded');
}

// ==================================================================
// G. Guardie sync biglietti — Task 3 (casi 3/5)
// ==================================================================
console.log('\n=== G. Guardie sincronizzazione biglietti ===');
{
  reset();
  seedEvent('evt_1');
  const session = paidLiveEvent();
  await webhookPost(webhookRequest({ id: 'evt_g1_paid', type: 'checkout.session.completed', data: { object: session } }));
  const failedEvent = {
    id: 'evt_g1_failed',
    type: 'checkout.session.async_payment_failed',
    data: { object: { ...session, payment_status: 'unpaid' } },
  };
  await webhookPost(webhookRequest(failedEvent));
  check('G1 biglietto confermato non declassato da evento fuori ordine', store.liveEventTicket[0].status === 'succeeded');
}
{
  reset();
  seedEvent('evt_1');
  seedTicket({ checkoutSessionId: 'cs_new', status: 'pending' });
  const stale = {
    id: 'cs_old',
    object: 'checkout.session',
    mode: 'payment',
    payment_status: 'unpaid',
    metadata: { live_event_id: 'evt_1', user_email: 'mario@example.com' },
    customer_email: 'mario@example.com',
    amount_total: 990,
    currency: 'eur',
  };
  await webhookPost(webhookRequest({ id: 'evt_g2', type: 'checkout.session.completed', data: { object: stale } }));
  check('G2 notifica di sessione superata non sovrascrive quella corrente', store.liveEventTicket.length === 1 && store.liveEventTicket[0].checkoutSessionId === 'cs_new');
}
{
  reset();
  seedEvent('evt_1');
  hooks.ticketConflictOnce = true; // simula P2002: nel frattempo un succeeded è stato inserito
  let threw = false;
  try {
    await syncLiveEventTicket({
      eventId: 'evt_1',
      userEmail: 'mario@example.com',
      checkoutSessionId: 'cs_conflict',
      amountTotal: 990,
      currency: 'EUR',
      status: 'pending',
    });
  } catch {
    threw = true;
  }
  check('G3 P2002 con stato succeeded concorrente non propaga errore', threw === false);
  check('G3 biglietto consolidato succeeded conservato', store.liveEventTicket.length === 1 && store.liveEventTicket[0].status === 'succeeded');
}

// ==================================================================
// H. Rimborsi e riacquisto — Task 3 (caso 5)
// ==================================================================
console.log('\n=== H. Rimborsi e riacquisto ===');
{
  reset();
  seedEvent('evt_1');
  seedTicket({ status: 'succeeded', paymentIntentId: 'pi_refund_full', amountTotal: 990, checkoutSessionId: 'cs_refund_full' });
  await webhookPost(
    webhookRequest({
      id: 'evt_h1',
      type: 'charge.refunded',
      data: { object: { id: 'ch_1', object: 'charge', payment_intent: 'pi_refund_full', amount: 990, amount_refunded: 990 } },
    }),
  );
  check('H1 rimborso totale -> biglietto refunded', store.liveEventTicket[0].status === 'refunded');
  const r = await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  const b = await r.json();
  check('H3 riacquisto dopo rimborso -> nuova sessione', r.status === 200 && createdSessions.length === 1 && b.sessionId !== 'cs_refund_full');
  check('H3 biglietto torna pending sulla nuova sessione', store.liveEventTicket.length === 1 && store.liveEventTicket[0].status === 'pending');

  reset();
  seedEvent('evt_1');
  seedTicket({ status: 'succeeded', paymentIntentId: 'pi_refund_part', amountTotal: 990, checkoutSessionId: 'cs_refund_part' });
  await webhookPost(
    webhookRequest({
      id: 'evt_h2',
      type: 'charge.refunded',
      data: { object: { id: 'ch_2', object: 'charge', payment_intent: 'pi_refund_part', amount: 990, amount_refunded: 400 } },
    }),
  );
  check('H2 rimborso parziale -> resta succeeded con importo rimborsato',
    store.liveEventTicket[0].status === 'succeeded' && store.liveEventTicket[0].refundedAmount === 400,
    `status=${store.liveEventTicket[0].status} refunded=${store.liveEventTicket[0].refundedAmount}`);
}

// ==================================================================
// I. Routing webhook prodotti esistenti — caso 6
// ==================================================================
console.log('\n=== I. Routing webhook prodotti ===');
{
  reset();
  const productSession = {
    id: 'cs_prod_1',
    object: 'checkout.session',
    mode: 'payment',
    payment_status: 'paid',
    metadata: { product_slug: 'foundations', user_email: 'cliente@example.com' },
    customer_email: 'cliente@example.com',
    customer: 'cus_p1',
    payment_intent: 'pi_prod_1',
    invoice: null,
    amount_total: 29700,
    currency: 'eur',
  };
  const r = await webhookPost(webhookRequest({ id: 'evt_prod_1', type: 'checkout.session.completed', data: { object: productSession } }));
  check('I1 routing prodotto invariato: aggiornato Purchase', r.status === 200 && store.purchase.length === 1 && store.purchase[0].productSlug === 'foundations' && store.purchase[0].status === 'succeeded');
  check('I1 nessun biglietto evento creato', store.liveEventTicket.length === 0);
  await webhookPost(
    webhookRequest({
      id: 'evt_prod_refund',
      type: 'charge.refunded',
      data: { object: { id: 'ch_p1', object: 'charge', payment_intent: 'pi_prod_1', amount: 29700, amount_refunded: 29700 } },
    }),
  );
  check('I2 rimborso prodotto -> Purchase refunded', store.purchase[0].status === 'refunded');
}

// ==================================================================
// J. Redirect Preview/Production — Task 4 (caso 7)
// ==================================================================
console.log('\n=== J. Redirect Preview/Production ===');
{
  reset();
  process.env.STRIPE_PRICE_AV_LIVE_EVENT = 'price_live_event_test';
  seedEvent('evt_1');
  seedEvent('evt_2');
  seedEvent('evt_3');
  seedEvent('evt_4');

  process.env.VERCEL_ENV = 'production';
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'avinvestresearch.com';
  await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  const prodUrl = createdSessions.at(-1).params.success_url;
  check('J1 Production -> dominio ufficiale', prodUrl.startsWith('https://avinvestresearch.com/area-membri/biglietti'), prodUrl);

  reset();
  seedEvent('evt_1');
  process.env.VERCEL_ENV = 'preview';
  process.env.VERCEL_URL = 'feat-x-abc.vercel.app';
  await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  const prevUrl = createdSessions.at(-1).params.success_url;
  check('J2 Preview -> stesso deployment', prevUrl.startsWith('https://feat-x-abc.vercel.app/area-membri/biglietti'), prevUrl);

  reset();
  seedEvent('evt_1');
  process.env.VERCEL_ENV = 'production';
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'avinvestresearch.com';
  await checkoutPost(checkoutRequest({ eventId: 'evt_1' }, { 'x-forwarded-host': 'evil.example.com' }));
  const spoofUrl = createdSessions.at(-1).params.success_url;
  check('J3 Host spoofato ignorato (nessun open redirect)', spoofUrl.startsWith('https://avinvestresearch.com/'), spoofUrl);

  reset();
  seedEvent('evt_1');
  process.env.VERCEL_ENV = 'production';
  await checkoutPost(checkoutRequest({ eventId: 'evt_1' }));
  const fallbackUrl = createdSessions.at(-1).params.success_url;
  check('J4 Production senza URL progetto -> fallback dominio ufficiale', fallbackUrl.startsWith('https://avinvestresearch.com/'), fallbackUrl);
}

// ---------- riepilogo ----------
console.log(`\n----- RISULTATO: ${passes.length} PASS, ${failures.length} FAIL -----`);
if (failures.length) {
  for (const f of failures) console.log('  FAIL:', f);
  process.exitCode = 1;
}
