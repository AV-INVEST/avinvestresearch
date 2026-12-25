import LegalLayout from '@/components/legal/LegalLayout';
import type { Metadata } from 'next';
import { siteConfig } from '@/config/siteConfig';

const privacyContact = 'avinvestresearch@gmail.com';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Informativa sul trattamento dei dati personali di AV-INVEST Research, ai sensi del GDPR e del D.Lgs. 196/2003 come modificato dal D.Lgs. 101/2018.',
  alternates: { canonical: 'https://avinvestresearch.com/privacy' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="Informativa ai sensi del Regolamento UE 2016/679 (GDPR) e del D.Lgs. 196/2003 come modificato dal D.Lgs. 101/2018."
    >
      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          1. Titolare del trattamento e contatto privacy
        </h2>
        <p>
          Il titolare del trattamento dei dati personali &egrave;{' '}
          <strong className="text-white">{siteConfig.legal.companyName}</strong>.
          Per ogni domanda, reclamo, richiesta di informazioni o esercizio
          dei diritti di cui al GDPR puoi scrivere al seguente indirizzo
          email dedicato:
        </p>
        <p>
          <a href={`mailto:${privacyContact}`} className="link-underline">
            {privacyContact}
          </a>
        </p>
        <p className="mt-2">
          Non &egrave; stato nominato un Responsabile della Protezione dei Dati.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          2. Ambito di applicazione
        </h2>
        <p>
          La presente informativa descrive il trattamento dei dati personali
          effettuato dal Titolare in relazione a:
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            Navigazione e utilizzo del sito avinvestresearch.com, incluse le
            pagine informative e i contenuti pubblici.
          </li>
          <li>
            Autenticazione con account Google e accesso all&apos;area membri
            riservata.
          </li>
          <li>
            Acquisto dei corsi digitali offerti sul Sito, incluso AV
            Foundations, con pagamento a tantum.
          </li>
          <li>
            Sottoscrizione e gestione dell&apos;abbonamento mensile ad
            AV Research Club, incluso l&apos;accesso ai PDF e al materiale
            riservato.
          </li>
          <li>
            Acquisto one-time dei prodotti digitali AV Market Lens
            (indicatore TradingView Pine Script e guida PDF) e AV Trading
            Starter (guida PDF educativa entry-level), gestione dello stato
            di licenza (owned, pending, refunded, failed) e verifica
            dell&apos;acquisto prima di ogni download dei file privati, nonch&eacute;
            registrazione dei consensi digitali espressi dall&apos;utente
            prima del checkout (versione termini e versione consenso alla
            fornitura immediata con perdita del diritto di recesso, unitamente
            al timestamp di accettazione).
          </li>
          <li>
            Acquisto di biglietti per gli eventi formativi online in diretta
            (Eventi Live Premium), con acquisto a tantum per singolo evento e
            gestione dello stato del biglietto (valido, in attesa, non
            completato, rimborsato), dell&apos;accesso all&apos;evento tramite
            Google Meet e, ove previsto per l&apos;evento, del replay ospitato su
            YouTube come video &ldquo;Non in elenco&rdquo;.
          </li>
          <li>
            Abilitazione manuale dell&apos;accesso ai prodotti una tantum
            (corsi digitali, AV Market Lens, AV Trading Starter) disposta
            dall&apos;amministratore, previa verifica del pagamento oppure a
            titolo gratuito (omaggio), con registrazione di un log di audit
            contenente amministratore, destinatario, prodotto, motivazione e data.
          </li>
          <li>
            Tracciamento del progresso personale nell&apos;area membri.
          </li>
          <li>
            Gestione del consenso ai cookie e alle tecnologie simili, inclusa la
            verifica lato server della presenza di un consenso valido per le
            finalit&agrave; facoltative.
          </li>
          <li>
            Prenotazione di call informative tramite link a Calendly.
          </li>
          <li>
            Partecipazione al Programma Partner, inclusa l&apos;attribuzione
            delle vendite al partner quando il cliente inserisce
            volontariamente il codice Partner prima del pagamento, con gestione
            del profilo partner, delle commissioni e delle relative
            contestazioni.
          </li>
          <li>
            Richieste di contatto, supporto o informazioni inviate tramite
            email.
          </li>
          <li>
            Adempimenti di legge, contabili e fiscali conseguenti alle
            transazioni e ai rapporti con gli utenti.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          3. Tipologie di dati raccolti e modalit&agrave;
        </h2>
        <h3 className="mt-3 font-display font-semibold text-white sm:text-lg">
          3.1 Dati forniti volontariamente dall&apos;utente
        </h3>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">Dati account Google</strong>:
            al momento dell&apos;autenticazione per l&apos;accesso all&apos;area
            membri, il Titolare riceve da Google Identity Services le
            informazioni minime rese disponibili dal flusso OAuth per
            l&apos;identificazione dell&apos;utente, quali in genere nome
            visualizzato, indirizzo email associato all&apos;account Google,
            identificativo univoco dell&apos;utente e, se reso disponibile
            dall&apos;utente stesso, l&apos;immagine del profilo. Tali dati
            (nome, email normalizzata, immagine ove disponibile) sono
            memorizzati nel database del Titolare gi&agrave; al primo accesso
            con account Google, anche se l&apos;utente non ha ancora effettuato
            alcun acquisto, al solo fine di gestione dell&apos;account e
            dell&apos;assistenza; ci&ograve; non comporta alcuna iscrizione a
            comunicazioni promozionali o marketing.
          </li>
          <li>
            <strong className="text-white">Dati di acquisto e transazione</strong>:
            in occasione dell&apos;acquisto di corsi, dell&apos;acquisto one-time
            dei prodotti AV Market Lens e AV Trading Starter o della sottoscrizione
            del Research Club, il Titolare riceve da Stripe le informazioni
            necessarie alla gestione dell&apos;ordine, quali identificativo
            cliente, email associata al pagamento, oggetto dell&apos;acquisto,
            importo, valuta, data e ora della transazione, stato del pagamento
            e, per gli abbonamenti, identificativo e stato della
            sottoscrizione.
          </li>
          <li>
            <strong className="text-white">Dati di attribuzione Partner (codice volontario)</strong>:
            se il cliente inserisce volontariamente un codice Partner
            nell&apos;apposito campo prima del pagamento, si distinguono tre
            momenti. (1) Validazione del codice: il codice viene verificato
            lato server prima del pagamento. (2) Registrazione nei metadata
            della sessione di checkout Stripe: il codice e i riferimenti
            dell&apos;attribuzione (quali identificativo del partner, codice
            Partner e data del riferimento) sono riportati nei metadata della
            sessione, al fine di garantire tracciabilit&agrave; e allineamento
            tra sistema interno e registro del fornitore di pagamento. (3)
            Contabilizzazione nel database: per le vendite validamente
            attribuite vengono registrati nel database del Titolare
            l&apos;attribuzione della vendita, le commissioni e gli elementi
            necessari alla gestione delle contestazioni. Questo trattamento
            &egrave; distinto e autonomo rispetto all&apos;installazione dei
            cookie di marketing: il codice inserito volontariamente non richiede
            il consenso ai cookie di marketing, mentre il referral automatico
            tramite link &egrave; riconosciuto solo in presenza di tale
            consenso.
          </li>
          <li>
            <strong className="text-white">
              Dati di licenza AV Market Lens, AV Trading Starter e consensi digitali
            </strong>
            : in relazione all&apos;acquisto di AV Market Lens e di AV Trading
            Starter, vengono memorizzati nel database del Titolare - oltre ai
            dati di transazione ricevuti da Stripe - lo stato della licenza
            (Purchase productSlug &quot;market-lens&quot; o
            &quot;trading-starter&quot; e relativo status), la versione dei
            Termini e condizioni accettati, la versione del consenso alla
            fornitura immediata di contenuto digitale e alla conseguente
            perdita del diritto di recesso, nonch&eacute; il timestamp di
            accettazione di tali consensi. Tali informazioni sono
            altres&igrave; riportate nei metadata della sessione di checkout
            Stripe al fine di garantire tracciabilit&agrave; e allineamento tra
            sistema interno e registro del fornitore di pagamento.
          </li>
          <li>
            <strong className="text-white">Dati dei biglietti Eventi Live Premium</strong>:
            in relazione all&apos;acquisto di un biglietto per un evento
            formativo online, vengono memorizzati nel database del Titolare -
            oltre ai dati di transazione ricevuti da Stripe - l&apos;email
            dell&apos;account acquirente, l&apos;evento acquistato, lo stato del
            biglietto (valido, in attesa, non completato, rimborsato), i
            riferimenti della sessione di pagamento Stripe e i riferimenti
            dell&apos;eventuale rimborso. L&apos;associazione tra biglietto ed
            evento &egrave; effettuata tramite dati verificati lato server
            (email dell&apos;account autenticato ed evento), al fine di garantire
            l&apos;accesso al solo avente diritto. Se per l&apos;evento &egrave;
            previsto un replay, il relativo collegamento (video YouTube
            &ldquo;Non in elenco&rdquo;) viene mostrato inizialmente
            nell&apos;area membri ai soli possessori di un biglietto valido,
            dopo la conclusione dell&apos;evento. Trattandosi di un video
            &ldquo;Non in elenco&rdquo;, una volta ottenuto il collegamento
            questo pu&ograve; essere tecnicamente visualizzato da chiunque ne
            disponga, anche al di fuori dell&apos;area membri: la
            pubblicazione &ldquo;Non in elenco&rdquo; non costituisce un
            controllo di accesso.
          </li>
          <li>
            <strong className="text-white">Registrazione degli Eventi Live Premium</strong>:
            alcuni eventi possono essere registrati al fine di rendere
            disponibile un replay. In tal caso la registrazione pu&ograve;
            contenere immagini, voce, interventi e altri dati personali dei
            partecipanti visibili o udibili durante la diretta; le
            informazioni specifiche relative a ciascun evento sono comunicate
            prima dell&apos;inizio della diretta.
          </li>
          <li>
            <strong className="text-white">Dati degli accessi manuali</strong>:
            quando l&apos;accesso a un prodotto una tantum viene abilitato
            manualmente dall&apos;amministratore, vengono memorizzati nel
            database del Titolare l&apos;email del destinatario, il prodotto
            abilitato, la tipologia di accesso (verifica del pagamento oppure
            omaggio), la motivazione dell&apos;omaggio ove prevista, i
            riferimenti di verifica del pagamento (quali identificativo Stripe,
            importo, valuta e data) e il registro delle azioni di audit. Tali
            informazioni sono conservate separatamente dalle transazioni di
            vendita.
          </li>
          <li>
            <strong className="text-white">Dati Calendly</strong>: quando
            l&apos;utente prenota una call tramite il link esterno a Calendly,
            le informazioni inserite nel form di prenotazione (nome, email,
            numero di telefono, note e altri campi eventualmente compilati)
            sono trattate direttamente da Calendly secondo la propria
            informativa; una copia dei dati della prenotazione pu&ograve;
            essere ricevuta dal Titolare via email per la sola gestione
            dell&apos;appuntamento.
          </li>
          <li>
            <strong className="text-white">Dati di contatto</strong>: nome,
            cognome, indirizzo email e contenuto dei messaggi nel caso di
            richieste informative o di supporto inviate direttamente al
            Titolare.
          </li>
        </ul>

        <h3 className="mt-4 font-display font-semibold text-white sm:text-lg">
          3.2 Dati raccolti automaticamente
        </h3>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">Dati di navigazione e log tecnici</strong>:
            nell&apos;ambito del normale funzionamento e della sicurezza
            del Sito, i sistemi di hosting e l&apos;infrastruttura tecnica
            possono registrare informazioni tecniche relative alle richieste
            inoltrate, quali tipo di dispositivo, sistema operativo, tipo e
            versione del browser, pagina di provenienza, orario e data della
            richiesta, URL delle pagine visitate, durata della sessione e
            indirizzo Internet di provenienza, secondo le impostazioni e le
            policy di conservazione proprie del fornitore infrastrutturale.
          </li>
          <li>
            <strong className="text-white">Dati di progresso area membri</strong>:
            per migliorare l&apos;esperienza formativa, vengono memorizzati
            nel database i progressi dell&apos;utente all&apos;interno dei
            corsi (lezioni completate, timestamp di ultima visualizzazione,
            segnalibri e stati di avanzamento).
          </li>
          <li>
            <strong className="text-white">Preferenze e stato del consenso cookie</strong>:
            lo stato del consenso o rifiuto alle singole categorie di cookie,
            come descritto nella Cookie Policy, viene memorizzato localmente sul
            dispositivo tramite storage di primo partito (voce
            <span className="mx-1 font-mono text-xs text-white">av-consent</span>)
            con validit&agrave; di 12 mesi dalla scelta. Per rendere verificabile
            anche lato server la presenza di un consenso marketing valido
            &egrave; inoltre utilizzato un cookie tecnico di primo partito,
            minimale e firmato (voce
            <span className="mx-1 font-mono text-xs text-white">av-consent-state</span>),
            coerente con la versione e la durata del consenso e rimosso alla
            revoca.
          </li>
        </ul>

        <h3 className="mt-4 font-display font-semibold text-white sm:text-lg">
          3.3 Dati NON raccolti direttamente dal Titolare
        </h3>
        <p>
          Il Titolare non memorizza direttamente sui propri server numeri
          completi di carta di credito o dettagli degli strumenti di
          pagamento: tali dati sono trattati tramite le piattaforme e secondo
          le procedure di Stripe. Il Titolare non effettua attivit&agrave; di
          profilazione automatizzata dell&apos;utente ai sensi dell&apos;art. 22
          GDPR che produca effetti giuridici o analoghi nei confronti
          dell&apos;interessato.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          4. Finalit&agrave; del trattamento e base giuridica
        </h2>
        <p>
          Ciascun trattamento &egrave; effettuato solo se esiste una base
          giuridica valida ai sensi dell&apos;art. 6 GDPR. Di seguito il
          dettaglio:
        </p>
        <ul className="mt-3 space-y-3 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">A. Esecuzione di un contratto o misure precontrattuali (art. 6.1.b GDPR)</strong>
            <br />
            - Registrazione e mantenimento dell&apos;account per l&apos;accesso all&apos;area membri.
            <br />
            - Gestione degli ordini di acquisto dei corsi digitali e consegna del relativo accesso.
            <br />
            - Gestione dell&apos;ordine di acquisto one-time di AV Market Lens e di AV Trading Starter, verifica dello stato della licenza prima di ogni download dei rispettivi file privati e consegna dei contenuti digitali al solo account autorizzato.
            <br />
            - Registrazione e conservazione dei consensi digitali resi dall&apos;utente prima dell&apos;acquisto di AV Market Lens e di AV Trading Starter (accettazione Termini/Disclaimer e consenso alla fornitura immediata con perdita del diritto di recesso), unitamente alla versione delle clausole e al timestamp di accettazione, necessari alla corretta esecuzione del contratto di vendita di contenuto digitale e alla gestione del recesso secondo la normativa applicabile.
            <br />
            - Attivazione, gestione e rinnovo dell&apos;abbonamento mensile al Research Club.
            <br />
            - Gestione del Customer Portal e dello stato di abbonamento.
            <br />
            - Tracciamento del progresso personale nei corsi all&apos;interno dell&apos;area membri.
            <br />
            - Gestione delle prenotazioni di call informative ricevute tramite Calendly.
            <br />
            - Gestione dell&apos;acquisto dei biglietti per gli eventi formativi online (Eventi Live Premium), verifica dello stato del biglietto, erogazione dell&apos;accesso all&apos;evento tramite Google Meet e gestione dell&apos;eventuale rimborso, nonch&eacute; pubblicazione dell&apos;eventuale replay su YouTube e relativa messa a disposizione iniziale nell&apos;area membri ai possessori di un biglietto valido.
            <br />
            - L&apos;erogazione del servizio (vendita del biglietto, accesso all&apos;evento e messa a disposizione dell&apos;eventuale replay agli acquirenti) si fonda sull&apos;esecuzione del contratto con l&apos;acquirente. L&apos;eventuale trattamento ulteriore dei dati personali dei partecipanti che fossero registrati (immagini, voce e interventi) &egrave; distinto da tale erogazione: le informazioni specifiche sono comunicate prima dell&apos;inizio della diretta e, ove il trattamento non sia riconducibile all&apos;esecuzione del servizio o ad altra base giuridica applicabile, lo stesso viene effettuato solo in presenza di un&apos;idonea base giuridica ai sensi dell&apos;art. 6 GDPR, senza che l&apos;acquisto del biglietto sia di per s&eacute; sufficiente ad autorizzare qualsiasi registrazione.
            <br />
            - Abilitazione manuale dell&apos;accesso ai prodotti una tantum da parte dell&apos;amministratore, previa verifica del pagamento oppure a titolo gratuito (omaggio), e relativa registrazione di audit.
            <br />
            - Supporto tecnico e rispondenza a richieste strettamente connesse al servizio acquistato o sottoscritto.
            <br />
            - Gestione della partecipazione al Programma Partner: verifica dei requisiti di adesione, gestione del profilo partner, attribuzione delle vendite, calcolo di commissioni e punti informativi, gestione delle richieste di liquidazione e dei relativi pagamenti, nonch&eacute; prevenzione di frodi, abusi ed elusione dei controlli.
          </li>
          <li>
            <strong className="text-white">B. Adempimento di obblighi legali (art. 6.1.c GDPR)</strong>
            <br />
            - Conservazione di documenti fiscali, contabili e amministrativi relativi a transazioni di vendita o abbonamenti per i termini di legge applicabili (in particolare i termini di conservazione fiscale e civilistica delle scritture contabili elettroniche e della fatturazione).
            <br />
            - Collaborazione con autorit&agrave; amministrative, giudiziarie o di controllo, per richieste formalmente motivate e nei limiti di legge.
          </li>
          <li>
            <strong className="text-white">C. Legittimo interesse del Titolare (art. 6.1.f GDPR)</strong>
            <br />
            - Gestione di log tecnici, sicurezza anti-abuso e prevenzione di frodi o accessi non autorizzati al Sito e ai servizi.
            <br />
            - Miglioramento dell&apos;esperienza utente e analisi aggregate anonime di utilizzo, quando non necessitano di consenso specifico.
            <br />
            - Invio di comunicazioni di servizio relative a modifiche sostanziali dei servizi, aggiornamenti dello stato abbonamento o interruzioni programmate, senza finalit&agrave; promozionale.
            <br />
            - Tutela dei diritti del Titolare in sede giudiziale o stragiudiziale, per contestazioni, reclami o controversie con l&apos;utente o terzi.
            <br />
            <em className="text-xs text-av-muted">
              L&apos;utente pu&ograve; opporsi in qualsiasi momento al trattamento basato su legittimo interesse, scrivendo all&apos;indirizzo privacy indicato nel paragrafo 1, salvo cause sopravvenute che rendano obbligatoria la prosecuzione del trattamento secondo norme di legge.
            </em>
          </li>
          <li>
            <strong className="text-white">D. Consenso esplicito dell&apos;interessato (art. 6.1.a GDPR)</strong>
            <br />
            - Installazione di cookie non necessari (categorie preferenze, analitici, contenuti esterni, marketing) dopo la raccolta del consenso tramite il banner, ai sensi e nei modi descritti nella Cookie Policy.
            <br />
            - Eventuali comunicazioni promozionali, newsletter o campagne di marketing diretto, se e quando attivate e solo dopo consenso esplicito e specifico.
            <br />
            <em className="text-xs text-av-muted">
              Il consenso pu&ograve; essere revocato in qualsiasi momento senza pregiudicare la liceit&agrave; dei trattamenti effettuati prima della revoca.
            </em>
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          5. Conservazione dei dati
        </h2>
        <p>
          I dati sono conservati per il tempo strettamente necessario alle
          finalit&agrave; per cui sono stati raccolti e, successivamente, per
          il periodo richiesto da obblighi di legge o per l&apos;accertamento,
          l&apos;esercizio o la difesa di un diritto del Titolare.
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">Account e dati area membri</strong>:
            l&apos;account viene creato al primo accesso con account Google
            anche in assenza di acquisti; i dati dell&apos;account sono
            conservati per il tempo necessario alle finalit&agrave; indicate,
            per la gestione dell&apos;account e dell&apos;assistenza, e fino a
            richiesta di cancellazione, fatti salvi i successivi periodi
            richiesti da obblighi di legge o per la tutela dei diritti del
            Titolare.
          </li>
          <li>
            <strong className="text-white">Dati di acquisto e abbonamento</strong>:
            le informazioni relative a ordini, transazioni e stato
            sottoscrizione sono conservate per il tempo necessario alla
            gestione amministrativa e, successivamente, per i termini
            obbligatori di legge (in particolare per la conservazione delle
            scritture contabili e dei documenti fiscali).
          </li>
          <li>
            <strong className="text-white">Registrazioni degli Eventi Live Premium e replay</strong>:
            l&apos;eventuale registrazione di un evento e il relativo replay
            su YouTube sono conservati per il tempo necessario a mettere a
            disposizione il replay e, comunque, fin quando il video resta
            pubblicato; la durata non &egrave; predeterminata in un numero
            fisso di giorni o mesi e non &egrave; prevista una cancellazione
            automatica. Il Titolare pu&ograve; rimuovere o rendere non
            disponibile il video in qualsiasi momento.
          </li>
          <li>
            <strong className="text-white">Progressi e preferenze utente</strong>:
            conservati per il tempo necessario alle finalit&agrave; indicate
            e successivamente per il periodo richiesto da obblighi di legge o
            tutela dei diritti del Titolare, o fino a richiesta di
            cancellazione ove applicabile.
          </li>
          <li>
            <strong className="text-white">Dati di contatto e richieste</strong>:
            conservati per il tempo necessario a evadere la richiesta e,
            successivamente, per il periodo richiesto da obblighi di legge o
            tutela dei diritti del Titolare.
          </li>
          <li>
            <strong className="text-white">Dati del Programma Partner</strong>:
            i dati di adesione, i dati identificativi e fiscali, i dati bancari
            forniti per le liquidazioni, le attribuzioni delle vendite, le
            commissioni e i punti informativi sono conservati per la gestione
            del programma e, successivamente, per i termini obbligatori di legge
            (in particolare per la conservazione contabile e fiscale dei
            pagamenti effettuati). Particolari categorie di dati identificativi
            dei partner esclusi possono essere conservate in forma protetta per
            la prevenzione di frodi, abusi ed elusione dei controlli.
          </li>
          <li>
            <strong className="text-white">Prenotazioni Calendly</strong>:
            copie ricevute dal Titolare conservate per il tempo necessario
            alla gestione dell&apos;appuntamento e, successivamente, per il
            periodo richiesto da obblighi di legge o tutela dei diritti del
            Titolare.
          </li>
          <li>
            <strong className="text-white">Log tecnici e dati di sicurezza</strong>:
            conservati per il tempo minimo necessario a finalit&agrave; di
            sicurezza, prevenzione frodi e troubleshooting secondo le policy
            del fornitore infrastrutturale, o per periodi pi&ugrave; lunghi
            se richiesto da obblighi di legge o da cause di contestazione.
          </li>
          <li>
            <strong className="text-white">Consensi cookie e stato del consenso</strong>:
            le preferenze sono memorizzate localmente sul dispositivo per 12 mesi
            dalla scelta; lo stato tecnico del consenso marketing (cookie
            <span className="mx-1 font-mono text-[11px] text-white">av-consent-state</span>)
            e l&apos;eventuale riferimento Partner automatico (cookie
            <span className="mx-1 font-mono text-[11px] text-white">av-partner-ref</span>,
            30 giorni) sono conservati per il tempo coerente con la rispettiva
            finalit&agrave; e rimossi alla revoca. Per ogni dettaglio si rimanda
            alla Cookie Policy.
          </li>
        </ul>
        <p className="mt-2 text-xs text-av-muted sm:text-sm">
          Allo scadere dei termini applicabili, i dati vengono eliminati, resi
          anonimi in modo irreversibile o isolati in archivio ai soli fini di
          conservazione legale, secondo quanto applicabile.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          6. Fornitori terzi e servizi strumentali
        </h2>
        <p>
          Il Titolare si avvale di fornitori e partner strumentali per
          l&apos;erogazione dei servizi, affidando loro il trattamento dei
          dati personali solo nella misura necessaria alle rispettive
          prestazioni e secondo quanto richiesto dalla normativa vigente.
          L&apos;elenco dei fornitori attualmente coinvolti nella catena di
          erogazione &egrave; il seguente:
        </p>
        <ul className="mt-3 space-y-3 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">Stripe</strong>
            <br />
            Ruolo: servizi di pagamento, gestione degli abbonamenti,
            fatturazione elettronica e Customer Portal.
            <br />
            L&apos;uso del servizio &egrave; soggetto all&apos;informativa
            privacy ufficiale disponibile su{' '}
            <a href="https://stripe.com/it/privacy" target="_blank" rel="noopener noreferrer" className="link-underline">
              stripe.com/it/privacy
            </a>.
            <br />
            Trasferimenti internazionali, se applicabili, sono disciplinati
            secondo le garanzie previste dalla normativa e adottate dal
            fornitore.
          </li>
          <li>
            <strong className="text-white">Google (servizi di identit&agrave;)</strong>
            <br />
            Ruolo: verifica dell&apos;identit&agrave; utente tramite account
            Google e rilascio delle informazioni minime di profilo al momento
            del login.
            <br />
            L&apos;uso del servizio &egrave; soggetto all&apos;informativa
            ufficiale disponibile su{' '}
            <a href="https://policies.google.com/privacy?hl=it" target="_blank" rel="noopener noreferrer" className="link-underline">
              policies.google.com/privacy
            </a>.
            <br />
            Trasferimenti internazionali, se applicabili, sono disciplinati
            secondo le garanzie previste dalla normativa e adottate dal
            fornitore.
          </li>
          <li>
            <strong className="text-white">Google Meet</strong>
            <br />
            Ruolo: servizio di videoconferenza utilizzato per l&apos;erogazione
            in diretta degli eventi formativi online (Eventi Live Premium). La
            partecipazione avviene tramite un link riservato reso disponibile
            nell&apos;area membri ai soli aventi diritto; durante l&apos;evento
            possono essere trattati dati audio, video e di partecipazione dei
            partecipanti secondo le impostazioni di Google Meet e
            l&apos;informativa di Google, disponibile su{' '}
            <a href="https://policies.google.com/privacy?hl=it" target="_blank" rel="noopener noreferrer" className="link-underline">
              policies.google.com/privacy
            </a>.
            <br />
            Trasferimenti internazionali, se applicabili, sono disciplinati
            secondo le garanzie previste dalla normativa e adottate dal
            fornitore.
          </li>
          <li>
            <strong className="text-white">YouTube</strong>
            <br />
            Ruolo: piattaforma di hosting video utilizzata per i video
            incorporati (embed) mostrati nella homepage e nell&apos;area membri
            tramite il dominio youtube-nocookie.com e, ove previsto per
            l&apos;evento, per la pubblicazione del replay degli Eventi Live
            Premium come video &ldquo;Non in elenco&rdquo;. Per i video
            incorporati il player non viene caricato prima
            dell&apos;autorizzazione dell&apos;utente (categoria
            &ldquo;Contenuti esterni&rdquo; oppure autorizzazione esplicita per
            il singolo video); youtube-nocookie.com riduce ma non elimina il
            trattamento di dati da parte di YouTube/Google. Il relativo
            collegamento &egrave; mostrato inizialmente nell&apos;area membri
            ai soli possessori di un biglietto valido; poich&eacute; un video
            &ldquo;Non in elenco&rdquo; non &egrave; un video privato, chiunque
            ne ottenga il collegamento pu&ograve; visualizzarlo. Il trattamento
            dei dati connessi alla visualizzazione avviene secondo
            l&apos;informativa di Google,
            disponibile su{' '}
            <a href="https://policies.google.com/privacy?hl=it" target="_blank" rel="noopener noreferrer" className="link-underline">
              policies.google.com/privacy
            </a>.
            <br />
            Trasferimenti internazionali, se applicabili, sono disciplinati
            secondo le garanzie previste dalla normativa e adottate dal
            fornitore.
          </li>
          <li>
            <strong className="text-white">Calendly</strong>
            <br />
            Ruolo: servizio di prenotazione di call informative, raggiungibile
            dal Sito tramite link esterno. L&apos;utente, cliccando il link,
            viene instradato al sito Calendly; i dati inseriti sul form di
            prenotazione sono trattati direttamente da Calendly secondo la
            propria informativa privacy ufficiale:{' '}
            <a href="https://calendly.com/it/privacy" target="_blank" rel="noopener noreferrer" className="link-underline">
              calendly.com/it/privacy
            </a>.
            <br />
            Trasferimenti internazionali, se applicabili, sono disciplinati
            secondo le garanzie previste dalla normativa e adottate dal
            fornitore.
          </li>
          <li>
            <strong className="text-white">Vercel</strong>
            <br />
            Ruolo: servizi di hosting, deployment, CDN, edge functions e
            log di sistema per il funzionamento tecnico del Sito.
            <br />
            L&apos;uso del servizio &egrave; soggetto all&apos;informativa
            ufficiale disponibile su{' '}
            <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer" className="link-underline">
              vercel.com/legal/privacy-policy
            </a>.
            <br />
            Trasferimenti internazionali, se applicabili, sono disciplinati
            secondo le garanzie previste dalla normativa e adottate dal
            fornitore.
          </li>
          <li>
            <strong className="text-white">Neon</strong>
            <br />
            Ruolo: servizio di database utilizzato per la memorizzazione di
            account, acquisti, stato abbonamento e progressi area membri.
            <br />
            L&apos;uso del servizio &egrave; soggetto all&apos;informativa
            ufficiale disponibile su{' '}
            <a href="https://neon.tech/privacy" target="_blank" rel="noopener noreferrer" className="link-underline">
              neon.tech/privacy
            </a>.
            <br />
            Trasferimenti internazionali, se applicabili, sono disciplinati
            secondo le garanzie previste dalla normativa e adottate dal
            fornitore.
          </li>
          <li>
            <strong className="text-white">Vercel Blob</strong>
            <br />
            Ruolo: servizio di storage privato per l&apos;archiviazione e la
            distribuzione sicura dei PDF e dei documenti del Research Club.
            <br />
            L&apos;uso del servizio &egrave; soggetto alle informative di
            Vercel gi&agrave; richiamate in questo paragrafo.
          </li>
        </ul>
        <p className="mt-3">
          Trasferimenti di dati personali verso paesi extra UE, se e quando
          avvengono tramite i fornitori di cui sopra, sono effettuati sotto
          la copertura di garanzie adeguate previste e adottate da ciascun
          fornitore secondo la normativa vigente (decisioni di adeguatezza,
          clausole contrattuali standard e ulteriori misure ove applicabili).
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          7. Categorie di destinatari dei dati
        </h2>
        <p>
          Ferme restando le comunicazioni ai fornitori descritti al paragrafo 6,
          i dati personali possono essere comunicati:
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            A consulenti legali, fiscali, contabili o revisori, per finalit&agrave;
            connesse alla gestione del rapporto, alla difesa di diritti o
            all&apos;adempimento di obblighi di legge.
          </li>
          <li>
            Ad autorit&agrave; amministrative, giudiziarie, di controllo o di
            polizia, quando richiesto da disposizioni di legge imperative o
            da provvedimenti formali e motivati.
          </li>
        </ul>
        <p className="mt-2">
          Nessun dato personale &egrave; oggetto di diffusione verso soggetti
          indeterminati, salvo esplicito consenso dell&apos;interessato.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          8. Diritti dell&apos;interessato
        </h2>
        <p>
          In qualunque momento, e secondo le modalit&agrave; e i limiti previsti
          dal GDPR, l&apos;utente pu&ograve; esercitare nei confronti del
          Titolare i seguenti diritti, scrivendo all&apos;indirizzo email
          privacy indicato nel paragrafo 1:
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">Diritto di accesso (art. 15 GDPR)</strong>:
            ottenere conferma dell&apos;esistenza di un trattamento di dati
            che lo riguardano e riceverne copia, unitamente alle informazioni
            accessorie previste dalla normativa.
          </li>
          <li>
            <strong className="text-white">Diritto di rettifica (art. 16 GDPR)</strong>:
            ottenere la correzione di dati inesatti o incompleti che lo
            riguardano, es. aggiornamento dell&apos;indirizzo email o del
            nome visualizzato.
          </li>
          <li>
            <strong className="text-white">Diritto alla cancellazione (art. 17 GDPR)</strong>:
            ottenere la rimozione dei dati quando sussiste una delle cause
            previste, fatti salvi i trattamenti che il Titolare deve
            mantenere per obbligo di legge o per difesa di un proprio diritto.
          </li>
          <li>
            <strong className="text-white">Diritto alla limitazione del trattamento (art. 18 GDPR)</strong>:
            richiedere la limitazione in caso di contestazione
            sull&apos;esattezza dei dati, sulla liceit&agrave; del
            trattamento, sulla necessit&agrave; dei dati per le finalit&agrave;
            dichiarate o in attesa di esito di una opposizione al trattamento.
          </li>
          <li>
            <strong className="text-white">Diritto alla portabilit&agrave; (art. 20 GDPR)</strong>:
            ricevere i dati forniti al Titolare, basati su contratto o su
            consenso, in un formato strutturato, di uso comune e leggibile
            da dispositivo automatico, o richiederne la trasmissione diretta
            a un altro titolare, ove tecnicamente fattibile.
          </li>
          <li>
            <strong className="text-white">Diritto di opposizione (art. 21 GDPR)</strong>:
            opporsi, in qualsiasi momento, al trattamento di dati che lo
            riguardano basato su legittimo interesse, per motivi connessi alla
            propria situazione particolare, salvo che il Titolare dimostri
            l&apos;esistenza di motivi legittimi imperiosi che prevalgano
            sugli interessi, sui diritti e sulle libert&agrave;
            dell&apos;interessato oppure l&apos;accertamento, l&apos;esercizio
            o la difesa di un diritto in sede giudiziale.
          </li>
          <li>
            <strong className="text-white">Revoca del consenso (art. 7.3 GDPR)</strong>:
            revocare in qualsiasi momento un consenso precedentemente prestato
            (es. per cookie non necessari o per comunicazioni promozionali),
            senza incidere sulla liceit&agrave; dei trattamenti effettuati
            prima della revoca.
          </li>
          <li>
            <strong className="text-white">Diritto di proporre reclamo (art. 77 GDPR)</strong>:
            proporre reclamo dinanzi al Garante per la Protezione dei Dati
            Personali (Italia) o ad altra autorit&agrave; di controllo UE
            competente, qualora ritenga che il trattamento dei propri dati
            violi le disposizioni del GDPR.
          </li>
        </ul>
        <p className="mt-3">
          Le richieste sono evase, salvo casi complessi, entro i tempi previsti
          dal GDPR; il periodo pu&ograve; essere prorogato in caso di
          necessit&agrave;, dandone comunicazione motivata all&apos;utente.
          Il Titolare si riserva di richiedere un documento di identit&agrave;
          per verificare la legittimazione del richiedente, in caso di dubbi.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          9. Minorenni
        </h2>
        <p>
          Il Sito e i suoi servizi sono rivolti a persone maggiorenni. Non
          vengono raccolti consapevolmente dati personali di soggetti di et&agrave;
          inferiore a 18 anni. Se il Titolare dovesse venire a conoscenza
          dell&apos;avvenuta registrazione o acquisto da parte di un minore
          senza autorizzazione dei titolari della responsabilit&agrave; genitoriale,
          provveder&agrave; alla tempestiva eliminazione dei dati e alla
          disattivazione dell&apos;account secondo quanto consentito dalla legge.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          10. Misure di sicurezza
        </h2>
        <p>
          Il Titolare adopera misure tecniche e organizzative adeguate,
          aggiornate secondo lo stato dell&apos;arte e in proporzione al rischio,
          per proteggere i dati personali da rischi di distruzione, perdita,
          alterazione, accesso non autorizzato o diffusione illecita. Nonostante
          ogni ragionevole sforzo, nessun sistema pu&ograve; essere garantito
          come infallibile al 100%.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          11. Modifiche alla presente informativa
        </h2>
        <p>
          Il Titolare si riserva il diritto di modificare o aggiornare la
          presente Privacy Policy in qualsiasi momento, anche in conseguenza
          di modifiche normative, di nuove interpretazioni delle autorit&agrave;
          di controllo o di variazioni dei servizi offerti. Le modifiche sono
          efficaci dal momento della pubblicazione sul Sito. In caso di
          variazioni sostanziali che introducano nuove finalit&agrave; o nuove
          categorie di trattamento che necessitano di consenso, il Titolare
          provveder&agrave; a richiedere nuovamente il consenso ove previsto
          dalla normativa vigente.
        </p>
      </section>
    </LegalLayout>
  );
}
