import type { Societe } from "./types";
import { effectifPublie, rangDe } from "./taille";

/**
 * « Vendre à votre équipe » (étude des repreneurs, 9 déc. 2026) : environ 5 % des ventes de PME au Royaume-Uni se font
 * aux cadres (MBO) et près de 9 % à une fiducie de salariés (EOT). Shlomo ne contacte jamais l'équipe du vendeur :
 * c'est une option que le dirigeant ouvre lui-même. Montrée seulement quand la société a une équipe à qui vendre.
 * Fiscalité vérifiée le 10 déc. 2026 sur gov.uk : depuis le 26 nov. 2025, la moitié seulement du gain est exonérée à la
 * vente à une EOT (l'autre moitié est reportée sur la fiducie), sous les conditions des art. 236H à 236U du TCGA 1992.
 */

export const EQUIPE_MINIMUM = 5;

export type OptionEquipe = { titre: string; intro: string; voies: { nom: string; texte: string }[]; role: string; source: string };

/** Le nombre de personnes connu : celui du site s'il a été retenu, sinon l'effectif des comptes. */
function personnes(societe: Societe, annonce?: number): number | undefined {
  return annonce ?? effectifPublie(societe);
}

export function optionEquipe(societe: Societe, annonce?: number): OptionEquipe | null {
  const n = personnes(societe, annonce);
  const assez = n !== undefined ? n >= EQUIPE_MINIMUM : (rangDe(societe) ?? 0) >= 2;
  if (!assez) return null;
  return {
    titre: "Selling to your own team",
    intro: "Some owners would rather hand over to the people who already run the business. Around one UK small-business sale in seven goes this way. It can sit alongside the buyers above: you can compare.",
    voies: [
      {
        nom: "Management buyout",
        texte: "Your managers buy the company, usually with a bank loan and part of the price paid to you over a few years.",
      },
      {
        nom: "Employee ownership trust",
        texte: "A trust buys at least half of the company for all your employees, paid from future profits. Since 26 November 2025, half of your gain on the sale is free of capital gains tax at the time of sale, if the conditions are met. Ask your accountant whether they are.",
      },
    ],
    role: "Shlomo never approaches your team: whether to raise it with them is your decision. If you want it looked at, tell the broker who completes your sale: they can arrange it alongside the buyers Shlomo finds.",
    source: "Tax rule: gov.uk, Capital Gains Tax: employee ownership trusts relief reduction (November 2025).",
  };
}
