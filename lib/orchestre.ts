import type { ConversationLue, DossierOrchestre, DossierPoste, RepreneurOrchestre, RepreneurPoste } from "./base";

/**
 * Le chef d'orchestre : il regarde chaque dossier et dit ce qui doit se passer maintenant.
 * Il ne décide rien d'irréversible : ce qui engage (premier message, réponse à un repreneur, classement sans suite) reste à une personne.
 * Seules les relances peuvent partir seules, et seulement là où l'envoi le permet.
 */
export const JOURS_AVANT_RELANCE = 4;
export const JOURS_AVANT_SECONDE = 6;
export const JOURS_AVANT_CLASSEMENT = 10;
/** Une conversation commencée qui se tait : relance au bout d'une semaine, seconde relance une semaine plus tard, puis on tranche. */
export const JOURS_SILENCE_CONVERSATION = 7;
/** Un message du repreneur sans réponse préparée depuis un jour : quelqu'un doit répondre. */
export const JOURS_AVANT_REPONSE = 1;
/** Une offre sans réponse du cédant depuis trois jours : on le lui rappelle. */
export const JOURS_OFFRE_SANS_REPONSE = 3;
/** Durée du mandat (Acte.tsx : douze mois à compter de la signature). Au-delà, Shlomo n'approche plus personne pour ce dossier. */
export const JOURS_MANDAT = 365;

export type Action =
  | "verifier_qualite" | "saisir_adresse" | "premier_message" | "relance_1" | "relance_2" | "classer_sans_suite" | "reponse_a_relire" | "decision_du_cedant" | "organiser_la_vente"
  | "relance_conversation" | "repondre_au_repreneur" | "prevenir_refus_cedant" | "appeler_le_repreneur" | "offre_sans_reponse" | "mandat_echu";
export type AFaire = { dossier: string; nomDossier: string; essai: boolean; siren?: string; nom?: string; action: Action; depuisJours?: number; motif?: Motif };
/** Pourquoi classer : silence après deux relances, conversation qui s'est tue, ou cédant qui ne se nomme pas. */
export type Motif = "relances" | "conversation" | "refus_cedant";

const JOUR = 86_400_000;
const jours = (iso: string | null | undefined, maintenant: Date) => (iso ? Math.floor((maintenant.getTime() - new Date(iso).getTime()) / JOUR) : 0);

/** Étapes où une conversation est engagée : le repreneur a répondu, et le silence qui suit doit être suivi. */
const EN_CONVERSATION = new Set(["a_repondu", "interesse", "confidentialite_signee", "rendez_vous", "offre"]);
/** Avant l'accord de confidentialité, trois messages sans réponse suffisent pour classer ; après, on appelle. */
const AVANT_ACCORD = new Set(["a_repondu", "interesse"]);

/** Début du message qui annonce au repreneur que le cédant ne se nomme pas : sert à savoir s'il est déjà parti. */
export const DEBUT_REFUS_CEDANT = "Thank you for signing the confidentiality agreement.";

