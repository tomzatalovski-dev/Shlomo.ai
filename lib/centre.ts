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

/*
 * Vue « affaires » : une carte par vendeur, rangée selon où en est son affaire.
 * Shlomo apporte l'affaire (vendeur + repreneur intéressé) ; le courtier conclut.
 */
export type EtapeAffaire = "approcher" | "partant" | "a_presenter" | "presente" | "interesse";
export const ETAPES_AFFAIRE: { cle: EtapeAffaire; titre: string; aide: string }[] = [
  { cle: "approcher", titre: "À approcher", aide: "Vendeurs repérés par le moteur" },
  { cle: "partant", titre: "Vendeur partant", aide: "A répondu : mandat à faire signer" },
  { cle: "a_presenter", titre: "Mandat signé", aide: "Repreneurs prêts, rien n'est parti" },
  { cle: "presente", titre: "Présenté", aide: "Repreneurs contactés, on attend" },
  { cle: "interesse", titre: "Repreneur intéressé", aide: "À passer au courtier" },
];

export type Affaire = {
  cle: string; nom: string; etape: EtapeAffaire; essai: boolean;
  /** Où mène un clic : le poste du dossier, ou le rapport du vendeur. */
  dossier?: string; numero?: string; statutVendeur?: StatutVendeur;
  /** Une ligne de faits, en gris. */
  faits: string;
  /** Le geste suivant ; « bloque » quand il ne dépend pas de nous aujourd'hui (adresse introuvable, envoi fermé). */
  action: string | null; bloque: boolean;
  /** Ce qui fait remonter l'affaire : date du dernier mouvement. */
  le?: string | null; reponse?: Derniere;
};

const joursDepuis = (iso: string | null | undefined, maintenant: Date) => (iso ? Math.floor((maintenant.getTime() - new Date(iso).getTime()) / 86_400_000) : 0);
const pl = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const cleNom = (nom: string) => nom.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/\b(limited|ltd|plc|llp)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

function affaireDossier(leads: LeadRepreneur[], envoiOuvert: boolean, maintenant: Date, nom: (n: string) => string): Affaire | null {
  const l0 = leads[0];
  const col = (l: LeadRepreneur) => colonneRepreneur(l);
  const vivants = leads.filter((l) => col(l) !== "termine");
  if (vivants.length === 0) return null;
  const interesses = vivants.filter((l) => col(l) === "interesse");
  const repondu = vivants.filter((l) => col(l) === "a_repondu");
  const contactes = leads.filter((l) => col(l) !== "a_contacter").length;
  const reponses = leads.filter((l) => l.derniere).length;
  const dernier = [...leads].map((l) => l.derniere).filter(Boolean).sort((a, b) => b!.le.localeCompare(a!.le))[0] ?? null;
  const base = { cle: l0.dossier, nom: l0.dossier_nom, essai: l0.essai, dossier: l0.dossier, reponse: dernier, le: dernier?.le ?? leads.map((l) => l.statut_le ?? "").sort().at(-1) ?? null };
  const relire = vivants.find((l) => l.a_relire > 0);
  const aRelancer = vivants.find((l) => aFaire(l, maintenant)?.startsWith("Relancer"));
  const urgent = relire ? `Relire et envoyer la réponse à ${nom(relire.nom)}` : repondu[0] ? `Lire la réponse de ${nom(repondu[0].nom)}` : aRelancer ? `Relancer ${nom(aRelancer.nom)}` : null;

  if (interesses.length) {
    return { ...base, etape: "interesse", faits: `${pl(interesses.length, "repreneur intéressé", "repreneurs intéressés")} sur ${leads.length} : ${interesses.slice(0, 2).map((l) => nom(l.nom)).join(", ")}`, action: urgent ?? "Passer le dossier au courtier", bloque: false };
  }
  if (contactes) {
    return { ...base, etape: "presente", faits: `${pl(contactes, "repreneur contacté", "repreneurs contactés")} sur ${leads.length} · ${pl(reponses, "réponse")}`, action: urgent ?? "En attente de réponses", bloque: !urgent };
  }
  const sansAdresse = vivants.filter((l) => l.a_courriel === false).length;
  const faits = `${pl(vivants.length, "repreneur prêt", "repreneurs prêts")}${sansAdresse ? ` · ${sansAdresse === vivants.length ? "aucune adresse trouvée" : pl(sansAdresse, "adresse") + " à trouver"}` : ""}`;
  if (sansAdresse === vivants.length) return { ...base, etape: "a_presenter", faits, action: "En attente : adresses des décideurs", bloque: true };
  if (!envoiOuvert && !l0.essai) return { ...base, etape: "a_presenter", faits, action: "En attente : ouverture de l'envoi réel", bloque: true };
  return { ...base, etape: "a_presenter", faits, action: "Envoyer les premiers messages", bloque: false };
}

