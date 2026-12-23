import LegalLayout from '@/components/legal/LegalLayout';
import type { Metadata } from 'next';
import Link from 'next/link';
import { siteConfig } from '@/config/siteConfig';
import {
  PARTNER_COMMISSION_PERCENT,
  PARTNER_PAYOUT_THRESHOLD_EUR,
  PARTNER_POINTS_EUR_PER_POINT,
} from '@/lib/partner/program-shared';

export const metadata: Metadata = {
  title: 'Regolamento Partner',
  description:
    'Regolamento del Programma Partner di AV-INVEST Research: adesione, autonomia del partner, commissioni, payout, rimborsi, prevenzione frodi, sospensioni, responsabilità e privacy.',
  alternates: { canonical: 'https://avinvestresearch.com/partner/termini' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
};

export default function PartnerTerminiPage() {
  return (
    <LegalLayout
      title="Regolamento Partner"
      subtitle="Condizioni del Programma Partner di AV-INVEST Research. Regolamento autonomo e distinto dai Termini e condizioni generali del sito."
    >
      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          1. Oggetto del Regolamento
        </h2>
        <p>
          Il presente Regolamento (il &ldquo;Regolamento&rdquo;) disciplina la partecipazione al
          Programma Partner di {siteConfig.legal.companyName} (il &ldquo;Gestore&rdquo;). Il
          Programma Partner &egrave; un insieme di condizioni aggiuntive e autonome rispetto ai
          Termini e condizioni generali del sito avinvestresearch.com (il &ldquo;Sito&rdquo;): in
          caso di contrasto, il presente Regolamento prevale limitatamente agli aspetti del
          Programma Partner.
        </p>
        <p className="mt-2">
          Il Regolamento descrive in modo completo e definitivo il funzionamento del Programma
          Partner: adesione, commissioni, punti informativi, liquidazioni e prevenzione frodi.
          Restano ferme tutte le tutele inderogabili previste dalla legge applicabile.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          2. Adesione volontaria
        </h2>
        <p>
          La partecipazione al Programma Partner &egrave; libera, volontaria e gratuita. Non
          comporta costi di ingresso, canoni, abbonamenti n&eacute; acquisti obbligatori. Il
          partner aderisce per propria autonoma scelta e pu&ograve; cessare la partecipazione in
          qualsiasi momento secondo quanto previsto dal presente Regolamento.
        </p>
        <p className="mt-2">
          Possono aderire esclusivamente le persone fisiche maggiorenni, di et&agrave; pari o
          superiore a 18 anni, con residenza fiscale in Italia. L&apos;adesione &egrave; soggetta
          ad approvazione manuale da parte del Gestore, che verifica il possesso dei requisiti
          previsti dal presente Regolamento prima di attivare il profilo del partner.
        </p>
        <p className="mt-2">
          L&apos;adesione non costituisce rapporto di lavoro, di agenzia, di associazione, di
          societ&agrave; o di collaborazione continuativa tra il partner e il Gestore. Il partner
          non &egrave; autorizzato a spendere, in alcun modo, il nome di {siteConfig.legal.companyName}
          come proprio o a presentarsi come rappresentante del Gestore.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          3. Autonomia del partner
        </h2>
        <p>
          Il partner opera in piena autonomia e sotto la propria esclusiva responsabilit&agrave;,
          con libert&agrave; di tempi, modalit&agrave; e canali di promozione, nel rispetto del
          presente Regolamento, della legge e dei diritti di terzi. Il partner non ha obblighi di
          risultato, di volume di vendita, di tempo minimo dedicato o di raggiungimento di
          obiettivi e non riceve alcun compenso fisso.
        </p>
        <p className="mt-2">
          Il partner si impegna a promuovere i prodotti secondo criteri di correttezza
          professionale e trasparenza, senza assumere iniziative o dichiarazioni che possano
          ingenerare nel pubblico aspettative di guadagno o di rendimento.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          4. Commissioni, punti informativi e soglia di {PARTNER_PAYOUT_THRESHOLD_EUR} €
        </h2>
        <p>
          Al partner &egrave; riconosciuta una commissione pari al{' '}
          <strong className="text-white">{PARTNER_COMMISSION_PERCENT}%</strong> sulle vendite
          valide dei prodotti idonei venduti direttamente sul Sito, attribuite al partner secondo
          i metodi di attribuzione di cui al presente articolo. La base commissionabile &egrave; costituita dall&apos;importo effettivamente
          pagato per la vendita, al netto dell&apos;IVA effettivamente addebitata nella transazione
          (rilevata da Stripe) e tenendo conto degli sconti applicati. Le commissioni di incasso
          addebitate da Stripe non vengono detratte dalla base commissionabile. Sono esclusi gli
          acquisti effettuati su Amazon e su piattaforme di terze parti.
        </p>
        <p className="mt-2">
          <strong className="text-white">Attribuzione delle vendite.</strong> L&apos;attribuzione
          della vendita al partner avviene secondo due metodi distinti: (i) il{' '}
          <strong className="text-white">codice Partner personale</strong>, inserito
          volontariamente dall&apos;acquirente nell&apos;apposito campo prima del pagamento; (ii) il{' '}
          <strong className="text-white">link personale</strong> del partner, che opera come
          referral automatico. Un codice Partner valido inserito volontariamente prevale sul
          referral automatico da link. Il referral automatico da link &egrave; riconosciuto solo in
          presenza del consenso dell&apos;acquirente ai cookie di marketing e per una durata di 30
          giorni dalla registrazione dell&apos;ultimo referral valido; in assenza di un codice volontario, prevale
          l&apos;ultimo referral valido registrato. Il codice Partner non &egrave; un codice sconto
          e non modifica il prezzo: ai fini della commissione, l&apos;attribuzione deve risultare
          registrata nella sessione di acquisto, salva la correzione di anomalie tecniche
          documentate.
        </p>
        <p className="mt-2">
          Il partner matura inoltre <strong className="text-white">punti informativi</strong> in
          ragione di 1 punto ogni <strong className="text-white">{PARTNER_POINTS_EUR_PER_POINT} €</strong>{' '}
          di volume netto valido cumulativo, arrotondato per difetto. I punti sono puramente
          informativi e di progresso: non costituiscono valuta, non sono convertibili in denaro e
          non generano alcun diritto a premi o pagamenti aggiuntivi rispetto alle commissioni. Non
          sono previsti livelli con effetti economici n&eacute; bonus.
        </p>
        <p className="mt-2">
          La commissione matura solo a fronte di una vendita valida, ossia di un acquisto
          effettivamente pagato, non rimborsato, non annullato, non contestato e non riferibile a
          condotte vietate. Le vendite non valide non generano maturato. Per gli abbonamenti
          idonei (Research Club) la commissione matura esclusivamente sul primo pagamento e non sui
          rinnovi. Il maturato &egrave; cumulativo e il payout pu&ograve; essere richiesto al
          raggiungimento della soglia minima di{' '}
          <strong className="text-white">{PARTNER_PAYOUT_THRESHOLD_EUR} €</strong>. Non &egrave;
          previsto alcun tetto massimo alle commissioni maturabili. Il Gestore pu&ograve; modificare
          l&apos;aliquota di commissione, i prodotti idonei e la soglia per il futuro, con effetto
          sulle vendite successive alla comunicazione della modifica, fermo restando il maturato
          gi&agrave; consolidato.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          5. Richiesta del payout e documentazione fiscale
        </h2>
        <p>
          Il payout viene erogato <strong className="text-white">su richiesta del partner</strong>,
          tramite bonifico bancario, dopo che il maturato valido ha raggiunto la soglia minima di{' '}
          {PARTNER_PAYOUT_THRESHOLD_EUR} €. La richiesta va inoltrata tramite i canali indicati dal
          Gestore, fornendo i dati necessari all&apos;identificazione e al pagamento. La richiesta di
          payout pu&ograve; essere presentata solo a condizione che il profilo del partner e il Programma
          Partner siano operativi, che l&apos;identit&agrave; del partner sia verificata e che i
          dati anagrafici, fiscali e bancari richiesti siano completi e corretti.
        </p>
        <p className="mt-2">
          Per procedere al pagamento il partner deve fornire la documentazione fiscale richiesta
          dalla legge e dal Gestore e disporre di una verifica dell&apos;identit&agrave; fiscale
          valida. In assenza di tale documentazione o di verifica fiscale valida il pagamento
          non pu&ograve; essere eseguito. I compensi maturati e non ancora erogati, compresi quelli inferiori alla soglia,
          restano registrati e riconosciuti al partner secondo il presente Regolamento.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          6. Rimborsi e vendite annullate
        </h2>
        <p>
          In caso di rimborso totale o parziale, annullamento, storno, chargeback o contestazione
          di un acquisto attribuito al partner, la relativa commissione non &egrave; dovuta e, se
          gi&agrave; maturata o erogata, viene annullata o rettificata. Il Gestore pu&ograve;
          compensare tali importi con il maturato corrente o futuro del partner.
        </p>
        <p className="mt-2">
          Eventuali rimborsi o diritti riconosciuti agli acquirenti dalla legge applicabile, ivi
          inclusi i diritti inderogabili dei consumatori, restano disciplinati dai Termini e
          condizioni generali del Sito e non incidono sulla qualificazione del rapporto con il
          partner, salvo quanto sopra in merito alla commissione.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          7. Prevenzione frodi e divieto di autoacquisti
        </h2>
        <p>
          Sono vietati: l&apos;autoacquisto o l&apos;acquisto tramite terzi riconducibili al
          partner al solo fine di generare commissioni; l&apos;uso di mezzi fraudolenti, identit&agrave;
          false o strumenti di pagamento non autorizzati; la creazione di account multipli; ogni
          condotta volta ad alterare la corretta attribuzione delle vendite.
        </p>
        <p className="mt-2">
          Il Gestore pu&ograve; verificare, anche a campione, l&apos;autenticit&agrave; delle
          vendite e delle attribuzioni. In presenza di sospetti fondati di frode o abuso, il
          Gestore pu&ograve; sospendere l&apos;accredito delle commissioni oggetto di verifica,
          sospendere o escludere il partner, fermo restando il diritto di rivalersi e di segnalare
          i fatti alle competenti autorit&agrave;.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          8. Promozioni lecite e divieto di promettere risultati finanziari
        </h2>
        <p>
          Il partner si impegna a promuovere i prodotti in modo corretto, veritiero e trasparente,
          nel rispetto delle normative applicabili in materia di pubblicit&agrave;, pratiche
          commerciali e comunicazioni finanziarie. &Egrave; vietata ogni forma di promozione
          ingannevole, inclusi ma non limitati a: annunci o dichiarazioni di guadagni certi o
          garantiti; promesse di rendimenti finanziari; presentazione dei prodotti come consulenza
          finanziaria, segnali di investimento o strumenti in grado di garantire profitti;
          utilizzo di testimonianze non veritiere o di dati inventati.
        </p>
        <p className="mt-2">
          I contenuti e i materiali promozionali forniti o indicati dal Gestore vanno utilizzati
          senza alterazioni che ne travisino il senso. Il partner &egrave; responsabile dei
          contenuti che pubblica in proprio nome.
        </p>
        <p className="mt-2">
          Il partner si impegna inoltre a rendere riconoscibili come comunicazioni commerciali i
          propri contenuti promozionali e a dichiarare in modo chiaro, corretto e non ingannevole
          la propria qualit&agrave; di partner del Programma e la possibilit&agrave; di percepire
          una commissione sulle vendite attribuite.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          9. Sospensioni, esclusione e cessazione del programma
        </h2>
        <p>
          Il Gestore pu&ograve; sospendere, escludere o cessare la partecipazione del singolo
          partner, o sospendere e cessare l&apos;intero Programma Partner, in caso di violazione
          del presente Regolamento, di condotte fraudolente o scorrette, di comunicazioni
          ingannevoli, di uso illecito del nome del Gestore o per motivi organizzativi e tecnici.
        </p>
        <p className="mt-2">
          In caso di interruzione del Programma o di esclusione del partner, il maturato valido
          gi&agrave; consolidato e non erogato resta riconosciuto nei limiti previsti dalla legge
          e dal presente Regolamento, salvo compensazioni per vendite non valide o contestazioni.
          La sospensione o cessazione del Programma <strong className="text-white">non comporta
          la cancellazione automatica dei saldi</strong>: la loro gestione segue le condizioni del
          presente Regolamento e la legge applicabile.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          10. Responsabilità del partner e obblighi inderogabili del Gestore
        </h2>
        <p>
          Il partner &egrave; l&apos;unico responsabile della propria attivit&agrave; promozionale
          e dei contenuti che pubblica, nonch&eacute; degli adempimenti fiscali, previdenziali e
          contabili relativi ai compensi percepiti, secondo la normativa applicabile. Il partner
          si impegna a manlevare il Gestore da pretese di terzi derivanti da condotte o contenuti
          del partner in violazione del Regolamento o della legge.
        </p>
        <p className="mt-2">
          Restano ferme e non derogabili tutte le responsabilit&agrave; che la legge pone
          inderogabilmente a carico del Gestore nei confronti dei partner e dei consumatori. Nulla
          nel presente Regolamento pu&ograve; essere interpretato come rinuncia preventiva a
          diritti inderogabili previsti dalla normativa applicabile.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          11. Privacy e gestione dei dati
        </h2>
        <p>
          Il Gestore tratta i dati personali dei partner (quali dati identificativi, dati di
          contatto e dati necessari al pagamento) per le finalit&agrave; di gestione del Programma
          Partner, della corretta erogazione delle commissioni e dell&apos;adempimento di
          obblighi di legge. Il trattamento avviene secondo il Regolamento (UE) 2016/679 (GDPR) e
          la normativa applicabile, nei termini descritti nella Privacy Policy del Sito.
        </p>
        <p className="mt-2">
          I dati sono trattati per il tempo necessario alle finalit&agrave; sopra indicate e nel
          rispetto dei termini di conservazione previsti dalla legge. L&apos;interessato
          pu&ograve; esercitare i diritti riconosciuti dalla normativa contattando il Gestore ai
          recapiti indicati di seguito.
        </p>
        <p className="mt-2">
          Il presente Regolamento non introduce tecnologie di tracciamento ulteriori rispetto a
          quelle gi&agrave; descritte nelle informative privacy e cookie pubblicate sul Sito. Le
          informative privacy e cookie saranno aggiornate solo in presenza di tecnologie di
          tracciamento effettivamente implementate.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          12. Modifiche, legge applicabile e contatti
        </h2>
        <p>
          Il Gestore pu&ograve; aggiornare il presente Regolamento dandone comunicazione tramite
          pubblicazione sul Sito. Le modifiche si applicano alle attivit&agrave; successive alla
          pubblicazione, fermo restando il maturato gi&agrave; consolidato. Il Regolamento
          &egrave; regolato dalla legge italiana; per ogni controversia si applicano le
          disposizioni inderogabili in materia di tutela dei consumatori e dei diritti
          riconosciuti dalla normativa UE e nazionale.
        </p>
        <p className="mt-2">
          Per richieste relative al Programma Partner puoi scrivere a{' '}
          <a href={`mailto:${siteConfig.contactEmail}`} className="link-underline">
            {siteConfig.contactEmail}
          </a>
          . Consulta anche le{' '}
          <Link href="/#faq" className="link-underline">
            FAQ
          </Link>{' '}
          e la pagina del{' '}
          <Link href="/partner" className="link-underline">
            Programma Partner
          </Link>
          .
        </p>
      </section>
    </LegalLayout>
  );
}
