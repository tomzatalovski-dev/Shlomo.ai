import type { AcquereurEtranger } from "./acquereurs";
import { leverSceau, poserSceau } from "./sceau";

/**
 * Les acheteurs hors du Royaume-Uni, de la recherche à la signature. Avant le mandat, le navigateur ne reçoit que leur pays et leur genre ;
 * la liste complète l'accompagne scellée (chiffrée et liée au numéro du vendeur), et revient telle quelle à la signature.
 * Le serveur l'ouvre et la range dans la fiche du dossier : ni table ni migration, et le navigateur ne peut ni la lire ni la changer.
 */
export type EtrangerMasque = { pays: string; genre: AcquereurEtranger["genre"] };

const DUREE = 30 * 86_400_000;

/** Sans clé de serveur, pas de sceau : l'appelant ne montre alors rien, plutôt que de promettre des noms qu'il ne pourrait pas rendre. */
export const sceller = (vendeur: string, liste: AcquereurEtranger[], secret?: string, maintenant?: number) => (liste.length ? poserSceau("etrangers", vendeur, liste, secret, maintenant) : undefined);

/** Rend la liste scellée pour ce vendeur, ou une liste vide si le sceau est absent, faux, périmé ou fait pour une autre société. */
export const ouvrirSceau = (vendeur: string, sceau: unknown, secret?: string, maintenant?: number): AcquereurEtranger[] => leverSceau<AcquereurEtranger[]>("etrangers", vendeur, sceau, DUREE, secret, maintenant) ?? [];
