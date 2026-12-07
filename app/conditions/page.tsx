import type { Metadata } from "next";
import { editeur, ou } from "@/lib/editeur";
import { PageLegale } from "../composants/Pied";

export const metadata: Metadata = { title: "Terms of use — Shlomo.ai" };

export default function Page() {
  const e = editeur();
  return (
    <PageLegale titre="Terms of use." chapeau="What Shlomo does for you, what it doesn't do, and what you owe it.">
      <section>
        <h2>The service</h2>
        <p>Shlomo finds, on behalf of an owner who wishes to sell their company, buyers who may want to acquire it, prepares the approach messages and supports the conversations until an offer is made. Shlomo acts as an intermediary: it has no power to bind the seller, who accepts or refuses each offer personally. Shlomo does not give investment, legal or tax advice.</p>
      </section>
      <section>
        <h2>What is free, what is paid</h2>
        <p>The company profile and the list of buyers are free. Nothing is due before the sale. If the sale completes with a buyer introduced by Shlomo, a fee of 5% of the sale price is due, with a minimum of £5,000, on the terms of the signed mandate. The fee is payable on completion of the sale, plus VAT where it applies. Shlomo invoices the seller; it never receives the sale price.</p>
      </section>
      <section>
        <h2>The mandate</h2>
        <p>Active searching only starts once a written mandate, carrying a reference number, has been signed. It runs for twelve months. The fee remains due for 24 months after each recorded introduction.</p>
      </section>
      <section>
        <h2>Indicative figures</h2>
        <p>Any range shown is a rough order of value calculated from filed accounts or from a figure you enter. It is neither a valuation nor a guaranteed price. The asking price given to buyers is the one the seller sets.</p>
      </section>
      <section>
        <h2>Artificial intelligence</h2>
        <p>The texts proposed by Shlomo are written by an artificial intelligence system and reviewed by a person before anything is sent. Messages sent to buyers say so.</p>
      </section>
      <section>
        <h2>Your commitments</h2>
        <p>You confirm that you have authority to act for the company or to sell its shares. You are responsible for the accuracy of the documents and figures you provide. If you are a buyer, you comply with the non-disclosure agreement you sign before learning the company's name.</p>
      </section>
      <section>
        <h2>Who we act for</h2>
        <p>Shlomo only acts on the sale of 50% or more of the voting shares of a company, or of the business itself, to a company or to individuals who will run it. It does not act on the sale of minority stakes or for groups of investors.</p>
      </section>
      <section>
        <h2>Ending the service</h2>
        <p>You can ask for your file to be withdrawn by writing to {ou(e.courriel, "contact address")}. Introductions already made remain covered by the mandate.</p>
      </section>
      <section>
        <h2>Law and courts</h2>
        <p>These terms and the mandate are governed by the law of England and Wales, and the courts of England and Wales have jurisdiction. If your company is registered in Scotland or Northern Ireland, you may also bring proceedings before the courts there.</p>
      </section>
    </PageLegale>
  );
}
