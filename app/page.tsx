import type { Metadata } from "next";
import { Pied } from "./composants/Pied";
import { Recherche } from "./composants/Recherche";
import { Icone } from "./composants/Icone";
import { enJsonLd, faq, service } from "@/lib/donnees-structurees";
import { Logo } from "@/app/composants/Logo";

export const metadata: Metadata = { alternates: { canonical: "/" }, openGraph: { url: "/" } };

/** Les craintes du dirigeant, auxquelles les meilleurs courtiers répondent dès l'accueil. Chaque réponse est vraie du code d'aujourd'hui. */
const QUESTIONS: [string, string][] = [
  ["Who finds out that I'm thinking of selling?", "No one, until you decide. Buyers are approached without your name or your town. Your name is only given to a buyer who has signed a confidentiality agreement, and only if you say yes."],
  ["How do I find a buyer for my UK company?", "Start with the companies that have a reason to buy yours: competitors, suppliers and customers, groups expanding into your area or your trade, and investors building a group. Shlomo searches them on Companies House from your website or company number, ranks them, gives the reason each one could want your company and finds the person who decides there. Your name stays hidden until you say yes."],
  ["What happens to my staff and my company's name?", "That is settled between you and the buyer, and you can make it a condition. If you sell the shares, the company itself carries on and your staff keep the same employer. If only the business and its assets are sold, staff usually move to the buyer on their existing terms, under rules known as TUPE. You see every offer before you accept it, so you can turn down a buyer whose plans don't suit you. Nobody can promise what a buyer will do years later: have what matters to you written into the contract."],
  ["What if I'm not ready to sell?", "Your company profile and your list of buyers are free and commit you to nothing. Nothing is sent to anyone before you sign the mandate. You can leave your email and come back when the time is right."],
  ["What if I already have a buyer in mind?", "Shlomo takes no commission either way. You can strike any company off your list before it is contacted, and nothing stops you selling to someone you found yourself."],
  ["How is Shlomo paid?", "You pay £49 once, only when we start writing to your buyers, and we refund it if none of them says in writing within 90 days that they want to know more. Shlomo takes no commission on your sale: an established UK broker you approve completes the sale and pays Shlomo out of their own fee. The broker agrees their terms with you before any work starts."],
  ["What exactly do you promise for £49?", "That at least one company we approached for you says in writing, within 90 days of your payment, that it wants to know more about your business. If not, your £49 comes back without you having to ask. A refusal or an automatic reply does not count. We do not promise a sale or a price: nobody honestly can. We are in a trial phase and take no payment yet."],
  ["Is it a machine talking to my buyers?", "Shlomo's software does the research and writes the messages. A person on our team reviews every message before it is sent, and nothing goes out without your agreement."],
  ["Who is behind Shlomo?", "Shlomo's software does the research and the writing; a person reviews its work and answers for it. The service is new and in its trial phase: we are opening it to our first owners, and our About page says plainly what is not finished yet."],
];

/** Une vraie analyse (7 déc. 2026, une société de boissons britannique), chiffres relevés sur l'écran de fin. Noms cachés. */
const RELEVE: [string, string][] = [
  ["8,997", "companies in its market"],
  ["1,171", "screened on the register"],
  ["6", "buyers ranked"],
  ["5", "decision makers found"],
];
const ETAPES_RELEVE = [
  ["Read the company", "on Companies House and its website"],
  ["Defined 3 buyer profiles", "who would gain the most from buying it"],
  ["Ranked 6 buyers", "each with the reason it could want this company"],
  ["Found 5 decision makers", "the person who can say yes, at each buyer"],
  ["Wrote the first approach", "without the owner's name, ready for review"],
];

