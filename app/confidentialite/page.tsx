import type { Metadata } from "next";
import { PageLegale } from "../composants/Pied";

export const metadata: Metadata = { title: "Privacy — Shlomo.ai" };

export default function Page() {
  return (
    <PageLegale titre="Privacy." chapeau="What we hold about you, why, for how long, and how to object.">
      <section>
        <h2>Data controller</h2>
        <p>[Company name], [registered office address]. For any question: [contact address].</p>
      </section>
      <section>
        <h2>If you are selling your company</h2>
        <p>We process your name, your role, your contact details, the documents you upload, the price you set and your availability. This data is used to carry out the mandate you give us. Your name is only passed to a buyer after a non-disclosure agreement has been signed and with your express agreement.</p>
      </section>
      <section>
        <h2>If we wrote to you about a possible acquisition</h2>
        <p>We found your company's name, your name and your role on the public register at Companies House. Your business address may have been supplied to us by [contact data provider]. We write to you because your company is in the same trade as, or a trade related to, a company for sale: that is our legitimate interest in contacting you.</p>
        <p>You can object at any time by replying STOP to one of our messages or by writing to [contact address]. Your company is then placed on our do-not-contact list and receives no further message, for any file.</p>
        <p>Your contact details are never shown to the seller.</p>
        <p>If you reply, we keep a short note of what you told us, attached to your company: for example that the business was not in your trade, too small for you, or that we should come back in six months, and what you would rather buy. We use it so that we do not write to you again about businesses you have already turned down, and so that we can tell you first about one that matches what you are looking for. This note names no one.</p>
      </section>
      <section>
        <h2>If you registered as a buyer</h2>
        <p>We process the details you gave us on our buyer page: your name, contact details, the kind of buyer you are, the sectors, regions and price you are looking at, and your background. We use them only to tell you about companies for sale that match, on the basis of the consent you gave, which we record with its date and wording.</p>
        <p>You can withdraw your consent at any time by replying STOP or writing to [contact address]: your registration is then deleted. We never show your details to a seller without asking you first.</p>
      </section>
      <section>
        <h2>How long we keep data</h2>
        <p>The contact details and messages of a buyer who has not replied or did not proceed are deleted after [180 days]. Mandates, non-disclosure agreements, offers and the record of actions are kept for [period to be set with our solicitor] as evidence. Notes of what a buyer told us are deleted automatically 24 months after they were written. The do-not-contact list is kept for as long as it is needed to respect your objection.</p>
      </section>
      <section>
        <h2>Who receives your data</h2>
        <p>Our technical providers, solely to run the service: Supabase (database), Vercel (website hosting, United States), Anthropic (artificial intelligence system, United States) and [contact data provider]. Transfers outside the United Kingdom are covered by [mechanism to be specified].</p>
        <p>Visitors' connection addresses are not kept in clear: only a fingerprint is used to limit abuse.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You can ask for access to your data, for it to be corrected or erased, for its processing to be restricted, and you can object to its use, by writing to [contact address]. We reply within one month. You can also complain to the Information Commissioner's Office, at ico.org.uk.</p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>This site sets no advertising or analytics cookies.</p>
      </section>
    </PageLegale>
  );
}
