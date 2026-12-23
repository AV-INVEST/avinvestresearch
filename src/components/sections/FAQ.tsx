'use client';

import { useEffect, useMemo, useState } from 'react';
import Accordion, { type FAQItem } from '@/components/ui/Accordion';

type CategoryKey =
  | 'generali'
  | 'videocorso'
  | 'research-club'
  | 'market-lens'
  | 'trading-starter'
  | 'eventi'
  | 'romanzo'
  | 'partner';

interface Category {
  key: CategoryKey;
  label: string;
}

const categories: Category[] = [
  { key: 'generali', label: 'Generali' },
  { key: 'videocorso', label: 'Videocorsi' },
  { key: 'research-club', label: 'Research Club' },
  { key: 'market-lens', label: 'Market Lens' },
  { key: 'trading-starter', label: 'Trading Starter' },
  { key: 'eventi', label: 'Eventi' },
  { key: 'romanzo', label: 'Il romanzo' },
  { key: 'partner', label: 'Partner' },
];

const faqsByCategory: Record<CategoryKey, FAQItem[]> = {
  generali: [
    {
      question: 'Il servizio include segnali di acquisto o vendita?',
      answer:
        "No. AV‑INVEST Research non emette segnali, non fornisce consigli personalizzati e non promette rendimenti. I contenuti sono esclusivamente formativi e di ricerca: ti forniamo metodo, strumenti e contesti per costruire le tue valutazioni in autonomia.",
    },
    {
      question: 'La call è una consulenza finanziaria?',
      answer:
        'No. La call è una chiamata orientativa: serve a capire il tuo punto di partenza, i tuoi obiettivi formativi e quale percorso può essere più adatto. Non vengono forniti consigli su strumenti, portafogli o operazioni specifiche.',
    },
    {
      question: 'Quali metodi di pagamento sono disponibili?',
      answer:
        'Puoi pagare con le principali carte di credito e debito tramite Stripe. Gli eventuali altri metodi disponibili vengono mostrati direttamente durante il checkout. I pagamenti sono gestiti tramite una connessione sicura.',
    },
    {
      question: 'Perché alcuni prodotti hanno disponibilità limitata?',
      answer:
        'AV-INVEST Research può rendere disponibili i propri prodotti digitali in quantità e periodi di vendita selezionati. Le disponibilità sono stabilite e aggiornate dal titolare e possono variare nel tempo. Se un prodotto risulta non disponibile, non è possibile avviare un nuovo acquisto tramite il relativo pulsante. Chi ha già acquistato mantiene regolarmente l\'accesso ai propri contenuti e ai download dall\'area membri.',
    },
    {
      question: 'Un minorenne può acquistare i vostri prodotti?',
      answer:
        "Gli acquisti diretti sul Sito sono riservati a persone maggiorenni, di età pari o superiore a 18 anni. Se sei minorenne e sei interessato ai nostri prodotti, l'acquisto deve essere concluso da un genitore o da un tutore che ne eserciti la responsabilità genitoriale, utilizzando il proprio account. Al momento del checkout viene richiesta anche la dichiarazione di maggiore età. In ogni caso i contenuti restano a finalità esclusivamente formativa.",
    },
    {
      question: 'Come funzionano i codici sconto e le promozioni?',
      answer:
        "AV-INVEST Research può attivare periodicamente promozioni su prodotti digitali e percorsi formativi. Quando disponibile, inserisci il codice promozionale nell'apposito campo del checkout Stripe. Lo sconto viene applicato se il codice è valido e sono rispettate le condizioni della promozione, comprese eventuali scadenze o esclusioni. Le promozioni non sono retroattive e non modificano gli accessi già acquistati.",
    },
  ],
  videocorso: [
    {
      question: 'Quali videocorsi sono disponibili?',
      answer:
        "Sono disponibili due videocorsi autonomi: AV Foundations (livello base/intermedio, 297 €) e AV Trading Lab (livello avanzato, 897 €). Puoi acquistarli singolarmente oppure insieme nel bundle AV Complete Academy (997 €), che sblocca entrambi i corsi con un risparmio di 197 € rispetto all'acquisto separato. Ogni corso mantiene moduli, lezioni e progresso indipendenti.",
    },
    {
      question: 'A chi è rivolto AV Foundations?',
      answer:
        "AV Foundations è adatto a chiunque voglia approcciare l'analisi dei mercati con un metodo strutturato: ideale per chi parte da zero e vuole costruire basi solide, ma utile anche a chi ha già qualche esperienza e cerca una panoramica più ordinata su grafici, livelli, volumi, indicatori e gestione del rischio. Nessuna conoscenza pregressa è obbligatoria.",
    },
    {
      question: 'A chi è rivolto AV Trading Lab?',
      answer:
        "AV Trading Lab è il videocorso avanzato dedicato a chi vuole strutturare e affinare il metodo operativo: analisi multi-timeframe, qualità del setup, conferme, invalidazione, position sizing e gestione dell'operazione. È pensato per chi ha già basi di analisi tecnica e vuole lavorare in modo più disciplinato e metodico. Resta materiale esclusivamente formativo, senza segnali né promesse di risultato.",
    },
    {
      question: 'Cosa include esattamente il videocorso?',
      answer:
        "I videocorsi sono organizzati in moduli e lezioni, con accesso illimitato senza scadenza, area membri con progresso personale salvato e materiale didattico di supporto. Il pagamento è unico e non ricorrente. Il bundle AV Complete Academy abilita entrambi i corsi con un solo pagamento.",
    },
    {
      question: 'Posso acquistare il bundle se possiedo già uno dei due corsi?',
      answer:
        "No. Il bundle AV Complete Academy è acquistabile solo da chi non possiede ancora nessuno dei due videocorsi. Se possiedi già AV Foundations puoi acquistare AV Trading Lab a 897 €, e viceversa se possiedi AV Trading Lab puoi acquistare AV Foundations a 297 €. Non sono previsti sconti retroattivi per gli acquisti effettuati separatamente.",
    },
    {
      question: 'Posso seguire i videocorsi da smartphone?',
      answer:
        'Sì: il sito e i contenuti sono progettati per essere fruibili anche da mobile. Video, dispense e materiale sono consultabili da smartphone, tablet e desktop con lo stesso account. Alcuni esercizi e grafici sono più comodi su schermo più ampio, ma non obbligatori.',
    },
    {
      question: 'I videocorsi promettono rendimenti o forniscono segnali?',
      answer:
        'No. Assolutamente no. AV Foundations e AV Trading Lab hanno esclusivamente finalità formative ed educative. Non contengono promesse di risultato, non forniscono segnali operativi e non sostituiscono la tua valutazione autonoma. Ogni decisione di investimento o operativa resta sotto la tua esclusiva responsabilità.',
    },
  ],
  'research-club': [
    {
      question: 'Come funziona il Research Club?',
      answer:
        "È un ambiente riservato con approfondimenti settimanali su mercati, aziende e settori: analisi documentate, scenari, catalizzatori e rischi. L'area membri contiene un archivio rotativo delle 5 pubblicazioni più recenti. Non è un segnale, non sostituisce la tua valutazione e non promette risultati. È materiale di ricerca e studio, pensato per approfondire e allenare il processo decisionale.",
    },
  ],
  'market-lens': [
    {
      question: "Cos'è AV Market Lens?",
      answer:
        "AV Market Lens è un prodotto digitale one-time composto da un indicatore per la piattaforma TradingView (formato Pine Script) e da una guida PDF di utilizzo. L'indicatore evidenzia condizioni tecniche predefinite su grafico, per aiutarti a leggere più velocemente struttura, livelli e dinamiche di mercato. Non sostituisce la tua analisi e non promette risultati.",
    },
    {
      question: "Cosa ricevo esattamente dopo l'acquisto di AV Market Lens?",
      answer:
        'Dopo l\'acquisto andato a buon fine (Purchase status succeeded, productSlug market-lens) puoi scaricare dal tuo account, nella sezione "I miei prodotti" dell\'area membri: 1) il file sorgente Pine Script dell\'indicatore (nome file: AV-Market-Lens.pine) e 2) la guida PDF ufficiale all\'utilizzo (nome file: AV-Market-Lens-Guida.pdf). Entrambi sono in formato scaricabile direttamente dal browser, senza URL pubblico.',
    },
    {
      question: 'Dove trovo i file di AV Market Lens dopo aver pagato?',
      answer:
        'Accedi all\'area membri con lo stesso account Google usato per il pagamento e vai a "I miei prodotti" (sezione /area-membri/prodotti), oppure dalla pagina del tuo profilo in "Acquisti e fatturazione" clicca sul pulsante "Apri prodotto" accanto alla riga di AV Market Lens. Se il pagamento è ancora in elaborazione, la pagina mostra uno stato di attesa; usa il pulsante "AGGIORNA STATO" o ricarica la pagina per verificare l\'attivazione.',
    },
    {
      question: "Serve un account TradingView per usare l'indicatore di AV Market Lens?",
      answer:
        'Sì: AV Market Lens è progettato esclusivamente per essere importato ed eseguito all\'interno della piattaforma TradingView, che è un servizio terzo indipendente. È sufficiente anche un account TradingView gratuito per importare il file .pine; funzionalità avanzate o abbonamenti specifici di TradingView, se richiesti, dipendono esclusivamente dalle politiche di TradingView.',
    },
    {
      question: 'AV Market Lens è un segnale di acquisto o vendita?',
      answer:
        'No. Assolutamente no. I marker, gli alert o le evidenziazioni prodotte dall\'indicatore derivano unicamente da regole tecniche predefinite su dati di mercato e hanno esclusivamente natura descrittiva e di supporto alla lettura grafica. Non costituiscono in alcun modo consigli personalizzati, istruzioni di acquisto/vendita, segnali operativi, previsioni o garanzie di risultato. Ogni decisione operativa resta sotto la tua esclusiva responsabilità. Consulta il Disclaimer pubblicato sul sito per i dettagli completi.',
    },
  ],
  'trading-starter': [
    {
      question: "Cos'è AV Trading Starter?",
      answer:
        "AV Trading Starter è un prodotto digitale one-time entry-level, consistente in una guida PDF educativa pensata per i principianti: copre le basi della lettura dei grafici, il riconoscimento dei trend, i livelli chiave e i primi concetti di gestione del rischio, con un approccio semplice e strutturato. È materiale esclusivamente formativo, non contiene analisi su strumenti specifici, non promette risultati e non sostituisce la tua valutazione autonoma.",
    },
    {
      question: "Cosa ricevo esattamente dopo l'acquisto di AV Trading Starter?",
      answer:
        'Dopo l\'acquisto andato a buon fine (Purchase status succeeded, productSlug trading-starter) puoi scaricare dal tuo account, nella sezione "I miei prodotti" dell\'area membri, la guida PDF ufficiale in formato scaricabile direttamente dal browser (nome file: AV-Trading-Starter.pdf). Il file è conservato su storage privato e non viene fornito alcun URL pubblico o permanente. Se il pagamento è ancora in elaborazione, la pagina mostra uno stato di attesa; usa il pulsante "AGGIORNA STATO" o ricarica la pagina per verificare l\'attivazione.',
    },
    {
      question: 'AV Trading Starter è un segnale operativo o una consulenza finanziaria?',
      answer:
        'No. Assolutamente no. AV Trading Starter è esclusivamente materiale formativo introduttivo: non contiene consigli personalizzati, raccomandazioni di acquisto o vendita, target di prezzo, indicazioni di timing o segnali operativi di qualsiasi genere. Non menziona strumenti finanziari specifici e non costituisce consulenza finanziaria, legale o fiscale. Ogni decisione di investimento o operativa resta sotto la tua esclusiva responsabilità. Consulta il Disclaimer e i Termini pubblicati sul sito per i dettagli completi.',
    },
  ],
  eventi: [
    {
      question: 'Come funzionano gli Eventi Live Premium?',
      answer:
        "Gli Eventi Live Premium sono incontri formativi online in diretta su Google Meet, in piccolo gruppo. Per ogni evento acquisti un biglietto personale a 9,90 € (IVA inclusa) con il tuo account Google. Gli eventi hanno finalità esclusivamente formativa e informativa: non forniscono segnali, consigli personalizzati o promesse di rendimento. Le date disponibili e lo storico degli eventi passati sono nella pagina Eventi.",
    },
    {
      question: 'Come acquisto un biglietto per un evento?',
      answer:
        "Accedi con il tuo account Google, vai nella pagina Eventi e premi «Acquista biglietto» sull’evento desiderato. Il pagamento è gestito in modo sicuro tramite Stripe. Puoi acquistare un solo biglietto per account e per singolo evento; eventi diversi si acquistano separatamente. Se hai già un biglietto valido per un evento, il sistema non ne consente un secondo per lo stesso account.",
    },
    {
      question: 'Come accedo all’evento su Google Meet?',
      answer:
        "Il link per entrare è riservato ai possessori di un biglietto valido e viene mostrato nella tua area membri, alla voce «I miei biglietti». Il pulsante «Entra su Google Meet» diventa disponibile a partire da 60 minuti prima dell’inizio dell’evento e resta valido per biglietti confermati. L’accesso viene abilitato solo dopo la verifica del pagamento: se il pagamento è ancora in elaborazione, aggiorna lo stato dalla stessa pagina.",
    },
    {
      question: 'Cosa succede se non posso partecipare o se l’evento viene rinviato?',
      answer:
        "Il biglietto è personale e non trasferibile. Gli incontri si svolgono in diretta su Google Meet; per alcuni eventi può essere prevista una registrazione con replay, che quando disponibile è incluso nel biglietto e mostrato nell’area membri. La disponibilità del replay non è garantita per ogni evento. In caso di annullamento o rinvio dell’evento da parte nostra, ti informeremo tramite i recapiti associati al tuo account. In caso di annullamento di un evento non ancora erogato hai diritto al rimborso del prezzo del biglietto, salvo diverso accordo; in caso di rinvio puoi scegliere se partecipare alla nuova data oppure richiedere il rimborso se non puoi partecipare. Per rimborsi, recesso e condizioni complete consulta i Termini e condizioni.",
    },
    {
      question: 'È previsto un replay dell’evento?',
      answer:
        "Per alcuni eventi può essere prevista una registrazione con replay. Quando disponibile, il replay è incluso nel biglietto dell’evento e viene pubblicato come video YouTube «Non in elenco», visibile nell’area membri alla voce «I miei biglietti» ai soli possessori di un biglietto valido, dopo la conclusione dell’evento. La disponibilità del replay non è garantita per ogni evento. Il video è ospitato su YouTube e chi riceve il collegamento può tecnicamente condividerlo: i partecipanti vengono informati in anticipo dell’eventuale registrazione e di come saranno trattati immagini, voci e dati personali.",
    },
  ],
  romanzo: [
    {
      question: 'Oltre il Grafico è un romanzo o un manuale di trading?',
      answer:
        'Oltre il Grafico è un romanzo di Andrea Vivace che racconta una storia di ambizione, difficoltà e rinascita nel mondo del trading. Non è un manuale, un videocorso o una guida agli investimenti, ma un\'opera narrativa incentrata anche sulle emozioni e sulle scelte personali.',
    },
    {
      question: 'Qual è la differenza tra il PDF e il libro cartaceo?',
      answer:
        'Il PDF digitale costa 14,90 € ed è acquistabile direttamente su AV-INVEST RESEARCH. Il libro cartaceo costa 16,90 € su Amazon.it, dove vengono gestiti ordine, pagamento e spedizione. Il prezzo e la disponibilità effettivi del cartaceo sono quelli indicati da Amazon.',
    },
    {
      question: "Come ricevo il PDF dopo l'acquisto?",
      answer:
        'Dopo la conferma del pagamento, accedi alla tua area membri con lo stesso account utilizzato per acquistare. Nella sezione "I miei prodotti" troverai Oltre il Grafico e il pulsante per scaricare il PDF. L\'acquisto è una tantum, senza abbonamento.',
    },
    {
      question: 'Posso acquistare il libro cartaceo direttamente sul sito?',
      answer:
        'No. Su AV-INVEST RESEARCH puoi acquistare la versione digitale PDF. Per il libro fisico trovi il collegamento alla pagina Amazon.it, dove potrai completare l\'acquisto quando sarà disponibile.',
    },
  ],
  partner: [
    {
      question: "Cos'è il Programma Partner?",
      answer:
        "È il programma di affiliazione di AV-INVEST Research: puoi promuovere i prodotti idonei con il tuo codice Partner personale (o, in alternativa, con il link dedicato) e ricevere una commissione del 10% sull'importo pagato al netto dell'IVA, sulle vendite valide concluse direttamente sul sito. L'iscrizione è gratuita ed è soggetta ad approvazione manuale. Non prevede compensi fissi, non impone obblighi di vendita e non promette guadagni garantiti. I punti informativi cumulativi (1 punto ogni 10 € di volume netto valido, arrotondato per difetto) servono solo a mostrare i progressi: non sono convertibili in denaro e non prevedono premi, livelli o bonus.",
    },
    {
      question: 'Chi può aderire?',
      answer:
        "Possono aderire le persone maggiorenni in possesso dei requisiti previsti dal Regolamento Partner. L'adesione è volontaria e gratuita e non comporta alcun costo. Il partner opera in autonomia e sotto la propria responsabilità, senza rapporto di lavoro, agenzia o collaborazione continuativa con AV-INVEST Research. I requisiti fiscali e documentali per il pagamento delle commissioni sono indicati nel Regolamento Partner.",
    },
    {
      question: 'Quanto posso guadagnare?',
      answer:
        "La commissione è pari al 10% sull'importo effettivamente pagato, al netto dell'IVA rilevata da Stripe, per le vendite valide dei prodotti idonei vendute direttamente sul sito tramite il tuo codice Partner (o il link dedicato). Le commissioni Stripe non vengono sottratte dalla base commissionabile; per gli abbonamenti idonei la commissione matura solo sul primo pagamento, non sui rinnovi. Non esiste alcun guadagno garantito né un importo minimo o massimo predeterminato: il maturato dipende esclusivamente dalle vendite effettivamente concluse e valide. AV-INVEST Research non promette né assicura risultati economici di alcun tipo.",
    },
    {
      question: 'Come funziona il codice Partner?',
      answer:
        "Dopo l'attivazione ricevi un codice Partner personale e univoco, che puoi condividere liberamente: chi lo desidera può inserirlo volontariamente nell'apposito campo prima del pagamento, senza dover prestare consenso ai cookie di marketing. Un codice Partner valido inserito volontariamente prevale sul referral automatico da link. Il link personale resta un'alternativa: perché il relativo referral automatico sia riconosciuto servono il consenso ai cookie di marketing e la validità del cookie di 30 giorni. Il codice Partner non è un codice sconto e non modifica il prezzo: è un semplice riferimento di attribuzione. Le regole di attribuzione e le cause di esclusione (ad esempio autoacquisti e condotte fraudolente) sono disciplinate dal Regolamento Partner.",
    },
    {
      question: 'Quali prodotti posso promuovere?',
      answer:
        "Puoi promuovere esclusivamente i prodotti idonei venduti direttamente sul sito, come indicato dal Regolamento Partner. Sono esclusi gli acquisti effettuati su Amazon e su piattaforme di terze parti. L'elenco dei prodotti idonei può essere aggiornato nel tempo.",
    },
    {
      question: 'Quando posso richiedere il payout?',
      answer:
        "Puoi richiedere il pagamento al raggiungimento della soglia minima di 100 € di maturato valido. Il payout viene erogato su tua richiesta tramite bonifico bancario, previa fornitura della documentazione fiscale richiesta. In assenza di tale documentazione il pagamento non può essere eseguito.",
    },
    {
      question: 'Cosa succede in caso di rimborso?',
      answer:
        "Se un acquisto attribuito al tuo codice Partner (o al link dedicato) viene rimborsato, annullato, stornato o contestato, la relativa commissione non è dovuta. Se la commissione era già maturata o erogata, viene annullata o rettificata e può essere compensata con il maturato corrente o futuro. Sono considerate valide solo le vendite effettivamente pagate e non rimborsate.",
    },
    {
      question: 'Il programma può essere sospeso o un partner escluso?',
      answer:
        "Sì. AV-INVEST Research può sospendere o cessare l'intero Programma Partner oppure escludere un singolo partner in caso di violazione del Regolamento, condotte fraudolente, promozioni ingannevoli o motivi organizzativi e tecnici. La sospensione o cessazione del programma non comporta la cancellazione automatica dei saldi: il maturato valido già consolidato resta riconosciuto nei limiti previsti dal Regolamento e dalla legge applicabile.",
    },
  ],
};

