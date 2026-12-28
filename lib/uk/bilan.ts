import { symbole } from "../argent";
import type { Societe } from "../types";

/**
 * Ce que le dernier bilan déposé dit d'un repreneur : a-t-il de quoi payer ?
 * Montants arrondis à deux chiffres : avant le mandat, un chiffre exact désignerait la société.
 */
export type LectureBilan = { annee: number; titre?: string; lignes: string[]; reserves: string[] };

/** « about £1.5m », « about £340k ». */
export function environ(n: number): string {
  const absolu = Math.abs(n);
  const pas = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(absolu, 1))) - 1);
  const rond = Math.round(absolu / pas) * pas;
  const ecrit = rond >= 1_000_000 ? `${symbole()}${(rond / 1_000_000).toFixed(1).replace(/\.0$/, "")}m` : rond >= 1_000 ? `${symbole()}${Math.round(rond / 1_000)}k` : `${symbole()}${rond}`;
  return `about ${n < 0 ? "-" : ""}${ecrit}`;
}

/** Les exercices de plus de trois ans ne disent plus rien de la société d'aujourd'hui. */
export function direBilanUK(s: Societe, annee = new Date().getFullYear()): LectureBilan | null {
  const dernier = s.finances.at(-1);
  if (!dernier || dernier.annee < annee - 3 || (dernier.actifNet === undefined && dernier.tresorerie === undefined)) return null;
  const precedent = s.finances.length >= 2 ? s.finances.at(-2) : undefined;
  const lignes: string[] = [];
  const reserves: string[] = [];
  if (dernier.tresorerie !== undefined) lignes.push(`Cash in the bank: ${environ(dernier.tresorerie)}`);
  if (dernier.actifNet !== undefined) {
    if (dernier.actifNet > 0) lignes.push(`Net assets: ${environ(dernier.actifNet)}`);
    else reserves.push(`Net assets are negative: ${environ(dernier.actifNet)}`);
  }
  // Depuis moins de £10k (société dormante qui démarre), un pourcentage ne veut rien dire : « up 56988% ».
  if (precedent?.actifNet !== undefined && dernier.actifNet !== undefined && precedent.actifNet >= 10_000) {
    const evolution = dernier.actifNet / precedent.actifNet - 1;
    if (evolution >= 4) lignes.push("Net assets more than five times higher than a year before");
    else if (evolution >= 0.05) lignes.push(`Net assets up ${Math.round(evolution * 100)}% in a year`);
    else if (evolution <= -0.05) reserves.push(`Net assets down ${Math.round(-evolution * 100)}% in a year`);
  }
  if (dernier.chiffreAffaires !== undefined) lignes.push(`Turnover: ${environ(dernier.chiffreAffaires)}`);
  if (dernier.resultat !== undefined) (dernier.resultat > 0 ? lignes : reserves).push(dernier.resultat > 0 ? `Profit: ${environ(dernier.resultat)}` : `Loss: ${environ(dernier.resultat)}`);
  if (dernier.tresorerie !== undefined && dernier.tresorerie < 50_000) reserves.push("Little cash: it would need to borrow to buy");
  if (lignes.length + reserves.length === 0) return null;
  const solide = (dernier.tresorerie ?? 0) >= 250_000 && (dernier.actifNet ?? 0) > 0;
  return { annee: dernier.annee, titre: solide ? "Has the means to buy" : undefined, lignes, reserves };
}
