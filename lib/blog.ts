/**
 * Articles du blog de shlomo.uk (15 déc. 2026, demande d'Auriane : « que des articles sur de l'IA et sur le business,
 * les grosses ventes de boîte en UK et US »). Écrits pour le référencement naturel et pour être cités par les IA de recherche.
 *
 * Règles, vérifiées par tests/blog.test.ts :
 * - chaque chiffre vient d'une source publique listée en bas de l'article (numéro entre crochets dans le texte) ;
 * - aucune vente citée n'a de lien avec Shlomo, et chaque article sur des ventes réelles le dit ;
 * - rien sur Shlomo qui ne soit vrai aujourd'hui (aucune vente conclue, service en essai).
 * Ligne éditoriale (Auriane, 15 déc. 2026 : « des articles en corrélation avec notre business et que ce soit intéressant ») :
 * chaque article répond à une vraie question d'un dirigeant de société britannique qui pense à vendre, ou d'un courtier
 * qui cherche des mandats ; un angle concret (un chiffre, une date, un calcul) dès le titre ; pas de sujet général.
 * Les agents SEO et IA de recherche ajoutent les articles suivants ici, en tête de liste.
 */

export type Source = { titre: string; editeur: string; url: string };
export type Section = { titre?: string; paragraphes: string[]; liste?: string[] };
export type Article = {
  slug: string;
  titre: string;
  description: string;
  publie: string; // AAAA-MM-JJ
  theme: "Selling your company" | "For brokers" | "UK deals" | "AI and business";
  chapeau: string;
  sections: Section[];
  sources: Source[];
  /** Phrase obligatoire sur les articles qui parlent de ventes réelles. */
  avertissement?: string;
  /** Titre court pour l'onglet et Google (≤ 60 caractères, sans « — Shlomo AI ») ; le H1 garde le titre long. */
  titreSeo?: string;
  /** Description courte pour Google (≤ 160 caractères) quand la description dépasse. */
  descriptionSeo?: string;
  /** Lien vers un outil du site à mettre en avant sous l'article (lien interne). */
  outil?: { texte: string; href: string };
};

const SANS_LIEN = "Shlomo AI was not involved in any of the transactions described in this article. Figures are those reported by the sources listed below at the time of writing.";

