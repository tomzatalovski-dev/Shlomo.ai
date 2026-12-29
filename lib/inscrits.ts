import { REGIONS_UK, regionUK } from "./uk/lieux";

/**
 * Repreneurs inscrits (page /buy, 9 déc. 2026) : particuliers, search funds, sociétés et family offices qui demandent à
 * recevoir des dossiers. Seuls les rachats de contrôle (50 % ou plus) sont acceptés : un investisseur minoritaire
 * demanderait une autorisation FCA que Shlomo n'a pas (RAO art. 70). Aucun envoi automatique : l'équipe les rappelle.
 */

export type GenreInscrit = "particulier" | "search_fund" | "societe" | "family_office";
export type BudgetInscrit = "moins_250k" | "250k_1m" | "1m_5m" | "plus_5m";

export const GENRES: Record<GenreInscrit, string> = {
  particulier: "An individual buyer (buy-in manager, entrepreneur)",
  search_fund: "A search fund or searcher",
  societe: "A company buying another company",
  family_office: "A family office or investment firm taking control",
};

/** Libellés courts pour le poste (en français). */
export const GENRES_POSTE: Record<GenreInscrit, string> = {
  particulier: "Particulier",
  search_fund: "Search fund",
  societe: "Société",
  family_office: "Family office / fonds majoritaire",
};

export const BUDGETS: Record<BudgetInscrit, { libelle: string; bas: number; haut: number }> = {
  moins_250k: { libelle: "Up to £250k", bas: 0, haut: 250_000 },
  "250k_1m": { libelle: "£250k to £1m", bas: 250_000, haut: 1_000_000 },
  "1m_5m": { libelle: "£1m to £5m", bas: 1_000_000, haut: 5_000_000 },
  plus_5m: { libelle: "Over £5m", bas: 5_000_000, haut: Number.POSITIVE_INFINITY },
};

/** Comment l'acheteur compte payer. Demandé dès l'inscription (idée reprise de manda, 29 déc. 2026) ; déclaratif, jamais présenté comme vérifié. */
export const FINANCEMENTS: Record<string, { libelle: string; poste: string }> = {
  propre: { libelle: "My own or my company's money", poste: "fonds propres" },
  banque: { libelle: "A bank or other loan", poste: "emprunt" },
  investisseurs: { libelle: "Investors behind me", poste: "investisseurs" },
  etale: { libelle: "Part paid to the seller over time", poste: "paiement étalé au vendeur" },
  a_voir: { libelle: "Not sure yet", poste: "financement à définir" },
};

/** Secteurs proposés, chacun rattaché aux deux premiers chiffres des codes SIC du registre. */
export const SECTEURS: Record<string, { libelle: string; sic: number[] }> = {
  alimentation: { libelle: "Food, drink and hospitality", sic: [10, 11, 55, 56] },
  industrie: { libelle: "Manufacturing and engineering", sic: [13, 14, 15, 16, 17, 18, 20, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33] },
  batiment: { libelle: "Construction and trades", sic: [41, 42, 43] },
  automobile: { libelle: "Motor trade and repair", sic: [45] },
  negoce: { libelle: "Wholesale and distribution", sic: [46] },
  commerce: { libelle: "Retail", sic: [47] },
  transport: { libelle: "Transport and logistics", sic: [49, 50, 51, 52, 53] },
  informatique: { libelle: "IT, software and telecoms", sic: [58, 59, 60, 61, 62, 63] },
  conseil: { libelle: "Professional services (accounting, legal, consulting, design)", sic: [69, 70, 71, 72, 73, 74, 75] },
  services: { libelle: "Business services (cleaning, security, staffing, rental)", sic: [77, 78, 79, 80, 81, 82] },
  sante: { libelle: "Health and care", sic: [86, 87, 88] },
  formation: { libelle: "Education and training", sic: [85] },
  agriculture: { libelle: "Agriculture and land-based", sic: [1, 2, 3] },
  loisirs: { libelle: "Leisure and personal services", sic: [90, 91, 92, 93, 94, 95, 96] },
};
export const TOUT_SECTEUR = "tous";
export const TOUTE_REGION = "UK";

/** Le texte exact accepté par la personne, gardé avec la date de l'inscription. */
export const CONSENTEMENT =
  "I agree that Shlomo may contact me by email or phone about UK companies for sale that match what I am looking for. I can withdraw at any time by replying STOP or writing to Shlomo.";
export const MAJORITAIRE = "I want to buy at least 50% of a company, or control of it.";

export type Inscription = {
  nom: string;
  courriel: string;
  telephone: string;
  genre: GenreInscrit;
  societe: string;
  secteurs: string[];
  regions: string[];
  budget: BudgetInscrit | null;
  financement: string[];
  experience: string;
  majoritaire: boolean;
  consentement: boolean;
};

const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const liste = (v: unknown, permis: ReadonlySet<string>) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && permis.has(x)))].slice(0, 20) : [];

const SECTEURS_PERMIS = new Set([TOUT_SECTEUR, ...Object.keys(SECTEURS)]);
const FINANCEMENTS_PERMIS = new Set(Object.keys(FINANCEMENTS));
const REGIONS_PERMISES = new Set([TOUTE_REGION, ...Object.keys(REGIONS_UK)]);

