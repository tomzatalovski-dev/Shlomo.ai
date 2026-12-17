import type { Metadata } from "next";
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
        <p>The site shlomo.uk is published by [company name], [company type], registered in [country] under number [registration number], whose registered office is at [registered office address].</p>
        <p>VAT number: [number].</p>
        <p>Email: tom@shlomo.uk. Telephone: [number].</p>
      </section>
      <section>
        <h2>Regulatory status</h2>
        <p>[To be completed once our solicitor has confirmed the status that applies to this activity in the United Kingdom, including whether any authorisation, exemption or registration is required, and our professional indemnity insurance. Shlomo neither receives nor holds any money on behalf of its clients.]</p>
      </section>
      <section>
        <h2>Hosting</h2>
        <p>The site is hosted by Vercel Inc., [host's address and telephone to be added], United States.</p>
        <p>Case data is stored by Supabase, in a data centre located in [location to be confirmed].</p>
      </section>
      <section>
        <h2>Artificial intelligence</h2>
        <p>The profiles, messages and replies proposed on this site are written with the help of an artificial intelligence system, then reviewed by a person before anything is sent. Any indication of value is a rough order of magnitude; it does not replace the opinion of an accountant or a professional valuer.</p>
      </section>
      <section>
        <h2>Sources of information</h2>
        <p>Company information comes from Companies House, and from web pages whose address is shown next to each fact. Contains public sector information licensed under the Open Government Licence v3.0. To have information about you corrected, write to tom@shlomo.uk.</p>
      </section>
    </PageLegale>
  );
}
