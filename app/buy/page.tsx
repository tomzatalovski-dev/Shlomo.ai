import type { Metadata } from "next";
import { Logo } from "@/app/composants/Logo";
import { enJsonLd, faq } from "@/lib/donnees-structurees";
import { Pied } from "../composants/Pied";
import Inscription from "./Inscription";

export const metadata: Metadata = {
  title: "Buy a UK business: tell us what you want — Shlomo AI",
  description: "Tell Shlomo the sector, region and price you have in mind. When a UK owner who matches asks us to sell, a person contacts you. Free, for buyers taking control.",
  alternates: { canonical: "/buy" },
  openGraph: {
    title: "Buy a UK business: tell us what you want — Shlomo AI",
    description: "Tell us the sector, region and price. We contact you when an owner who matches wants to sell.",
    url: "/buy",
    images: ["/opengraph-image"],
  },
};

const QUESTIONS_REPRENEURS: [string, string][] = [
  ["Who can register?", "Individuals who want to buy and run a company, search funds, companies buying another company, and family offices or investment firms taking control. You must intend to own at least half of the business you buy."],
  ["Why not minority investors or business angels?", "Arranging minority investments is a regulated activity in the UK, and Shlomo is not authorised to do it. We only introduce buyers who take control of a company."],
  ["Does it cost anything?", "No. Registering is free, and so is hearing about a company that matches. Shlomo is paid by the owner, a one-off £49, and by the broker who completes the sale."],
  ["Why do you ask how I would pay?", "Because it is one of the first things an owner wants to know. A rough answer is enough, and \"not sure yet\" is fine. We may ask for proof before you meet an owner."],
  ["What will you send me?", "Nothing automatic. When a company for sale matches what you told us, a person at Shlomo contacts you with a summary that does not name it. Reply STOP at any time and we delete your registration."],
];

/**
 * Page publique des repreneurs (préparée le 9 déc. 2026, reprise le 29 déc. d'après l'étude de manda) : on part de ce que l'acheteur cherche.
 * Seuls les rachats de contrôle (50 % ou plus) : sans autorisation FCA, Shlomo ne place pas d'investissement minoritaire.
 * Chaque phrase est vraie du produit d'aujourd'hui : aucune vente réalisée, aucun chiffre ni témoignage inventé, pas de liste de sociétés à vendre.
 */
export default function Page() {
  return (
    <div className="page blanc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(faq(QUESTIONS_REPRENEURS)) }} />
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>

      <main className="hero">
        <h1>Looking to buy a business? <span>Tell us what you want.</span></h1>
        <p className="sous">
          Give us the sector, the region and the price you have in mind. When a UK owner who matches asks Shlomo to sell, a person contacts you.
        </p>
        <a className="bouton" href="#register">Tell us what you want</a>
        <ul className="garanties">
          <li>Free for buyers</li>
          <li>For buyers taking control</li>
          <li>Withdraw at any time</li>
        </ul>
      </main>

      <section className="vendre" aria-label="Register as a buyer">
        <div className="bloc" id="register">
          <h2>What are you looking for?</h2>
          <p>A few quick questions, one at a time. A person reads every registration.</p>
          <Inscription />
        </div>
      </section>

      <section className="suite" aria-label="How it works">
        <b>How it works</b>
        <ol className="six">
          <li>You tell us the sectors, regions and price you have in mind</li>
          <li>An owner asks Shlomo to sell and signs our mandate online</li>
          <li>Shlomo checks who signs against Companies House</li>
          <li>If the company matches, a person contacts you, without naming it</li>
          <li>You sign a confidentiality agreement before you see the name</li>
          <li>The owner decides whether to meet you</li>
        </ol>
      </section>

      <section className="vendre" aria-label="Questions">
        <div className="bloc questions">
          <h2>What buyers ask first</h2>
          {QUESTIONS_REPRENEURS.map(([q, r]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{r}</p>
            </details>
          ))}
        </div>

        <div className="bloc">
          <h2>Where we are.</h2>
          <p>Shlomo is new. It has not completed a sale yet, and there is no list of companies for sale to browse. Registering now means we know what you want when an owner who matches comes to us. We cannot promise when that will be.</p>
        </div>
      </section>

      <Pied />
    </div>
  );
}
