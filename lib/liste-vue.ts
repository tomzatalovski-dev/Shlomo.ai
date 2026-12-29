import { leverSceau, poserSceau } from "./sceau";
import type { RepreneurRevele } from "./types";

/**
 * La liste de repreneurs telle que le vendeur l'a vue, de l'écran à la signature.
 * Elle accompagne la version masquée, scellée : à la signature, le serveur l'ouvre au lieu de refaire toute la recherche
 * (une centaine d'appels au registre, jusqu'à deux minutes). Le vendeur signe donc exactement ce qu'il a vu.
 * Passé deux jours, le registre a pu changer : la signature refait la recherche.
 */
export type ListeVue = { repreneurs: RepreneurRevele[]; examinees: number };
const DUREE = 2 * 86_400_000;
const MAXIMUM = 60_000;

export const scellerListe = (vendeur: string, l: ListeVue, secret?: string, maintenant?: number) => (l.repreneurs.length ? poserSceau("liste", vendeur, l, secret, maintenant) : undefined);

export function ouvrirListe(vendeur: string, sceau: unknown, secret?: string, maintenant?: number): ListeVue | null {
  const l = leverSceau<ListeVue>("liste", vendeur, sceau, DUREE, secret, maintenant, MAXIMUM);
  return l && Array.isArray(l.repreneurs) && l.repreneurs.length ? l : null;
}
