import type { Metadata } from "next";
import { Pied } from "./composants/Pied";
import { Recherche } from "./composants/Recherche";
import { Icone } from "./composants/Icone";
import { enJsonLd, faq, service } from "@/lib/donnees-structurees";

export const metadata: Metadata = { alternates: { canonical: "/" }, openGraph: { url: "/" } };

/** Les craintes du dirigeant, auxquelles les meilleurs courtiers répondent dès l'accueil. Chaque réponse est vraie du code d'aujourd'hui. */
const QUESTIONS: [string, string][] = [
  ["Who finds out that I'm thinking of selling?", "No one, until you decide. Buyers are approached without your name or your town. Your name is only given to a buyer who has signed a confidentiality agreement, and only if you say yes."],
  ["What if I'm not ready to sell?", "Your company profile and your list of buyers are free and commit you to nothing. Nothing is sent to anyone before you sign the mandate. You can leave your email and come back when the time is right."],
  ["What if I already have a buyer in mind?", "There is no commission to Shlomo either way. You can strike any company off your list before it is contacted, and nothing stops you selling to someone you found yourself."],
  ["How is Shlomo paid?", "Shlomo takes no commission on your sale. It finds your buyers and prepares your file; an established UK broker you approve completes the sale and pays Shlomo out of their own fee. The broker agrees their terms with you before any work starts."],
  ["Is it a machine talking to my buyers?", "Shlomo's software does the research and writes the messages. A person on our team reviews every message before it is sent, and nothing goes out without your agreement."],
  ["Who is behind Shlomo?", "Shlomo's software does the research and the writing; a person reviews its work and answers for it. The service is new and in its trial phase: we are opening it to our first owners, and our About page says plainly what is not finished yet."],
];

/** Une vraie analyse (7 déc. 2026, une société de boissons britannique), chiffres relevés sur l'écran de fin. Noms cachés. */
const RELEVE: [string, string][] = [
  ["8,997", "companies in its market"],
  ["1,171", "examined one by one"],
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
              description: "From a website or Companies House number, Shlomo profiles a UK company, ranks the companies with a reason to buy it and finds the person who decides at each one. Free for the owner; no commission to Shlomo.",
              chemin: "/",
              public: "Owners of UK limited companies who are thinking of selling",
            }),
          ),
        }}
      />
      <header className="haut haut-accueil">
        <a className="logo" href="/">Shlomo<span> AI</span></a>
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
          Selling your business <span>has never been this simple.</span>
        </h1>
        <p className="sous">
          Enter your website or your company number. Shlomo finds the companies with a real reason to buy yours, in minutes, and does the legwork for you.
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
          <h2>What you do, what Shlomo does</h2>
          <div className="partage">
            <div>
              <span>You</span>
              <ul>
                <li>Give your website or company number</li>
                <li>Sign the mandate</li>
                <li>Set your price and upload your documents</li>
                <li>Say yes or no to each buyer and each offer</li>
                <li>Approve the broker who completes the sale</li>
              </ul>
            </div>
            <div>
              <span>Shlomo</span>
              <ul>
                <li>Understands your company and its market</li>
                <li>Finds and ranks the buyers</li>
                <li>Identifies the person who decides and writes the approach</li>
                <li>Follows up and handles the conversations up to the offer</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="bloc prix" id="pricing">
          <h2>No commission to Shlomo.</h2>
          <p>Your company profile, your list of buyers and your file are free. When you are ready, an established UK broker you approve by name completes the sale on terms you agree with them, and pays Shlomo out of their own fee.</p>
          <dl className="exemple-prix">
            <div><dt>Today</dt><dd>£0</dd></div>
            <div><dt>Commission to Shlomo when your company sells</dt><dd>£0</dd></div>
            <div><dt>No sale</dt><dd>£0</dd></div>
            <div><dt>The broker who completes your sale</dt><dd>Their own fee, agreed with you first</dd></div>
          </dl>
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
          <p>A website or a company number is all it takes. It is free and commits you to nothing.</p>
          <a className="bouton" href="#q">Find my buyers</a>
        </div>
      </section>

      <p className="pied">Shlomo is an artificial intelligence. Its figures are indicative and do not replace your accountant or a professional valuation. The service is in a trial phase: see <a href="/a-propos">About us</a>.</p>
      <Pied />
    </div>
  );
}
