/**
 * Configurazione del consenso cookie (proprietaria, senza CMP esterne).
 *
 * Questo modulo contiene solo costanti e tipi puri: è importato sia dai
 * componenti client (banner, contesto consenso) sia dai moduli server (firma e
 * verifica del consenso verificabile lato server).
 */

/** Versione delle finalità/categorie del consenso. Da incrementare a ogni modifica sostanziale. */
export const cookieConsentVersion = 1;

/** Validità del consenso: 12 mesi dalla scelta (allineata a Cookie/Privacy Policy). */
export const cookieConsentValidityDays = 365;
export const cookieConsentValidityMs = cookieConsentValidityDays * 24 * 60 * 60 * 1000;

/**
 * Categorie di consenso.
 * - `necessari`: sempre attivi (tecnici), nessun consenso richiesto.
 * - `preferenze`, `analitici`, `esterni`, `marketing`: facoltativi, richiedono consenso specifico.
 */
export type CookieCategory = 'necessari' | 'preferenze' | 'analitici' | 'esterni' | 'marketing';

export interface CookieTableEntry {
  name: string;
  category: CookieCategory;
  provider: string;
  purpose: string;
  storage: 'http_only' | 'localStorage' | 'sessionStorage' | 'first_party';
  expiry: string;
  type: 'cookie' | 'localStorage';
}

/** Chiave dello storage locale dove è memorizzata la scelta dell'utente (client). */
export const AV_CONSENT_STORAGE_KEY = 'av-consent';

/**
 * Cookie tecnico first-party (HttpOnly, firmato lato server) che rende
 * verificabile LATO SERVER la presenza di un consenso marketing valido.
 * Contiene un record minimale {versione, timestamp, marketing} con la stessa
 * validità del consenso. Viene impostato solo dopo il consenso marketing ed
 * eliminato alla revoca: nessuna costante diversa dallo storage locale.
 */
export const AV_CONSENT_COOKIE_KEY = 'av-consent-state';

/**
 * Censimento degli strumenti effettivamente utilizzati. Non inventare voci:
 * aggiornare qui e nella Cookie Policy quando cambia l'implementazione.
 */
