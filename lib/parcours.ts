import type { Presentation, Suivi } from "./base";
import { direCreneau } from "./creneaux";
import { nomLisible } from "./lieu";

/** Les six étapes d'un repreneur, telles que le cédant les voit avancer. Chacune correspond à un fait enregistré en base. */
export const PISTE = ["Message ready", "Contacted", "Replied", "NDA signed", "Meeting", "Offer"] as const;

const REPONDU = ["a_repondu", "interesse", "confidentialite_signee", "rendez_vous", "offre", "conclu"];

/** Où en est ce repreneur : 0 (rien encore) à 6 (offre remise). Jamais plus loin que ce que la base a enregistré. */
export function etapeDe(p: Presentation): number {
  if ((p.offres?.length ?? 0) > 0 || p.statut === "offre" || p.statut === "conclu") return 6;
  if (p.rendez_vous || p.statut === "rendez_vous") return 5;
  if (p.accord || p.statut === "confidentialite_signee") return 4;
  if (REPONDU.includes(p.statut)) return 3;
  if (p.statut === "contacte" || p.statut === "relance") return 2;
  if (p.canal === "a_envoyer") return 1;
  return 0;
}

export const horsCourse = (p: Presentation) => p.exclu || p.canal === "refus_demarchage" || p.statut === "sans_suite";

const acheteurs = (k: number) => (k > 1 ? `${k} buyers` : "one buyer");

/** La phrase en haut de la page : ce qui compte maintenant, en une ligne. */
export function phraseEtat(suivi: Suivi): string {
  const actifs = suivi.presentations.filter((p) => !horsCourse(p));
  const accepte = actifs.find((p) => (p.offres ?? []).some((o) => o.reponse === "acceptee"));
  if (accepte) return `You accepted the offer from ${nomLisible(accepte.nom)}. The Shlomo team is arranging the next steps with you.`;
  const enAttente = actifs.flatMap((p) => p.offres ?? []).filter((o) => !o.reponse).length;
  if (enAttente) return enAttente > 1 ? `${enAttente} offers are waiting for your answer.` : "An offer is waiting for your answer.";
  const aNommer = actifs.filter((p) => p.accord && !p.revelation).length;
  if (aNommer) return `${aNommer > 1 ? `${aNommer} buyers have` : "A buyer has"} signed the NDA. You decide whether ${aNommer > 1 ? "they learn" : "they learn"} your name.`;
  const rendezVous = actifs.filter((p) => p.rendez_vous).sort((a, b) => a.rendez_vous!.localeCompare(b.rendez_vous!))[0];
  const discussions = actifs.filter((p) => etapeDe(p) >= 3).length;
  if (rendezVous) return `Shlomo is talking to ${acheteurs(discussions)}. You meet ${nomLisible(rendezVous.nom)} on ${direCreneau(rendezVous.rendez_vous!)}.`;
  if (discussions) return `Shlomo is talking to ${acheteurs(discussions)}.`;
  const contactes = actifs.filter((p) => etapeDe(p) === 2).length;
  if (contactes) return `${contactes > 1 ? `${contactes} buyers` : "One buyer"} contacted. Shlomo is waiting for ${contactes > 1 ? "their replies" : "a reply"}.`;
  const prets = actifs.filter((p) => etapeDe(p) === 1).length;
  if (prets) return `${prets > 1 ? `${prets} messages are ready` : "One message is ready"}. Nothing goes out unreviewed.`;
  return actifs.length ? `Shlomo is preparing a message for each of your ${actifs.length} buyers.` : "No buyer is in the running for now.";
}

/** Ce qui va se passer ensuite, dit sans promesse de date que rien ne garantit. */
export function prochaineEtape(suivi: Suivi): string {
  const actifs = suivi.presentations.filter((p) => !horsCourse(p));
  if (!suivi.mandat?.autorisation_approche) return "Your engagement does not authorise any approach.";
  if (suivi.qualite === "refusee") return "We could not confirm that you are a director of this company: please write to us.";
  if (suivi.qualite !== "validee") {
    // Passé le délai promis, on ne répète pas « dans les 24 heures » : on dit que c'est en cours, et comment nous joindre.
    const depuis = suivi.mandat?.signe_le ? Date.now() - Date.parse(suivi.mandat.signe_le) : 0;
    return depuis > 86_400_000
      ? "We are still confirming that you are a director of this company. No message goes out before that: reply to our email if we can help."
      : "We are confirming that you are a director of this company, within 24 hours. No message goes out before that.";
  }
  if (actifs.some((p) => (p.offres ?? []).some((o) => o.reponse === "acceptee"))) return "Preparing the sale with your accountant and your solicitor: heads of terms, due diligence, completion.";
  if (!suivi.fourchette && actifs.some((p) => etapeDe(p) >= 3)) return "Set your price range: buyers are about to ask for it.";
  if (actifs.some((p) => etapeDe(p) === 0)) return "Preparing the remaining messages: the right person, what we know about them, the message.";
  const prets = actifs.filter((p) => etapeDe(p) === 1).length;
  if (prets) return `Check the list below and remove anyone you like. ${prets > 1 ? `The ${prets} messages then go out` : "The message then goes out"}, once the Shlomo team has reviewed ${prets > 1 ? "them" : "it"}.`;
  if (actifs.some((p) => etapeDe(p) === 2)) return "Following up with buyers who have not replied.";
  if (actifs.some((p) => etapeDe(p) === 3)) return "Answering buyers' questions, then the NDA.";
  if (actifs.some((p) => etapeDe(p) === 4 && p.revelation === "autorisee" && !p.rendez_vous)) return (suivi.creneaux?.length ?? 0) ? "The buyer who knows your name picks a meeting time." : "Give your availability: a buyer is ready to meet you.";
  if (actifs.some((p) => etapeDe(p) === 5)) return "The meeting, then the buyer's offer.";
  return "Shlomo is following every buyer and tells you at each step.";
}

/** L'étape dite en mots, pour la ligne d'un repreneur. */
export function direEtape(p: Presentation): string {
  const etape = etapeDe(p);
  if (etape === 6) {
    const derniere = [...(p.offres ?? [])].sort((a, b) => a.deposee_le.localeCompare(b.deposee_le)).at(-1);
    return derniere?.reponse === "acceptee" ? "Offer accepted" : derniere?.reponse === "refusee" ? "Offer declined" : derniere?.reponse === "a_ameliorer" ? "Better offer awaited" : "Offer received";
  }
  return etape === 5 ? "Meeting booked" : etape ? PISTE[etape - 1] : "In preparation";
}
