import type { Metadata } from "next";
import { editeur, ou } from "@/lib/editeur";
import { PageLegale } from "../composants/Pied";

export const metadata: Metadata = { title: "Privacy — Shlomo.ai" };

export default function Page() {
  const e = editeur();
  const ecrire = ou(e.courriel, "contact address");
  return (
    <PageLegale titre="Privacy." chapeau="What we hold about you, why, for how long, and how to object.">
      <section>
        <h2>Data controller</h2>
        <p>{ou(e.nom, "company name")}, {ou(e.siege, "registered office address")}. For any question: {ecrire}.{e.ico && <> Registered with the Information Commissioner's Office under number {e.ico}.</>}</p>
      </section>
      <section>
        <h2>If you are selling your company</h2>
        <p>We process your name, your role, your contact details, the documents you upload, the price you set and your availability. This data is used to carry out the mandate you give us (the lawful basis is the performance of that contract), and to meet our anti-money-laundering duties (legal obligation). Your name is only passed to a buyer after a non-disclosure agreement has been signed and with your express agreement.</p>
      </section>
      <section>
        <h2>If we wrote to you about your company or a possible acquisition</h2>
        <p>We found your company's name, your name, your role and your business address on the public register at Companies House. Your business email address may have been supplied to us by FullEnrich, a contact data provider. We write to you because your company is in the same trade as, or a trade related to, a company for sale, or because we have prepared a free report on your own company: that is our legitimate interest in contacting you. We only write by email to companies and limited liability partnerships, never to sole traders without their consent.</p>
        <p>You can object at any time by replying STOP to one of our messages or by writing to {ecrire}. Your company is then placed on our do-not-contact list and receives no further message, for any file.</p>
        <p>Your contact details are never shown to the seller.</p>
      </section>
      <section>
        <h2>How long we keep data</h2>
        <p>The contact details and messages of a buyer who has not replied or did not proceed are deleted after 180 days. Mandates, non-disclosure agreements, offers, identity checks and the record of actions are kept for six years after the mandate ends: this is the time limit for claims under a contract (Limitation Act 1980), and it covers the five years required by the Money Laundering Regulations 2017. The do-not-contact list is kept for as long as it is needed to respect your objection.</p>
      </section>
      <section>
        <h2>Who receives your data</h2>
        <p>Our technical providers, solely to run the service: Supabase (database, stored in the European Union), Vercel (website hosting, United States), Anthropic (artificial intelligence system, United States), Resend (email delivery, United States) and FullEnrich (business contact details, France). Transfers to the European Union rely on the UK's adequacy regulations. Transfers to the United States rely on the UK Extension to the EU-US Data Privacy Framework where the provider is certified, and otherwise on the International Data Transfer Addendum to the European Commission's Standard Contractual Clauses.</p>
        <p>Visitors' connection addresses are not kept in clear: only a fingerprint is used to limit abuse.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You can ask for access to your data, for it to be corrected or erased, for its processing to be restricted, and you can object to its use, by writing to {ecrire}. We reply within one month. You can also complain to the Information Commissioner's Office, at ico.org.uk.</p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>This site sets no advertising or analytics cookies.</p>
      </section>
    </PageLegale>
  );
}
