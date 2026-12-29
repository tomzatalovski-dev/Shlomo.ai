import { DIRIGEANT } from "@/lib/marque";
import type { Metadata } from "next";
import { Pied } from "../composants/Pied";
import { Logo } from "@/app/composants/Logo";

export const metadata: Metadata = {
  title: "For the accountant of a business owner — Shlomo AI",
  description: "Your client is looking for a buyer with Shlomo AI: what it does, what it does not do, and what remains with you as their accountant.",
  alternates: { canonical: "/accountant" },
};

/** Ce que l'expert-comptable d'un cédant doit savoir : ce que fait Shlomo, ce qui reste de son ressort, ce que son client paie. */
export default function Page() {
  return (
    <div className="page epure blanc">
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <h1>Your client is looking for a buyer with Shlomo.</h1>
            <p className="sous">This page is written for you, their accountant. It says what we do, what we do not do, and what remains with you.</p>
          </div>

          <article className="contrat legal">
            <section>
              <h2>What Shlomo does</h2>
              <p>From the company number, Shlomo writes a profile of the business using Companies House data and filed accounts, then looks for the companies that would have a reason to acquire it: same trade, region, size, balance sheet, and changes of control already on the public record.</p>
              <p>For each buyer selected, Shlomo identifies the right person, prepares a first message that names neither your client nor their town, then follows the replies through to a meeting.</p>
            </section>
            <section>
              <h2>How confidentiality is kept</h2>
              <p>Your client sees the list of buyers and removes anyone they like before anything is sent.</p>
              <p>A buyer learns the name of the business only after signing a confidentiality agreement, and only if your client gives the go-ahead, buyer by buyer.</p>
              <p>Every message is reviewed by a person before it goes out.</p>
            </section>
            <section>
              <h2>What remains with you</h2>
              <p>The valuation. Shlomo gives an order of magnitude from filed accounts. It is not a valuation: adjustments, cash, debt and the owner's remuneration are yours to assess.</p>
              <p>The tax treatment of the sale, the preparation of accounts and of the documents the buyer asks for, and the review of the legal documents with your client's solicitor.</p>
              <p>Shlomo never decides a price: only your client accepts or declines an offer.</p>
            </section>
            <section>
              <h2>What your client pays</h2>
              <p>£49 once, when Shlomo starts writing to the buyers, refunded if none of them says in writing within 90 days that they want to know more. No payment is taken during the trial phase.</p>
              <p>No commission to Shlomo. An established UK broker the owner approves completes the sale on terms agreed with the owner, and pays Shlomo out of their own fee.</p>
            </section>
            <section>
              <h2>Where we are</h2>
              <p>The service is in a trial phase. Engagements and agreements signed on this site are not yet legally binding: the final terms are still being written. No buyer is contacted on your client's behalf until that framework is in place.</p>
            </section>
            <section>
              <h2>Who answers for it</h2>
              <p><b>{DIRIGEANT}</b>, CEO.</p>
            </section>
          </article>
          <Pied />
        </main>
      </div>
    </div>
  );
}
