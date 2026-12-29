import { contact } from "@/lib/contact";
import type { Metadata } from "next";
import { Pied } from "../composants/Pied";
import Partenaire from "./Partenaire";
import { enJsonLd, faq, service } from "@/lib/donnees-structurees";
import { Logo } from "@/app/composants/Logo";

export const metadata: Metadata = {
  title: "Sell-side introductions for UK business brokers — Shlomo AI",
  description: "Shlomo finds UK owners who want to sell, checks the signatory and prepares the deal file. You complete the sale and share part of your fee only on completion.",
  alternates: { canonical: "/brokers" },
  openGraph: {
    title: "Sell-side introductions for UK business brokers — Shlomo AI",
    description: "UK owners who want to sell, with the file already done. Paid only on completion.",
    url: "/brokers",
    images: ["/opengraph-image"],
  },
};

const QUESTIONS_COURTIERS: [string, string][] = [
  ["How do we pay Shlomo?", "No retainer, no monthly fee, no charge per introduction. If a business we introduced to you is sold, you pay Shlomo a share of the fee you earn on that sale, after completion. The share, and how long an introduction counts, are agreed in writing with each broker before the first introduction."],
  ["Does the owner pay Shlomo as well?", "Only a one-off £49 for approaching buyers, refunded if none of them shows interest within 90 days. Shlomo takes no commission from the owner. Your fee, agreed with the owner before any work starts, is the only commission the owner pays on the sale."],
  ["Do you approach anyone in our name?", "No. Shlomo writes to owners and buyers in its own name only, and never uses your firm's name without your written agreement."],
  ["Who owns the client relationship?", "Once the owner agrees to be introduced, you deal with them directly and agree your own terms. Shlomo stays available for the file and the buyers it has found, and never decides the price."],
  ["Who checks the owner's identity?", "Shlomo matches the signatory to the Companies House register before accepting a mandate, and a person reviews each file. That check does not prove on its own who signed, so your usual client due diligence still applies."],
];

/**
 * Page publique pour les courtiers britanniques (modèle apporteur d'affaires, 7 déc. 2026).
 * Chaque phrase est vraie du produit d'aujourd'hui : aucune vente réalisée, aucun chiffre ni témoignage inventé.
 * La part reversée n'est pas chiffrée ici : elle se fixe par écrit avec chaque courtier.
 */
export default function Page() {
  const c = contact();
  return (
    <div className="page blanc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(faq(QUESTIONS_COURTIERS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: enJsonLd(
            service({
              nom: "Sell-side introductions for UK business brokers",
              description: "Shlomo finds owners of UK companies who want to sell, checks the signatory against Companies House, prepares the deal file and identifies the buyers. The broker completes the sale and shares part of their fee only on completion. No upfront fee.",
              chemin: "/brokers",
              public: "UK business brokers and M&A advisers",
            }),
          ),
        }}
      />
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>

      <main className="hero">
        <h1>Owners who want to sell, <span>with the file already done.</span></h1>
        <p className="sous">
          For UK business brokers. Shlomo finds owners ready to sell, checks who signs, prepares the deal file and lines up the buyers.
          You take the sale to completion, and share part of your fee with us only if it completes.
        </p>
        <a className="bouton" href="#partner">Become a partner broker</a>
        <ul className="garanties">
          <li>No upfront fee</li>
          <li>Paid only on completion</li>
          <li>The owner approves you by name first</li>
        </ul>
      </main>

      <section className="suite" aria-label="How it works">
        <b>How it works</b>
        <ol className="six">
          <li>You tell us where you work and which businesses you take on</li>
          <li>An owner asks Shlomo to sell and signs our mandate online</li>
          <li>Shlomo checks the signatory, builds the file and finds the buyers</li>
          <li>The owner approves you by name before anything is shared</li>
          <li>You meet them, agree your terms and run the sale</li>
          <li>On completion, you pay Shlomo its agreed share of your fee</li>
        </ol>
      </section>

      <section className="vendre" aria-label="What you receive">
        <div className="bloc">
          <h2>What you receive with each introduction.</h2>
          <p>You start where most of the work is usually still ahead of you: with an owner who has already said yes, a checked file and a list of buyers.</p>
        </div>

        <ul className="preuves quatre">
          <li>
            <b>An owner who has said yes</b>
            <p>The owner of a UK limited company has asked Shlomo to find a buyer and signed our mandate online. Their file reaches you only after they have approved your firm by name, and the date is recorded.</p>
          </li>
          <li>
            <b>A checked signatory</b>
            <p>Before a mandate is accepted, the signatory's name is checked against Companies House: current director or person with significant control, active company, recent changes flagged. A person at Shlomo reviews every file. It does not replace your own client due diligence.</p>
          </li>
          <li>
            <b>A deal file ready on day one</b>
            <p>A one-page summary in the owner's words (why they sell, when, shares or assets, staff, premises), their figures and adjustments, the documents they have uploaded (accounts, staff list, lease, contracts; their ID is shown to you directly for your money-laundering check, never sent through Shlomo), and the proof of origin and consent. One document you can print, files in one archive.</p>
          </li>
          <li>
            <b>Buyers already identified</b>
            <p>A ranked list of companies with a specific reason to buy, each with the reason and the person who decides. Buyers are approached without the owner's name; every message and every signed NDA is in the file, and Shlomo keeps working the list after hand-over.</p>
          </li>
        </ul>

        <div className="bloc">
          <h2>Who does what</h2>
          <div className="partage">
            <div>
              <span>You</span>
              <ul>
                <li>Meet the owner and agree your own engagement with them</li>
                <li>Value the business</li>
                <li>Negotiate, from offer to heads of terms</li>
                <li>Take the sale to completion with the solicitors</li>
              </ul>
            </div>
            <div>
              <span>Shlomo</span>
              <ul>
                <li>Finds owners who want to sell</li>
                <li>Checks the signatory against Companies House</li>
                <li>Builds the deal file</li>
                <li>Finds the buyers and the person who decides at each one</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="bloc questions">
          <h2>What brokers ask first</h2>
          {QUESTIONS_COURTIERS.map(([q, r]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{r}</p>
            </details>
          ))}
        </div>

        <div className="bloc">
          <h2>Where we are.</h2>
          <p>Shlomo is new. It has not yet introduced a business to a broker or completed a sale, so you will not find figures or testimonials here until there are real ones. Mandates signed on our site are not yet legally binding: the final terms are being drafted. We are looking for a small number of brokers to work with from the start.</p>
        </div>

        <div className="bloc" id="partner">
          <h2>Become a partner broker.</h2>
          <p>Tell us where you work and what you take on. A person will reply; nothing is sent to you automatically.</p>
          <p>Or write directly to {c.nom}, CEO: <a href={`mailto:${c.courriel}`}>{c.courriel}</a>.</p>
          <Partenaire />
        </div>
      </section>

      <Pied />
    </div>
  );
}
