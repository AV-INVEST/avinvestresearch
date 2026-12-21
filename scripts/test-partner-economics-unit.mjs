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
  isSupportedCurrency,
  netPointsFromVolumeCents,
  buildSaleId,
  accrualKey,
  reversalKey,
  payoutEntryKey,
  isSelfPurchase,
  isEligibleOneTimeProduct,
  isEligibleSubscriptionProduct,
  netValidVolumeCents,
  netReversalBaseCents,
  reconcilePayoutAmountCents,
  isInvoiceEffectivelyPaid,
  payoutReconcileKey,
  PARTNER_LOCK_NAMESPACE,
} from '@/lib/partner/economics';
import {
  PARTNER_COMMISSION_PERCENT,
  PARTNER_PAYOUT_THRESHOLD_CENTS,
  PARTNER_SIGNUP_OPEN_LABEL,
  PARTNER_SUPPORTED_COUNTRIES,
  partnerBeneficiaryName,
  partnerPointsFromVolumeCents,
  safePartnerErrorMessage,
  isPartnerSignupEnabled,
} from '@/lib/partner/program-shared';
import { signReferralValue, verifyReferralValue } from '@/lib/partner/referral-cookie';
import {
  normalizeFiscalCode,
  normalizeIban,
  normalizeVatNumber,
  canonicalFiscalCode,
  isSupportedIbanCountry,
} from '@/lib/partner/validation';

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

  console.log('\n=== I. Base commissionabile netta IVA e valuta EUR (audit FASE 4) ===');
  {
    eq('IVA 22% scorporata', commissionableBaseCents(12200, 2200), 10000);
    eq('IVA 22% su 100,00 € -> base 81,97 €', commissionableBaseCents(10000, 1803), 8197);
    eq('IVA assente -> importo pieno', commissionableBaseCents(12200, 0), 12200);
    eq('IVA > importo -> base 0 (clamp)', commissionableBaseCents(10000, 12000), 0);
    eq('IVA non intera ignorata', commissionableBaseCents(12200, 22.5), 12200);
    eq('IVA negativa ignorata', commissionableBaseCents(12200, -100), 12200);
    check('EUR supportata', isSupportedCurrency('EUR'));
    check('eur (case/spazi) supportata', isSupportedCurrency(' eur '));
    check('USD NON supportata', !isSupportedCurrency('USD'));
    check('valuta null NON supportata', !isSupportedCurrency(null));
  }

  console.log('\n=== J. Referral firmato lato server (audit FASE 4) ===');
  {
    const savedSecret = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = 'unit-test-secret-0123456789abcdef';
    const signed = signReferralValue('ABC123', 1_700_000_000_000);
    check('firma produce valore con separatore', typeof signed === 'string' && signed.includes('.'));
    const back = verifyReferralValue(signed);
    eq('roundtrip code (maiuscolo)', back?.code, 'ABC123');
    eq('roundtrip timestamp', back?.tsMs, 1_700_000_000_000);
    eq('code minuscolo normalizzato', verifyReferralValue(signReferralValue('abc123', 1))?.code, 'ABC123');
    check('payload manomesso rifiutato', verifyReferralValue('x.' + String(signed).split('.')[1]) === null);
    check('firma manomessa rifiutata', verifyReferralValue(String(signed).split('.')[0] + '.AAAA') === null);
    check('valore non firmato (JSON) rifiutato', verifyReferralValue(JSON.stringify({ code: 'ABC', ts: 1 })) === null);
    check('valore vuoto rifiutato', verifyReferralValue('') === null);
    delete process.env.AUTH_SECRET;
    check('senza segreto: firma null (fail-closed)', signReferralValue('ABC', 1) === null);
    check('senza segreto: verifica null (fail-closed)', verifyReferralValue(signed) === null);
    process.env.AUTH_SECRET = savedSecret;
  }

  console.log('\n=== K. Messaggi d\u2019errore senza dettagli tecnici (audit FASE 4) ===');
  {
    eq('messaggio sicuro conservato', safePartnerErrorMessage(new Error('Stato non valido.'), 'fallback'), 'Stato non valido.');
    eq('errore Prisma mascherato', safePartnerErrorMessage(new Error('Prisma unique constraint P2002'), 'fallback'), 'fallback');
    eq('errore SQL mascherato', safePartnerErrorMessage(new Error('column "x" does not exist in SQL'), 'fallback'), 'fallback');
    eq('errore non-Error -> fallback', safePartnerErrorMessage(null, 'fallback'), 'fallback');
  }

  console.log('\n=== L. Codice fiscale e omocodia (audit FASE 4) ===');
  {
    eq('CF valido', normalizeFiscalCode('RSSMRA85T10A562S'), 'RSSMRA85T10A562S');
    // Codici omocodici REALI: il carattere di controllo e calcolato sui
    // caratteri effettivamente presenti nel codice, non sulla forma decodificata.
    eq('CF in omocodia valido (anno+giorno)', normalizeFiscalCode('RSSMRAU5TM0A562A'), 'RSSMRAU5TM0A562A');
    eq('CF in omocodia valido (anno)', normalizeFiscalCode('RSSMRAU5T10A562P'), 'RSSMRAU5T10A562P');
    // Variante con checksum calcolato sulla forma decodificata: NON valida
    // (era erroneamente accettata prima della correzione).
    eq('CF omocodia con checksum decodificato -> null', normalizeFiscalCode('RSSMRAURTMLARSNS'), null);
    eq('CF minuscolo/spazi normalizzato', normalizeFiscalCode(' rssmra85t10a562s '), 'RSSMRA85T10A562S');
    eq('CF carattere di controllo errato -> null', normalizeFiscalCode('RSSMRA85T10A562A'), null);
    eq('CF numerico 11 cifre NON accettato (non \u00e8 un CF)', normalizeFiscalCode('12345678901'), null);
    eq('CF troncato -> null', normalizeFiscalCode('RSSMRA'), null);
    eq('CF assente (stringa vuota) -> null', normalizeFiscalCode(''), null);
    eq('CF assente (null) -> null', normalizeFiscalCode(null), null);

    // Chiave canonica: due codici omocodici distinti restano identita distinte
    // (l'omocodia puo identificare persone differenti).
    eq('chiave canonica CF base', canonicalFiscalCode('RSSMRA85T10A562S'), 'RSSMRA85T10A562S');
    eq('chiave canonica CF omocodia = forma normalizzata', canonicalFiscalCode('RSSMRAU5TM0A562A'), 'RSSMRAU5TM0A562A');
    check(
      'codici omocodici distinti NON collassano alla stessa chiave',
      canonicalFiscalCode('RSSMRAU5TM0A562A') !== canonicalFiscalCode('RSSMRAU5T10A562P'),
    );
    check(
      'codice omocodico NON equivale alla forma base (nessuna fusione d\u2019identita)',
      canonicalFiscalCode('RSSMRAU5TM0A562A') !== canonicalFiscalCode('RSSMRA85T10A562S'),
    );
    eq('chiave canonica CF non valido -> null', canonicalFiscalCode('12345678901'), null);
  }

  console.log('\n=== L2. Partita IVA italiana (audit post-collaudo) ===');
  {
    eq('P.IVA valida (11 cifre, checksum ok)', normalizeVatNumber('00743110157', 'IT'), '00743110157');
    eq('P.IVA con spazi normalizzata', normalizeVatNumber(' 0074 3110 157 ', 'IT'), '00743110157');
    eq('P.IVA checksum errato -> null', normalizeVatNumber('12345678901', 'IT'), null);
    eq('P.IVA troppo corta -> null', normalizeVatNumber('1234567890', 'IT'), null);
    eq('P.IVA assente -> null', normalizeVatNumber('', 'IT'), null);
  }

  console.log('\n=== M. IBAN: Paese, lunghezza nazionale, struttura e MOD-97 (audit post-collaudo) ===');
  {
    eq('IBAN IT valido', normalizeIban('IT60X0542811101000000123456'), 'IT60X0542811101000000123456');
    eq('IBAN con spazi normalizzato', normalizeIban('IT60 X054 2811 1010 0000 0123 456'), 'IT60X0542811101000000123456');
    eq('IBAN IT: esattamente 27 caratteri', normalizeIban('IT60X0542811101000000123456').length, 27);
    eq('IBAN checksum MOD-97 errato -> null', normalizeIban('IT61X0542811101000000123456'), null);
    eq('IBAN lunghezza nazionale errata (25) -> null', normalizeIban('IT60X05428111010000001234'), null);
    eq('IBAN Paese non supportato -> null', normalizeIban('XX60X0542811101000000123456'), null);
    eq('IBAN troppo corto -> null', normalizeIban('IT60X054'), null);
    eq('IBAN DE valido (22 caratteri)', normalizeIban('DE89370400440532013000'), 'DE89370400440532013000');
    eq('IBAN assente -> null', normalizeIban(''), null);
    check('IT \u00e8 un Paese IBAN supportato', isSupportedIbanCountry('IT'));
    check('ZZ non \u00e8 un Paese IBAN supportato', !isSupportedIbanCountry('ZZ'));
  }

  console.log('\n=== N. Gate di apertura fail-closed (audit FASE 4) ===');
  {
    eq('IN_ARRIVO non apre anche con rilascio', isPartnerSignupEnabled('IN_ARRIVO', true), false);
    eq('SOSPESO non apre anche con rilascio', isPartnerSignupEnabled('SOSPESO', true), false);
    eq('ATTIVO senza rilascio resta chiuso', isPartnerSignupEnabled('ATTIVO', false), false);
    eq('ATTIVO con rilascio apre', isPartnerSignupEnabled('ATTIVO', true), true);
  }

  console.log('\n=== O. Regressioni FASE 4: base netta, rettifiche, payout, fattura ===');
  {
    // Punto 1: volume valido e punti SOLO dalla base netta (mai dal lordo).
    eq('volume netto senza rettifiche', netValidVolumeCents(12500, 0), 12500);
    eq('volume netto con rettifica', netValidVolumeCents(12500, 2500), 10000);
    eq('rettifica > base -> volume 0 (mai negativo)', netValidVolumeCents(10000, 12000), 0);
    eq('rettifica = base -> volume 0', netValidVolumeCents(10000, 10000), 0);
    eq('input base negativo -> 0', netValidVolumeCents(-500, 0), 0);
    eq('base non intera troncata', netValidVolumeCents(12500.9, 0), 12500);
    eq('NaN -> 0', netValidVolumeCents(Number.NaN, 0), 0);
    eq('volume netto -> 12 punti', netPointsFromVolumeCents(netValidVolumeCents(12500, 500)), 12);

    // Punto 2: normalizzazione rettifica lordo -> base netta (proporzione).
    eq('rettifica intera (lordo = vendita) -> base piena', netReversalBaseCents(12200, 12200, 10000), 10000);
    eq('lordo oltre la vendita -> base piena (cap)', netReversalBaseCents(99999, 12200, 10000), 10000);
    eq('rimborso parziale 50% -> metà base', netReversalBaseCents(6100, 12200, 10000), 5000);
    eq('rimborso minimo 1 cent -> 1 cent di base', netReversalBaseCents(1, 12200, 10000), 1);
    eq('proporzione half-up intero', netReversalBaseCents(1, 3, 10), 3);
    eq('base 0 -> 0', netReversalBaseCents(6100, 12200, 0), 0);
    eq('lordo 0 -> 0', netReversalBaseCents(0, 12200, 10000), 0);
    eq('lordo negativo -> 0', netReversalBaseCents(-100, 12200, 10000), 0);
    eq('vendita non intera -> fallback min(lordo, base)', netReversalBaseCents(6000, 0, 10000), 6000);
    eq('fallback limitato alla base', netReversalBaseCents(99999, 0, 10000), 10000);

    // Punto 3: riconciliazione importo payout con saldo (debito da rettifiche).
    eq('saldo disponibile intatto -> importo pieno', reconcilePayoutAmountCents(10000, 0), 10000);
    eq('debito parziale -> importo ridotto', reconcilePayoutAmountCents(10000, -3000), 7000);
    eq('debito = riserva -> 0', reconcilePayoutAmountCents(10000, -10000), 0);
    eq('debito oltre riserva -> 0 (clamp)', reconcilePayoutAmountCents(10000, -20000), 0);
    eq('saldo positivo non aumenta l\u2019importo (clamp a riserva)', reconcilePayoutAmountCents(10000, 5000), 10000);
    eq('riserva 0 -> 0', reconcilePayoutAmountCents(0, -3000), 0);
    eq('riserva negativa -> 0', reconcilePayoutAmountCents(-100, 0), 0);
    eq('available non intero -> trattato come 0', reconcilePayoutAmountCents(10000, 1.5), 10000);

    // Punto 3: chiavi di riconciliazione (idempotenza, stati distinti).
    eq('chiave riconciliazione pending', payoutReconcileKey('pay1', 'verify-pending'), 'reconcile:pay1:verify-pending');
    eq('chiave riconciliazione available', payoutReconcileKey('pay1', 'verify-available'), 'reconcile:pay1:verify-available');
    check(
      'stati diversi -> chiavi diverse',
      payoutReconcileKey('pay1', 'verify-pending') !== payoutReconcileKey('pay1', 'verify-available'),
    );

    // Punto 4: namespace lock per-partner condiviso.
    eq('namespace lock partner', PARTNER_LOCK_NAMESPACE, 'partner_ledger');

    // Punto 6: primo pagamento abbonamento solo con fattura effettivamente pagata.
    check('fattura pagata (status paid) con importo', isInvoiceEffectivelyPaid('paid', true, 1000));
    check('fattura paid=true anche senza status', isInvoiceEffectivelyPaid(null, true, 1000));
    check('fattura status!=paid -> non pagata', !isInvoiceEffectivelyPaid('open', false, 1000));
    check('fattura pagata ma importo 0 -> non valida', !isInvoiceEffectivelyPaid('paid', true, 0));
    check('fattura pagata ma importo negativo -> non valida', !isInvoiceEffectivelyPaid('paid', true, -5));
    check('fattura non pagata -> non valida', !isInvoiceEffectivelyPaid(null, false, 1000));
  }

  console.log('\n=== P. Beneficiario, Paesi supportati e stato pubblico (post-collaudo) ===');
  {
    eq('beneficiario derivato dal titolare', partnerBeneficiaryName('Mario', 'Rossi'), 'Mario Rossi');
    eq('beneficiario con solo nome', partnerBeneficiaryName('Mario', ''), 'Mario');
    eq('beneficiario vuoto se identit\u00e0 vuota', partnerBeneficiaryName('', ''), '');
    check(
      'il beneficiario non \u00e8 un terzo diverso dal titolare',
      partnerBeneficiaryName('Mario', 'Rossi') !== partnerBeneficiaryName('Luca', 'Bianchi'),
    );
    eq('unico Paese supportato: Italia', PARTNER_SUPPORTED_COUNTRIES.length, 1);
    eq('codice Paese supportato', PARTNER_SUPPORTED_COUNTRIES[0].code, 'IT');
    eq('etichetta Paese supportato', PARTNER_SUPPORTED_COUNTRIES[0].label, 'Italia');
    eq('etichetta pubblica iscrizioni aperte', PARTNER_SIGNUP_OPEN_LABEL, 'Iscrizioni aperte');
  }
}

run();

console.log(`\nRiepilogo: ${passes.length} test superati, ${failures.length} falliti.`);
if (failures.length > 0) {
  console.log('Falliti:', failures.join(', '));
  process.exit(1);
}
