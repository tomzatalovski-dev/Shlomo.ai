import type { Metadata } from "next";
import { COURRIEL_CONTACT, DIRIGEANT, HOTE, MARQUE_NOM } from "@/lib/marque";
import { PageLegale } from "../composants/Pied";

export const metadata: Metadata = {
  title: "Legal notice — Shlomo AI",
  description: "Who publishes shlomo.uk, who hosts it, and where the company information shown by Shlomo AI comes from.",
  alternates: { canonical: "/mentions-legales" },
};

export default function Page() {
  return (
    <PageLegale titre="Legal notice." chapeau="Who publishes this site, who hosts it, and where its information comes from.">
      <section>
        <h2>Publisher</h2>
        <p>The site {HOTE} is published by {DIRIGEANT}, CEO of {MARQUE_NOM}, who answers for its content. {MARQUE_NOM} is the name of the service. The company that will run it has not been registered yet: its name, number and registered office will be shown here as soon as it is.</p>
        <p>Email: {COURRIEL_CONTACT}.</p>
      </section>
      <section>
        <h2>Regulatory status</h2>
        <p>Shlomo is not authorised by the Financial Conduct Authority. It only deals with the sale of a whole company, of 50% or more of its voting shares, or of the business itself. It relies on article 70 of the Financial Services and Markets Act 2000 (Regulated Activities) Order 2001, which excludes arrangements made for such sales from regulated activities. Shlomo does not deal with minority stakes or with groups of investors.</p>
        <p>Business transfer agents must be registered with HM Revenue and Customs for anti-money-laundering supervision. Shlomo is not registered yet: it is in a trial phase and will not act on a real sale before it is.</p>
        <p>Shlomo neither receives nor holds any money on behalf of its clients.</p>
      </section>
      <section>
        <h2>Hosting</h2>
        <p>The site is hosted by Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, United States.</p>
        <p>Case data is stored by Supabase, in a data centre in Paris, France.</p>
      </section>
      <section>
        <h2>Artificial intelligence</h2>
        <p>The profiles, messages and replies proposed on this site are written with the help of an artificial intelligence system, then reviewed by a person before anything is sent. Any indication of value is a rough order of magnitude; it does not replace the opinion of an accountant or a professional valuer.</p>
      </section>
      <section>
        <h2>Sources of information</h2>
        <p>Company information comes from Companies House, and from web pages whose address is shown next to each fact. Contains public sector information licensed under the Open Government Licence v3.0. To have information about you corrected, write to {COURRIEL_CONTACT}.</p>
      </section>
    </PageLegale>
  );
}
