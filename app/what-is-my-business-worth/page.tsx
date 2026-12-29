import type { Metadata } from "next";
import { Pied } from "../composants/Pied";
import { Estimateur } from "../composants/Estimateur";
import { enJsonLd, faq } from "@/lib/donnees-structurees";
import { MULTIPLE_PETITES, MULTIPLE_TOUTES, QUESTIONS, SOURCE_MULTIPLES } from "@/lib/valeur-outil";
import { Logo } from "@/app/composants/Logo";

const TITRE = "Business valuation calculator";
const DESCRIPTION = "Type your EBITDA and see what UK companies of your size sold for: published median multiples (MarktoMarket, H1 2026), with an honest range, not a valuation.";

export const metadata: Metadata = {
  title: "UK business valuation calculator: estimate your company's value from EBITDA — Shlomo AI",
  description: DESCRIPTION,
  alternates: { canonical: "/what-is-my-business-worth" },
  openGraph: { title: TITRE, description: DESCRIPTION, url: "/what-is-my-business-worth", images: ["/opengraph-image"] },
};



/** Page outil gratuite : un repère public et sourcé, puis le chemin vers /explore. Aucun prix promis. */
export default function Page() {
  return (
    <div className="page epure blanc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(faq(QUESTIONS)) }} />
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <h1>{TITRE}</h1>
            <p className="sous">Type your yearly EBITDA. You get what it comes to at the median multiples paid in recent UK business sales. It is a reference point, not a valuation and not a price.</p>
          </div>
          <Estimateur />
          <article className="contrat legal">
            <section>
              <h2>Where the multiples come from</h2>
              <p>Both figures are medians of enterprise value to EBITDA for UK sales completed between January and June 2026: {MULTIPLE_PETITES}× for sales under £2.5m (a provisional figure) and {MULTIPLE_TOUTES.toFixed(1)}× for all sales under £250m.</p>
              <p>Source: <a href={SOURCE_MULTIPLES.url} rel="noopener" target="_blank">{SOURCE_MULTIPLES.titre}</a>, {SOURCE_MULTIPLES.editeur}, published 27 July 2026.</p>
            </section>
            <section>
              <h2>What this leaves out</h2>
              <p>Cash in the bank, debt, the salary the owner pays themself, how much depends on the owner personally, customer concentration, property and the sector. Each of these can move the price a long way, up or down. Half of the sales in each group were agreed below the median, half above.</p>
              <p>How buyers work out the multiple, with a worked example: <a href="/blog/what-is-my-company-worth">What is my UK company worth?</a></p>
            </section>
            <section>
              <h2>Questions</h2>
              {QUESTIONS.map(([q, r]) => (
                <div key={q}><h3>{q}</h3><p>{r}</p></div>
              ))}
            </section>
            <section>
              <h2>See who could buy your company</h2>
              <p>From your company number, Shlomo reads your filed accounts at Companies House and lists the companies that would have a reason to acquire yours. It takes about a minute and costs nothing.</p>
              <p><a className="bouton" href="/explore">Find my likely buyers</a></p>
            </section>
          </article>
          <Pied />
        </main>
      </div>
    </div>
  );
}
