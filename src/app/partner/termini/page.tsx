import LegalLayout from '@/components/legal/LegalLayout';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { siteConfig } from '@/config/siteConfig';
import {
  PARTNER_COMMISSION_PERCENT,
  PARTNER_PAYOUT_THRESHOLD_EUR,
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

function LegalNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="not-prose my-4 flex items-start gap-3 rounded-2xl border border-av-yellow-deep/40 bg-av-yellow/[0.06] p-4 text-sm leading-relaxed text-av-yellow/90">
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-av-yellow" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold text-av-yellow">Clausola da validare professionalmente</p>
        <div className="mt-1">{children}</div>
      </div>
    </div>
  );
}

export default function PartnerTerminiPage() {
  return (
    <LegalLayout
      title="Regolamento Partner"
      subtitle="Condizioni del Programma Partner di AV-INVEST Research. Regolamento autonomo e distinto dai Termini e condizioni generali del sito."
    >
      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          1. Oggetto del Regolamento e avviso preliminare
        </h2>
        <p>
          Il presente Regolamento (il &ldquo;Regolamento&rdquo;) disciplina la partecipazione al
          Programma Partner di {siteConfig.legal.companyName} (il &ldquo;Gestore&rdquo;). Il
          Programma Partner &egrave; un insieme di condizioni aggiuntive e autonome rispetto ai
          Termini e condizioni generali del sito avinvestresearch.com (il &ldquo;Sito&rdquo;): in
          caso di contrasto, il presente Regolamento prevale limitatamente agli aspetti del
          Programma Partner.
        </p>
        <LegalNote>
          <p>
            Il presente Regolamento &egrave; redatto per descrivere il Programma Partner in modo
            trasparente, ma <strong className="text-av-yellow">deve essere sottoposto a
            validazione da un professionista abilitato</strong> (consulente legale e fiscale) prima
            dell&apos;apertura effettiva delle iscrizioni. In particolare devono essere verificati:
            il trattamento fiscale e contributivo delle commissioni maturate, la gestione dei
            compensi al di sotto della soglia, i rapporti con partner privi di partita IVA o di
            regime fiscale autonomo, e la corretta qualificazione del rapporto tra Gestore e
            partner. Nessuna clausola del presente documento intende escludere o limitare diritti
            inderogabili previsti dalla legge applicabile.
          </p>
        </LegalNote>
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
          4. Commissioni, maturazione e soglia di {PARTNER_PAYOUT_THRESHOLD_EUR} €
        </h2>
        <p>
          Al partner &egrave; riconosciuta una commissione pari al{' '}
          <strong className="text-white">{PARTNER_COMMISSION_PERCENT}%</strong> sulle vendite
          valide dei prodotti idonei venduti direttamente sul Sito, attribuite al link personale
          del partner. Sono esclusi gli acquisti effettuati su Amazon e su piattaforme di terze
          parti. Non sono previsti programmi punti, premi, livelli o bonus.
        </p>
        <p className="mt-2">
          La commissione matura solo a fronte di una vendita valida, ossia di un acquisto
          effettivamente pagato, non rimborsato, non annullato, non contestato e non riferibile a
          condotte vietate. Le vendite non valide non generano maturato. Il maturato &egrave;
          cumulativo e il payout pu&ograve; essere richiesto al raggiungimento della soglia minima
          di <strong className="text-white">{PARTNER_PAYOUT_THRESHOLD_EUR} €</strong>. Il Gestore
          pu&ograve; modificare l&apos;aliquota di commissione, i prodotti idonei e la soglia per
          il futuro, con effetto sulle vendite successive alla comunicazione della modifica, fermo
          restando il maturato gi&agrave; consolidato.
        </p>
        <LegalNote>
          <p>
            Vanno definite in sede di validazione professionale: la qualificazione fiscale delle
            commissioni, l&apos;eventuale trattamento IVA, gli obblighi di documentazione e la
            disciplina dei compensi maturati e non ancora erogati, compresi i compensi inferiori
            alla soglia. Il Gestore non garantisce alcun guadagno e non promette risultati
            economici.
          </p>
        </LegalNote>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
          5. Richiesta del payout e documentazione fiscale
        </h2>
        <p>
          Il payout viene erogato <strong className="text-white">su richiesta del partner</strong>,
          tramite bonifico bancario, dopo che il maturato valido ha raggiunto la soglia minima di{' '}
          {PARTNER_PAYOUT_THRESHOLD_EUR} €. La richiesta va inoltrata tramite i canali indicati dal
          Gestore, fornendo i dati necessari all&apos;identificazione e al pagamento.
        </p>
        <p className="mt-2">
          Per procedere al pagamento il partner deve fornire la documentazione fiscale richiesta
          dalla legge e dal Gestore. In assenza di tale documentazione il pagamento non pu&ograve;
          essere eseguito.
        </p>
        <LegalNote>
          <p>
            Deve essere verificato con un professionista abilitato il trattamento dei partner
            <strong className="text-av-yellow"> privi di partita IVA</strong> o di posizione
            fiscale autonoma, la corretta modalit&agrave; di documentazione dei compensi, gli
            obblighi di ritenuta o contributivi eventualmente applicabili e le soglie di esenzione.
            La formulazione definitiva di questa clausola &egrave; subordinata a tale verifica.
          </p>
        </LegalNote>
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