function pour(p: RepreneurOrchestre, maintenant: Date): { action: Action; depuisJours?: number; motif?: Motif } | null {
  if (p.canal === "refus_demarchage" || p.statut === "sans_suite" || p.statut === "conclu") return null;
  if (p.offre_acceptee) {
    // Rappelé le jour de l'acceptation puis une fois par semaine, jusqu'à la vente notée « Cession conclue » : pas chaque matin pendant des mois.
    if (!p.acceptee_le) return { action: "organiser_la_vente" };
    const n = jours(p.acceptee_le, maintenant);
    return n % 7 === 0 ? { action: "organiser_la_vente", depuisJours: n } : null;
  }
  if (p.a_relire > 0) return { action: "reponse_a_relire" };
  if (p.accord && !p.revelation) return { action: "decision_du_cedant", depuisJours: jours(p.statut_le, maintenant) };
  const c = p.conversation;
  if (p.accord && p.revelation === "refusee") {
    // Le repreneur a signé et attend le nom : le cédant a dit non. On le lui dit, puis on le classe.
    return c?.dernier_de === "shlomo" && c.dernier_texte?.includes(DEBUT_REFUS_CEDANT) ? { action: "classer_sans_suite", depuisJours: jours(c.dernier_le, maintenant), motif: "refus_cedant" } : { action: "prevenir_refus_cedant" };
  }
  if (p.offre_en_attente_le && jours(p.offre_en_attente_le, maintenant) >= JOURS_OFFRE_SANS_REPONSE) return { action: "offre_sans_reponse", depuisJours: jours(p.offre_en_attente_le, maintenant) };
  if (c && EN_CONVERSATION.has(p.statut) && c.dernier_le) {
    const silence = jours(c.dernier_le, maintenant);
    if (c.dernier_de === "repreneur") return silence >= JOURS_AVANT_REPONSE ? { action: "repondre_au_repreneur", depuisJours: silence } : null;
    // Ses offres attendent la réponse du cédant, pas la sienne.
    if (p.statut === "offre" && !p.offre_en_attente_le && c.nos_messages_sans_reponse === 0) return null;
    if (c.nos_messages_sans_reponse <= 2 && silence >= JOURS_SILENCE_CONVERSATION) return { action: "relance_conversation", depuisJours: silence };
    if (c.nos_messages_sans_reponse > 2 && silence >= JOURS_SILENCE_CONVERSATION * 2) return AVANT_ACCORD.has(p.statut) ? { action: "classer_sans_suite", depuisJours: silence, motif: "conversation" } : { action: "appeler_le_repreneur", depuisJours: silence };
    return null;
  }
  const depuis = jours(p.statut_le, maintenant);
  if (p.statut === "identifie" && p.canal === "a_envoyer" && p.pret) return { action: "premier_message" };
  if (p.statut === "contacte" && p.relances === 0 && depuis >= JOURS_AVANT_RELANCE) return { action: "relance_1", depuisJours: depuis };
  if (p.statut === "relance" && p.relances === 1 && depuis >= JOURS_AVANT_SECONDE) return { action: "relance_2", depuisJours: depuis };
  if (p.statut === "relance" && p.relances >= 2 && depuis >= JOURS_AVANT_CLASSEMENT) return { action: "classer_sans_suite", depuisJours: depuis };
  return null;
}

/** Où en est la conversation avec ce repreneur, d'après les messages reçus et envoyés (les propositions non envoyées ne comptent pas). */
export function lireConversation(p: Pick<RepreneurPoste, "echanges">): ConversationLue {
  const fil = (p.echanges ?? []).filter((e) => e.etat === "recu" || e.etat === "envoye");
  const dernier = fil.at(-1);
  let nos = 0;
  for (let i = fil.length - 1; i >= 0 && fil[i].de === "shlomo"; i--) nos++;
  return { dernier_de: dernier?.de ?? null, dernier_le: dernier?.cree_le ?? null, dernier_texte: dernier?.de === "shlomo" ? dernier.texte.slice(0, 200) : null, nos_messages_sans_reponse: nos };
}

/** Le dossier du matin, complété par le dossier complet : conversation, date d'acceptation d'une offre, offre en attente du cédant. */
export function enrichir(d: DossierOrchestre, complet: DossierPoste | null): DossierOrchestre {
  if (!complet) return d;
  return {
    ...d,
    presentations: d.presentations.map((p) => {
      const lui = complet.presentations.find((x) => x.siren === p.siren);
      if (!lui) return p;
      const offres = lui.offres ?? [];
      const acceptee = offres.find((o) => o.reponse === "acceptee");
      const enAttente = offres.filter((o) => !o.reponse).map((o) => o.deposee_le).sort()[0];
      return { ...p, conversation: lireConversation(lui), acceptee_le: acceptee?.reponse_le ?? null, offre_en_attente_le: enAttente ?? null };
    }),
  };
}

/** Un dossier mérite d'être lu en entier le matin s'il a une conversation engagée ou une offre. */
export const aSuivreEnDetail = (d: DossierOrchestre) => d.presentations.some((p) => p.accord || p.offre_acceptee || ["a_repondu", "interesse", "confidentialite_signee", "rendez_vous", "offre"].includes(p.statut));

