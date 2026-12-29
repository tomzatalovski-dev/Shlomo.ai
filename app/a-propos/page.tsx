import { DIRIGEANT } from "@/lib/marque";
import type { Metadata } from "next";
import { Pied } from "../composants/Pied";
import { Logo } from "@/app/composants/Logo";

export const metadata: Metadata = {
  title: "About us — Shlomo AI",
  description: "What Shlomo AI is: an AI tool that finds buyers for UK limited companies, the people behind it, and the rules it holds itself to.",
  alternates: { canonical: "/a-propos" },
};

export default function Page() {
  return (
    <div className="page epure blanc">
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <h1>About us.</h1>
            <p className="sous">Shlomo AI is an AI tool that finds buyers for UK limited companies. Behind it are people who review its work and answer for what it does.</p>
          </div>

          <article className="contrat legal">
            <section>
              <h2>The person who answers for it</h2>
              <p><b>{DIRIGEANT}</b>, CEO.</p>
            </section>
            <section>
              <h2>What Shlomo does</h2>
              <p>From the website or company number of a UK company, Shlomo writes its profile, finds the companies that would have a reason to buy it, identifies the person who decides at each one, and prepares the approach. The owner keeps four decisions: signing the mandate, setting the price, allowing their name to be given, and accepting or refusing an offer.</p>
            </section>
            <section>
              <h2>What we hold ourselves to</h2>
              <p>Nothing goes to a buyer without your agreement, and every message is reviewed by a person before it is sent.</p>
              <p>Your name is only given to a buyer who has signed a non-disclosure agreement, and only if you say yes.</p>
              <p>Every fact shown links to its source and has been checked against the page it comes from. When a piece of information is not public, we say so instead of estimating it.</p>
              <p>Shlomo takes no commission on your sale: the broker who completes it pays us a share of their fee. You pay us £49 once, when we start writing to your buyers, and we refund it if none of them wants to know more within 90 days. No payment is taken during the trial phase.</p>
            </section>
            <section>
              <h2>Where we are</h2>
              <p>The service is in a trial phase. Mandates and agreements signed on this site do not yet have legal effect: the final mandate is still being written.</p>
            </section>
          </article>
          <Pied />
        </main>
      </div>
    </div>
  );
}