export const ARTICLES: Article[] = [
  {
    slug: "sell-or-close-mvl",
    titreSeo: "Sell your UK company or close it with an MVL?",
    descriptionSeo: "Closing a solvent UK company with an MVL can cut the tax on £1m of cash from about £380,000 to £180,000. When selling still pays more, with sources.",
    titre: "Sell your company or close it down? A UK members' voluntary liquidation versus a sale, with the tax on £1 million",
    description: "Many UK owners who want to stop ask whether to sell the company or simply close it with a members' voluntary liquidation (MVL). The tax on £1 million taken as dividends or through an MVL, the rules that catch owners out, and why a sale often still leaves more money.",
    publie: "2027-01-01",
    theme: "Selling your company",
    chapeau:
      "When the owner of a profitable UK company decides to stop, the first idea is often not to sell but to close: pay the debts, take the cash out and walk away. For a solvent company, that is done with a members' voluntary liquidation, or MVL [1]. It can be much cheaper in tax than paying the same cash out as dividends. But closing only returns what the company already holds, while a buyer also pays for the profits it will make. Here is how to compare the two.",
    sections: [
      {
        titre: "What an MVL is",
        paragraphes: [
          "An MVL is the formal way to close a company that can pay all its debts. The directors sign a declaration that the company can pay its debts, with interest, within 12 months; the shareholders then pass a resolution to wind up and appoint an authorised insolvency practitioner as liquidator; the resolution is advertised in The Gazette within 14 days [1]. The liquidator sells what needs selling, pays the creditors and distributes the rest to the shareholders.",
          "What makes it attractive is the tax treatment: money paid to shareholders in a formal winding up is normally taxed as a capital gain, not as a dividend, and Business Asset Disposal Relief can apply to it if the conditions are met [4].",
        ],
      },
      {
        titre: "The tax on £1 million of retained cash",
        paragraphes: [
          "Take a company with £1,000,000 of cash left after all its debts, owned by one person with no other income that year.",
          "Paid out as dividends in one year: after the £500 allowance, the first part is taxed at 10.75%, the next at 35.75% and everything above the higher-rate band at 39.35% for 2026 to 2027 [2]. The total comes to about £380,000.",
          "Paid out through an MVL, with Business Asset Disposal Relief: 18% on the gain [3], so about £180,000 if the distribution completes before 6 April 2027 and the owner has not used any of the relief before. From 6 April 2027 the relief covers only the first £500,000 of lifetime gains [6], so the same distribution would cost about £90,000 plus £120,000 at 24%, or £210,000.",
          "The liquidator's fees come on top, and the figures assume the shares cost almost nothing when the company was formed. They are an illustration, not tax advice.",
        ],
      },
      {
        titre: "The rules that catch owners out",
        liste: [
          "The relief needs the same conditions as for a sale: for at least two years, you held at least 5% of the shares and votes and worked for the company as an employee or director, and it was a trading company [4].",
          "If the company has already stopped trading, the relief is only available if the shares are disposed of within three years of that point [4].",
          "Starting again in the same line of business can turn the whole distribution back into a dividend. HMRC's anti-avoidance rule applies when a shareholder with at least 5% of a close company carries on, or is involved with, the same or a similar trade within two years, and a main purpose of the winding up was to reduce income tax [5].",
          "A company that has built up large cash or investments may stop counting as a trading company, which can cost the relief. Check this with your accountant before you decide.",
        ],
        paragraphes: [],
      },
      {
        titre: "Why a sale often leaves more money",
        paragraphes: [
          "An MVL returns the net assets: cash, the equipment sold second-hand, the debts collected. A buyer pays for something an MVL throws away: the profits the company will keep making, its customers, its staff and its name.",
          "Dealsuite's survey of UK and Irish advisers put the average multiple for companies with about £200,000 of normalised EBITDA at roughly 3.3 times in the second half of 2025 [7]. So a company with £200,000 of EBITDA and £500,000 of surplus cash could be worth about £660,000 for the business, with the surplus cash often paid on top in a cash-free, debt-free deal. Closing it returns about £500,000 plus whatever the assets fetch; selling it could bring close to £1.2 million, and both are taxed as capital gains if the conditions are met [3][4].",
          "A sale also keeps the jobs and the customers, and it lets the owner leave without having to stay out of the trade for two years. The cost is time: a sale takes months and needs a buyer, while an MVL can start as soon as the directors are ready [1].",
        ],
      },
      {
        titre: "How to decide",
        paragraphes: [
          "If the company makes little or no profit beyond the owner's own work, there may be nothing for a buyer to pay for, and an MVL is usually the simple, tax-efficient way out. If it makes a steady profit that does not depend on you alone, find out first who would buy it and for how much. A few weeks spent on that question can be worth more than the whole tax saving of closing it.",
        ],
      },
    ],
    sources: [
      { titre: "Liquidate your limited company: members' voluntary liquidation", editeur: "GOV.UK", url: "https://www.gov.uk/liquidate-your-company/members-voluntary-liquidation" },
      { titre: "Tax on dividends (rates for 2026 to 2027)", editeur: "GOV.UK", url: "https://www.gov.uk/tax-on-dividends" },
      { titre: "Business Asset Disposal Relief", editeur: "GOV.UK", url: "https://www.gov.uk/business-asset-disposal-relief" },
      { titre: "Business Asset Disposal Relief: eligibility", editeur: "GOV.UK", url: "https://www.gov.uk/business-asset-disposal-relief/eligibility" },
      { titre: "CTM36305: company winding up, targeted anti-avoidance rule", editeur: "HMRC", url: "https://www.gov.uk/hmrc-internal-manuals/company-taxation-manual/ctm36305" },
      { titre: "Capital Gains Tax: new Business Asset Disposal Relief lifetime limit (policy paper, 29 October 2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/capital-gains-tax-reduction-in-the-business-asset-disposal-relief-lifetime-limit/capital-gains-tax-new-business-asset-disposal-relief-lifetime-limit" },
      { titre: "UK&I M&A Monitor, February 2026 (H2 2025, 106 advisory firms)", editeur: "Dealsuite", url: "https://www.dealsuite.com/en/blogs/m-a-monitor-february-2026" },
    ],
    outil: { texte: "Try the free UK business valuation calculator", href: "/what-is-my-business-worth" },
    avertissement: "The tax figures above are illustrations built from the GOV.UK rates listed, for one shareholder with no other income. They are not tax advice: ask your accountant before choosing between a sale and a liquidation.",
  },
  {
    slug: "business-broker-fees-uk",
    titreSeo: "Business broker fees in the UK: should you pay upfront?",
    descriptionSeo: "UK brokers charge 3% to 10% on success, and retainers from under £5,000 to £70,000. A worked £2m example and five questions to ask before you sign.",
    titre: "Should you pay a business broker upfront? What UK brokers charge to sell a company in 2026",
    description: "Success fees of 3% to 10% for smaller companies, retainers from under £5,000 to £70,000, legal fees of at least 1%: what selling a UK company through a broker costs, a worked example on a £2m sale, and the questions to ask before you sign.",
    publie: "2026-12-28",
    theme: "Selling your company",
    chapeau:
      "Almost every owner who thinks of selling asks the same question: how much will a broker take, and should I pay anything before the company is sold? In the UK, brokers selling smaller companies usually charge a success fee of 3% to 10% of the price, and many also ask for an upfront retainer of anything from under £5,000 to £70,000 [1]. Whether that retainer is worth paying is one of the most argued points in the trade. Here are the figures, and how to decide.",
    sections: [
      {
        titre: "The two ways brokers are paid",
        paragraphes: [
          "The success fee is a percentage of the sale price, paid only when the sale completes. One UK adviser's guide puts it at 3% to 10% for small businesses, with some brokers charging up to 15%, about 2% to 3.5% for companies worth £10 million to £20 million, and 0.5% to 1% above £20 million [1].",
          "The retainer is paid whether or not the company sells, either as one payment when you sign or monthly until completion. The same guide gives a range from below £5,000 to £70,000 [1]. Some brokers charge no retainer at all and are paid only on success.",
        ],
      },
      {
        titre: "The argument for and against paying upfront",
        paragraphes: [
          "Advisers who charge a retainer say it pays for real preparation: a proper information pack, a valuation and a search for buyers before anyone is paid on results. One firm says brokers paid only on success complete significantly less than half of their sales, while advisers paid partly upfront complete about 80% of the deals they take on [2]. These are the firm's own figures, from a firm that charges retainers.",
          "The case against is just as old. A 2019 article by a UK broker described hundreds of complaints from owners who paid retainers of £30,000 to £50,000 and, a year or two later, had received no serious offer; it said one listed broker earned 60% of its revenue from retainers while selling fewer than 10% of the businesses it took on [3]. Those were the author's own estimates, not audited figures, but the risk they describe is real: a retainer pays the broker whether or not you sell.",
        ],
      },
      {
        titre: "What it costs on a £2 million sale",
        paragraphes: [
          "Take a company sold for £2,000,000. A success fee of 5% is £100,000. Legal fees of at least 1% of the price add £20,000 or more [1]. If the broker also charged a £15,000 retainer, the total comes to about £135,000 before tax, or close to 7% of the price.",
          "If the sale does not happen, the success fee and most of the legal work are never paid, but the retainer is gone. That is why the retainer, not the percentage, is the part to negotiate hardest.",
        ],
      },
      {
        titre: "Questions to ask before you sign",
        paragraphes: [
          "Whatever the fee model, ask the broker to answer these in writing.",
        ],
        liste: [
          "How many companies like mine did you take on in the last two years, and how many did you actually sell?",
          "What exactly does the retainer pay for, and is any of it deducted from the success fee?",
          "Who are the buyers you would approach first, and why would they want my company?",
          "How long is the exclusivity period, and what fee is due if I sell to a buyer you never introduced?",
          "Is the success fee calculated on the headline price or on what I actually receive, including any deferred payments?",
        ],
      },
      {
        titre: "The part no fee can replace",
        paragraphes: [
          "A broker's real value is the buyers they can bring. Before you sign anything, it is worth knowing for yourself which companies could have a reason to buy yours. You will then be able to judge whether a broker's buyer list is serious, and how much their work is really worth.",
        ],
      },
    ],
    sources: [
      { titre: "How much does it cost to sell a business? A UK guide (updated September 2026)", editeur: "Forbes Burton", url: "https://www.forbesburton.com/?p=20289" },
      { titre: "Fee arrangements when selling a business (February 2025)", editeur: "Price Bailey", url: "https://www.pricebailey.co.uk/blog/fee-arrangements-when-selling-a-business/" },
      { titre: "Fee scandal: business brokers and corporate finance (September 2019)", editeur: "AccountingWEB", url: "https://www.accountingweb.co.uk/node/174205" },
    ],
    avertissement: "The fee ranges above come from advisers' own published guides and estimates, not from an official survey. Fees vary widely: compare written quotes from several brokers before you choose.",
  },
  {
    slug: "what-a-buyer-checks-first",
    titreSeo: "Selling a UK company: the checks a buyer runs first",
    descriptionSeo: "Late accounts, unverified directors, a wrong PSC register: what a buyer checks first at Companies House, the penalties, and what to fix before you sell.",
    titre: "Selling your UK company? The checks a buyer runs first, and what to fix before you start",
    description: "Before a buyer looks at your price, they look at Companies House: late accounts, unverified directors, a wrong register of people with significant control. What a buyer checks first, the official deadlines and penalties, and a list of what to fix now.",
    publie: "2026-12-25",
    theme: "Selling your company",
    chapeau:
      "A serious buyer starts by checking what anyone can see for free: your company's record at Companies House. Late accounts, a director whose identity has not been verified or an out-of-date register of people with significant control will not stop a sale, but they lower trust, slow due diligence and give the buyer reasons to negotiate. Since 18 November 2025, every director must have their identity verified [3], and by November 2026 about 11.4% of companies were on a compliance or enforcement pathway [4]. Here is what a buyer looks at first, and what to fix before you start.",
    sections: [
      {
        titre: "1. Your public record at Companies House",
        paragraphes: [
          "A private limited company must file its annual accounts within 9 months of the end of its financial year [1]. Late filing costs £150 if it is up to a month late, rising to £375, £750 and then £1,500 when more than six months late, and the penalty doubles if accounts are late two years in a row [2]. To a buyer, a history of late filing suggests weak financial control, whatever the reason.",
          "Identity verification became a legal requirement for directors and people with significant control on 18 November 2025; existing directors had to provide their code with the company's next confirmation statement [3]. That 12-month transition is now over. As at 11 November 2026, 88.1% of companies had met the requirement linked to their confirmation statement and 11.4% were on a compliance or enforcement pathway [4]. A director who acts without a verified identity commits an offence, and so does the company [5]. Companies House has said it plans to add notes to the public register where verification is not completed on time [4].",
        ],
        liste: [
          "Check that your last accounts and confirmation statement were filed on time.",
          "Check that every director and person with significant control has verified their identity.",
          "Check that the register of people with significant control and the share capital match reality.",
        ],
      },
      {
        titre: "2. Tax: what is paid and what is still due",
        paragraphes: [
          "Corporation Tax must be paid 9 months and 1 day after the end of the accounting period, and the Company Tax Return filed within 12 months [1]. A buyer will ask for the last returns, the payment history and any open HMRC enquiry, and will usually want the seller to cover any tax that relates to the period before the sale, through warranties and indemnities in the sale agreement.",
        ],
      },
      {
        titre: "3. The figures behind your price",
        paragraphes: [
          "Most buyers price an owner-managed company on its normalised profit: the profit a new owner would really earn once the owner's own pay, one-off costs and personal expenses are adjusted. Prepare that adjustment yourself, line by line, with evidence. A buyer who has to rebuild it will do so in their own favour.",
          "Expect questions on how much of the turnover comes from the largest customers, on the order book, on margins over three years and on the cash needed to run the business month to month.",
        ],
      },
      {
        titre: "4. Contracts, people and assets",
        paragraphes: [
          "Buyers look for anything that could stop the business working the day after completion.",
        ],
        liste: [
          "Customer and supplier contracts: are they written, current, and can they be transferred or survive a change of owner?",
          "Employees: written contracts, key people who could leave, any open dispute.",
          "Premises: the lease, its length and any break clause.",
          "Intellectual property, domain names and software: are they owned by the company, not by you personally?",
          "Licences, insurance and any regulatory registration your sector needs.",
        ],
      },
      {
        titre: "5. Why fixing it early saves time",
        paragraphes: [
          "Advisers surveyed by Dealsuite reported that half of UK and Irish sale processes took six to twelve months, and 80% closed within a year [6]. Most of that time goes on finding the right buyer and on due diligence. Every gap a buyer finds adds questions, delay and room to renegotiate the price.",
          "Most of the points above cost little to put right if you do it before a buyer is in the room. Then the time left is spent on what matters most: finding the buyers who have a real reason to want your company.",
        ],
      },
    ],
    sources: [
      { titre: "Prepare and file annual accounts for a private limited company", editeur: "GOV.UK", url: "https://www.gov.uk/prepare-file-annual-accounts-for-limited-company" },
      { titre: "Late filing penalties for annual accounts", editeur: "GOV.UK", url: "https://www.gov.uk/annual-accounts/penalties-for-late-filing" },
      { titre: "When you need to verify your identity for Companies House", editeur: "GOV.UK", url: "https://www.gov.uk/guidance/when-you-need-to-verify-your-identity-for-companies-house" },
      { titre: "Companies House ID verification: the transition is over, now what? (27 November 2026)", editeur: "AccountingWEB", url: "https://www.accountingweb.co.uk/node/233018" },
      { titre: "Companies House reform: first prosecutions for ID verification offences (25 September 2026)", editeur: "Mishcon de Reya", url: "https://www.mishcon.com/news/companies-house-reform-first-prosecutions-for-id-verification-offences-as-one-year-anniversary-approaches" },
      { titre: "Age and lack of succession main reason for business sales in the UK (26 February 2026)", editeur: "Dealsuite", url: "https://www.dealsuite.com/en/blogs/age-and-lack-of-succession-main-reason-for-business-sales-in-the-uk" },
    ],
    avertissement: "This article describes common practice and the official rules in general terms. It is not legal or tax advice: check your own position with your accountant or solicitor before you start a sale.",
  },
  {
    slug: "what-is-my-company-worth",
    titreSeo: "What is my UK company worth? 2026 EBITDA multiples",
    descriptionSeo: "UK mid-market deals averaged about 5.4 times EBITDA in late 2025, smaller ones less. How buyers price a company, with a worked £2m-revenue example.",
    titre: "What is my UK company worth? The multiples £1m to £10m businesses really sell for",
    description: "UK owner-managed companies sold for about 5.4 times EBITDA on average in late 2025, and smaller ones for less. How buyers price a company, a worked example for a £2m-revenue business, and what moves the multiple.",
    publie: "2026-12-21",
    theme: "Selling your company",
    chapeau:
      "Most owners have a number in mind for their company. Buyers have a method. In the UK mid-market, advisers reported an average price of about 5.4 times EBITDA for deals in the second half of 2025 [1][2], but that average hides a wide range: a company making £200,000 of profit sold for about 3.3 times, one making £10 million for about 8.4 times [1]. Here is how the price is worked out, and what you can do about it.",
    sections: [
      {
        titre: "How a buyer prices your company",
        paragraphes: [
          "Buyers of owner-managed companies usually start from EBITDA: profit before interest, tax, depreciation and amortisation. They first adjust it to what a new owner would really earn, for example by replacing your own salary with the cost of a manager, and removing one-off costs or income. This is called normalised EBITDA.",
          "They then multiply it by a multiple, which gives the enterprise value: the price of the business as if it had no debt and no spare cash. What you receive for your shares is that figure, minus the company's debts, plus the cash it holds beyond what it needs to trade.",
        ],
      },
      {
        titre: "What the multiples are in 2026",
        paragraphes: [
          "Dealsuite surveys advisers who sell UK and Irish companies with revenue of £1 million to £200 million. For deals in the second half of 2025, they reported an average multiple of 5.4 times EBITDA, up from 5.3 [1][2]. Size mattered most: about 3.3 times for a normalised EBITDA of £200,000, against about 8.4 times for £10 million [1].",
          "Price Bailey's analysis of UK deals in the year to September 2026 points the same way: a median of between about 4 and 5 times EBITDA for businesses worth under £5 million, and between about 6.5 and 7.5 times for those worth £5 million to £25 million [3].",
          "Sector matters too. In the same Dealsuite survey, healthcare and pharmaceuticals sold for about 7.5 times, agriculture and food for about 5.2 times [1].",
        ],
      },
      {
        titre: "A worked example: a £2 million revenue company",
        paragraphes: [
          "Take a company with £2 million of revenue and a normalised EBITDA of £300,000 (a 15% margin; your own margin may be very different). At that size, a multiple of between 3.5 and 4.5 times is a reasonable range given the figures above [1][3]. That gives an enterprise value of £1.05 million to £1.35 million.",
          "If the company has £200,000 of spare cash and no debt, the price for the shares would be about £1.25 million to £1.55 million. If instead it has a £150,000 loan, it would be about £0.9 million to £1.2 million. The same business, with the same profit, can give its owner very different amounts.",
        ],
      },
      {
        titre: "What moves your multiple up or down",
        paragraphes: [
          "The multiple is not fixed by a table: it is the result of what buyers are ready to pay. A few things move it consistently.",
        ],
        liste: [
          "How much the business depends on you. If customers, suppliers and staff all deal with the owner, a buyer sees risk and pays less.",
          "Recurring revenue. Contracts and repeat customers are worth more than one-off sales.",
          "Clean, recent accounts. Buyers pay for profit they can check.",
          "The right buyer. A competitor or a group that gains customers or capacity from owning your company can justify a higher multiple than a buyer looking only at your profit.",
          "Competition between buyers. One interested party negotiates; two or three set the price.",
        ],
      },
      {
        titre: "How long it takes",
        paragraphes: [
          "In the same survey, half of sale processes took six to twelve months, and 80% closed within a year [2]. The most common reason for selling was the owner's age and a lack of succession, in 41% of deals [2].",
          "So the best time to find out what your company is worth, and who would pay most for it, is before you need to sell. If you expect a large gain, also keep in mind that the lifetime limit of Business Asset Disposal Relief falls from £1 million to £500,000 on 6 April 2027 [4].",
        ],
      },
    ],
    sources: [
      { titre: "UK&I M&A Monitor, February 2026 (H2 2025, 106 advisory firms)", editeur: "Dealsuite", url: "https://www.dealsuite.com/en/blogs/m-a-monitor-february-2026" },
      { titre: "Age and lack of succession main reason for business sales in the UK (26 February 2026)", editeur: "Dealsuite", url: "https://www.dealsuite.com/en/blogs/age-and-lack-of-succession-main-reason-for-business-sales-in-the-uk" },
      { titre: "Valuation Quarterly Webinar, Q3 2026 (median EBITDA multiples by enterprise value)", editeur: "Price Bailey", url: "https://www.pricebailey.co.uk/wp-content/uploads/2026/12/Q3-2026-Valuation-Quarterly-Webinar.pdf" },
      { titre: "Capital Gains Tax: new Business Asset Disposal Relief lifetime limit (policy paper, 29 October 2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/capital-gains-tax-reduction-in-the-business-asset-disposal-relief-lifetime-limit/capital-gains-tax-new-business-asset-disposal-relief-lifetime-limit" },
    ],
    outil: { texte: "Try the free UK business valuation calculator", href: "/what-is-my-business-worth" },
    avertissement: "The figures above are market averages reported by the sources listed, not a valuation of your company. A formal valuation depends on your accounts, your sector and the buyers you can reach.",
  },
  {
    slug: "selling-to-employees-eot",
    titreSeo: "Selling to an EOT or a buyer? The tax maths in 2026",
    descriptionSeo: "Only half the gain on a sale to an employee ownership trust is now tax-free. A worked £2m example against an outside buyer, and what it does not show.",
    titre: "Selling to your employees (EOT) or to a buyer? The tax maths since half the relief went",
    description: "Since 26 November 2025, only half the gain on a sale to an employee ownership trust is tax-free. A worked £2m example against a sale to an outside buyer, before and after April 2027, and what the tax saving does not show.",
    publie: "2026-12-18",
    theme: "Selling your company",
    chapeau:
      "For ten years, selling your company to an employee ownership trust (EOT) meant paying no Capital Gains Tax at all. That ended on 26 November 2025: half the gain is now taxed [1]. So is an EOT still worth it, compared with selling to an outside buyer? On a £2 million gain, the EOT still saves a higher-rate owner around £180,000 in tax. But the tax bill is only half of the comparison.",
    sections: [
      {
        titre: "What an EOT sale is",
        paragraphes: [
          "You sell a controlling interest in your trading company to a trust held for the employees as a whole, in the same tax year as the trust takes control [2][5]. The price must be a fair market value. The trust usually has little cash of its own: the company funds the purchase from its reserves, and the rest of the price is typically deferred and paid out of future profits [5].",
          "The UK had about 2,824 employee-owned businesses in March 2026, according to the Employee Owned Business Register [7]. In HMRC's own evaluation, owners said the full tax relief was the single most influential reason for choosing this route [6].",
        ],
      },
      {
        titre: "What changed on 26 November 2025",
        paragraphes: [
          "For disposals on or after 26 November 2025, half of the gain is exempt and the other half is taxed; before that date, the whole gain was exempt [1][2]. The government said the relief cost far more than expected when it was introduced in 2014 [1].",
          "Two details matter for the maths. Business Asset Disposal Relief cannot be claimed on the taxed half, so it is taxed at the normal rate, 24% for a higher-rate taxpayer [2][4]. And if the trust stops meeting the conditions within the four tax years after the sale, the relief can be withdrawn [2].",
        ],
      },
      {
        titre: "The maths on a £2 million gain",
        paragraphes: [
          "Take a higher-rate taxpayer who has never used Business Asset Disposal Relief and makes a £2,000,000 gain. These figures ignore the annual exemption, the basic-rate band and any other relief.",
          "Sale to an EOT: £1,000,000 is exempt and £1,000,000 is taxed at 24%, so the tax is £240,000 [2][4]. Sale to an outside buyer completed before 6 April 2027: the first £1,000,000 at the relief rate of 18% (£180,000) and the rest at 24% (£240,000), so £420,000 [3][4]. The same sale completed on or after 6 April 2027, when the relief limit falls to £500,000: £90,000 plus £360,000, so £450,000 [3].",
          "On paper, the EOT saves £180,000 before April 2027 and £210,000 after it.",
        ],
      },
      {
        titre: "What the tax saving does not show",
        paragraphes: [
          "When you are paid matters as much as how much tax you pay. An outside buyer usually pays most of the price at completion. In an EOT, much of the price is often paid over several years, out of profits the company has not made yet [5]. If trading gets worse, so do your payments. You can pay the tax by instalments when the price is paid in instalments over more than 18 months [2], but that eases the cash flow, not the risk.",
          "The price is not the same either. An EOT pays an independently assessed fair value. A buyer who gains something from owning your company, such as a competitor or a group that wants your customers, can pay more than that. An offer £200,000 higher, paid in cash on completion, can beat an EOT once tax and timing are counted.",
          "Costs can also surprise. In HMRC's evaluation, one company that expected its EOT to cost about £25,000 ended up near £50,000 [6].",
        ],
        liste: [
          "Compare offers net of tax and by the date you actually receive the money, not on the headline price.",
          "Find out who the realistic outside buyers are before you settle on an EOT: without a market price, you cannot know what you are giving up.",
          "Check the conditions and the four-year clawback with your accountant before you commit [2].",
        ],
      },
    ],
    sources: [
      { titre: "Capital Gains Tax: Employee Ownership Trusts relief reduction (policy paper, 26 November 2025)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/capital-gains-tax-employee-ownership-trusts/capital-gains-tax-employee-ownership-trusts-relief-reduction" },
      { titre: "HS277 Employee Ownership Trusts and Capital Gains Tax (2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/employee-ownership-trusts-and-capital-gains-tax-self-assessment-helpsheet-hs277/hs277-employee-ownership-trusts-and-capital-gains-tax-2026--2" },
      { titre: "Capital Gains Tax: new Business Asset Disposal Relief lifetime limit (policy paper, 29 October 2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/capital-gains-tax-reduction-in-the-business-asset-disposal-relief-lifetime-limit/capital-gains-tax-new-business-asset-disposal-relief-lifetime-limit" },
      { titre: "Business Asset Disposal Relief: effective tax rate rises to 18%", editeur: "TaxAssist Accountants", url: "https://www.taxassist.co.uk/resources/articles/business-asset-disposal-relief-effective-tax-rate-rises-to-18" },
      { titre: "An introduction to employee ownership trusts (December 2024)", editeur: "ICAEW", url: "https://www.icaew.com/technical/tax/tax-faculty/taxline/articles/2024/an-introduction-to-employee-ownership-trusts" },
      { titre: "Evaluation of Employee Ownership Trusts (HMRC research report 795, May 2025)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/qualitative-evaluation-of-employee-ownership-trusts/evaluation-of-employee-ownership-trusts" },
      { titre: "EO sector closes in on 3,000 businesses (Employee Owned Business Register, March 2026)", editeur: "Employee Ownership Association", url: "https://employeeownership.connectedcommunity.org/blogs/dominic-cuthbert/2026/04/27/eo-sector-closes-in-on-3000-businesses-heres-how-y" },
    ],
    avertissement: "This article explains the rules in general terms and is not tax advice. Your own position depends on your shares, your income, the reliefs you have already used and how the price is paid: check it with your accountant.",
  },
  {
    slug: "selling-before-april-2027",
    titreSeo: "Selling before 6 April 2027: the BADR limit halves",
    descriptionSeo: "Business Asset Disposal Relief falls from a £1m to a £500,000 lifetime limit on 6 April 2027. What selling a few months late can cost, with sources.",
    titre: "Selling your UK company? The tax relief that halves on 6 April 2027",
    description: "Business Asset Disposal Relief is going from a £1 million to a £500,000 lifetime limit on 6 April 2027. What it costs an owner who sells a few months too late, with the official sources.",
    publie: "2026-12-15",
    theme: "Selling your company",
    chapeau:
      "If you own a UK trading company and expect a gain of more than £500,000 when you sell, one date now matters more than most: 6 April 2027. From that day, the lifetime limit of Business Asset Disposal Relief falls from £1 million to £500,000 [1]. On a £1 million gain, selling after that date can cost a higher-rate taxpayer around £30,000 more in tax.",
    sections: [
      {
        titre: "What Business Asset Disposal Relief is",
        paragraphes: [
          "Business Asset Disposal Relief (formerly Entrepreneurs' Relief) lowers the Capital Gains Tax an owner pays when they sell shares in their own trading company. To qualify, you must usually have held at least 5% of the shares and voting rights, and been an officer or employee of the company, for the two years before the sale [2].",
          "The relief has already become less generous. Its rate was 10% for disposals up to 5 April 2025, 14% from 6 April 2025, and 18% from 6 April 2026 [2]. Without the relief, a higher-rate taxpayer pays 24% [3].",
        ],
      },
      {
        titre: "What changes on 6 April 2027",
        paragraphes: [
          "The 18% rate stays, but it will only apply to the first £500,000 of qualifying gains over your lifetime, instead of the first £1 million. The change was announced at Budget 2026 and published by the government on 29 October 2026; it applies to disposals made on or after 6 April 2027 [1].",
          "The government also added rules against signing a contract early only to beat the deadline: where an unconditional contract is signed before 6 April 2027 but completes afterwards, the gain is capped at £500,000 unless the parties can show the contract was not made to take advantage of the timing [1].",
        ],
      },
      {
        titre: "What it costs, on a simple example",
        paragraphes: [
          "Take an owner who pays higher-rate tax, has never used the relief, and makes a gain of £1,000,000 on selling their company. These figures ignore the annual exemption and any other reliefs.",
          "Sale completed before 6 April 2027: the whole £1,000,000 qualifies at 18%, so the tax is £180,000. Sale completed on or after 6 April 2027: £500,000 at 18% (£90,000) plus £500,000 at 24% (£120,000), so £210,000. The difference is £30,000, for the same company sold a few weeks later.",
        ],
      },
      {
        titre: "Why the timing is tight",
        paragraphes: [
          "A sale is not decided in a week. Finding the right buyer, agreeing heads of terms, due diligence and legal work usually take months. An owner who starts looking for a buyer in the spring of 2027 is already too late for this deadline.",
          "That does not mean you should sell in a hurry: a better buyer at a better price is worth far more than £30,000. But if you were planning to sell in the next year or two anyway, it is worth knowing now who could buy your company.",
        ],
        liste: [
          "Check with your accountant whether your shares qualify, and how much of your lifetime limit you have already used.",
          "Find out early who the realistic buyers are; that is the step that takes the longest.",
          "Do not sign anything only to beat the date: the anti-forestalling rules exist for exactly that [1].",
        ],
      },
    ],
    sources: [
      { titre: "Capital Gains Tax: new Business Asset Disposal Relief lifetime limit (policy paper, 29 October 2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/capital-gains-tax-reduction-in-the-business-asset-disposal-relief-lifetime-limit/capital-gains-tax-new-business-asset-disposal-relief-lifetime-limit" },
      { titre: "HS275 Business Asset Disposal Relief (2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/entrepreneurs-relief-hs275-self-assessment-helpsheet/hs275-business-asset-disposal-relief-2026" },
      { titre: "Business Asset Disposal Relief: effective tax rate rises to 18%", editeur: "TaxAssist Accountants", url: "https://www.taxassist.co.uk/resources/articles/business-asset-disposal-relief-effective-tax-rate-rises-to-18" },
    ],
    avertissement: "This article explains the rules in general terms and is not tax advice. Your own position depends on your shares, your income and the reliefs you have already used: check it with your accountant.",
  },
  {
    slug: "who-buys-a-uk-company",
    titreSeo: "Who buys a £1m to £10m UK company? Six buyer types",
    descriptionSeo: "Competitors, suppliers, private equity, foreign groups, your managers or your employees: the six kinds of buyer for a UK company and what each pays for.",
    titre: "Who actually buys a £1m to £10m UK company? The six buyers to look for",
    description: "Competitors, suppliers, private equity, foreign groups, your managers or your employees: the six kinds of buyer for an owner-managed UK company, what each looks for, and recent figures.",
    publie: "2026-12-15",
    theme: "Selling your company",
    chapeau:
      "Most owners imagine one buyer: a bigger competitor. In practice the person who pays the most for a company is the one who gains the most from owning it, and that is often someone the owner has never thought of. Here are the six kinds of buyer for an owner-managed UK company, and what each one is really paying for.",
    sections: [
      {
        titre: "1. The competitor next door",
        paragraphes: [
          "A company in the same trade buys your customers, your team and sometimes your premises, and can often cut shared costs. It knows your market, so it moves fast, but it also knows exactly where to push on price. It is a good buyer when your customer list is the asset.",
        ],
      },
      {
        titre: "2. The supplier or the customer",
        paragraphes: [
          "A supplier buying you secures an outlet for its products; a large customer buying you secures its supply. Both can justify a higher price than a pure competitor, because the value to them is strategic rather than only financial. They are also the buyers owners most often forget to approach.",
        ],
      },
      {
        titre: "3. The group expanding into a new region or service",
        paragraphes: [
          "A company that does what you do in another region, or a related service in yours, may see you as the quickest way in. Buying is faster than building a branch from nothing, and your reputation comes with you.",
        ],
      },
      {
        titre: "4. The foreign buyer",
        paragraphes: [
          "Do not assume your buyer is British. In the first half of 2026, foreign bidders accounted for 86% of the value of takeovers of UK companies, and US bidders for more than half of that, according to LSEG data reported by Reuters [1]. Those figures are driven by very large deals, but the logic holds lower down: a foreign group entering the UK often prefers buying an established company to starting one.",
        ],
      },
      {
        titre: "5. Private equity and buy-and-build groups",
        paragraphes: [
          "Investment firms and the groups they back buy companies with steady profits, often to combine several small firms into one larger one. They usually want the owner or the management to stay for a period after the sale, and they will look closely at how much of the business depends on you personally.",
        ],
      },
      {
        titre: "6. Your managers, or all your employees",
        paragraphes: [
          "A management buy-out sells the company to the people who already run it. An employee ownership trust sells it to a trust held for all employees. The UK had about 2,824 employee-owned businesses in March 2026, according to the Employee Owned Business Register [2].",
          "The tax advantage of selling to an employee ownership trust was reduced at the 2025 Budget: for disposals on or after 26 November 2025, half of the gain is now taxed at the time of the sale [3]. It remains an option worth comparing, especially when the owner cares about keeping the company independent.",
        ],
      },
      {
        titre: "How to find them",
        paragraphes: [
          "Every UK limited company is listed at Companies House, the official register, with its activity code, its directors and its accounts. That makes it possible to draw up a list of the companies that have a concrete reason to buy yours, and the person who decides at each one, before anyone is told that you are thinking of selling.",
          "This is what Shlomo AI, which publishes this blog, does from your website or company number: it ranks the companies with a reason to buy yours and explains that reason for each one. Seeing that list is free. The service is new and in a trial phase, and no sale has yet been completed through it.",
        ],
      },
    ],
    sources: [
      { titre: "Foreign takeover offers for UK companies hit $231 billion in 2026 (Reuters, LSEG data)", editeur: "Cyprus Mail", url: "https://cyprus-mail.com/2026/07/05/foreign-takeover-offers-for-uk-companies-hit-231-billion-in-2026" },
      { titre: "EO sector closes in on 3,000 businesses (Employee Owned Business Register, March 2026)", editeur: "Employee Ownership Association", url: "https://employeeownership.connectedcommunity.org/blogs/dominic-cuthbert/2026/04/27/eo-sector-closes-in-on-3000-businesses-heres-how-y" },
      { titre: "Capital Gains Tax: Employee Ownership Trusts relief reduction (policy paper, 26 November 2025)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/capital-gains-tax-employee-ownership-trusts/capital-gains-tax-employee-ownership-trusts-relief-reduction" },
    ],
  },
  {
    slug: "brokers-and-the-2027-deadline",
    titreSeo: "UK business brokers and the April 2027 BADR deadline",
    descriptionSeo: "The Business Asset Disposal Relief limit halves on 6 April 2027. Why owners will come to market early, and what it asks of brokers who want the mandates.",
    titre: "For UK business brokers: the April 2027 deadline will bring owners to market. Will you have the files ready?",
    description: "The Business Asset Disposal Relief limit halves on 6 April 2027. Why that pushes owners to sell in the next few months, and what it asks of brokers who want to take those mandates.",
    publie: "2026-12-15",
    theme: "For brokers",
    chapeau:
      "On 6 April 2027 the lifetime limit of Business Asset Disposal Relief falls from £1 million to £500,000 [1]. For an owner with a £1 million gain, completing after that date can mean about £30,000 more tax. Some owners who were planning to sell 'in a year or two' will now want to move sooner, and the brokers who can start quickly will take those mandates.",
    sections: [
      {
        titre: "The deadline, in one paragraph",
        paragraphes: [
          "The relief rate is already 18% since 6 April 2026 [2]. From 6 April 2027 it will only cover the first £500,000 of lifetime gains, and anti-forestalling rules cap the gain at £500,000 where an unconditional contract signed before that date completes afterwards, unless the parties can show the timing was not tax-driven [1]. In practice, an owner who wants the old limit needs the sale completed before 6 April 2027.",
        ],
      },
      {
        titre: "Why that is a pipeline question, not a tax question",
        paragraphes: [
          "A sale takes months: finding buyers, heads of terms, due diligence, legal work. Owners who start in the spring of 2027 will miss the date. The owners worth talking to are the ones deciding now, over the winter, and most of them have not yet called a broker.",
          "Those owners will choose the adviser who can show them, quickly, that real buyers exist for their company. The first meeting goes very differently when the broker arrives with a list of named, credible buyers rather than a promise to start looking.",
        ],
      },
      {
        titre: "What helps a broker move fast",
        liste: [
          "An owner who has already said they want to sell, so the first call is not cold.",
          "The signatory checked against Companies House before the first meeting.",
          "A deal file started: the owner's reasons for selling, timing, staff, premises and figures.",
          "A ranked list of buyers with the reason each one would want the company.",
        ],
        paragraphes: [
          "None of this replaces the broker's own work on valuation, negotiation and completion. It removes the weeks of preparation that sit between a first conversation and a company ready to take to market.",
        ],
      },
      {
        titre: "Where Shlomo fits",
        paragraphes: [
          "Shlomo AI, which publishes this blog, prepares exactly that for UK business brokers: owners who have asked to sell, a checked signatory, a deal file and the buyers. The broker completes the sale and shares part of their fee with Shlomo only on completion, with no upfront fee. The service is new and in a trial phase, and no sale has yet been completed through it. Brokers who want to work with us from the start can read how it works on our page for brokers.",
        ],
      },
    ],
    sources: [
      { titre: "Capital Gains Tax: new Business Asset Disposal Relief lifetime limit (policy paper, 29 October 2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/capital-gains-tax-reduction-in-the-business-asset-disposal-relief-lifetime-limit/capital-gains-tax-new-business-asset-disposal-relief-lifetime-limit" },
      { titre: "HS275 Business Asset Disposal Relief (2026)", editeur: "GOV.UK", url: "https://www.gov.uk/government/publications/entrepreneurs-relief-hs275-self-assessment-helpsheet/hs275-business-asset-disposal-relief-2026" },
    ],
  },
  {
    slug: "biggest-uk-takeovers-2026",
    titreSeo: "The biggest UK takeovers of 2026, for smaller owners",
    titre: "The biggest UK takeovers of 2026, and what they tell owners of smaller companies",
    description: "Schroders, Intertek, Tate & Lyle, Unilever's food arm: the largest UK company sales of 2026, who bought them and for how much, with sources.",
    publie: "2026-12-15",
    theme: "UK deals",
    chapeau:
      "2026 has been a year of foreign buyers for British companies. By early July, takeover bids for UK targets had already passed $231 billion, according to LSEG data reported by Reuters [1]. Here are the largest deals of the year, and the pattern behind them.",
    sections: [
      {
        titre: "A record pace, driven by buyers from abroad",
        paragraphes: [
          "By early July 2026, M&A targeting UK companies stood at more than $231 billion, up 210% on the same point a year earlier and already close to the $194 billion recorded for the whole of 2025, according to LSEG data reported by Reuters [1].",
          "Foreign bidders accounted for more than $197 billion of that, 86% of the total value, the highest year-to-date figure since LSEG records began in 1980. Bidders from the United States made up more than half of the foreign takeovers [1].",
        ],
      },
      {
        titre: "Schroders, bought by Nuveen for about £9.9 billion",
        paragraphes: [
          "On 12 February 2026, Schroders, one of the UK's largest asset managers and a FTSE 100 company, agreed to be bought by a subsidiary of Nuveen, the US investment manager owned by TIAA. The offer valued Schroders at about £9.9 billion, or £5.90 per share plus dividends of up to 22p [2].",
          "The combined group was described as managing almost $2.5 trillion, keeping the Schroders brand and using London as its main office outside the US [2].",
        ],
      },
      {
        titre: "Intertek, bought by EQT for £9.5 billion",
        paragraphes: [
          "On 18 June 2026, the testing and certification group Intertek agreed to a takeover by the Swedish investment firm EQT at £60 per share in cash, plus a final dividend. City A.M. put the equity value at £9.5 billion, and £10.9 billion including debt, and reported that Intertek would leave the FTSE 100 [3].",
          "Reuters described it as Britain's largest private-equity takeover since Alliance Boots in 2007 [1].",
        ],
      },
      {
        titre: "Tate & Lyle, bought by Ingredion for about £2.7 billion",
        paragraphes: [
          "Ingredion, the US ingredients group, made a 595 pence per share cash offer for Tate & Lyle in June 2026, valuing it at about £2.7 billion [4]. Tate & Lyle shareholders accepted the recommended offer on 28 July 2026; completion was expected in the second half of 2027, subject to regulatory approval [5].",
        ],
      },
      {
        titre: "Unilever's food business, combined with McCormick",
        paragraphes: [
          "On 31 March 2026, Unilever agreed to combine its food business, the owner of brands such as Knorr, with the US spice company McCormick, in a deal valuing the food business at $44.8 billion [6].",
          "Unilever was to receive $15.7 billion in cash, and Unilever and its shareholders together would own 65% of the enlarged McCormick. Completion was expected in mid-2027 [6].",
        ],
      },
      {
        titre: "What this means for the owner of a £1m to £10m company",
        paragraphes: [
          "The deals above are thousands of times larger than most owner-managed companies, but the logic of the buyers is the same at every size: a company is usually bought by someone who gains more from owning it than anyone else, such as a competitor, a supplier, a customer or a group expanding into a new market.",
          "Two lessons carry over. First, the best buyer is often not local: in 2026, most of the value paid for UK companies came from abroad [1]. Second, the buyers who pay most usually have a specific, explainable reason to buy, which is why it pays to look for them deliberately rather than wait for an approach.",
        ],
      },
    ],
    sources: [
      { titre: "Foreign takeover offers for UK companies hit $231 billion in 2026 (Reuters, LSEG data)", editeur: "Cyprus Mail", url: "https://cyprus-mail.com/2026/07/05/foreign-takeover-offers-for-uk-companies-hit-231-billion-in-2026" },
      { titre: "Schroders agrees to £9.9bn takeover by US investment giant Nuveen", editeur: "Express & Star", url: "https://www.expressandstar.com/uk-news/2026/02/12/schroders-agrees-to-99bn-takeover-by-us-investment-giant-nuveen" },
      { titre: "Intertek to quit FTSE 100 after agreeing £11bn EQT takeover", editeur: "City A.M.", url: "https://www.cityam.com/intertek-to-quit-ftse-100-after-agreeing-10bn-eqt-takeover/" },
      { titre: "Tate & Lyle agrees £2.7bn takeover by US rival", editeur: "Express & Star", url: "https://www.expressandstar.com/uk-news/tate-lyle-agrees-ps27bn-takeover-by-us-rival-8662498" },
      { titre: "Ingredion's 595 pence all-cash offer to acquire Tate & Lyle accepted by their shareholders", editeur: "Ingredion", url: "https://ingredion.gcs-web.com/node/29971" },
      { titre: "Unilever, McCormick strike merger", editeur: "Yahoo Finance", url: "https://finance.yahoo.com/markets/stocks/articles/unilever-mccormick-strike-merger-134017782.html" },
    ],
    avertissement: SANS_LIEN,
  },
  {
    slug: "ai-in-buying-and-selling-companies",
    descriptionSeo: "What dealmakers really use AI for in 2026, from Bain and McKinsey surveys, and what it changes for an owner who wants to sell a smaller company.",
    titre: "How AI is changing the way companies are bought and sold",
    description: "What dealmakers actually use AI for in 2026, according to Bain and McKinsey surveys, and what it changes for the owner of a small or mid-sized company who wants to sell.",
    publie: "2026-12-15",
    theme: "AI and business",
    chapeau:
      "Artificial intelligence has moved from experiment to routine in mergers and acquisitions. Surveys published in 2026 by Bain & Company and McKinsey give a measured picture of what it does today, and where people remain essential.",
    sections: [
      {
        titre: "Adoption more than doubled in a year",
        paragraphes: [
          "Bain & Company surveyed more than 300 M&A executives for its 2026 M&A report. It found that adoption of AI tools more than doubled in 2025, that 45% of respondents now rely on the technology, and that about a third deploy it systematically or are redesigning their deal process around it [1].",
          "McKinsey's research, published in January 2026, is more cautious on depth: only 30% of its respondents used generative AI at moderate to high levels in M&A [2].",
        ],
      },
      {
        titre: "Where AI is used: finding targets and checking them",
        paragraphes: [
          "Both studies point to the same early stages of a deal. Bain found that AI use has been concentrated in sourcing, screening and due diligence, with more companies now extending it to execution and integration [1]. Among McKinsey respondents with moderate to high adoption, the majority used generative AI for target identification and due diligence [2].",
        ],
      },
      {
        titre: "What it saves",
        paragraphes: [
          "McKinsey respondents using generative AI in M&A reported an average cost reduction of about 20%, and 40% said it had made their deal cycles 30% to 50% faster [2].",
        ],
      },
      {
        titre: "What it changes for a small company that wants to sell",
        paragraphes: [
          "Large corporate buyers have long had teams to screen thousands of companies. AI brings the same reach to the other side of the table: starting from public information, such as the UK's official company register, Companies House, software can now list the companies that have a plausible reason to buy a given business and identify the person who decides at each one.",
          "What AI does not replace is judgement and accountability: agreeing a price, negotiating terms, and the legal work of completion remain with the owner and their advisers.",
        ],
        liste: [
          "Use AI to widen the search for buyers, not to decide for you.",
          "Ask where each piece of information comes from; a good tool shows its sources.",
          "Keep your name confidential until a buyer has signed a non-disclosure agreement.",
        ],
      },
      {
        titre: "Where Shlomo fits",
        paragraphes: [
          "Shlomo AI, which publishes this blog, is one such tool for owners of UK limited companies: from a website or company number it ranks the companies with a reason to buy and finds the person who decides at each one, and an established UK broker approved by the owner completes the sale. The service is new and in a trial phase, and no sale has yet been completed through it.",
        ],
      },
    ],
    sources: [
      { titre: "M&A Report 2026: Capability for a new era", editeur: "Bain & Company", url: "https://www.bain.com/insights/capability-for-a-new-era-m-and-a-report-2026/" },
      { titre: "Gen AI in M&A: From theory to practice to high performance", editeur: "McKinsey & Company", url: "https://www.mckinsey.com/capabilities/m-and-a/our-insights/gen-ai-in-m-and-a-from-theory-to-practice-to-high-performance" },
    ],
  },
];

export const articleDe = (slug: string) => ARTICLES.find((a) => a.slug === slug);

/** Articles à lire ensuite (liens internes, utiles à Google) : même thème d'abord, puis les plus récents. */
export function articlesLies(slug: string, n = 3): Article[] {
  const a = articleDe(slug);
  const autres = ARTICLES.filter((x) => x.slug !== slug);
  const memeTheme = autres.filter((x) => x.theme === a?.theme);
  return [...memeTheme, ...autres.filter((x) => x.theme !== a?.theme)].slice(0, n);
}

/** Date lisible en anglais britannique, sans dépendre du fuseau du serveur. */
export function dateLisible(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  const mois = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1];
  return `${j} ${mois} ${a}`;
}
