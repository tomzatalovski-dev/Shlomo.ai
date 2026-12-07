import type { ExerciceFinancier } from "./types";

/**
 * Ordre de grandeur de la valeur d'une société, à partir de ses seuls résultats publiés.
 * Méthode : résultat net moyen des derniers exercices publiés, multiplié par 4 à 8.
 * Ce n'est pas une évaluation : ni la trésorerie, ni les dettes, ni la rémunération du dirigeant ne sont prises en compte.
 */
export const MULTIPLE_BAS = 4;
export const MULTIPLE_HAUT = 8;

export type Estimation =
  | { possible: true; bas: number; haut: number; resultatMoyen: number; annees: number[]; saisi?: boolean }
  | { possible: false; raison: "sans_comptes" | "resultat_negatif" | "trop_grande" };

/** Arrondit à deux chiffres significatifs : 437 500 devient 440 000. */
export function arrondir(montant: number): number {
  if (montant <= 0) return 0;
  const pas = 10 ** Math.max(0, Math.floor(Math.log10(montant)) - 1);
  return Math.round(montant / pas) * pas;
}

/** Fourchette pour un résultat net annuel donné. */
export function fourchette(resultatMoyen: number): { bas: number; haut: number } {
  return { bas: arrondir(resultatMoyen * MULTIPLE_BAS), haut: arrondir(resultatMoyen * MULTIPLE_HAUT) };
}

/** Au-delà de ce chiffre d'affaires, un multiple du résultat net ne dit plus rien d'utile : il faut une évaluation professionnelle. */
export const CA_MAXIMAL = 5_000_000;

export function estimer(finances: ExerciceFinancier[]): Estimation {
  if ((finances.at(-1)?.chiffreAffaires ?? 0) > CA_MAXIMAL) return { possible: false, raison: "trop_grande" };
  const publies = finances.filter((f) => f.resultat !== undefined).slice(-3);
  if (publies.length === 0) return { possible: false, raison: "sans_comptes" };
  const resultatMoyen = publies.reduce((somme, f) => somme + f.resultat!, 0) / publies.length;
  if (resultatMoyen <= 0) return { possible: false, raison: "resultat_negatif" };
  return { possible: true, ...fourchette(resultatMoyen), resultatMoyen: Math.round(resultatMoyen), annees: publies.map((f) => f.annee) };
}

/**
 * Les petites sociétés britanniques ne publient pas leur résultat : le dirigeant peut taper le sien. Même méthode, mais le chiffre
 * vient de lui, et l'écran le dit (« saisi », jamais relu par Shlomo). Rien n'est gardé ni envoyé.
 */
export function estimerAvecBenefice(benefice: number): Estimation {
  if (!(benefice > 0)) return { possible: false, raison: "resultat_negatif" };
  return { possible: true, ...fourchette(benefice), resultatMoyen: Math.round(benefice), annees: [], saisi: true };
}

/** Lit un montant tapé à la main : « 120000 », « £120,000 », « 120k », « 1.2m ». Indéfini si ce n'est pas un montant plausible. */
export function lireMontant(texte: string): number | undefined {
  const t = texte.toLowerCase().replace(/[£,\s]/g, "");
  const m = t.match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  if (!m) return undefined;
  const n = Number(m[1]) * (m[2] === "k" ? 1_000 : m[2] === "m" ? 1_000_000 : 1);
  return n >= 1_000 && n <= 50_000_000 ? Math.round(n) : undefined;
}

/** L'actif net du dernier exercice publié, quand il est positif : la valeur comptable, un plancher et non un prix. */
export function valeurComptable(finances: ExerciceFinancier[]): { montant: number; annee: number } | undefined {
  const d = finances.at(-1);
  return d?.actifNet !== undefined && d.actifNet > 0 ? { montant: d.actifNet, annee: d.annee } : undefined;
}
