import type { Societe } from "./types";

/**
 * Une société contrôlée par une autre société n'est pas forcément à vendre par la personne qui est devant l'écran :
 * soit c'est sa propre holding et elle décide, soit c'est un groupe et la décision se prend ailleurs.
 * Le registre britannique nomme les sociétés qui exercent un contrôle déclaré (« persons with significant control »),
 * mais ne dit pas à qui elles appartiennent : on le dit, et on pose la question.
 */

/** Les sociétés qui contrôlent celle-ci. Liste vide quand au moins une personne physique exerce un contrôle déclaré. */
export function societesQuiDirigent(societe: Societe): string[] {
  if ((societe.proprietaires ?? 0) > 0) return [];
  return [...new Set(societe.detenuePar ?? [])];
}