/** Le mandat a pris fin : douze mois après la signature, ou à l'échéance écrite si la base la donne. */
export function mandatEchu(d: { signe_le?: string | null; echeance?: string | null }, maintenant = new Date()): boolean {
  const fin = d.echeance ? new Date(d.echeance).getTime() : d.signe_le ? new Date(d.signe_le).getTime() + JOURS_MANDAT * JOUR : Infinity;
  return maintenant.getTime() >= fin;
}

/** La vente est faite : un repreneur est noté « Cession conclue ». Plus personne n'est approché pour ce dossier. */
export const vendu = (d: { presentations: { statut: string }[] }) => d.presentations.some((p) => p.statut === "conclu");

/** Tout ce qui est à faire aujourd'hui, dossier par dossier. Un dossier dont le signataire n'est pas vérifié n'a qu'une chose à faire : le vérifier. */
export function decider(dossiers: DossierOrchestre[], maintenant = new Date()): AFaire[] {
  const liste: AFaire[] = [];
  for (const d of dossiers) {
    const base = { dossier: d.id, nomDossier: d.nom, essai: d.essai };
    if (d.qualite === "refusee" || vendu(d)) continue;
    if (mandatEchu(d, maintenant)) {
      // Le mandat est fini : plus aucune approche. Le rappel revient chaque semaine tant que le cédant n'a pas renouvelé.
      const n = jours(d.echeance ?? new Date(new Date(d.signe_le).getTime() + JOURS_MANDAT * JOUR).toISOString(), maintenant);
      if (n % 7 === 0) liste.push({ ...base, action: "mandat_echu", depuisJours: n });
      continue;
    }
    if (d.qualite !== "validee") {
      liste.push({ ...base, action: "verifier_qualite", depuisJours: jours(d.signe_le, maintenant) });
      continue;
    }
    for (const p of d.presentations) {
      const a = pour(p, maintenant);
      if (a) liste.push({ ...base, siren: p.siren, nom: p.nom, ...a });
    }
  }
  return liste;
}

export const estRelance = (a: Action) => a === "relance_1" || a === "relance_2";

const nommer = (decideur?: string | null) => (decideur && !/\b(ltd|limited|plc|llp)\b/i.test(decideur) ? `Dear ${decideur.split(/\s+/)[0]},` : "Hello,");

/**
 * La relance d'une conversation qui se tait, écrite sans IA et selon l'étape : elle ne dit rien que le dossier ne contienne déjà.
 * Elle n'est pas envoyée : elle est proposée dans le poste, comme une réponse du négociateur, et une personne l'envoie.
 */
export function composerRelanceConversation(statut: string, numero: number, decideur?: string | null, lien?: string | null): string {
  const corps: Record<string, string> = {
    a_repondu: "I am following up on my last message about the business for sale. If anything is unclear, just reply with your question and I will answer it in writing.",
    interesse: "I am following up on the business for sale you were interested in. The next step is a short confidentiality agreement, after which you receive the name and the full file once the owner agrees. It takes a minute on your page.",
    confidentialite_signee: "Thank you again for signing the confidentiality agreement. Is there anything in the file you would like me to clarify, or would you like to meet the owner? Their available times are on your page when they have given them.",
    rendez_vous: "I hope your meeting with the owner was useful. What did you think, and is there anything you need before deciding whether to make an offer?",
    offre: "I am following up on your offer. Is there anything you would like to add or clarify for the owner?",
  };
  const fin = numero >= 2 ? "\n\nIf the timing is not right, a word is enough and I will not write again." : "";
  // Avant l'accord, la page mène à l'accord de confidentialité ; après, au nom, au dossier et aux offres.
  const page = lien ? `\n\nYour page: ${lien}` : "";
  return `${nommer(decideur)}\n\n${corps[statut] ?? corps.a_repondu}${page}${fin}`;
}

/** Le message au repreneur qui a signé, quand le cédant ne se nomme pas auprès de lui. Poli, définitif, sans raison inventée. */
export function composerRefusCedant(decideur?: string | null): string {
  return `${nommer(decideur)}\n\n${DEBUT_REFUS_CEDANT} After consideration, the owner has decided not to take things further with your company for this sale, so I cannot share their name. Your agreement still applies to what you have read. Thank you for your time and interest; if another business in your trade comes to us, we will think of you.`;
}

