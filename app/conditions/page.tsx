import type { Metadata } from "next";
import { PageLegale } from "../composants/Pied";

export const metadata: Metadata = {
  title: "Terms of use — Shlomo AI",
  description: "The terms of use of Shlomo AI: what Shlomo does for owners of UK companies who want to sell, what it does not do, and what you owe it.",
  alternates: { canonical: "/conditions" },
};

export default function Page() {
  return (
    <PageLegale titre="Terms of use." chapeau="What Shlomo does for you, what it doesn't do, and what you owe it.">
      <section>
        <h2>The service</h2>
        <p>Shlomo finds, on behalf of an owner who wishes to sell their company, buyers who may want to acquire it, prepares the approach messages and supports the conversations until an offer is made. Shlomo acts as an intermediary: it has no power to bind the seller, who accepts or refuses each offer personally. Shlomo does not give investment, legal or tax advice.</p>
      </section>
      <section>
        <h2>What is free, what is paid</h2>
        <p>The company profile and the list of buyers are free. No commission on the sale is due to Shlomo from the owner. The sale is completed by an independent UK business broker whom the owner approves by name and with whom the owner agrees the broker's own terms; Shlomo is paid by that broker under a separate agreement.</p>
      </section>
      <section>
        <h2>The mandate</h2>
        <p>Active searching only starts once a written mandate, carrying a reference number, has been signed. It runs for twelve months. Every buyer Shlomo introduces is recorded with its date. [Clause to be approved by our solicitor.]</p>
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
        <h2>Ending the service</h2>
        <p>You can ask for your file to be withdrawn by writing to tom@shlomo.uk. Introductions already made remain covered by the mandate. [Governing law and jurisdiction to be specified by our solicitor.]</p>
      </section>
    </PageLegale>
  );
}
