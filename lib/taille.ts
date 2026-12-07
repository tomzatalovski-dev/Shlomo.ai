import type { Societe } from "./types";

/**
 * La taille d'une société britannique se lit à deux endroits : les comptes déposés (l'effectif moyen quand il y figure,
 * sinon la catégorie des comptes, qui ne donne qu'un plafond : micro, petite, moyenne, grande) et le site, qui compte souvent toute l'équipe.
 * Tout est ramené à un rang de 0 à 4, rangé dans `trancheEffectif` : 0 dormante, 1 jusqu'à 10 personnes, 2 jusqu'à 50, 3 jusqu'à 250, 4 au-delà.
 */

/** Rang de taille pour un nombre de personnes. */
export function trancheDe(personnes: number): string {
  return personnes <= 10 ? "1" : personnes <= 50 ? "2" : personnes <= 250 ? "3" : "4";
}

/** L'effectif moyen du dernier exercice, quand les comptes le donnent. */
export function effectifPublie(s: Societe): number | undefined {
  const lu = s.finances.at(-1)?.effectif;
  return lu !== undefined && lu > 0 ? lu : undefined;
}

/** Rang de taille d'une société : son effectif publié d'abord, sinon la catégorie de ses comptes. Indéfini si le registre ne dit rien. */
export function rangDe(s: Societe): number | undefined {
  const effectif = effectifPublie(s);
  if (effectif !== undefined) return Number(trancheDe(effectif));
  return s.trancheEffectif !== undefined && /^[0-4]$/.test(s.trancheEffectif) ? Number(s.trancheEffectif) : undefined;
}

/** Lit une taille déclarée : un entier entre 1 et 100 000, sinon rien. */
export function lireTaille(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d{1,6}$/.test(v.trim()) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 100_000 ? n : undefined;
}

/**
 * Vrai si le site annonce une équipe nettement plus grande que ce que disent les comptes : un rang au-dessus du plafond de leur catégorie,
 * le double de l'effectif publié, ou un registre muet.
 */
export function ecartNet(societe: Societe, annonce?: number): boolean {
  if (!annonce) return false;
  const publie = effectifPublie(societe);
  if (publie !== undefined) return annonce >= 2 * publie && annonce - publie >= 5;
  const registre = rangDe(societe);
  return registre === undefined || Number(trancheDe(annonce)) > Math.max(registre, 1);
}

/** La société telle qu'on la compare aux repreneurs : sa taille déclarée remplace celle du registre. Le reste ne bouge pas. */
export function avecTaille(societe: Societe, annonce?: number): Societe {
  if (!annonce) return societe;
  // L'effectif publié s'efface : c'est la taille retenue par le vendeur qui sert à comparer.
  return { ...societe, trancheEffectif: trancheDe(annonce), effectif: `about ${annonce} people`, finances: societe.finances.map(({ effectif: _, ...reste }) => reste), effectifRetenu: annonce };
}

/** Retire les faits qui contredisent l'année de création du registre : on n'affiche pas deux dates de naissance. */
export function sansDateContraire<T extends { texte: string }>(faits: T[], anneeCreation?: number): T[] {
  if (!anneeCreation) return faits;
  return faits.filter((f) => {
    const m = f.texte.match(/(?:founded|established|incorporated|set up|formed|started|launched|trading|since|est\.?)\s+(?:in\s+|since\s+)?(\d{4})/i);
    return !m || Number(m[1]) === anneeCreation;
  });
}

/** Shlomo sert les sociétés tenues par leur dirigeant. Une société cotée, un groupe à comptes consolidés ou plus de 250 salariés se vend par une banque d'affaires. */
export function tropGrande(s: Societe): string | undefined {
  const effectif = effectifPublie(s);
  if (/public limited/i.test(s.formeJuridique ?? "")) return "Shlomo is built for owner-managed companies. A public limited company is sold through an investment bank, not through this service.";
  // Des comptes de groupe ne disent pas à eux seuls la taille : un transporteur familial de 70 personnes avec deux filiales en dépose aussi.
  if ((effectif ?? 0) > 250) return "Shlomo is built for owner-managed companies of up to 250 employees. A group this size is sold through an investment bank, not through this service.";
  return undefined;
}
