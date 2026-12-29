import { COURRIEL_CONTACT, DIRIGEANT, SITE } from "./marque";

/**
 * Données structurées (schema.org, JSON-LD) des pages publiques (15 déc. 2026).
 * Elles disent à Google, Bing et aux IA de recherche, sans ambiguïté, qui est Shlomo et ce qu'il fait.
 * Règle : n'y mettre que ce qui est vrai et visible sur la page (aucune note, aucun avis, aucune vente inventés,
 * pas de raison sociale tant que la société n'est pas créée).
 */

export const ORGANISATION = {
  "@type": "Organization",
  "@id": `${SITE}/#organisation`,
  name: "Shlomo AI",
  alternateName: "Shlomo",
  disambiguatingDescription: "Shlomo AI is a UK software service, not a person: an AI that finds buyers for owner-managed UK limited companies and prepares the sale file for an established UK business broker.",
  knowsAbout: ["Selling a UK limited company", "Finding buyers for a business", "Business brokers in the United Kingdom", "Companies House", "Business Asset Disposal Relief", "Artificial intelligence in mergers and acquisitions"],
  url: SITE,
  logo: `${SITE}/icon.svg`,
  email: COURRIEL_CONTACT,
  description:
    "Shlomo AI helps owners of UK companies who want to sell: from a website or company number it finds the companies with a reason to buy, the person who decides at each one, and prepares the deal file. An established UK broker approved by the owner completes the sale.",
  areaServed: { "@type": "Country", name: "United Kingdom" },
  founder: { "@type": "Person", name: DIRIGEANT, jobTitle: "CEO" },
};

export function grapheDuSite() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      ORGANISATION,
      { "@type": "WebSite", "@id": `${SITE}/#site`, url: SITE, name: "Shlomo AI", inLanguage: "en-GB", publisher: { "@id": `${SITE}/#organisation` } },
    ],
  };
}

/** Questions-réponses visibles sur la page, reprises mot pour mot. */
export function faq(questions: readonly (readonly [string, string])[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })),
  };
}

export function service(s: { nom: string; description: string; chemin: string; public: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.nom,
    description: s.description,
    url: `${SITE}${s.chemin}`,
    provider: { "@id": `${SITE}/#organisation` },
    areaServed: { "@type": "Country", name: "United Kingdom" },
    audience: { "@type": "BusinessAudience", audienceType: s.public },
  };
}

/** Balise <script type="application/ld+json"> sûre : « < » échappé pour qu'aucun texte ne ferme la balise. */
export const enJsonLd = (donnees: unknown) => JSON.stringify(donnees).replace(/</g, "\\u003c");
