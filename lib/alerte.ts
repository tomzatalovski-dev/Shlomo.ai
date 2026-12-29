import { sousLePlafond } from "./base";
import { prevenirEquipe } from "./courriel";

/**
 * Prévenir l'équipe d'une panne une seule fois par jour et par sujet : une clé refusée touche chaque visiteur,
 * mais un seul courriel suffit. Le compte est tenu dans la base ; si elle est en panne aussi, la mémoire du serveur prend le relais.
 */
const JOUR = 86_400_000;
const dites = new Map<string, number>();

export async function alerterUneFois(cle: string, sujet: string, texte: string): Promise<boolean> {
  if (!(process.env.COURRIEL_EQUIPE ?? "").trim()) return false;
  if (Date.now() - (dites.get(cle) ?? 0) < JOUR) return false;
  dites.set(cle, Date.now());
  if (!(await sousLePlafond(`alerte:${cle}`, 86_400, 1))) return false;
  return prevenirEquipe(sujet, texte);
}
