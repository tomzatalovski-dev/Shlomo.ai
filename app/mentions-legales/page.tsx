import type { Metadata } from "next";
import { editeur, ou } from "@/lib/editeur";
import { PageLegale } from "../composants/Pied";

export const metadata: Metadata = { title: "Legal notice — Shlomo.ai" };

export default function Page() {
  const e = editeur();
  return (
    <PageLegale titre="Legal notice." chapeau="Who publishes this site, who hosts it, and where its information comes from.">
      <section>
        <h2>Publisher</h2>
        <p>The site shlomo-ai.vercel.app is published by {ou(e.nom, "company name")}, a {e.forme} registered in {e.pays} under number {ou(e.numero, "company number")}, whose registered office is at {ou(e.siege, "registered office address")}.</p>
        {e.tva && <p>VAT number: {e.tva}.</p>}
        <p>Email: {ou(e.courriel, "contact address")}.{e.telephone && <> Telephone: {e.telephone}.</>}</p>
      </section>
      <section>
        <h2>Regulatory status</h2>
        <p>Shlomo only introduces buyers for the sale of 50% or more of the voting shares of a private company, or of the business itself, between companies or individuals who take over its running. Arrangements made for such a transaction are excluded from regulated activities by article 70 of the Financial Services and Markets Act 2000 (Regulated Activities) Order 2001. Shlomo is therefore not authorised by the Financial Conduct Authority, and does not act on the sale of minority stakes or for groups of investors.</p>
        <p>As a business transfer agent, Shlomo is supervised by HM Revenue and Customs under the Money Laundering, Terrorist Financing and Transfer of Funds (Information on the Payer) Regulations 2017, registration number {ou(e.hmrc, "HMRC registration number")}.</p>
        <p>Shlomo neither receives nor holds any money on behalf of its clients.</p>
      </section>
      <section>
        <h2>Hosting</h2>
        <p>The site is hosted by Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, United States.</p>
        <p>Case data is stored by Supabase, in a data centre in Paris, France (European Union).</p>
      </section>
      <section>
        <h2>Artificial intelligence</h2>
        <p>The profiles, messages and replies proposed on this site are written with the help of an artificial intelligence system, then reviewed by a person before anything is sent. Any indication of value is a rough order of magnitude; it does not replace the opinion of an accountant or a professional valuer.</p>
      </section>
      <section>
        <h2>Sources of information</h2>
        <p>Company information comes from Companies House, and from web pages whose address is shown next to each fact. Contains public sector information licensed under the Open Government Licence v3.0. To have information about you corrected, write to {ou(e.courriel, "contact address")}.</p>
      </section>
    </PageLegale>
  );
}