function affaireVendeur(v: LeadVendeur, maintenant: Date): Affaire | null {
  const base = { cle: `v-${v.numero}`, nom: v.nom, essai: false, numero: v.numero, statutVendeur: v.statut, le: v.derniere?.le ?? v.statut_le, reponse: v.derniere };
  const jours = joursDepuis(v.statut_le, maintenant);
  const quand = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
  switch (v.statut) {
    case "repere": return { ...base, etape: "approcher", faits: `Repéré le ${quand(v.cree_le)}`, action: "Envoyer la lettre", bloque: false };
    case "lettre_envoyee": return { ...base, etape: "approcher", faits: `Lettre envoyée le ${quand(v.statut_le)}`, action: jours >= 10 ? `Relancer (${jours} j sans réponse)` : "En attente de sa réponse", bloque: jours < 10 };
    case "a_repondu": return { ...base, etape: "partant", faits: `A répondu le ${quand(v.derniere?.le ?? v.statut_le)}`, action: "Lire sa réponse", bloque: false };
    case "interesse": return { ...base, etape: "partant", faits: `Intéressé depuis le ${quand(v.statut_le)}`, action: "Faire signer le mandat", bloque: false };
    case "mandat_signe": return { ...base, etape: "a_presenter", faits: "Mandat signé", action: "Lancer la recherche de repreneurs", bloque: false };
    default: return null;
  }
}

/** Toutes les affaires, rangées par étape ; les plus récentes en tête de colonne. */
export function affaires(c: Pick<Centre, "repreneurs" | "vendeurs">, o: { avecEssais: boolean; envoiOuvert: boolean; nom: (n: string) => string; maintenant?: Date }) {
  const maintenant = o.maintenant ?? new Date();
  const leads = o.avecEssais ? c.repreneurs : c.repreneurs.filter(leadReel);
  const parDossier = new Map<string, LeadRepreneur[]>();
  for (const l of leads) parDossier.set(l.dossier, [...(parDossier.get(l.dossier) ?? []), l]);
  const liste: Affaire[] = [];
  let ecartees = 0;
  for (const g of parDossier.values()) {
    const a = affaireDossier(g, o.envoiOuvert, maintenant, o.nom);
    if (a) liste.push(a); else ecartees += 1;
  }
  // Un vendeur dont le dossier existe déjà n'est montré qu'une fois : par son dossier.
  const dejaLa = new Set(liste.map((a) => cleNom(a.nom)));
  for (const v of c.vendeurs) {
    if (dejaLa.has(cleNom(v.nom))) continue;
    const a = affaireVendeur(v, maintenant);
    if (a) liste.push(a); else ecartees += 1;
  }
  const colonnes = Object.fromEntries(ETAPES_AFFAIRE.map((e) => [e.cle, [] as Affaire[]])) as Record<EtapeAffaire, Affaire[]>;
  for (const a of liste) colonnes[a.etape].push(a);
  for (const k of Object.keys(colonnes) as EtapeAffaire[])
    colonnes[k].sort((x, y) => Number(x.bloque) - Number(y.bloque) || Number(x.essai) - Number(y.essai) || (y.le ?? "").localeCompare(x.le ?? "") || x.nom.localeCompare(y.nom));
  // « Aujourd'hui » : les gestes qui dépendent de nous, l'affaire la plus avancée d'abord.
  const ordre = ETAPES_AFFAIRE.map((e) => e.cle);
  const aujourdhui = liste.filter((a) => a.action && !a.bloque).sort((x, y) => ordre.indexOf(y.etape) - ordre.indexOf(x.etape) || Number(x.essai) - Number(y.essai));
  return { colonnes, aujourdhui, ecartees, essaisCaches: c.repreneurs.length - leads.length };
}
