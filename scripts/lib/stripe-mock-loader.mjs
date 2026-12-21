// Loader ESM per i test isolati Stripe.
//
// Risolve l'alias "@/..." verso "<root>/src/..." (come il loader generale) e
// sostituisce alcuni moduli con versioni "mock" che delegano a
// globalThis.__STRIPE_MOCK__ (impostato dal test prima dell'import). In questo
// modo i test possono importare i moduli REALI delle route/handler senza
// toccare database, rete o variabili ambiente di produzione.
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC_ROOT = path.join(PROJECT_ROOT, 'src');
const EXTENSIONS = ['.ts', '.mts', '.js', '.mjs', '.cjs', '.json'];

const VIRTUAL = new Set([
  '@/lib/db/prisma',
  '@/lib/stripe/client',
  '@/auth',
  'next/server',
  'next/headers',
  'next/cache',
]);

function isFile(c) {
  try {
    return existsSync(c) && statSync(c).isFile();
  } catch {
    return false;
  }
}

function resolveCandidate(basePath) {
  if (isFile(basePath)) return basePath;
  for (const e of EXTENSIONS) {
    const c = basePath + e;
    if (isFile(c)) return c;
  }
  for (const e of EXTENSIONS) {
    const c = path.join(basePath, 'index' + e);
    if (isFile(c)) return c;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (VIRTUAL.has(specifier)) {
    return { url: 'stripe-mock:' + specifier, shortCircuit: true };
  }
  if (specifier.startsWith('@/')) {
    const target = resolveCandidate(path.join(SRC_ROOT, specifier.slice(2)));
    if (target) return { url: pathToFileURL(target).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

const SOURCES = {
  '@/lib/db/prisma': `
    export const prisma = globalThis.__STRIPE_MOCK__.prisma;
    export function isDatabaseConfigured() { return true; }
  `,
  '@/lib/stripe/client': `
    export function getStripeClient() { return globalThis.__STRIPE_MOCK__.stripe; }
    export function getStripeWebhookSecret() { return 'whsec_test'; }
    export function isStripeConfigured() { return true; }
  `,
  '@/auth': `
    export const auth = (...args) => globalThis.__STRIPE_MOCK__.auth(...args);
    export const handlers = {};
    export const signIn = async () => {};
    export const signOut = async () => {};
  `,
  'next/server': `
    export class NextResponse extends Response {
      static json(body, init) { return Response.json(body, init); }
    }
  `,
  'next/headers': `
    export async function cookies() {
      const store = globalThis.__STRIPE_MOCK__ && globalThis.__STRIPE_MOCK__.cookieStore;
      if (!store) return { get: () => undefined, getAll: () => [], has: () => false };
      return store;
    }
    export async function headers() { return new Headers(); }
    export async function draftMode() { return { isEnabled: false, enable() {}, disable() {} }; }
  `,
  'next/cache': `
    export function revalidatePath() {}
    export function revalidateTag() {}
    export function unstable_cache(fn) { return fn; }
    export function unstable_noStore() {}
  `,
};

export async function load(url, context, nextLoad) {
  if (url.startsWith('stripe-mock:')) {
    const key = url.slice('stripe-mock:'.length);
    return { format: 'module', shortCircuit: true, source: SOURCES[key] };
  }
  return nextLoad(url, context);
}
