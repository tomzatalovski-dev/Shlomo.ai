import type { Metadata } from "next";
import { COURRIEL_CONTACT, DIRIGEANT, MARQUE_NOM } from "@/lib/marque";
import { PageLegale } from "../composants/Pied";

export const metadata: Metadata = {
  title: "Privacy — Shlomo AI",
  description: "What personal data Shlomo AI holds, why, for how long, and how to object. Visits are counted without cookies and without storing your IP address.",
  alternates: { canonical: "/confidentialite" },
};

export default function Page() {
  return (
    <PageLegale titre="Privacy." chapeau="What we hold about you, why, for how long, and how to object.">
      <section>
        <h2>Data controller</h2>
        <p>{DIRIGEANT}, CEO of {MARQUE_NOM}, until the company that will run the service is registered. Its name and address will then be shown here. For any question: {COURRIEL_CONTACT}.</p>
      </section>
      <section>
        <h2>If you are selling your company</h2>
        <p>We process your name, your role, your contact details, the documents you upload, the price you set and your availability. This data is used to carry out the mandate you give us. Your name is only passed to a buyer after a non-disclosure agreement has been signed and with your express agreement.</p>
      </section>
      <section>
        <h2>If we wrote to you about a possible acquisition</h2>
        <p>We found your company's name, your name and your role on the public register at Companies House. Your business email address may have been supplied to us by FullEnrich, a contact data provider. If it was not, we may have used the general address your company publishes on its own website. We write to you because your company is in the same trade as, or a trade related to, a company for sale: that is our legitimate interest in contacting you.</p>
        <p>You can object at any time by replying STOP to one of our messages or by writing to {COURRIEL_CONTACT}. Your company is then placed on our do-not-contact list and receives no further message, for any file.</p>
        <p>Your contact details are never shown to the seller.</p>
        <p>If you reply, we keep a short note of what you told us, attached to your company: for example that the business was not in your trade, too small for you, or that we should come back in six months, and what you would rather buy. We use it so that we do not write to you again about businesses you have already turned down, and so that we can tell you first about one that matches what you are looking for. This note names no one.</p>
      </section>
      <section>
        <h2>If you registered as a buyer</h2>
        <p>We process the details you gave us on our buyer page: your name, contact details, the kind of buyer you are, the sectors, regions and price you are looking at, how you expect to pay, and your background. We use them only to tell you about companies for sale that match, on the basis of the consent you gave, which we record with its date and wording.</p>
        <p>You can withdraw your consent at any time by replying STOP or writing to {COURRIEL_CONTACT}: your registration is then deleted. Otherwise we keep it until you withdraw. We never show your details to a seller without asking you first.</p>
      </section>
      <section>
        <h2>How long we keep data</h2>
        <p>The contact details and messages of a buyer who has not replied or did not proceed are deleted after 180 days. Mandates, non-disclosure agreements, offers and the record of actions are kept for six years after the mandate ends, which is the time limit for claims under a contract (Limitation Act 1980). Notes of what a buyer told us are deleted automatically 24 months after they were written. The do-not-contact list is kept for as long as it is needed to respect your objection.</p>
      </section>
      <section>
        <h2>Who receives your data</h2>
        <p>Our technical providers, solely to run the service: Supabase (database, stored in France), Vercel (website hosting, United States), Anthropic (artificial intelligence system, United States), Resend (email delivery, United States) and FullEnrich (business contact details, France). The United Kingdom recognises the European Union as giving adequate protection to personal data. Transfers to the United States are covered by the standard contractual clauses in our providers' data processing terms, with the UK addendum.</p>
        <p>Visitors' connection addresses are not kept in clear: only a fingerprint is used to limit abuse.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You can ask for access to your data, for it to be corrected or erased, for its processing to be restricted, and you can object to its use, by writing to {COURRIEL_CONTACT}. We reply within one month. You can also complain to the Information Commissioner's Office, at ico.org.uk.</p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>This site sets no advertising or analytics cookies.</p>
        <p>We count visits to our public pages without cookies and without storing anything on your device: for each page we keep the page, the website you came from, your country and city as estimated from your connection, the type of device, and a fingerprint that changes every day and cannot be traced back to you. Your connection address is never stored.</p>
      </section>
    </PageLegale>
  );
}