export default function Accueil() {
  return (
    <div className="page accueil">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(faq(QUESTIONS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: enJsonLd(
            service({
              nom: "Find buyers for a UK company",
              description: "From a website or Companies House number, Shlomo profiles a UK company, ranks the companies with a reason to buy it and finds the person who decides at each one. Free to see your buyers; £49 once when the approaches start, refunded if no buyer shows interest within 90 days. No commission to Shlomo.",
              chemin: "/",
              public: "Owners of UK limited companies who are thinking of selling",
            }),
          ),
        }}
      />
      <header className="haut haut-accueil">
        <a className="logo" href="/"><Logo /></a>
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#trust">Why trust it</a>
          <a href="#pricing">Pricing</a>
          <a href="#questions">Questions</a>
        </nav>
        <a className="bouton petit" href="#q">Find my buyers</a>
      </header>

      <main className="hero">
        <h1>
          The first LLM that really <span>helps you find a buyer.</span>
        </h1>
        <p className="sous">
          Selling your UK business? Enter your website or company number. In minutes, Shlomo finds the UK companies with a real reason to buy yours, and the person who decides at each one.
        </p>

        <Recherche />

        <ul className="garanties">
          <li><Icone nom="livre" />No commission to Shlomo</li>
          <li><Icone nom="cache" />Your name stays hidden from buyers</li>
          <li><Icone nom="accord" />Nothing is sent without your yes</li>
        </ul>
      </main>

      <section className="releve" aria-labelledby="releve-titre">
        <div className="releve-tete">
          <h2 id="releve-titre">What Shlomo found in 1 min 14 s</h2>
          <p>A real analysis, run on 7 December 2026 for a UK drinks company. Names are hidden here; the figures are the ones on its screen.</p>
        </div>
        <div className="releve-ecran">
          <p className="releve-fini"><i aria-hidden="true" /> Done in 1 min 14 s · 6 buyers found</p>
          <dl className="releve-chiffres">
            {RELEVE.map(([n, l]) => (
              <div key={l}><dt>{l}</dt><dd>{n}</dd></div>
            ))}
          </dl>
          <ol className="releve-etapes">
            {ETAPES_RELEVE.map(([t, d]) => (
              <li key={t}><b>{t}</b><span>{d}</span></li>
            ))}
          </ol>
          <p className="releve-note">One of the top buyers had already bought a company before.</p>
        </div>
      </section>

      <section className="vendre" aria-label="Why Shlomo">
        <div className="bloc" id="how">
          <h2>Three steps. You decide, Shlomo does the legwork.</h2>
          <ol className="trois">
            <li>
              <b>Enter your website or company number</b>
              <p>Free, with no account to create. Shlomo reads your company on the official register and on your website.</p>
            </li>
            <li>
              <b>See who could buy your company</b>
              <p>Companies in your trade or a related one, your size or larger, each with the reason it could want yours and the person who decides.</p>
            </li>
            <li>
              <b>Say yes, and Shlomo does the legwork</b>
              <p>Once you sign the mandate, Shlomo approaches each buyer without your name, follows up, and brings you the offers. You accept or refuse each one, and an established UK broker you approve by name takes the sale to completion.</p>
            </li>
          </ol>
        </div>

        <div className="bloc" id="trust">
          <h2>Everything Shlomo tells you can be checked.</h2>
          <ul className="preuves">
            <li>
              <Icone nom="registre" taille={22} />
              <b>Real companies only</b>
              <p>Every buyer comes from Companies House, the official register of UK companies. Every fact shows its source.</p>
            </li>
            <li>
              <Icone nom="signature" taille={22} />
              <b>Only you can sign for your company</b>
              <p>Before a mandate is accepted, the signer's name is checked against the directors and owners listed on the register.</p>
            </li>
            <li>
              <Icone nom="cache" taille={22} />
              <b>Your name stays hidden</b>
              <p>It is only given to a buyer who has signed a confidentiality agreement, and only if you say yes.</p>
            </li>
            <li>
              <Icone nom="relu" taille={22} />
              <b>A person reviews every message</b>
              <p>Nothing leaves without your agreement, and you see who has opened your documents.</p>
            </li>
          </ul>
        </div>

        <div className="bloc">
          <h2>You make the decisions. Shlomo does the work.</h2>
          <p>Your part starts with one line. The research a broker would do by hand, Shlomo does for you, and nothing happens without your yes.</p>
          <div className="partage">
            <div>
              <span>You decide</span>
              <ul>
                <li>Enter your website or company number</li>
                <li>Strike any company off your list</li>
                <li>Sign the mandate, only when you are ready</li>
                <li>Say yes or no to each buyer and each offer</li>
                <li>Choose the broker who completes the sale</li>
              </ul>
            </div>
            <div>
              <span>Shlomo does the work</span>
              <ul>
                <li>Reads your company on Companies House and your website</li>
                <li>Searches your market and ranks the companies with a reason to buy</li>
                <li>Finds the person who decides at each one</li>
                <li>Writes every approach without your name, reviewed by a person</li>
                <li>Follows up and brings you the offers</li>
                <li>Prepares the file your broker needs</li>
              </ul>
            </div>
          </div>
          <a className="bouton" href="#q">See who could buy my company</a>
        </div>

        <div className="bloc prix" id="pricing">
          <h2>£49, once. A buyer who wants to know more, or your money back.</h2>
          <p>Seeing your profile and your ranked buyers is free. You pay £49 once, only when we start writing to your buyers, without naming you. If none of them says in writing within 90 days that they want to know more, we refund you without you having to ask. We are in a trial phase: no payment is taken yet.</p>
          <p>The rest of our income comes from the broker. When a buyer is ready, an established UK broker you approve by name completes the sale, on a fee you agree with them before any work starts. Shlomo receives a share of that fee for bringing them a prepared sale: it comes out of their fee, not on top of it.</p>
          <dl className="exemple-prix">
            <div><dt>Your company profile, your ranked buyers, the person who decides at each one, your report</dt><dd>Free</dd></div>
            <div><dt>Writing to your buyers and following up, for twelve months</dt><dd>£49 once</dd></div>
            <div><dt>If no buyer wants to know more within 90 days</dt><dd>£49 back</dd></div>
            <div><dt>Commission to Shlomo when your company sells</dt><dd>£0</dd></div>
            <div><dt>The broker who completes your sale</dt><dd>Their own fee, agreed with you first</dd></div>
          </dl>
          <a className="bouton" href="#q">Find my buyers</a>
        </div>

        <div className="bloc" id="guides">
          <h2>Selling in the next year or two? One date matters.</h2>
          <p>On 6 April 2027, the lifetime limit of Business Asset Disposal Relief falls from £1 million to £500,000. On a £1 million gain, selling after that date can cost a higher-rate taxpayer around £30,000 more in tax. Finding the right buyer is the step that takes longest.</p>
          <ul className="guides">
            <li><a href="/blog/selling-before-april-2027">Selling your UK company? The tax relief that halves on 6 April 2027</a></li>
            <li><a href="/blog/who-buys-a-uk-company">Who actually buys a £1m to £10m UK company? The six buyers to look for</a></li>
          </ul>
        </div>

        <div className="bloc questions" id="questions">
          <h2>The questions owners ask first</h2>
          {QUESTIONS.map(([q, r]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{r}</p>
            </details>
          ))}
        </div>

        <div className="bloc fin">
          <h2>See who could buy your company.</h2>
          <p>A website or a company number is all it takes. Seeing your buyers is free and commits you to nothing.</p>
          <a className="bouton" href="#q">Find my buyers</a>
        </div>
      </section>

      <p className="pied">Shlomo is an artificial intelligence. Its figures are indicative and do not replace your accountant or a professional valuation. The service is in a trial phase: see <a href="/a-propos">About us</a>.</p>
      <Pied />
    </div>
  );
}
