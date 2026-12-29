import { adressePubliee } from "./adresse-publiee";
import { chercherCoordonnees, type Coordonnees } from "./coordonnees";

/**
 * L'adresse où écrire à un repreneur, en deux temps : celle du dirigeant, demandée au service de coordonnées,
 * puis, si elle est introuvable, l'adresse générale publiée sur le site de la société.
 * Essais de décembre 2026 : le service a trouvé 14 dirigeants sur 19 quand le site était connu, aucun sur 6 sans site.
 * Une panne du service est relancée telle quelle : le tour du matin retentera, au lieu de se contenter de l'adresse générale.
 */
export async function trouverAdresse(personne: string | null, societe: { nom: string; siren?: string }, site?: string | null, attente?: number): Promise<Coordonnees | null> {
  const directe = personne ? await chercherCoordonnees(personne, societe.nom, site, attente) : null;
  if (directe?.courriel) return directe;
  const generale = await adressePubliee(societe, site).catch(() => undefined);
  return generale ? { ...directe, courriel: generale } : directe;
}
