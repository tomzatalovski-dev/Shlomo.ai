/**
 * Articles du blog de shlomo.uk (15 déc. 2026, demande d'Auriane : « que des articles sur de l'IA et sur le business,
 * les grosses ventes de boîte en UK et US »). Écrits pour le référencement naturel et pour être cités par les IA de recherche.
 *
 * Règles, vérifiées par tests/blog.test.ts :
 * - chaque chiffre vient d'une source publique listée en bas de l'article (numéro entre crochets dans le texte) ;
 * - aucune vente citée n'a de lien avec Shlomo, et chaque article sur des ventes réelles le dit ;
 * - rien sur Shlomo qui ne soit vrai aujourd'hui (aucune vente conclue, service en essai).
 * Les agents SEO et IA de recherche ajoutent les articles suivants ici, en tête de liste.
 */

export type Source = { titre: string; editeur: string; url: string };
export type Section = { titre?: string; paragraphes: string[]; liste?: string[] };
export type Article = {
  slug: string;
  titre: string;
  description: string;
  publie: string; // AAAA-MM-JJ
  theme: "UK deals" | "US deals" | "AI and business";
  chapeau: string;
  sections: Section[];
  sources: Source[];
  /** Phrase obligatoire sur les articles qui parlent de ventes réelles. */
  avertissement?: string;
};

const SANS_LIEN = "Shlomo AI was not involved in any of the transactions described in this article. Figures are those reported by the sources listed below at the time of writing.";

export const ARTICLES: Article[] = [
  {
    slug: "biggest-uk-takeovers-2026",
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
    slug: "biggest-us-acquisitions-2026",
    titre: "The biggest US acquisitions of 2026: AI, power and Hollywood",
    description: "SpaceX and xAI, Paramount and Warner Bros. Discovery, NextEra and Dominion: the largest US deals of 2026 and why AI sat behind so many of them, with sources.",
    publie: "2026-12-15",
    theme: "US deals",
    chapeau:
      "The megadeal returned in 2026. Three of the year's largest US transactions show how far artificial intelligence now shapes who buys what: an AI company folded into a rocket maker, a Hollywood merger, and a utility deal justified by the electricity demand of data centres.",
    sections: [
      {
        titre: "SpaceX and xAI: $250 billion for an AI company",
        paragraphes: [
          "In early February 2026, SpaceX announced that it was combining with xAI, the artificial intelligence company behind the Grok chatbot, which also owns the X social platform. The Guardian reported a combined value of $1.25 trillion, with SpaceX valued at about $1 trillion and xAI at $250 billion [1].",
        ],
      },
      {
        titre: "Paramount and Warner Bros. Discovery: $81 billion, nearly $111 billion with debt",
        paragraphes: [
          "On 6 October 2026, Paramount completed its takeover of Warner Bros. Discovery. The Associated Press reported a price of $81 billion, rising to nearly $111 billion once debt is included [2].",
        ],
      },
      {
        titre: "NextEra and Dominion: about $67 billion, driven by data centres",
        paragraphes: [
          "On 18 May 2026, NextEra Energy agreed to acquire Dominion Energy in an all-stock deal worth about $67 billion. NextEra shareholders were to own about 74.5% of the combined company [3].",
          "The two companies said the combination would help them meet rising electricity demand from AI and data centres. Closing was expected in mid-to-late 2027 [3].",
        ],
      },
      {
        titre: "The common thread",
        paragraphes: [
          "In each of these deals the buyer paid for something it could not easily build: a frontier AI model, a film and television library, or a grid able to serve new data centres. Bain & Company's 2026 M&A report also found that adoption of AI tools by dealmakers more than doubled in 2025 [4], so AI is changing both what gets bought and how buying is done.",
          "For a smaller company the question is the same as for the giants: who would gain the most from owning it, and why? A buyer with a clear reason to own a business is usually the one prepared to pay for it.",
        ],
      },
    ],
    sources: [
      { titre: "Elon Musk merges SpaceX with xAI at $1.25tn valuation (The Guardian)", editeur: "Yahoo Finance", url: "https://finance.yahoo.com/news/elon-musk-merges-spacex-artificial-233427458.html" },
      { titre: "Paramount completes its takeover of Warner Bros (Associated Press)", editeur: "ABC News", url: "https://abcnews.com/Entertainment/wireStory/paramount-completes-takeover-warner-bros-become-hollywood-giant-137031061" },
      { titre: "NextEra, Dominion $67 billion deal", editeur: "CBS News", url: "https://www.cbsnews.com/news/nextera-dominion-67-billion-deal-ai-data-centers/" },
      { titre: "M&A Report 2026: Capability for a new era", editeur: "Bain & Company", url: "https://www.bain.com/insights/capability-for-a-new-era-m-and-a-report-2026/" },
    ],
    avertissement: SANS_LIEN,
  },
  {
    slug: "ai-in-buying-and-selling-companies",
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

/** Date lisible en anglais britannique, sans dépendre du fuseau du serveur. */
export function dateLisible(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  const mois = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1];
  return `${j} ${mois} ${a}`;
}
