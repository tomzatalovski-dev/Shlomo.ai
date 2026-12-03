import type { Societe } from "./types";
import { livres } from "./repreneurs";
import { effectifPublie } from "./taille";

/**
 * Ce que le registre prouve et qui compte pour un repreneur. Aucune IA : chaque ligne se relit dans les tuiles de la fiche.
 * C'est la base des arguments quand la société n'a pas de site. Les petites sociétés britanniques publient surtout un bilan :
 * l'actif net et la trésorerie passent donc avant le résultat.
 */
export function argumentsDuRegistre(societe: Societe, annee = new Date().getFullYear()): string[] {
  const lignes: string[] = [];
  const age = societe.anneeCreation ? annee - societe.anneeCreation : 0;
  if (age >= 10) lignes.push(`${age} years of trading, incorporated in ${societe.anneeCreation}`);
  const publies = societe.finances.filter((f) => f.resultat !== undefined);
  const dernier = publies.at(-1);
  if (dernier && (dernier.resultat ?? 0) > 0) lignes.push(`Profit of ${livres(dernier.resultat!)} in ${dernier.annee}`);
  const nets = societe.finances.filter((f) => f.actifNet !== undefined);
  const net = nets.at(-1);
  if (net && net.actifNet! > 0) {
    const hausse = nets.length >= 2 && nets[0].actifNet! > 0 && net.actifNet! > nets[0].actifNet! * 1.05;
    lignes.push(hausse ? `Net assets up from ${livres(nets[0].actifNet!)} to ${livres(net.actifNet!)} between ${nets[0].annee} and ${net.annee}` : `Net assets of ${livres(net.actifNet!)} in ${net.annee}`);
  }
  const caisse = societe.finances.at(-1)?.tresorerie;
  if (caisse !== undefined && caisse >= 50_000) lignes.push(`${livres(caisse)} of cash in the bank`);
  const equipe = effectifPublie(societe);
  if (equipe) lignes.push(`Team in place: ${equipe} employee${equipe === 1 ? "" : "s"}`);
  return lignes;
}

const cle = (t: string) => t.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "");
/** Un argument de l'IA qui redit une ligne du registre (ancienneté, création, effectif) n'ajoute rien. */
const redit = (point: string) =>
  (/\b(since|founded|established|incorporated|years of|years in)\b/.test(cle(point)) && /\b(19|20)\d\d\b|\byears\b/.test(point)) || /\b\d+ (employees|staff)\b|\bteam of \d|\bnet assets\b/.test(cle(point));

/**
 * Les quatre arguments montrés au vendeur. Avec un site, ce qu'il dit passe d'abord ; sans site, le registre passe d'abord.
 */
export function composerArguments(registre: string[], ia: string[], avecSite: boolean): string[] {
  const propres = ia.filter((p) => !redit(p));
  const ordre = avecSite ? [...propres.slice(0, 3), ...registre, ...propres.slice(3)] : [...registre.slice(0, 3), ...propres, ...registre.slice(3)];
  const vus = new Set<string>();
  return ordre.filter((p) => (vus.has(cle(p)) ? false : (vus.add(cle(p)), true))).slice(0, 4);
}
