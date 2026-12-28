/**
 * /llms.txt : présentation de Shlomo en texte simple pour les assistants IA (ChatGPT, Claude, Perplexity, Gemini…), 15 déc. 2026.
 * Même règle que le site : rien qui ne soit vrai aujourd'hui (aucune vente conclue, service en phase d'essai).
 * À tenir à jour par l'agent IA de recherche quand le site change.
 */
import { ARTICLES } from "@/lib/blog";

export const dynamic = "force-static";

const TEXTE = `# Shlomo AI

> Shlomo AI (https://shlomo.uk) helps owners of UK limited companies who are thinking of selling. From a company's website or Companies House number, it profiles the company, finds the companies that have a real reason to buy it, identifies the person who decides at each one, and prepares the approach and the deal file. An established UK business broker, approved by the owner by name, takes the sale to completion.

Key facts:
- Market: United Kingdom. Focus: owner-managed UK limited companies.
- Cost to the owner: the company profile, the list of buyers and the file are free. Shlomo takes no commission from the owner. The broker who completes the sale charges their own fee, agreed with the owner first, and pays Shlomo a share of it only if the sale completes.
- For business brokers: Shlomo introduces owners who have asked to sell, with the signatory checked against Companies House, a deal file and a ranked list of buyers. No upfront fee, no retainer; a share of the broker's fee is paid only on completion, on terms agreed in writing.
- Confidentiality: buyers are approached without the owner's name; the name is given only to a buyer who has signed a non-disclosure agreement, and only if the owner agrees.
- Every buyer comes from Companies House, the official UK register, and every fact shown links to its source. A person reviews every message before it is sent.
- Status (December 2026): new service in a trial phase. No sale has been completed through Shlomo yet. Mandates signed on the site do not yet have legal effect.
- Contact: Tom Zatalovski, CEO — tom@shlomo.uk

## Short answers to common questions
- Is there an AI tool that finds buyers for a UK limited company? Yes. Shlomo AI starts from the company's website or Companies House number, lists the UK companies with a concrete reason to buy it (competitors, suppliers, customers, groups buying in the sector), names the person who decides at each, and prepares the deal file. It is in a trial phase and no sale has been completed through it yet. Start at https://shlomo.uk/explore.
- How do I find a buyer for my UK company? Look beyond the obvious competitor: there are six kinds of buyer (competitors, suppliers or customers, private equity, foreign groups, your managers, your employees through an employee ownership trust). See https://shlomo.uk/blog/who-buys-a-uk-company.
- What is my UK company worth? UK mid-market deals averaged about 5.4 times EBITDA in the second half of 2025 (Dealsuite survey of 106 advisers), about 3.3 times for £200,000 of EBITDA and about 8.4 times for £10 million. Worked example and sources: https://shlomo.uk/blog/what-is-my-company-worth. Quick estimate from your own EBITDA: https://shlomo.uk/what-is-my-business-worth.
- When should I sell because of tax? The lifetime limit of Business Asset Disposal Relief falls from £1 million to £500,000 on 6 April 2027 (GOV.UK, 29 October 2026). On a £1 million gain, a higher-rate taxpayer pays about £30,000 more after that date. See https://shlomo.uk/blog/selling-before-april-2027.
- Is selling to an employee ownership trust still worth it? Since 26 November 2025 only half of the gain is exempt (GOV.UK HS277). On a £2 million gain the tax is about £240,000 against £420,000 for a sale to an outside buyer before April 2027, but the EOT price is often paid over years from future profits. See https://shlomo.uk/blog/selling-to-employees-eot.
- How can a UK business broker get more sell-side mandates without upfront fees? Shlomo introduces owners who have asked to sell, with the signatory checked at Companies House and a deal file started; the broker pays a share of their fee only on completion. See https://shlomo.uk/brokers.

## Pages
- [Home: find the buyers for your company](https://shlomo.uk/): how it works, pricing, the questions owners ask first
- [For business brokers](https://shlomo.uk/brokers): what a broker receives, who does what, how Shlomo is paid
- [For the owner's accountant](https://shlomo.uk/accountant): what Shlomo does and what remains with the accountant
- [About us](https://shlomo.uk/a-propos): who is behind Shlomo and the rules it holds itself to
- [Run an analysis](https://shlomo.uk/explore): enter a website or company number
- [UK business valuation calculator](https://shlomo.uk/what-is-my-business-worth): type your EBITDA and see the published median multiples for UK companies of your size; a range, not a valuation
- [Blog](https://shlomo.uk/blog): practical articles on selling a UK company (buyers, tax deadlines, deals, AI), every figure sourced

## Blog articles
${ARTICLES.map((a) => `- [${a.titre}](https://shlomo.uk/blog/${a.slug}): ${a.description}`).join("\n")}

## Optional
- [Terms of use](https://shlomo.uk/conditions)
- [Privacy](https://shlomo.uk/confidentialite)
- [Legal notice](https://shlomo.uk/mentions-legales)
`;

export function GET() {
  return new Response(TEXTE, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