const hashToCategory: Record<string, CategoryKey> = {
  '#faq': 'generali',
  '#faq-partner': 'partner',
};

export default function FAQ() {
  const [active, setActive] = useState<CategoryKey>('generali');

  const visibleFaqs = useMemo<FAQItem[]>(
    () => faqsByCategory[active] ?? [],
    [active],
  );

  useEffect(() => {
    const applyHash = () => {
      const category = hashToCategory[window.location.hash.toLowerCase()];
      if (!category) return;
      setActive(category);
      document.getElementById('faq')?.scrollIntoView({ block: 'start' });
    };
    // Anchor clicks handled by the Navbar use history.replaceState, which does not
    // fire 'hashchange': sync the category only, since the scroll is done by the Navbar.
    const applyCategory = () => {
      const category = hashToCategory[window.location.hash.toLowerCase()];
      if (category) setActive(category);
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    window.addEventListener('av:anchor-navigate', applyCategory);
    return () => {
      window.removeEventListener('hashchange', applyHash);
      window.removeEventListener('av:anchor-navigate', applyCategory);
    };
  }, []);

  return (
    <section id="faq" className="relative py-12 sm:py-32 scroll-mt-28" aria-labelledby="faq-heading">
      <div className="container-page">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">FAQ</span>
          <h2 id="faq-heading" className="mt-4 heading-lg sm:mt-5">
            Domande frequenti. <span className="text-av-green">Risposte chiare.</span>
          </h2>
          <p className="mt-4 body-lg sm:mt-5">
            Qui trovi le risposte alle domande più comuni sui nostri prodotti, gli acquisti e i servizi.
          </p>
        </div>

        <div className="mx-auto mt-6 sm:mt-10 max-w-3xl w-full min-w-0">
          <div
            className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center"
            role="tablist"
            aria-label="Categorie FAQ"
          >
            {categories.map((cat) => {
              const isActive = cat.key === active;
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`faq-panel-${cat.key}`}
                  id={`faq-tab-${cat.key}`}
                  onClick={() => setActive(cat.key)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-full border px-2.5 py-2 text-center text-[11px] font-semibold uppercase tracking-wide transition-all duration-200 focus-visible:outline-av-green sm:w-auto sm:px-4 sm:py-2 sm:text-xs sm:tracking-wider ${
                    isActive
                      ? 'border-av-green-deep/60 bg-av-green/12 text-av-green shadow-glow-green-sm'
                      : 'border-av-line bg-av-bg-2/70 text-av-muted hover:border-av-green-deep/40 hover:text-white hover:bg-av-surface'
                  }`}
                >
                  {cat.label}
                  <span
                    className={`flex-none rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      isActive
                        ? 'bg-av-green/25 text-av-green'
                        : 'bg-av-line text-av-muted'
                    }`}
                    aria-hidden="true"
                  >
                    {faqsByCategory[cat.key]?.length ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id={`faq-panel-${active}`}
            role="tabpanel"
            aria-labelledby={`faq-tab-${active}`}
            className="mt-6 sm:mt-9"
          >
            <Accordion items={visibleFaqs} />
          </div>
        </div>
      </div>
    </section>
  );
}
