import type { Metadata } from "next";
import { Pied } from "../composants/Pied";
import Inscription from "./Inscription";

export const metadata: Metadata = {
  title: "Buy a UK business — Shlomo.ai",
  description: "Register what you want to buy. When a UK owner who matches asks Shlomo to sell, a person at Shlomo contacts you. Free for buyers, for those taking control only.",
};

/**
 * Page publique des repreneurs (9 déc. 2026) : particuliers, search funds, sociétés et family offices qui veulent acheter.
 * Seuls les rachats de contrôle (50 % ou plus) : sans autorisation FCA, Shlomo ne place pas d'investissement minoritaire.
 * Chaque phrase est vraie du produit d'aujourd'hui : aucune vente réalisée, aucun chiffre ni témoignage inventé.
 */
export default function Page() {
  return (
    <div className="page">
      <header className="haut"><a className="logo" href="/">Shlomo.ai</a></header>

      <main className="hero">
        <h1>Looking to buy a business? <span>Tell us what you want.</span></h1>
        <p className="sous">
          Shlomo works with UK owners who want to sell their company. Register what you are looking for, and when an owner who matches asks us to sell,
          a person at Shlomo contacts you.
        </p>
        <a className="bouton" href="#register">Register as a buyer</a>
        <ul className="garanties">
          <li>Free for buyers</li>
          <li>For buyers taking control</li>
          <li>Withdraw at any time</li>
        </ul>
      </main>

      <section className="suite" aria-label="How it works">
        <b>How it works</b>
        <ol className="six">
          <li>You tell us the sectors, regions and price you are looking at</li>
          <li>An owner asks Shlomo to sell and signs our mandate online</li>
          <li>Shlomo checks who signs against Companies House and builds the file</li>
          <li>If the company matches what you told us, a person contacts you</li>
          <li>You sign a non-disclosure agreement before you see the name</li>
          <li>The owner decides whether to meet you</li>
        </ol>
      </section>

      <section className="vendre" aria-label="Who this is for">
        <div className="bloc questions">
          <h2>Before you register</h2>
          <details>
            <summary>Who can register?</summary>
            <p>Individuals who want to buy and run a company, search funds, companies buying another company, and family offices or investment firms taking control. You must intend to own at least half of the business you buy.</p>
          </details>
          <details>
            <summary>Why not minority investors or business angels?</summary>
            <p>Arranging minority investments is a regulated activity in the UK. Shlomo only introduces buyers who take control of a company, so we cannot register you to invest a minority stake.</p>
          </details>
          <details>
            <summary>Does it cost anything?</summary>
            <p>No. Registering and receiving companies is free for buyers. Shlomo is paid by the seller's side, only if a sale completes.</p>
          </details>
          <details>
            <summary>What will you send me?</summary>
            <p>Nothing automatic. When a company for sale matches what you told us, a person at Shlomo contacts you with an anonymous summary. Reply STOP at any time and we delete your registration.</p>
          </details>
        </div>

        <div className="bloc">
          <h2>Where we are.</h2>
          <p>Shlomo is new. It has not yet completed a sale, so you will not find figures or testimonials here until there are real ones. Mandates signed on our site are not yet legally binding: the final terms are being drafted.</p>
        </div>

        <div className="bloc" id="register">
          <h2>Register as a buyer.</h2>
          <p>A few quick questions, one at a time. A person reads every registration.</p>
          <Inscription />
        </div>
      </section>

      <Pied />
    </div>
  );
}