const DIRE: Record<Action, (x: AFaire) => string> = {
  verifier_qualite: (x) => `Vérifier le signataire du mandat${x.depuisJours ? `, signé il y a ${x.depuisJours} jour${x.depuisJours > 1 ? "s" : ""}` : ""}`,
  saisir_adresse: (x) => `Saisir l'adresse du destinataire chez ${x.nom}`,
  premier_message: (x) => `Relire et envoyer le premier message à ${x.nom}`,
  relance_1: (x) => `Relancer ${x.nom}, sans réponse depuis ${x.depuisJours} jours`,
  relance_2: (x) => `Dernière relance à ${x.nom}, sans réponse depuis ${x.depuisJours} jours`,
  classer_sans_suite: (x) =>
    x.motif === "refus_cedant" ? `Classer ${x.nom} sans suite : le cédant ne se nomme pas, et le repreneur en est prévenu`
      : x.motif === "conversation" ? `Classer ${x.nom} sans suite : la conversation s'est tue malgré deux relances (${x.depuisJours} jours de silence)`
        : `Classer ${x.nom} sans suite : deux relances, ${x.depuisJours} jours de silence`,
  reponse_a_relire: (x) => `Relire et envoyer la réponse proposée à ${x.nom}`,
  organiser_la_vente: (x) => `Le cédant a accepté l'offre de ${x.nom} : remettre le dossier au courtier qu'il a autorisé, puis noter « Cession conclue » à la vente`,
  decision_du_cedant: (x) => `Le cédant doit dire s'il se nomme auprès de ${x.nom}`,
  relance_conversation: (x) => `Relancer ${x.nom} : la conversation se tait depuis ${x.depuisJours} jours (relance prête dans le poste)`,
  repondre_au_repreneur: (x) => `Répondre à ${x.nom} : son message attend depuis ${x.depuisJours} jour${(x.depuisJours ?? 0) > 1 ? "s" : ""}`,
  prevenir_refus_cedant: (x) => `Le cédant ne se nomme pas auprès de ${x.nom}, qui a signé : lui envoyer le message prêt dans le poste`,
  appeler_le_repreneur: (x) => `Appeler ${x.nom} : il a signé l'accord, mais ne répond plus depuis ${x.depuisJours} jours`,
  offre_sans_reponse: (x) => `L'offre de ${x.nom} attend la réponse du cédant depuis ${x.depuisJours} jours : le lui rappeler`,
  mandat_echu: (x) => `Le mandat de ${x.nomDossier} est arrivé à échéance${x.depuisJours ? ` il y a ${x.depuisJours} jours` : ""} : plus aucune approche ; proposer au cédant de le renouveler`,
};
export const direAFaire = (x: AFaire) => DIRE[x.action](x);

/** Le courriel du matin à l'équipe : ce qui est parti seul, ce qui attend quelqu'un. Vide s'il n'y a rien à dire. */
export function resumeDuJour(faites: AFaire[], restantes: AFaire[], lienPoste: string): { sujet: string; texte: string } | null {
  if (faites.length === 0 && restantes.length === 0) return null;
  const parDossier = (liste: AFaire[]) => {
    const groupes = new Map<string, AFaire[]>();
    for (const x of liste) groupes.set(x.nomDossier, [...(groupes.get(x.nomDossier) ?? []), x]);
    return [...groupes].map(([nom, l]) => `${nom}${l[0].essai ? " (essai)" : ""}\n${l.map((x) => `  - ${direAFaire(x)}`).join("\n")}`).join("\n\n");
  };
  const texte = [
    restantes.length ? `À faire aujourd'hui (${restantes.length})\n\n${parDossier(restantes)}` : "",
    faites.length ? `Parti seul ce matin (${faites.length})\n\n${parDossier(faites)}` : "",
    `Le poste : ${lienPoste}`,
  ].filter(Boolean).join("\n\n— — —\n\n");
  return { sujet: `Shlomo : ${restantes.length} action${restantes.length > 1 ? "s" : ""} à faire${faites.length ? `, ${faites.length} relance${faites.length > 1 ? "s" : ""} partie${faites.length > 1 ? "s" : ""}` : ""}`, texte };
}
