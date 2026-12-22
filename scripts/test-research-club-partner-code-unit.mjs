// ------------------------------------------------------------------
// TEST UNITARI — classificazione Research Club + formato codice Partner
// Nessun database, nessuna rete: solo dati sintetici.
//
// Esecuzione:
//   node --import ./scripts/lib/register-ts-alias.mjs scripts/test-research-club-partner-code-unit.mjs
// ------------------------------------------------------------------
import { researchClubEntitlementFromSubscription } from '@/lib/entitlements';
import {
  PARTNER_CODE_PREFIX,
  extractPartnerCodeBody,
  toFullPartnerCode,
  normalizePartnerCode,
  isPartnerCodeValid,
} from '@/lib/partner/code-input';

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

/** Costruisce una riga Subscription sintetica con i soli campi usati. */
function sub(overrides = {}) {
  return {
    id: 'sub_synthetic_1',
    userEmail: 'membro.sintetico@example.com',
    product: 'AV_RESEARCH_CLUB',
    status: 'ACTIVE',
    cancelAtPeriodEnd: false,
    paymentProblem: false,
    currentPeriodEnd: null,
    stripeCustomerId: 'cus_synthetic_1',
    stripeSubscriptionId: 'sub_stripe_synthetic_1',
    ...overrides,
  };
}

const FUTURE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
const PAST = new Date(Date.now() - 24 * 60 * 60 * 1000);