/** Lit ce que le formulaire envoie. Rend un message d'erreur (en anglais, pour la page) ou l'inscription propre. */
export function lireInscription(c: Record<string, unknown> | null): { erreur: string } | { inscription: Inscription } {
  const genre = texte(c?.genre, 20) as GenreInscrit;
  const budget = texte(c?.budget, 20) as BudgetInscrit;
  const i: Inscription = {
    nom: texte(c?.nom, 120),
    courriel: texte(c?.courriel, 250).toLowerCase(),
    telephone: texte(c?.telephone, 40),
    genre,
    societe: texte(c?.societe, 160),
    secteurs: liste(c?.secteurs, SECTEURS_PERMIS),
    regions: liste(c?.regions, REGIONS_PERMISES),
    budget: budget in BUDGETS ? budget : null,
    financement: liste(c?.financement, FINANCEMENTS_PERMIS),
    experience: texte(c?.experience, 1000),
    majoritaire: c?.majoritaire === true,
    consentement: c?.consentement === true,
  };
  if (!i.majoritaire) return { erreur: "This service is only for buyers taking at least 50% or control of a company." };
  if (!i.consentement) return { erreur: "Please agree to be contacted, otherwise we cannot send you any company." };
  if (i.nom.length < 2) return { erreur: "Please give your name." };
  if (!/^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/.test(i.courriel)) return { erreur: "Please check your email address." };
  if (!(genre in GENRES)) return { erreur: "Please say what kind of buyer you are." };
  if (i.secteurs.length === 0) return { erreur: "Please choose at least one sector, or any sector." };
  if (i.regions.length === 0) return { erreur: "Please choose at least one region, or anywhere in the UK." };
  return { inscription: i };
}

export type InscritLu = {
  id: number;
  nom: string;
  courriel: string;
  telephone: string | null;
  genre: GenreInscrit;
  societe: string | null;
  secteurs: string[];
  regions: string[];
  budget: BudgetInscrit | null;
  financement: string[];
  experience: string | null;
  consentement_le: string;
  cree_le: string;
};

/** Ce qu'on sait d'un dossier vendeur pour le rapprocher des inscrits. */
export type VendeurARapprocher = {
  codeActivite?: string | null;
  region?: string | null;
  codePostal?: string | null;
  fourchette?: { bas: number; haut: number } | null;
};

/** Le secteur d'un vendeur, d'après son premier code SIC. */
export function secteurDe(codeActivite?: string | null): string | undefined {
  const deux = Number(codeActivite?.match(/\d{2}/)?.[0]);
  if (!Number.isFinite(deux)) return undefined;
  return Object.entries(SECTEURS).find(([, s]) => s.sic.includes(deux))?.[0];
}

/** La région d'un vendeur : déjà rangée (code ou nom) ou tirée du code postal. */
export function regionDe(v: VendeurARapprocher): string | undefined {
  const r = v.region?.trim();
  if (r && r in REGIONS_UK) return r;
  const parNom = r ? Object.entries(REGIONS_UK).find(([, nom]) => nom.toLowerCase() === r.toLowerCase())?.[0] : undefined;
  return parNom ?? regionUK(v.codePostal);
}

export type Rapprochement = { inscrit: InscritLu; raisons: string[]; budget: "dans" | "hors" | "inconnu" };

/**
 * Inscrits dont le secteur et la région couvrent le vendeur. Un secteur ou une région inconnus du vendeur ne bloquent pas
 * (l'équipe juge). Le budget ne filtre pas : il est signalé, parce qu'une fourchette de prix est indicative.
 */
export function rapprocher(vendeur: VendeurARapprocher, inscrits: readonly InscritLu[]): Rapprochement[] {
  const secteur = secteurDe(vendeur.codeActivite);
  const region = regionDe(vendeur);
  const resultats: (Rapprochement & { poids: number })[] = [];
  for (const inscrit of inscrits) {
    const toutSecteur = inscrit.secteurs.includes(TOUT_SECTEUR);
    const toutLieu = inscrit.regions.includes(TOUTE_REGION);
    if (secteur && !toutSecteur && !inscrit.secteurs.includes(secteur)) continue;
    if (region && !toutLieu && !inscrit.regions.includes(region)) continue;
    const raisons: string[] = [];
    if (secteur && inscrit.secteurs.includes(secteur)) raisons.push(`cherche : ${SECTEURS[secteur].libelle}`);
    else if (toutSecteur) raisons.push("tous secteurs");
    if (region && inscrit.regions.includes(region)) raisons.push(`région : ${REGIONS_UK[region]}`);
    else if (toutLieu) raisons.push("tout le Royaume-Uni");
    const b = inscrit.budget ? BUDGETS[inscrit.budget] : null;
    const f = vendeur.fourchette;
    const budget = !b || !f ? "inconnu" : f.bas <= b.haut && f.haut >= b.bas ? "dans" : "hors";
    if (budget === "dans" && b) raisons.push(`budget ${b.libelle}`);
    if (budget === "hors" && b) raisons.push(`budget ${b.libelle} : hors fourchette`);
    const poids = (secteur && inscrit.secteurs.includes(secteur) ? 4 : 0) + (region && inscrit.regions.includes(region) ? 2 : 0) + (budget === "dans" ? 2 : budget === "hors" ? -3 : 0);
    resultats.push({ inscrit, raisons, budget, poids });
  }
  return resultats.sort((a, b) => b.poids - a.poids || b.inscrit.id - a.inscrit.id).map(({ poids: _p, ...r }) => r);
}
