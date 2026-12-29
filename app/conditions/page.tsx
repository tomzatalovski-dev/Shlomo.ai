import type { Metadata } from "next";
import { COURRIEL_CONTACT } from "@/lib/marque";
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
        <p>The company profile and the list of buyers are free. Approaching the buyers costs £49, paid once, when Shlomo starts writing to them and after the owner has confirmed it. If no company approached says in writing, within 90 days of that payment, that it wants to know more about the business, Shlomo refunds the £49 without the owner having to ask. A refusal, an automatic reply or a reply from a broker does not count, and days when the owner pauses the search or has not yet approved the messages are not counted. This is not a promise of a sale or of a price. The owner can also cancel within 14 days of payment for a full refund. During the trial phase, no payment is taken. Owners who signed a mandate before this price was introduced keep the terms they signed.</p>
        <p>No commission on the sale is due to Shlomo from the owner. The sale is completed by an independent UK business broker whom the owner approves by name and with whom the owner agrees the broker's own terms; Shlomo is paid by that broker under a separate agreement.</p>
      </section>
      <section>
        <h2>The mandate</h2>
        <p>Active searching only starts once a written mandate, carrying a reference number, has been signed. It runs for twelve months. Every buyer Shlomo introduces is recorded with its date. During the trial phase, a mandate signed on this site has no legal effect.</p>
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
        <h2>Sales we deal with</h2>
        <p>Shlomo only deals with the sale of a whole company, of 50% or more of its voting shares, or of the business itself, to a company or to people who will run it. It does not deal with minority stakes or with groups of investors.</p>
      </section>
      <section>
        <h2>Ending the service</h2>
        <p>You can ask for your file to be withdrawn by writing to {COURRIEL_CONTACT}. Introductions already made remain covered by the mandate.</p>
      </section>
      <section>
        <h2>Law and courts</h2>
        <p>These terms are governed by the law of England and Wales, and the courts of England and Wales have jurisdiction. If your company is registered in Scotland or Northern Ireland, you may also go to the courts there.</p>
      </section>
    </PageLegale>
  );
}
