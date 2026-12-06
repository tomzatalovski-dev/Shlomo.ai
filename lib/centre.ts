import type { StatutPresentation } from "./base";
import type { Classement } from "./reponses";

/**
 * Le centre de commande : tous les leads sur un écran, rangés en cinq colonnes.
 * Les étapes fines restent en base (et dans le poste) ; ici, on ne montre que ce qui dit quoi faire.
 */
export type Colonne = "a_contacter" | "en_attente" | "a_repondu" | "interesse" | "termine";

export const COLONNES: { cle: Colonne; titre: string; aide: string }[] = [
  { cle: "a_contacter", titre: "À contacter", aide: "Rien n'est encore parti" },
  { cle: "en_attente", titre: "En attente", aide: "Contacté, pas de réponse" },
  { cle: "a_repondu", titre: "A répondu", aide: "À lire et à traiter" },
  { cle: "interesse", titre: "Intéressé", aide: "Veut en savoir plus" },
  { cle: "termine", titre: "Terminé", aide: "Pas intéressé, ou affaire faite" },
];

export type StatutVendeur = "repere" | "lettre_envoyee" | "a_repondu" | "interesse" | "mandat_signe" | "pas_vendeur";

export type Derniere = { le: string; classement: Classement; resume?: string | null; avant?: string | null; apres?: string | null } | null;

export type LeadRepreneur = {
  dossier: string; dossier_nom: string; essai: boolean; siren: string; nom: string; ville?: string | null; decideur?: string | null;
  statut: StatutPresentation; statut_le?: string | null; canal?: string | null; relances: number; accord: boolean; a_relire: number; premier_le?: string | null; derniere: Derniere;
  /** Adresse du décideur trouvée, message prêt (lus par la base ; absents des anciens appels). */
  a_courriel?: boolean; pret?: boolean; rang?: number | null;
};
export type LeadVendeur = { numero: string; nom: string; courriel?: string | null; note?: string | null; statut: StatutVendeur; statut_le: string; cree_le: string; derniere: Derniere };
export type Orpheline = { id: number; le: string; de: string; sujet?: string | null; texte: string; classement: Classement; resume?: string | null };
export type Centre = { repreneurs: LeadRepreneur[]; vendeurs: LeadVendeur[]; orphelines: Orpheline[]; semaine: { recues: number; positives: number; positives_essai: number } };

export function colonneRepreneur(l: Pick<LeadRepreneur, "statut" | "canal">): Colonne {
  if (l.canal === "refus_demarchage" || l.statut === "sans_suite" || l.statut === "conclu") return "termine";
  if (l.statut === "identifie") return "a_contacter";
  if (l.statut === "contacte" || l.statut === "relance") return "en_attente";
  if (l.statut === "a_repondu") return "a_repondu";
  return "interesse";
}

export function colonneVendeur(statut: StatutVendeur): Colonne {
  return ({ repere: "a_contacter", lettre_envoyee: "en_attente", a_repondu: "a_repondu", interesse: "interesse", mandat_signe: "interesse", pas_vendeur: "termine" } as const)[statut];
}

/** Ce qu'on lit sous le nom : l'étape précise, en clair. */
const ETAPE: Record<StatutPresentation, string> = {
  identifie: "Message prêt", contacte: "Contacté", relance: "Relancé", a_repondu: "A répondu", interesse: "Intéressé",
  confidentialite_signee: "Confidentialité signée", rendez_vous: "Rendez-vous", offre: "Offre remise", conclu: "Vendu", sans_suite: "Pas intéressé",
};
export const ETAPE_VENDEUR: Record<StatutVendeur, string> = {
  repere: "Repéré", lettre_envoyee: "Lettre envoyée", a_repondu: "A répondu", interesse: "Intéressé", mandat_signe: "Mandat signé", pas_vendeur: "Pas vendeur",
};
export const direEtape = (l: Pick<LeadRepreneur, "statut" | "canal">) => (l.canal === "refus_demarchage" ? "A demandé à ne plus être contacté" : ETAPE[l.statut]);

const CLASSEMENT: Record<Classement, string> = {
  positive: "Réponse positive", question: "Pose une question", neutre: "Réponse", refus: "Refus", stop: "Demande d'arrêt", absence: "Absent (réponse automatique)", a_verifier: "Réponse à lire",
};
export const direClassement = (c: Classement) => CLASSEMENT[c];

/** Le geste attendu, en quelques mots ; null s'il n'y a rien à faire. */
export function aFaire(l: LeadRepreneur, maintenant = new Date()): string | null {
  const col = colonneRepreneur(l);
  if (col === "termine") return null;
  if (l.a_relire > 0) return "Réponse prête : relire et envoyer";
  if (col === "a_repondu") return "Lire sa réponse";
  if (col === "a_contacter") return "Envoyer le premier message";
  const jours = l.statut_le ? Math.floor((maintenant.getTime() - new Date(l.statut_le).getTime()) / 86_400_000) : 0;
  if (col === "en_attente" && jours >= 4 && l.relances < 2) return `Relancer (${jours} j sans réponse)`;
  return null;
}

/** Dans chaque colonne : d'abord ce qui attend un geste, puis le plus récent. */
export function trier<T extends { statut_le?: string | null; derniere: Derniere }>(liste: T[], urgent: (x: T) => boolean): T[] {
  const date = (x: T) => x.derniere?.le ?? x.statut_le ?? "";
  return [...liste].sort((a, b) => Number(urgent(b)) - Number(urgent(a)) || date(b).localeCompare(date(a)));
}

