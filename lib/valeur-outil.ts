import { arrondir, lireMontant } from "./estimation";

/**
 * L'outil public « What is my UK business worth? » : deux médianes publiées, jamais un prix.
 * Source unique et datée : MarktoMarket, UK M&A Valuation Indices H1 2026 (publié le 27 juillet 2026),
 * médiane valeur d'entreprise / EBITDA des ventes britanniques conclues de janvier à juin 2026.
 */
export const SOURCE_MULTIPLES = {
  titre: "UK M&A Valuation Indices H1 2026",
  editeur: "MarktoMarket",
  url: "https://marktomarket.io/ma-valuation-indices-h1-2026/",
  publie: "2026-07-27",
} as const;

/** Médiane des ventes de moins de 2,5 M£ (« Nano-Cap », chiffre provisoire de la source). */
export const MULTIPLE_PETITES = 3.7;
/** Médiane de toutes les ventes de moins de 250 M£ (« All-Cap », hors valeurs extrêmes). */
export const MULTIPLE_TOUTES = 6.0;

export type Repere =
  | { possible: true; ebitda: number; petites: number; toutes: number }
  | { possible: false; raison: "illisible" | "negatif" };

/** Les deux repères pour un EBITDA annuel tapé par la personne. Rien n'est gardé ni envoyé. */
export function reperes(saisie: string): Repere {
  const t = saisie.trim();
  if (/^-/.test(t) || /^\(.*\)$/.test(t)) return { possible: false, raison: "negatif" };
  const ebitda = lireMontant(t);
  if (ebitda === undefined) return { possible: false, raison: "illisible" };
  return { possible: true, ebitda, petites: arrondir(ebitda * MULTIPLE_PETITES), toutes: arrondir(ebitda * MULTIPLE_TOUTES) };
}

/** £1,300,000 → « £1.3m » ; £440,000 → « £440k ». */
export function enLivres(montant: number): string {
  if (montant >= 1_000_000) return `£${(montant / 1_000_000).toFixed(montant >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}m`;
  return `£${Math.round(montant / 1_000)}k`;
}

/** Les questions de la page, reprises mot pour mot dans ses données structurées. */
export const QUESTIONS: [string, string][] = [
  ["What EBITDA multiple do small UK companies sell at?", `In the first half of 2026, the median UK sale under £2.5m was agreed at ${MULTIPLE_PETITES} times EBITDA, and the median of all UK sales under £250m at ${MULTIPLE_TOUTES.toFixed(1)} times, according to MarktoMarket's UK M&A Valuation Indices.`],
  ["Is this a valuation of my business?", "No. It applies two published medians to one number you type. A real price depends on cash, debt, the owner's pay, contracts, customers and who is buying. An accountant or a broker values the business."],
  ["Why EBITDA and not turnover?", "Buyers of owner-run companies mostly pay for the profit the business makes before interest, tax and depreciation. Two companies with the same turnover can be worth very different amounts."],
];