export const cookieTable: CookieTableEntry[] = [
  {
    name: 'av-consent',
    category: 'necessari',
    provider: 'avinvestresearch.com (primo partito)',
    purpose:
      'Memorizza in locale la scelta dell\'utente su ciascuna categoria, la versione delle finalità e il timestamp della scelta. Serve a non ripresentare il banner e a rispettare le preferenze. Validità 12 mesi. Senza una scelta valida restano attivi solo i cookie necessari.',
    storage: 'localStorage',
    expiry: '12 mesi',
    type: 'localStorage',
  },
  {
    name: AV_CONSENT_COOKIE_KEY,
    category: 'necessari',
    provider: 'avinvestresearch.com (primo partito)',
    purpose:
      'Strumento tecnico (cookie HttpOnly, firmato, non leggibile da script) che registra la presenza di un consenso marketing valido per consentire la verifica anche lato server. Impostato ed eliminato automaticamente insieme alla scelta, con la stessa validità e versione del consenso.',
    storage: 'http_only',
    expiry: '12 mesi',
    type: 'cookie',
  },
  {
    name: 'av-partner-ref',
    category: 'marketing',
    provider: 'avinvestresearch.com (primo partito)',
    purpose:
      'Impostato SOLO con consenso marketing valido, memorizza il codice di referral Partner ricevuto tramite il parametro ?ref= per attribuire correttamente una futura adesione/vendita. Cookie firmato, HttpOnly, non leggibile da script. Eliminato alla revoca del consenso. Nessun servizio esterno.',
    storage: 'http_only',
    expiry: '30 giorni',
    type: 'cookie',
  },
  {
    name: 'authjs.session-token (*)',
    category: 'necessari',
    provider: 'avinvestresearch.com (primo partito, tramite Auth.js/NextAuth)',
    purpose:
      'Cookie di sessione autenticata (area membri). Contiene il token di sessione firmato necessario a riconoscere l\'utente autenticato. HttpOnly, SameSite=Lax.',
    storage: 'http_only',
    expiry: '30 giorni',
    type: 'cookie',
  },
  {
    name: 'authjs.callback-url (*)',
    category: 'necessari',
    provider: 'avinvestresearch.com (primo partito, tramite Auth.js/NextAuth)',
    purpose:
      'Memorizza l\'URL di destinazione a cui tornare dopo l\'accesso, per completare correttamente il flusso di login. Cookie di sessione, HttpOnly, SameSite=Lax.',
    storage: 'http_only',
    expiry: 'sessione',
    type: 'cookie',
  },
  {
    name: 'authjs.csrf-token (*)',
    category: 'necessari',
    provider: 'avinvestresearch.com (primo partito, tramite Auth.js/NextAuth)',
    purpose:
      'Token anti-CSRF del flusso di autenticazione, necessario alla sicurezza delle richieste di login/logout. Cookie di sessione, HttpOnly, SameSite=Lax.',
    storage: 'http_only',
    expiry: 'sessione',
    type: 'cookie',
  },
  {
    name: 'authjs.pkce.code_verifier (*)',
    category: 'necessari',
    provider: 'avinvestresearch.com (primo partito, tramite Auth.js/NextAuth)',
    purpose:
      'Verificatore PKCE usato durante il flusso OAuth con Google accesso, per proteggere lo scambio del codice di autorizzazione. HttpOnly, SameSite=Lax.',
    storage: 'http_only',
    expiry: '15 minuti',
    type: 'cookie',
  },
  {
    name: 'authjs.state (*)',
    category: 'necessari',
    provider: 'avinvestresearch.com (primo partito, tramite Auth.js/NextAuth)',
    purpose:
      'Valore di stato anti-CSRF del flusso OAuth con Google, verificato al ritorno dal provider per validare la richiesta di autenticazione. HttpOnly, SameSite=Lax.',
    storage: 'http_only',
    expiry: '15 minuti',
    type: 'cookie',
  },
];

export const cookieCategories: Array<{
  id: CookieCategory;
  label: string;
  description: string;
  alwaysActive?: boolean;
}> = [
  {
    id: 'necessari',
    label: 'Necessari',
    description:
      'Attivi sempre. Servono al corretto funzionamento e alla sicurezza del sito (memorizzazione delle preferenze cookie, sessione di autenticazione dell\'area membri, protezione anti-CSRF). Non possono essere disattivati.',
    alwaysActive: true,
  },
  {
    id: 'preferenze',
    label: 'Preferenze',
    description:
      'Permettono di ricordare preferenze di visualizzazione o scelte compiute durante la navigazione. Non sono utilizzate per analisi o finalità di marketing.',
  },
  {
    id: 'analitici',
    label: 'Analitici',
    description:
      'Aiutano a capire in forma aggregata come vengono usate le pagine del sito, per migliorare contenuti e performance. Al momento non sono installati strumenti analitici: la categoria è predisposta e non viene attivata senza il consenso specifico.',
  },
  {
    id: 'esterni',
    label: 'Contenuti esterni',
    description:
      'Permettono di caricare e riprodurre contenuti ospitati su servizi di terze parti, in particolare video di YouTube (Google). Se non autorizzati, i player non vengono caricati e nessuna richiesta viene inviata a YouTube: viene mostrata solo un\'anteprima locale. Puoi autorizzare la riproduzione del singolo video anche senza accettare le categorie analitiche o marketing.',
  },
  {
    id: 'marketing',
    label: 'Marketing',
    description:
      'Possono essere usati per campagne promozionali e remarketing, e consentono l\'attivazione del referral automatico del Programma Partner (cookie av-partner-ref). Al momento non sono installati strumenti pubblicitari di terze parti: la categoria è predisposta e non viene attivata senza il consenso specifico.',
  },
];
