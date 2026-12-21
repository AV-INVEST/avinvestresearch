// ------------------------------------------------------------------
// TEST UNITARI — motore economico del Programma Partner (FASE 3)
// Nessun database, nessuna rete: solo funzioni pure e dati sintetici.
//
// Esecuzione:
//   node --import ./scripts/lib/register-ts-alias.mjs scripts/test-partner-economics-unit.mjs
// ------------------------------------------------------------------
import {
  PARTNER_COMMISSION_RATE_BPS,
  applyRateBps,
  commissionForBaseCents,
  commissionableBaseCents,
  netPointsFromVolumeCents,
  buildSaleId,
  accrualKey,
  reversalKey,
  payoutEntryKey,
  isSelfPurchase,
  isEligibleOneTimeProduct,
  isEligibleSubscriptionProduct,
} from '@/lib/partner/economics';
import {
  PARTNER_COMMISSION_PERCENT,
  PARTNER_PAYOUT_THRESHOLD_CENTS,
  partnerPointsFromVolumeCents,
} from '@/lib/partner/program-shared';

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

function eq(name, actual, expected) {
  check(name, actual === expected, `(atteso ${expected}, ottenuto ${actual})`);
}

function run() {
  console.log('\n=== A. Parametri commerciali ===');
  {
    eq('commissione 10%', PARTNER_COMMISSION_PERCENT, 10);
    eq('aliquota 1000 bps', PARTNER_COMMISSION_RATE_BPS, 1000);
    eq('soglia payout 10000 cent (100 €)', PARTNER_PAYOUT_THRESHOLD_CENTS, 10000);
  }

  console.log('\n=== B. Arrotondamento deterministico half-up (interi) ===');
  {
    eq('12500 * 1000 bps -> 1250', applyRateBps(12500, 1000), 1250);
    eq('commissionForBaseCents(12500) -> 1250', commissionForBaseCents(12500), 1250);
    eq('commissionForBaseCents(1000) -> 100', commissionForBaseCents(1000), 100);
    // 105 cent * 1000 bps = 10,5 -> half-up -> 11
    eq('105 * 1000 bps -> 11 (half-up)', applyRateBps(105, 1000), 11);
    // 104 cent * 1000 bps = 10,4 -> 10
    eq('104 * 1000 bps -> 10', applyRateBps(104, 1000), 10);
    eq('base 0 -> 0', applyRateBps(0, 1000), 0);
    eq('base negativa -> 0', applyRateBps(-500, 1000), 0);
    eq('bps 0 -> 0', applyRateBps(12500, 0), 0);
    eq('input non intero -> 0', applyRateBps(12.5, 1000), 0);
  }

  console.log('\n=== C. Base commissionabile (nessuna doppia sottrazione) ===');
  {
    eq('base = importo pagato', commissionableBaseCents(12500), 12500);
    eq('base 0 -> 0', commissionableBaseCents(0), 0);
    eq('base negativa -> 0', commissionableBaseCents(-1), 0);
    eq('base non intera -> 0', commissionableBaseCents(99.9), 0);
  }

  console.log('\n=== D. Punti informativi (1 punto / 10 €) ===');
  {
    eq('12500 cent -> 12 punti', netPointsFromVolumeCents(12500), 12);
    eq('1000 cent -> 1 punto', partnerPointsFromVolumeCents(1000), 1);
    eq('999 cent -> 0 punti', partnerPointsFromVolumeCents(999), 0);
    eq('0 -> 0 punti', partnerPointsFromVolumeCents(0), 0);
    eq('negativo -> 0 punti', partnerPointsFromVolumeCents(-1000), 0);
  }

  console.log('\n=== E. Namespace identificativi vendita (no ambiguità) ===');
  {
    eq('purchase prefix', buildSaleId('PURCHASE', 'abc'), 'purchase:abc');
    eq('live-event prefix', buildSaleId('LIVE_EVENT_TICKET', 'evt'), 'live-event:evt');
    eq('subscription prefix', buildSaleId('SUBSCRIPTION_FIRST_PAYMENT', 'sub'), 'subscription-first:sub');
    check(
      'id origine diversi restano distinti',
      buildSaleId('PURCHASE', 'x') !== buildSaleId('LIVE_EVENT_TICKET', 'x'),
    );
  }

  console.log('\n=== F. Chiavi di idempotenza ===');
  {
    eq('accrual key', accrualKey('purchase:abc'), 'accrual:purchase:abc');
    eq('reversal key', reversalKey('purchase:abc', 'refund:1'), 'reversal:purchase:abc:refund:1');
    check(
      'chiavi accrual e reversal distinte',
      accrualKey('purchase:abc') !== reversalKey('purchase:abc', 'r1'),
    );
    eq('payout entry key', payoutEntryKey('pay1', 'RESERVE', 'PENDING'), 'reserve:pay1:pending');
    check(
      'rettifiche diverse -> chiavi diverse (idempotenti per rettifica)',
      reversalKey('purchase:abc', 'r1') !== reversalKey('purchase:abc', 'r2'),
    );
  }

  console.log('\n=== G. Allowlist prodotti idonei ===');
  {
    check('market-lens idoneo', isEligibleOneTimeProduct('market-lens'));
    check('foundations idoneo', isEligibleOneTimeProduct('foundations'));
    check('trading-lab idoneo', isEligibleOneTimeProduct('trading-lab'));
    check('amazon NON idoneo', !isEligibleOneTimeProduct('amazon'));
    check('slug sconosciuto NON idoneo', !isEligibleOneTimeProduct('another-course'));
    check('slug null NON idoneo', !isEligibleOneTimeProduct(null));
    check('research-club abbonamento idoneo', isEligibleSubscriptionProduct('research-club'));
    check('abbonamento sconosciuto NON idoneo', !isEligibleSubscriptionProduct('other-sub'));
  }

  console.log('\n=== H. Rilevazione autoacquisti ===');
  {
    check('stessa email -> self', isSelfPurchase('a@ex.com', ['a@ex.com']));
    check('case/space insensitive -> self', isSelfPurchase(' A@Ex.com ', ['a@ex.com']));
    check('email diverse -> non self', !isSelfPurchase('a@ex.com', ['b@ex.com']));
    check('buyer vuoto -> non self', !isSelfPurchase('', ['a@ex.com']));
    check('buyer null -> non self', !isSelfPurchase(null, ['a@ex.com']));
  }
}

run();

console.log(`\nRiepilogo: ${passes.length} test superati, ${failures.length} falliti.`);
if (failures.length > 0) {
  console.log('Falliti:', failures.join(', '));
  process.exit(1);
}