export function parColonne<T>(liste: T[], colonne: (x: T) => Colonne): Record<Colonne, T[]> {
  const r: Record<Colonne, T[]> = { a_contacter: [], en_attente: [], a_repondu: [], interesse: [], termine: [] };
  for (const x of liste) r[colonne(x)].push(x);
  return r;
}

/** Numéro de société britannique : 8 chiffres, ou 2 lettres et 6 chiffres (Écosse, LLP…). Un SIREN français en a 9. */
export const numeroBritannique = (numero: string) => /^(?:\d{8}|[A-Z]{2}\d{6})$/.test(numero);

/** Un vrai lead : société britannique, dossier non marqué « essai ». Les anciens essais français restent en base, mais hors de la vue par défaut. */
export const leadReel = (l: Pick<LeadRepreneur, "siren" | "essai">) => !l.essai && numeroBritannique(l.siren);

/** Les dossiers présents dans la liste, le plus fourni d'abord. */
export function dossiersDe(liste: LeadRepreneur[]): { id: string; nom: string; n: number }[] {
  const vus = new Map<string, { id: string; nom: string; n: number }>();
  for (const l of liste) {
    const d = vus.get(l.dossier) ?? { id: l.dossier, nom: l.dossier_nom, n: 0 };
    d.n += 1;
    vus.set(l.dossier, d);
  }
  return [...vus.values()].sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom));
}

/** Les repreneurs rangés par dossier (un groupe par vendeur), le plus fourni d'abord ; dans un groupe, ce qui attend un geste d'abord, puis l'avancement, puis le rang. */
export type Groupe = { dossier: string; nom: string; essai: boolean; leads: LeadRepreneur[] };
const ORDRE_COLONNE: Record<Colonne, number> = { a_repondu: 0, interesse: 1, en_attente: 2, a_contacter: 3, termine: 4 };
export function grouperParDossier(liste: LeadRepreneur[], maintenant = new Date()): Groupe[] {
  const g = new Map<string, Groupe>();
  for (const l of liste) {
    const x = g.get(l.dossier) ?? { dossier: l.dossier, nom: l.dossier_nom, essai: l.essai, leads: [] };
    x.leads.push(l);
    g.set(l.dossier, x);
  }
  const urgent = (l: LeadRepreneur) => (aFaire(l, maintenant) !== null && colonneRepreneur(l) !== "a_contacter" ? 0 : 1);
  for (const x of g.values())
    x.leads.sort((a, b) => urgent(a) - urgent(b) || ORDRE_COLONNE[colonneRepreneur(a)] - ORDRE_COLONNE[colonneRepreneur(b)] || (a.rang ?? 99) - (b.rang ?? 99));
  // Les dossiers où il se passe quelque chose remontent : un geste attendu, puis le repreneur le plus avancé.
  const poids = (x: Groupe) => Math.min(...x.leads.map((l) => urgent(l) * 10 + ORDRE_COLONNE[colonneRepreneur(l)]));
  return [...g.values()].sort((a, b) => poids(a) - poids(b) || Number(a.essai) - Number(b.essai) || b.leads.length - a.leads.length || a.nom.localeCompare(b.nom));
}

/** Un nom lisible et court : sans le doublon entre parenthèses (« CIRCUS (CIRCUS) »), avec les capitales du registre adoucies. */
export function nomCourt(nom: string, lisible: (n: string) => string): string {
  const sans = nom.replace(/\s*\([^)]*\)/g, "").trim();
  return lisible(sans.length >= 2 ? sans : nom);
}

/** Le geste attendu, honnête sur ce qui bloque : pas d'adresse trouvée, ou envoi réel encore fermé. */
export function prochaineAction(l: LeadRepreneur, envoiOuvert: boolean, maintenant = new Date()): string | null {
  if (colonneRepreneur(l) === "a_contacter") {
    if (l.a_courriel === false) return "Trouver l'adresse du décideur";
    if (!envoiOuvert && !l.essai) return "Prêt · envoi réel fermé";
  }
  return aFaire(l, maintenant);
}

/** Ce qu'il faut faire maintenant, en une liste courte. Rien d'autre n'est urgent. */
export function priorites(repreneurs: LeadRepreneur[], vendeurs: LeadVendeur[], orphelines: number, maintenant = new Date()): string[] {
  const n = (k: number, un: string, plusieurs: string) => (k ? [`${k} ${k > 1 ? plusieurs : un}`] : []);
  const enCours = repreneurs.filter((l) => colonneRepreneur(l) !== "termine");
  return [
    ...n(orphelines, "réponse à ranger (expéditeur inconnu)", "réponses à ranger (expéditeur inconnu)"),
    ...n(enCours.filter((l) => l.a_relire > 0).length, "réponse prête à relire et envoyer", "réponses prêtes à relire et envoyer"),
    ...n(enCours.filter((l) => l.a_relire === 0 && colonneRepreneur(l) === "a_repondu").length, "réponse de repreneur à lire", "réponses de repreneurs à lire"),
    ...n(vendeurs.filter((v) => v.statut === "a_repondu").length, "réponse de vendeur à lire", "réponses de vendeurs à lire"),
    ...n(enCours.filter((l) => aFaire(l, maintenant)?.startsWith("Relancer")).length, "repreneur à relancer", "repreneurs à relancer"),
  ];
}
