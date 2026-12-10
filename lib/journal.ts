import { nomLisible } from "./lieu";
/**
 * Le journal d'un dossier est écrit par la base, en français (elle sert aussi la version française).
 * Le dirigeant britannique le lit en anglais : chaque phrase connue est traduite ici, à l'affichage.
 * Une phrase inconnue est rendue telle quelle plutôt que perdue.
 */
const PHRASES: [RegExp, (...m: string[]) => string][] = [
  [/^Vous avez autorisé la communication de votre nom à (.+)$/, (n) => `You agreed to share your name with ${n}`],
  [/^Vous avez refusé que votre nom soit communiqué à (.+)$/, (n) => `You declined to share your name with ${n}`],
  [/^Vous avez déposé le document « (.+) »$/, (n) => `You added the document “${n}”`],
  [/^Vous avez retiré le document « (.+) »$/, (n) => `You removed the document “${n}”`],
  [/^(.+) a remis une nouvelle offre$/, (n) => `${n} made a new offer`],
  [/^(.+) a remis une offre$/, (n) => `${n} made an offer`],
  [/^(.+) a demandé à ne pas être démarché : laissé de côté$/, (n) => `${n} asked not to be approached: left out`],
  [/^Approche de (.+) prête, adressée à (.+)$/, (n, d) => `Approach to ${n} ready, addressed to ${d}`],
  [/^Approche de (.+) prête$/, (n) => `Approach to ${n} ready`],
  [/^Présentation anonyme de votre société rédigée$/, () => "Anonymous summary of your business written"],
  [/^(.+) ne sera pas contacté, à votre demande$/, (n) => `${n} will not be contacted, at your request`],
  [/^(.+) pourra de nouveau être contacté$/, (n) => `${n} may be contacted again`],
  [/^Vous avez retiré vos disponibilités$/, () => "You withdrew your availability"],
  [/^Vous avez indiqué vos disponibilités pour rencontrer les repreneurs$/, () => "You gave your availability to meet buyers"],
  [/^Un repreneur a lu la présentation anonyme et demande à en savoir plus$/, () => "A buyer read the anonymous summary and wants to know more"],
  [/^Message envoyé à (.+) \(essai : reçu par l'équipe Shlomo, pas par le repreneur\)$/, (n) => `Message sent to ${n} (trial: received by the Shlomo team, not the buyer)`],
  [/^Relance envoyée à (.+) \(essai : reçu par l'équipe Shlomo, pas par le repreneur\)$/, (n) => `Follow-up sent to ${n} (trial: received by the Shlomo team, not the buyer)`],
  [/^Message envoyé à (.+)$/, (n) => `Message sent to ${n}`],
  [/^Relance envoyée à (.+)$/, (n) => `Follow-up sent to ${n}`],
  [/^Votre qualité de dirigeant est confirmée : la prospection peut partir$/, () => "Your role as director is confirmed: the approach can start"],
  [/^Nous n'avons pas pu confirmer votre qualité de dirigeant : aucun message ne part$/, () => "We could not confirm your role as director: no message goes out"],
  [/^Votre qualité de dirigeant est en cours de vérification$/, () => "Your role as director is being checked"],
  [/^(.+) a répondu et se dit intéressé$/, (n) => `${n} replied and is interested`],
  [/^(.+) a répondu : pas intéressé$/, (n) => `${n} replied: not interested`],
  [/^(.+) a répondu$/, (n) => `${n} replied`],
  [/^(.+) se dit intéressé$/, (n) => `${n} is interested`],
  [/^Vous avez accepté l'offre de (.+) : l'équipe Shlomo organise la suite$/, (n) => `You accepted the offer from ${n}: the Shlomo team arranges the next steps`],
  [/^Vous avez refusé l'offre de (.+)$/, (n) => `You declined the offer from ${n}`],
  [/^Vous avez demandé à (.+) d'améliorer son offre$/, (n) => `You asked ${n} to improve their offer`],
  [/^(.+) a signé l'accord de confidentialité$/, (n) => `${n} signed the confidentiality agreement`],
  [/^Mandat signé par (.+), (\d+) repreneurs présentés$/, (s, k) => `Mandate signed by ${s}, ${k} buyers presented`],
  [/^Réponse envoyée à (.+)$/, (n) => `Reply sent to ${n}`],
  [/^Rendez-vous pris avec (.+)$/, (n) => `Meeting arranged with ${n}`],
  [/^Cession conclue avec (.+)$/, (n) => `Sale completed with ${n}`],
  [/^(.+) ne donne pas suite$/, (n) => `${n} is not going ahead`],
  [/^Recherche continue : (\d+) nouveaux repreneurs ajoutés, il restait (\d+) pistes en cours(?:, (\d+) sociétés examinées)?$/, (n, k, e) => `Continuous search: ${n === "1" ? "1 new buyer" : `${n} new buyers`} added (${k === "1" ? "1 lead was" : `${k} leads were`} still active${e ? `; ${e} companies examined` : ""})`],
  [/^Recherche continue : aucun nouveau repreneur dans les métiers déjà explorés(?:, (\d+) sociétés examinées)?$/, (e) => `Continuous search: no new buyer found today in the trades already covered${e ? ` (${e} companies examined)` : ""}`],
  [/^Retour prévu : Shlomo reprend contact avec (.+)$/, (n) => `Planned return: Shlomo is getting back in touch with ${n}`],
  [/^(.+) : raison du refus, (.+)$/, (n, r) => `${n}: reason given, ${RAISONS_EN[r] ?? r}`],
  [/^Vous avez validé votre fourchette de prix$/, () => "You confirmed your price range"],
  [/^Vous avez commencé à préparer votre dossier$/, () => "You started preparing your file for the broker"],
  [/^Shlomo vous propose de confier la conclusion à (.+)$/, (n) => `Shlomo proposes ${n} to complete your sale`],
  [/^Vous avez autorisé la remise de votre dossier à (.+)$/, (n) => `You approved sharing your file with ${n}`],
  [/^Vous avez refusé la remise de votre dossier à (.+)$/, (n) => `You declined sharing your file with ${n}`],
];

const RAISONS_EN: Record<string, string> = {
  "pas le bon moment": "not the right time (Shlomo will come back to them)",
  "trop loin": "too far away",
  "trop petite ou trop grande": "not the right size for them",
  "pas notre métier": "not their trade",
  "le prix": "the price",
  "cherche autre chose": "looking for something else",
  "autre raison": "another reason",
};

export function enAnglais(texte: string): string {
  for (const [motif, rendre] of PHRASES) {
    const m = texte.match(motif);
    // Les noms du registre arrivent en capitales : écrits comme dans la liste des repreneurs (« Openbet Technologies Limited »).
    if (m) return rendre(...m.slice(1).map((x) => (x === undefined ? x : nomLisible(x))));
  }
  return texte;
}
