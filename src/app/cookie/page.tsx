import LegalLayout from '@/components/legal/LegalLayout';
import type { Metadata } from 'next';
import { siteConfig } from '@/config/siteConfig';
import { cookieCategories, cookieTable } from '@/config/cookieConfig';

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description:
    'Informativa sui cookie e sulle tecnologie simili utilizzati su avinvestresearch.com, con tabella dei cookie e strumenti effettivamente impiegati.',
  alternates: { canonical: 'https://avinvestresearch.com/cookie' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

export default function CookiePage() {
  return (
    <LegalLayout
      title="Cookie Policy"
      subtitle="Informazioni sui cookie e tecnologie simili utilizzati sul sito avinvestresearch.com e sulle modalità di gestione del consenso."
    >
      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          1. Cosa sono i cookie e tecnologie simili
        </h2>
        <p>
          I cookie sono piccoli file di testo inviati dal Sito al dispositivo
          dell&apos;utente (computer, tablet, smartphone) e memorizzati sul
          browser o sullo storage locale del dispositivo, al fine di migliorare
          l&apos;esperienza di navigazione, ricordare preferenze, analizzare il
          traffico e, solo previo consenso, supportare funzionalit&agrave;
          aggiuntive o di marketing.
        </p>
        <p className="mt-2">
          Insieme ai cookie, il Sito pu&ograve; utilizzare anche tecnologie
          simili quali localStorage, sessionStorage o identificatori di
          sessione su storage di primo partito, che hanno finalit&agrave;
          analoghe e sono disciplinati dalla presente informativa.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          2. Base giuridica
        </h2>
        <p>
          L&apos;installazione dei cookie sul dispositivo dell&apos;utente si
          basa su due distinte basi giuridiche, nel rispetto delle
          &quot;Linee guida cookie e altri strumenti di tracciamento&quot;
          del Garante per la Protezione dei Dati Personali del 10 giugno 2021
          e del GDPR:
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">Cookie tecnici necessari</strong>:
            I cookie e gli strumenti tecnici strettamente necessari non
            richiedono il consenso preventivo dell&apos;utente nei casi
            previsti dalla normativa applicabile, in quanto necessari al
            funzionamento, alla sicurezza e alle funzionalit&agrave;
            richieste del Sito. Non possono essere disattivati tramite le
            impostazioni del cookie manager, fatta salva la facolt&agrave;
            dell&apos;utente di bloccarli o rimuoverli tramite le impostazioni
            del proprio browser come indicato al paragrafo 7.
          </li>
          <li>
            <strong className="text-white">Cookie di preferenze, analitici, contenuti esterni e marketing</strong>:
            Sono installati o attivati sul dispositivo dell&apos;utente solo
            dopo l&apos;espressione di un consenso libero, specifico,
            informato e revocabile, tramite le opzioni del banner di primo
            accesso o del pannello di gestione dedicato (art. 6.1.a GDPR e
            normativa vigente in materia di cookie).
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          3. Categorie di cookie previste
        </h2>
        <p>
          Il Sito distingue le seguenti categorie di cookie o strumenti
          analoghi. Ogni categoria pu&ograve; essere gestita separatamente
          tramite il pannello &quot;Gestisci cookie&quot; nel footer, salvo
          la categoria dei tecnici necessari:
        </p>
        <ul className="mt-3 space-y-3 pl-5 marker:text-av-green [list-style:disc]">
          {cookieCategories.map((c) => (
            <li key={c.id}>
              <strong className="text-white">{c.label}:</strong> {c.description}
              {c.alwaysActive ? (
                <span className="mt-2 block text-xs text-av-green sm:ml-2 sm:mt-0 sm:inline">
                  Sempre attivi - non richiedono consenso.
                </span>
              ) : (
                <span className="mt-2 block text-xs text-av-muted sm:ml-2 sm:mt-0 sm:inline">
                  Installati solo previo consenso esplicito e specifico
                  dell&apos;utente tramite il gestore dei preferenze.
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          4. Cookie e tecnologie effettivamente presenti sul Sito
        </h2>
        <p>
          In occasione dell&apos;ultimo aggiornamento della presente Cookie
          Policy, le voci effettivamente configurate nell&apos;implementazione
          tecnica del Sito sono quelle riportate nella tabella seguente,
          ricavata direttamente dalle impostazioni del gestore dei consensi:
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-av-line text-left text-xs uppercase tracking-[0.14em] text-av-green">
                <th className="p-3 font-semibold">Nome</th>
                <th className="p-3 font-semibold">Tipo / Strumento</th>
                <th className="p-3 font-semibold">Categoria</th>
                <th className="p-3 font-semibold">Durata</th>
                <th className="p-3 font-semibold">Finalit&agrave;</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-av-line">
              {cookieTable.map((row) => (
                <tr key={row.name} className="align-top">
                  <td className="p-3 font-mono text-xs text-white">{row.name}</td>
                  <td className="p-3">{row.type}</td>
                  <td className="p-3">{row.category}</td>
                  <td className="p-3">{row.expiry}</td>
                  <td className="p-3">{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-av-muted sm:text-sm">
          Eventuali nuove categorie o nuovi strumenti saranno aggiunti alla
          tabella solo a partire dalla data della loro effettiva attivazione
          sul Sito e, ove necessitino di consenso, dopo l&apos;adeguamento
          del meccanismo di raccolta consenso secondo la normativa vigente.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          5. Gestione del consenso sul Sito
        </h2>
        <p>
          Al primo accesso, o quando il consenso memorizzato non &egrave; pi&ugrave;
          valido (es. dopo modifiche sostanziali alla presente policy, dopo
          aggiornamenti importanti, o a seguito della scadenza naturale del
          consenso), viene mostrato un pannello dedicato tramite cui l&apos;utente
          pu&ograve;:
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            Accettare tutte le categorie non necessarie in blocco.
          </li>
          <li>
            Rifiutare tutte le categorie non necessarie in blocco.
          </li>
          <li>
            Personalizzare le preferenze, accettando o rifiutando le singole
            categorie una ad una tramite l&apos;apposita sezione.
          </li>
        </ul>
        <p className="mt-3">
          Le preferenze cos&igrave; espresse sono memorizzate localmente sul
          dispositivo utente nello storage di primo partito (con la voce
          <span className="mx-1 font-mono text-xs text-white">av-consent</span>)
          e hanno validit&agrave; di 12 mesi dalla scelta, salvo revoca o modifica
          anticipata. Alla scadenza, in caso di consenso assente o non valido, o
          in presenza di modifiche sostanziali che introducono nuove
          finalit&agrave;, il pannello viene nuovamente mostrato e restano attivi
          i soli cookie necessari; le nuove finalit&agrave; restano disattivate
          fino a uno specifico consenso. Il consenso non viene mai rinnovato
          automaticamente per effetto della semplice navigazione, dello
          scorrimento della pagina o della chiusura del pannello.
        </p>
        <p className="mt-3">
          <strong className="text-white">Chiusura tramite la X.</strong> In
          assenza di una scelta valida, la chiusura del pannello (tramite la X,
          il tasto Esc o un click sullo sfondo) equivale al rifiuto di tutte le
          categorie facoltative: anche questa scelta viene memorizzata e il
          pannello non viene riproposto a ogni aggiornamento della pagina. Se
          l&apos;utente riapre volontariamente il pannello dopo aver gi&agrave;
          espresso preferenze valide, la chiusura non modifica le scelte
          registrate. La semplice chiusura del pannello, lo scorrimento o la
          navigazione non valgono in alcun caso come consenso ai cookie
          facoltativi.
        </p>
        <p className="mt-3">
          <strong className="text-white">Revoca e modifica.</strong> Le
          preferenze possono essere modificate o revocate in qualsiasi momento
          dalla voce &quot;Gestisci cookie&quot; presente nel footer del Sito,
          che riapre il pannello di gestione. Alla revoca di una categoria, i
          relativi strumenti facoltativi non vengono pi&ugrave; utilizzati e i
          contenuti esterni attivi (player YouTube) vengono rimossi. Le scelte
          tra schede del browser sono mantenute coerenti. Per rendere
          verificabile anche lato server la presenza di un consenso valido
          &egrave; utilizzato un cookie tecnico di primo partito, minimale e
          firmato (voce
          <span className="mx-1 font-mono text-xs text-white">av-consent-state</span>,
          categoria tecnici necessari), coerente con la versione e la durata del
          consenso e rimosso alla revoca.
        </p>
        <p className="mt-3">
          <strong className="text-white">Referral automatico del Programma Partner.</strong>{' '}
          Solo in presenza di un consenso alla categoria marketing, il Sito
          pu&ograve; persistere un cookie di primo partito firmato (voce
          <span className="mx-1 font-mono text-xs text-white">av-partner-ref</span>)
          che memorizza per 30&nbsp;giorni il codice Partner ricevuto tramite il
          parametro <span className="mx-1 font-mono text-xs text-white">?ref=</span>,
          per attribuire correttamente una futura adesione o vendita. In assenza,
          alla scadenza o alla revoca del consenso marketing il referral
          automatico non viene utilizzato; alla revoca il cookie viene eliminato.
          Il codice Partner eventualmente inserito volontariamente in fase di
          checkout &egrave; indipendente dal consenso marketing, ha precedenza sul
          referral automatico e funziona anche senza di esso.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          6. Link esterni e servizi di terze parti
        </h2>
        <p>
          Il Sito pu&ograve; contenere link esterni verso siti o strumenti di
          terze parti, tra cui in particolare:
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <strong className="text-white">Calendly</strong>: per la prenotazione
            di call informative, tramite link testuale verso calendly.com.
          </li>
          <li>
            <strong className="text-white">Stripe</strong>: per pagamenti,
            gestione abbonamenti e Customer Portal.
          </li>
          <li>
            <strong className="text-white">Profilo LinkedIn e Instagram</strong>
            : link verso i canali social ufficiali del Titolare.
          </li>
          <li>
            <strong className="text-white">Google (Auth)</strong>: per la
            procedura di login all&apos;area membri tramite account Google.
          </li>
        </ul>
        <p className="mt-2">
          Il semplice click su un link esterno, o la semplice navigazione verso
          un sito di terze parti, non installa automaticamente cookie di terze
          parti tramite questo Sito. Quando l&apos;utente, tramite link, redirect
          o autenticazione esterna, raggiunge un servizio di terze parti
          (Calendly, Stripe, pagine di Google, profili social e ogni altro
          dominio terzo), i cookie e gli strumenti di tracciamento impostati dal
          dominio di destinazione sono disciplinati dalle informative cookie e
          privacy di quel fornitore, che per tali trattamenti opera come titolare
          autonomo. Si rimanda pertanto alle rispettive informative per ogni
          dettaglio sulle tecnologie utilizzate.
        </p>
        <p className="mt-3">
          <strong className="text-white">Contenuti esterni incorporati (YouTube).</strong>{' '}
          Nella homepage e nell&apos;area membri possono essere presenti video
          ospitati su YouTube (Google). I player sono incorporati tramite il
          dominio{' '}
          <span className="mx-1 font-mono text-xs text-white">youtube-nocookie.com</span>,
          che riduce ma non elimina il trattamento di dati da parte di
          YouTube/Google. L&apos;iframe del player non viene caricato prima
          dell&apos;autorizzazione: fino ad allora non viene inviata alcuna
          richiesta a YouTube e, per la homepage, viene mostrata esclusivamente
          un&apos;anteprima locale dell&apos;immagine. La riproduzione pu&ograve;
          essere consentita tramite la categoria facoltativa &quot;Contenuti
          esterni&quot; oppure mediante un&apos;autorizzazione esplicita per il
          singolo video, senza obbligare ad accettare le categorie analitiche o
          marketing. Alla revoca della categoria, i player attivi vengono rimossi
          e non vengono caricati nuovi contenuti esterni.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          7. Disabilitazione dei cookie tramite impostazioni del browser
        </h2>
        <p>
          &Egrave; possibile disabilitare, bloccare o cancellare i cookie e
          gli elementi di storage locale direttamente dalle impostazioni del
          proprio browser o del proprio dispositivo. Istruzioni aggiornate
          sono disponibili sui siti ufficiali dei principali browser:
        </p>
        <ul className="mt-2 space-y-2 pl-5 marker:text-av-green [list-style:disc]">
          <li>
            <a href="https://support.google.com/chrome/answer/95647?hl=it" target="_blank" rel="noopener noreferrer" className="link-underline">
              Google Chrome
            </a>
          </li>
          <li>
            <a href="https://support.mozilla.org/it/kb/protezione-antitracciamento-avanzata-firefox-desktop" target="_blank" rel="noopener noreferrer" className="link-underline">
              Mozilla Firefox
            </a>
          </li>
          <li>
            <a href="https://support.apple.com/it-it/guide/safari/sfri11471/mac" target="_blank" rel="noopener noreferrer" className="link-underline">
              Apple Safari
            </a>
          </li>
          <li>
            <a href="https://support.microsoft.com/it-it/microsoft-edge/eliminare-i-cookie-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09" target="_blank" rel="noopener noreferrer" className="link-underline">
              Microsoft Edge
            </a>
          </li>
        </ul>
        <p className="mt-2">
          Si segnala che la disabilitazione dei cookie tecnici necessari o
          delle preferenze pu&ograve; compromettere o alterare il corretto
          funzionamento di alcune parti del Sito, inclusa la persistenza
          delle preferenze sul consenso cookie o alcuni stati di sessione.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          8. Modifiche alla Cookie Policy
        </h2>
        <p>
          Il Titolare si riserva il diritto di modificare la presente Cookie
          Policy in qualsiasi momento, anche in seguito a variazioni normative
          o all&apos;introduzione di nuove categorie di cookie o strumenti di
          tracciamento. In caso di modifiche sostanziali che introducono nuove
          categorie di cookie non necessari, sar&agrave; richiesto nuovamente
          il consenso dell&apos;utente secondo le modalit&agrave; di legge.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          9. Contatti
        </h2>
        <p>
          Per domande sulla Cookie Policy, sulle modalit&agrave; del consenso
          o per segnalazioni relative all&apos;utilizzo dei cookie sul Sito:
        </p>
        <p>
          <a href={`mailto:${siteConfig.contactEmail}`} className="link-underline">
            {siteConfig.contactEmail}
          </a>
        </p>
      </section>
    </LegalLayout>
  );
}