function run() {
  console.log('\n=== A. Research Club — disdetta programmata ===');
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'ACTIVE', cancelAtPeriodEnd: true, currentPeriodEnd: FUTURE }),
    );
    check('disdetta con periodo ancora valido -> cancel_at_period_end', r.status === 'cancel_at_period_end');
    check('disdetta con periodo ancora valido -> accesso consentito', r.accessGranted === true);
  }
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'ACTIVE', cancelAtPeriodEnd: true, currentPeriodEnd: PAST }),
    );
    check('disdetta con periodo terminato -> ended', r.status === 'ended');
    check('disdetta con periodo terminato -> accesso negato', r.accessGranted === false);
  }
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'ACTIVE', cancelAtPeriodEnd: true, currentPeriodEnd: null }),
    );
    check('disdetta senza scadenza certa -> cancel_at_period_end', r.status === 'cancel_at_period_end');
    check('disdetta senza scadenza certa -> accesso NON concesso', r.accessGranted === false);
    check('disdetta senza scadenza certa -> nessuna data inesistente mostrata', r.nextDate === null);
  }

  console.log('\n=== B. Research Club — confine temporale della scadenza ===');
  {
    const justAfter = new Date(Date.now() - 1);
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'ACTIVE', cancelAtPeriodEnd: true, currentPeriodEnd: justAfter }),
    );
    check('scadenza appena superata -> ended', r.status === 'ended' && r.accessGranted === false);
  }
  {
    const justBefore = new Date(Date.now() + 60 * 1000);
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'ACTIVE', cancelAtPeriodEnd: true, currentPeriodEnd: justBefore }),
    );
    check('scadenza imminente ma non superata -> cancel_at_period_end', r.status === 'cancel_at_period_end');
  }

  console.log('\n=== C. Research Club — stati esistenti invariati ===');
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'ACTIVE', cancelAtPeriodEnd: false, currentPeriodEnd: FUTURE }),
    );
    check('ACTIVE senza disdetta -> active', r.status === 'active' && r.accessGranted === true);
  }
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'ENDED', cancelAtPeriodEnd: true, currentPeriodEnd: PAST }),
    );
    check('ENDED -> ended', r.status === 'ended' && r.accessGranted === false);
  }
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'CANCELED', cancelAtPeriodEnd: false, currentPeriodEnd: FUTURE }),
    );
    check('CANCELED con periodo valido -> cancel_at_period_end', r.status === 'cancel_at_period_end' && r.accessGranted === true);
  }
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'CANCELED', cancelAtPeriodEnd: false, currentPeriodEnd: PAST }),
    );
    check('CANCELED con periodo terminato -> ended', r.status === 'ended' && r.accessGranted === false);
  }
  {
    const r = researchClubEntitlementFromSubscription(
      sub({ status: 'PAST_DUE', cancelAtPeriodEnd: false, paymentProblem: true, currentPeriodEnd: FUTURE }),
    );
    check('PAST_DUE -> payment_problem', r.status === 'payment_problem');
  }
  {
    const r = researchClubEntitlementFromSubscription(null);
    check('nessun abbonamento -> none', r.status === 'none' && r.accessGranted === false);
  }

  console.log('\n=== D. Codice Partner — vuoto / parziale / valido ===');
  check('vuoto -> body vuoto', extractPartnerCodeBody('') === '');
  check('vuoto -> nessun codice volontario (no AVP- da solo)', toFullPartnerCode('') === '');
  check('vuoto -> formalmente non valido', isPartnerCodeValid('') === false);
  check('prefisso da solo (AVP-) -> body vuoto', extractPartnerCodeBody('AVP-') === '');
  check('prefisso nudo (AVP) -> preservato (parte degli 8 caratteri)', extractPartnerCodeBody('AVP') === 'AVP');
  check('parziale -> body parziale', extractPartnerCodeBody('AVP-ABC') === 'ABC');
  check('parziale -> codice completo parziale', toFullPartnerCode('ABC') === 'AVP-ABC');
  check('parziale -> formalmente non valido', isPartnerCodeValid('AVP-ABC') === false);
  check('valido -> body completo', extractPartnerCodeBody('AVP-ABCD2345') === 'ABCD2345');
  check('valido -> codice completo', toFullPartnerCode('ABCD2345') === 'AVP-ABCD2345');
  check('valido -> formalmente valido', isPartnerCodeValid('AVP-ABCD2345') === true);
  check('alfabeto esistente (senza I/L/O/0/1) compatibile', isPartnerCodeValid('AVP-23456789') === true);

  console.log('\n=== E. Codice Partner — incolla completo, spazi, maiuscolo ===');
  check('incolla completo -> body senza duplicare prefisso', extractPartnerCodeBody('AVP-ABCD2345') === 'ABCD2345');
  check('incolla completo -> nessun doppio prefisso', toFullPartnerCode(extractPartnerCodeBody('AVP-ABCD2345')) === 'AVP-ABCD2345');
  check('incolla minuscolo -> maiuscolo', extractPartnerCodeBody('avp-abcd2345') === 'ABCD2345');
  check('incolla con spazi interni -> normalizzato', extractPartnerCodeBody('AVP ABCD 2345') === 'ABCD2345');
  check('incolla con prefisso senza trattino -> gestito', extractPartnerCodeBody('AVPABCD2345') === 'ABCD2345');
  check('testo eccedente -> troncato a 8', extractPartnerCodeBody('AVP-ABCD234567') === 'ABCD2345');
  check('body eccedente -> troncato a 8', extractPartnerCodeBody('ABCD234567') === 'ABCD2345');
  check('caratteri non alfanumerici -> rimossi', extractPartnerCodeBody('AB-CD.23!45') === 'ABCD2345');
  check('normalizePartnerCode -> maiuscolo senza spazi', normalizePartnerCode(' avp-abcd2345 ') === 'AVP-ABCD2345');

  console.log('\n=== E2. Codice Partner — suffisso valido che inizia con AVP ===');
  check('suffisso AVP23456 digitato -> preservato (AVP fa parte degli 8)', extractPartnerCodeBody('AVP23456') === 'AVP23456');
  check('suffisso AVP23456 -> codice completo', toFullPartnerCode('AVP23456') === 'AVP-AVP23456');
  check('codice completo AVP-AVP23456 -> formalmente valido', isPartnerCodeValid('AVP-AVP23456') === true);
  check('suffisso AVPABCDE -> preservato', extractPartnerCodeBody('AVPABCDE') === 'AVPABCDE');
  check('incolla codice completo con suffisso AVP -> prefisso singolo', extractPartnerCodeBody('AVP-AVP23456') === 'AVP23456');
  check('copia-incolla suffisso AVP -> nessuna perdita', toFullPartnerCode(extractPartnerCodeBody('AVP23456')) === 'AVP-AVP23456');
  check('AVPABCD2345 (11 char) -> prefisso completo rimosso', extractPartnerCodeBody('AVPABCD2345') === 'ABCD2345');

  console.log('\n=== F. Codice Partner — cancellazione / reset ===');
  // La cancellazione produce una stringa vuota: nessun codice inviato.
  const afterDelete = extractPartnerCodeBody('');
  check('cancellazione totale -> body vuoto', afterDelete === '');
  check('cancellazione totale -> reset a stringa vuota', (afterDelete ? toFullPartnerCode(afterDelete) : '') === '');
  check('svuotamento parziale resta invalido finché incompleto', isPartnerCodeValid(toFullPartnerCode('ABCD')) === false);

  console.log('\n=== G. Codice Partner — prefisso fisso e formato errato ===');
  check('prefisso canonico esposto', PARTNER_CODE_PREFIX === 'AVP-');
  check('prefisso errato -> non valido', isPartnerCodeValid('ABP-ABCD2345') === false);
  check('7 caratteri -> non valido', isPartnerCodeValid('AVP-ABCD234') === false);
  check('9 caratteri -> non valido', isPartnerCodeValid('AVP-ABCD23456') === false);
  check('mancante prefisso -> non valido', isPartnerCodeValid('ABCD2345') === false);
}

try {
  run();
} catch (err) {
  console.error('\n[ERROR] Esecuzione interrotta:', err);
  failures.push('EXCEPTION: ' + (err && err.message ? err.message : String(err)));
}

console.log('\n============================================================');
console.log(`TOTALE: ${passes.length + failures.length} | PASS: ${passes.length} | FAIL: ${failures.length}`);
if (failures.length > 0) {
  console.log('\nFalliti:');
  for (const f of failures) console.log('  -', f);
  process.exitCode = 1;
}
