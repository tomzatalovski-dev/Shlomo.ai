import { CLE_BASE, CLE_SECRETE, URL_BASE } from "./acces-base";
import { cleValide } from "./pays/registres";
import type { BriefingRepreneur, BriefingVendeur, Briefings } from "./briefing";
import type { Signal } from "./types";
import type { ControleSecurite } from "./securite";
/**
 * Mémoire du site : base Supabase, appelée uniquement depuis le serveur.
 * Aucune table n'est lisible directement. Tout passe par trois fonctions de la base,
 * qui exigent le jeton secret du dossier. L'adresse et les clés sont dans lib/acces-base.ts.
 */
/** Quelle clé le serveur utilise, sans jamais la montrer : « secrète », « publique » ou « inattendue » (une autre clé collée par erreur). */
export function sorteDeCleBase(): "secrète" | "publique" | "inattendue" {
  if (!CLE_SECRETE) return "publique";
  return CLE_SECRETE.startsWith("sb_secret_") ? "secrète" : "inattendue";
}
let annoncee = false;

export class BaseIndisponible extends Error {}

async function appeler<T>(fonction: string, arguments_: Record<string, unknown>, delai = 10_000): Promise<T> {
  if (!annoncee) {
    annoncee = true;
    console.info(`Base : clé ${sorteDeCleBase()}`);
  }
  let rep: Response;
  try {
    rep = await fetch(`${URL_BASE}/rest/v1/rpc/${fonction}`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: CLE_BASE },
      body: JSON.stringify(arguments_),
      signal: AbortSignal.timeout(delai),
      cache: "no-store",
    });
  } catch (e) {
    throw new BaseIndisponible(String(e));
  }
  if (!rep.ok) throw new BaseIndisponible(`Base : réponse ${rep.status}`);
  return (await rep.json()) as T;
}

export type StatutPresentation = "identifie" | "contacte" | "relance" | "a_repondu" | "interesse" | "confidentialite_signee" | "rendez_vous" | "offre" | "conclu" | "sans_suite";

export type Presentation = {
  siren: string;
  nom: string;
  rang: number;
  ville?: string | null;
  effectif?: string | null;
  profil?: string | null;
  score?: number | null;
  raisons: string[];
  statut: StatutPresentation;
  exclu: boolean;
  presente_le: string;
  decideur?: string | null;
  qualite?: string | null;
  message?: string | null;
  canal?: "a_envoyer" | "refus_demarchage" | null;
  site?: string | null;
  signaux?: Signal[] | null;
  revelation?: "autorisee" | "refusee" | null;
  accord?: AccordSigne | null;
  rendez_vous?: string | null;
  /** Méthode Shlomo : raison d'un refus, date de retour prévue, date du premier contact gardée quand Shlomo y revient. */
  raison_refus?: string | null;
  retour_le?: string | null;
  deja_contacte_le?: string | null;
  statut_le?: string | null;
  offres?: Offre[];
};

/** Offre chiffrée déposée par un repreneur, et la réponse du vendeur. */
export type Offre = { id: number; prix: number; financement?: string | null; calendrier?: string | null; conditions?: string | null; deposee_le: string; reponse?: "acceptee" | "refusee" | "a_ameliorer" | null; reponse_le?: string | null };
export type DocumentDepose = { id: string; nom: string; taille: number; depose_le?: string; consultations?: { nom: string; vu_le: string }[] };

/** Accord de confidentialité signé par un repreneur. */
export type AccordSigne = { signataire: string; qualite?: string | null; signe_le: string };
export type Fourchette = { bas: number; haut: number };

export type Suivi = {
  qualite?: "a_verifier" | "validee" | "refusee";
  courriel?: string | null;
  fourchette?: Fourchette | null;
  creneaux?: string[];
  documents?: DocumentDepose[];
  societe: { siren: string; nom: string };
  jeton_fiche?: string;
  presentation?: string | null;
  fiche?: { ville?: string | null; effectif?: string | null; codeActivite?: string | null; site?: string | null; activite?: string | null; anneeCreation?: number | null; region?: string | null; examinees?: number | null; /** Métier très rare (lib/discretion.ts) : activite et effectif sont volontairement vagues. */ metierRare?: boolean; activiteExacte?: string | null; effectifExact?: string | null; /** Acheteurs hors du Royaume-Uni (lib/etrangers.ts), sans fiche au registre. */ etrangers?: { nom: string; pays: string; genre: "groupe" | "fonds"; source: string }[] } | null;
  mandat: { signataire: string; signe_le: string; autorisation_approche: boolean; version: string; numero?: number; echeance?: string } | null;
  presentations: Presentation[];
  evenements: { texte: string; cree_le: string }[];
};

const JETON = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const jetonValide = (j: string) => JETON.test(j);

/** Enregistre le mandat et le journal des présentations. Rend le jeton secret du dossier. */
export function signerMandat(donnees: {
  siren: string;
  nom: string;
  fiche: unknown;
  signataire: string;
  autorisation: boolean;
  repreneurs: unknown[];
}): Promise<string> {
  return appeler<string>("signer_mandat", {
    p_siren: donnees.siren,
    p_nom: donnees.nom,
    p_fiche: donnees.fiche,
    p_signataire: donnees.signataire,
    p_autorisation: donnees.autorisation,
    p_repreneurs: donnees.repreneurs,
  });
}

export async function lireSuivi(jeton: string): Promise<Suivi | null> {
  if (!jetonValide(jeton)) return null;
  return appeler<Suivi | null>("lire_suivi", { p_jeton: jeton });
}

export async function exclureRepreneur(jeton: string, siren: string, exclu: boolean): Promise<boolean> {
  if (!jetonValide(jeton) || !cleValide(siren)) return false;
  return appeler<boolean>("exclure_repreneur", { p_jeton: jeton, p_siren: siren, p_exclu: exclu });
}

/** Enregistre l'approche préparée pour un repreneur (une seule fois). Avec refus, note qu'il ne veut pas être démarché. */
export async function enregistrerApproche(jeton: string, siren: string, approche: { decideur?: string; qualite?: string; message?: string; refus?: boolean; site?: string; signaux?: Signal[] }): Promise<boolean> {
  if (!jetonValide(jeton) || !cleValide(siren)) return false;
  return appeler<boolean>("enregistrer_approche", {
    p_jeton: jeton,
    p_siren: siren,
    p_decideur: approche.decideur ?? null,
    p_qualite: approche.qualite ?? null,
    p_message: approche.message ?? null,
    p_refus: approche.refus === true,
    p_site: approche.site ?? null,
    p_signaux: approche.signaux ?? [],
  });
}

/** Ce que la présentation anonyme montre à un repreneur : jamais de nom, de SIREN ni de ville. */
export type FicheAnonyme = { activite?: string | null; region?: string | null; effectif?: string | null; anneeCreation?: number | null; chiffreAffaires?: number | null; resultatPositif?: boolean | null; raison?: string | null; presentation?: string | null };

export async function lireFiche(jeton: string): Promise<FicheAnonyme | null> {
  if (!jetonValide(jeton)) return null;
  return appeler<FicheAnonyme | null>("lire_fiche", { p_jeton: jeton });
}

/** Enregistre la demande d'un repreneur. Ses coordonnées ne sont jamais montrées au vendeur. */
export async function manifesterInteret(jeton: string, demande: { nom: string; societe: string; contact: string }): Promise<boolean> {
  if (!jetonValide(jeton)) return false;
  return appeler<boolean>("manifester_interet", { p_jeton: jeton, p_nom: demande.nom, p_societe: demande.societe, p_contact: demande.contact });
}

export type Etape = "fiche_vue" | "repreneurs_vus" | "mandat_ouvert" | "mandat_signe" | "approches_pretes" | "presentation_ouverte" | "interet";

/**
 * La clé sous laquelle un dossier est compté. La base n'accepte que neuf à trente-six caractères hexadécimaux (un SIREN ou un jeton) :
 * un numéro britannique (« 05098701 », « SC123456 ») était refusé sans bruit, et l'entonnoir est resté vide depuis le passage au Royaume-Uni.
 * Il est donc écrit en hexadécimal, toujours de la même façon, pour qu'une société ne compte qu'une fois.
 */
export const cleDeMesure = (cle: string) => (/^[0-9a-f-]{9,36}$/.test(cle) ? cle : Buffer.from(cle).toString("hex").slice(0, 36));

/** Note qu'une étape du parcours a été atteinte. Ne lève jamais d'erreur : la mesure ne doit rien casser. Mais un refus se lit dans les journaux. */
export async function mesurer(etape: Etape, cle: string): Promise<void> {
  try {
    if (!(await appeler<boolean>("enregistrer_mesure", { p_etape: etape, p_cle: cleDeMesure(cle) }))) console.error("Mesure refusée par la base :", etape);
  } catch (e) {
    console.error("Mesure non enregistrée :", etape, e instanceof Error ? e.message : e);
  }
}

/** Nombre de dossiers ayant atteint chaque étape sur la période. Renvoie null si le code de pilotage est faux. */
export async function lireEntonnoir(code: string, jours = 30): Promise<Partial<Record<Etape, number>> | null> {
  if (!jetonValide(code)) return null;
  return appeler<Partial<Record<Etape, number>> | null>("lire_entonnoir", { p_code: code, p_jours: jours });
}

/** Enregistre, une seule fois, la présentation anonyme rédigée par l'IA. */
export async function enregistrerPresentation(jeton: string, texte: string): Promise<boolean> {
  if (!jetonValide(jeton)) return false;
  return appeler<boolean>("enregistrer_presentation", { p_jeton: jeton, p_texte: texte });
}

/** Résultats du banc d'essai du négociateur, tels que la base les résume. */
export type BilanEssais = {
  versions: { version: string; essais: number; graves: number; sans_faute: number; rendez_vous: number; note: number | null; premier: string; dernier: string }[];
  personas: { persona: string; version: string; essais: number; graves: number; rendez_vous: number; note: number | null }[];
  derniers: { id: number; cree_le: string; version: string; persona: string; tours: { de: string; texte: string; situation?: string; repli?: boolean; ecartes?: string[]; fautes?: { detail: string; grave: boolean; arretee?: boolean }[] }[]; fautes: { regle: string; grave: boolean; detail: string; arretee?: boolean }[]; graves: number; rendez_vous: boolean; note: number | null; avis: string | null }[];
};

export async function enregistrerEssai(code: string, e: { version: string; persona: string; tours: unknown[]; fautes: unknown[]; graves: number; rendezVous: boolean; note: number | null; avis: string }): Promise<boolean> {
  if (!jetonValide(code)) return false;
  return appeler<boolean>("enregistrer_essai", { p_code: code, p_version: e.version, p_persona: e.persona, p_tours: e.tours, p_fautes: e.fautes, p_graves: e.graves, p_rdv: e.rendezVous, p_note: e.note, p_avis: e.avis });
}

export async function lireEssais(code: string): Promise<BilanEssais | null> {
  if (!jetonValide(code)) return null;
  return appeler<BilanEssais | null>("lire_essais", { p_code: code });
}

/** Un message d'une conversation réelle avec un repreneur. « propose » : rédigé par le négociateur, pas encore envoyé. */
export type Echange = { id: number; de: "repreneur" | "shlomo"; texte: string; etat: "recu" | "propose" | "envoye" | "ecarte"; situation?: string | null; lecture?: string | null; version?: string | null; fautes?: { detail: string; grave: boolean; arretee?: boolean }[]; repli?: boolean; cree_le: string };

export type LignePoste = { id: string; essai: boolean; qualite?: "a_verifier" | "validee" | "refusee"; nom: string; siren: string; signataire: string; signe_le: string; repreneurs: number; prets: number; contactes: number; reponses: number; interesses: number; demandes: number; a_envoyer: number; activite: string };

export type RepreneurPoste = { siren: string; nom: string; rang: number; ville?: string | null; effectif?: string | null; score?: number | null; statut: StatutPresentation; statut_le?: string | null; exclu: boolean; canal?: "a_envoyer" | "refus_demarchage" | null; decideur?: string | null; qualite?: string | null; message?: string | null; site?: string | null; signaux?: Signal[] | null; jeton_accord: string; revelation?: "autorisee" | "refusee" | null; accord?: AccordSigne | null; rendez_vous?: string | null; offres?: Offre[]; echanges: Echange[] };

export type DossierPoste = {
  id: string;
  nom: string;
  siren: string;
  jeton: string;
  jeton_fiche: string;
  fourchette?: Fourchette | null;
  qualite?: "a_verifier" | "validee" | "refusee";
  courriel?: string | null;
  signataire?: string | null;
  creneaux?: string[];
  documents?: number;
  fiche: { ville?: string | null; effectif?: string | null; site?: string | null; activite?: string | null; activiteExacte?: string | null; region?: string | null; codeActivite?: string | null; raison?: string | null; securite?: ControleSecurite | null; courriel_signature?: string | null } | null;
  presentations: RepreneurPoste[];
  interets: { id: number; nom: string; societe?: string | null; contact: string; cree_le: string; siren?: string | null }[];
};

/** Dossiers dont le mandat autorise l'approche, pour le poste de négociation. Null si le code est faux. */
export async function lirePoste(code: string): Promise<LignePoste[] | null> {
  if (!jetonValide(code)) return null;
  return appeler<LignePoste[] | null>("lire_poste", { p_code: code });
}

export async function lirePosteDossier(code: string, dossier: string): Promise<DossierPoste | null> {
  if (!jetonValide(code) || !jetonValide(dossier)) return null;
  return appeler<DossierPoste | null>("lire_poste_dossier", { p_code: code, p_dossier: dossier });
}

/** Fait avancer un repreneur d'une étape. La base écrit la ligne correspondante dans le suivi du vendeur. */
export async function changerStatut(code: string, dossier: string, siren: string, statut: StatutPresentation): Promise<boolean> {
  if (!jetonValide(code) || !jetonValide(dossier) || !cleValide(siren)) return false;
  return appeler<boolean>("changer_statut", { p_code: code, p_dossier: dossier, p_siren: siren, p_statut: statut });
}

export async function recevoirReponse(code: string, dossier: string, siren: string, texte: string): Promise<number | null> {
  if (!jetonValide(code) || !jetonValide(dossier) || !cleValide(siren)) return null;
  return appeler<number | null>("recevoir_reponse", { p_code: code, p_dossier: dossier, p_siren: siren, p_texte: texte });
}

export async function proposerReponse(code: string, dossier: string, siren: string, r: { texte: string; situation: string; lecture: string; version: string; fautes: unknown[]; repli: boolean }): Promise<number | null> {
  if (!jetonValide(code) || !jetonValide(dossier) || !cleValide(siren)) return null;
  return appeler<number | null>("proposer_reponse", { p_code: code, p_dossier: dossier, p_siren: siren, p_texte: r.texte, p_situation: r.situation, p_lecture: r.lecture, p_version: r.version, p_fautes: r.fautes, p_repli: r.repli });
}

/** Marque une réponse proposée comme envoyée (avec le texte réellement parti) ou comme écartée. */
export async function traiterEchange(code: string, echange: number, etat: "envoye" | "ecarte", texte?: string): Promise<boolean> {
  if (!jetonValide(code) || !Number.isInteger(echange)) return false;
  return appeler<boolean>("traiter_echange", { p_code: code, p_echange: echange, p_etat: etat, p_texte: texte ?? null });
}

export async function rattacherInteret(code: string, dossier: string, interet: number, siren: string): Promise<boolean> {
  if (!jetonValide(code) || !jetonValide(dossier) || !Number.isInteger(interet) || !cleValide(siren)) return false;
  return appeler<boolean>("rattacher_interet", { p_code: code, p_dossier: dossier, p_interet: interet, p_siren: siren });
}

/** Le vendeur confirme lui-même la fourchette de prix. Sans elle, le négociateur n'annonce aucun montant. */
export async function validerFourchette(jeton: string, bas: number, haut: number): Promise<boolean> {
  if (!jetonValide(jeton) || !Number.isInteger(bas) || !Number.isInteger(haut)) return false;
  return appeler<boolean>("valider_fourchette", { p_jeton: jeton, p_bas: bas, p_haut: haut });
}

/** Ce que voit un repreneur sur la page de l'accord. `cedant` n'est rempli qu'après signature et feu vert du vendeur. */
export type PageAccord = {
  repreneur: string;
  decideur?: string | null;
  cession: { activite?: string | null; region?: string | null; effectif?: string | null };
  accord: AccordSigne | null;
  revelation?: "autorisee" | "refusee" | null;
  cedant: { nom: string; siren: string; ville?: string | null; site?: string | null } | null;
  /** Ce que le repreneur autorisé peut consulter et faire : documents, prix annoncé, créneaux encore libres, ses offres. */
  dossier: { fourchette?: Fourchette | null; documents: DocumentDepose[]; creneaux: string[]; rendez_vous?: string | null; offres: Offre[] } | null;
};

export async function lireAccord(jeton: string): Promise<PageAccord | null> {
  if (!jetonValide(jeton)) return null;
  return appeler<PageAccord | null>("lire_accord", { p_jeton: jeton });
}

export async function signerAccord(jeton: string, signataire: string, qualite: string): Promise<boolean> {
  if (!jetonValide(jeton)) return false;
  return appeler<boolean>("signer_accord", { p_jeton: jeton, p_signataire: signataire, p_qualite: qualite });
}

/** Le vendeur autorise ou refuse que son nom soit communiqué à un repreneur qui a signé l'accord. */
export async function deciderRevelation(jeton: string, siren: string, autorise: boolean): Promise<boolean> {
  if (!jetonValide(jeton) || !cleValide(siren)) return false;
  return appeler<boolean>("decider_revelation", { p_jeton: jeton, p_siren: siren, p_autorise: autorise });
}

const UUID = jetonValide;
export type Fichier = { nom: string; type?: string | null; contenu: string };

/** Le vendeur dépose un document (contenu en base64). Renvoie son identifiant, ou null s'il est refusé (trop lourd, trop nombreux). */
export async function deposerDocument(jeton: string, nom: string, type: string, contenu: string): Promise<string | null> {
  if (!UUID(jeton)) return null;
  return appeler<string | null>("deposer_document", { p_jeton: jeton, p_nom: nom, p_type: type, p_contenu: contenu }, 30_000);
}
export async function supprimerDocument(jeton: string, id: string): Promise<boolean> {
  if (!UUID(jeton) || !UUID(id)) return false;
  return appeler<boolean>("supprimer_document", { p_jeton: jeton, p_id: id });
}
export async function lireDocumentVendeur(jeton: string, id: string): Promise<Fichier | null> {
  if (!UUID(jeton) || !UUID(id)) return null;
  return appeler<Fichier | null>("lire_document_vendeur", { p_jeton: jeton, p_id: id });
}
/** La base ne rend le document que si ce repreneur a signé l'accord et reçu le feu vert ; elle note la consultation. */
export async function lireDocumentRepreneur(jetonAccord: string, id: string): Promise<Fichier | null> {
  if (!UUID(jetonAccord) || !UUID(id)) return null;
  return appeler<Fichier | null>("lire_document_repreneur", { p_jeton_accord: jetonAccord, p_id: id });
}
export async function fixerCreneaux(jeton: string, creneaux: string[]): Promise<boolean> {
  if (!UUID(jeton)) return false;
  return appeler<boolean>("fixer_creneaux", { p_jeton: jeton, p_creneaux: creneaux });
}
export async function choisirCreneau(jetonAccord: string, creneau: string): Promise<boolean> {
  if (!UUID(jetonAccord)) return false;
  return appeler<boolean>("choisir_creneau", { p_jeton_accord: jetonAccord, p_creneau: creneau });
}
export async function deposerOffre(jetonAccord: string, o: { prix: number; financement: string; calendrier: string; conditions: string }): Promise<boolean> {
  if (!UUID(jetonAccord) || !Number.isInteger(o.prix)) return false;
  return appeler<boolean>("deposer_offre", { p_jeton_accord: jetonAccord, p_prix: o.prix, p_financement: o.financement, p_calendrier: o.calendrier, p_conditions: o.conditions });
}
export async function repondreOffre(jeton: string, offre: number, reponse: "acceptee" | "refusee" | "a_ameliorer"): Promise<boolean> {
  if (!UUID(jeton) || !Number.isInteger(offre)) return false;
  return appeler<boolean>("repondre_offre", { p_jeton: jeton, p_offre: offre, p_reponse: reponse });
}

/**
 * Compte un appel dans la base et dit s'il reste sous le plafond. Partagé entre tous les serveurs, contrairement à la limite en mémoire.
 * Si la base ne répond pas, on laisse passer : la limite en mémoire reste en place, et on ne ferme pas le site pour un compteur.
 */
export async function sousLePlafond(cle: string, secondes: number, maximum: number): Promise<boolean> {
  try {
    return await appeler<boolean>("compter_appel", { p_cle: cle.slice(0, 120), p_secondes: secondes, p_max: maximum }, 4_000);
  } catch {
    return true;
  }
}

export type Acte = { id: number; acteur: "vendeur" | "repreneur"; acte: string; detail: Record<string, unknown>; cree_le: string; repreneur?: string | null };

/** Journal des actes d'un dossier, écrit par la base elle-même. Null si le code est faux. */
export async function lireActes(code: string, dossier: string): Promise<Acte[] | null> {
  if (!jetonValide(code) || !jetonValide(dossier)) return null;
  return appeler<Acte[] | null>("lire_actes", { p_code: code, p_dossier: dossier });
}

export async function marquerEssai(code: string, dossier: string, essai: boolean): Promise<boolean> {
  if (!jetonValide(code) || !jetonValide(dossier)) return false;
  return appeler<boolean>("marquer_essai", { p_code: code, p_dossier: dossier, p_essai: essai });
}

/** Inscrit une société sur la liste d'opposition (ou l'en retire) : plus aucun message ne lui est préparé, sur aucun dossier. */
export async function opposer(code: string, siren: string, oppose: boolean): Promise<boolean> {
  if (!jetonValide(code) || !cleValide(siren)) return false;
  return appeler<boolean>("opposer", { p_code: code, p_siren: siren, p_oppose: oppose });
}

/** Efface les coordonnées et messages des repreneurs restés sans suite au-delà du délai réglé. Renvoie le nombre de lignes nettoyées. */
export async function purgerContacts(code: string): Promise<number | null> {
  if (!jetonValide(code)) return null;
  return appeler<number | null>("purger_contacts", { p_code: code });
}

/** Le vendeur donne son adresse : elle sert à lui renvoyer son lien et à le prévenir à chaque étape. */
export async function fixerCourriel(jeton: string, courriel: string): Promise<boolean> {
  if (!jetonValide(jeton)) return false;
  return appeler<boolean>("fixer_courriel", { p_jeton: jeton, p_courriel: courriel });
}

/** Lecture réservée au serveur : qui prévenir quand un repreneur agit. */
export async function contactVendeur(cle: string, jetonAccord: string): Promise<{ courriel: string; jeton: string; nom: string; repreneur: string } | null> {
  if (!jetonValide(jetonAccord)) return null;
  return appeler("contact_vendeur", { p_cle: cle, p_jeton_accord: jetonAccord });
}

/** Ce qu'une étape a consommé d'IA. Ne lève jamais d'erreur ; sans clé de serveur, rien n'est noté. */
export async function noterConsommation(etape: "fiche" | "repreneurs" | "atelier", cle: string, r: { appels: number; entree: number; sortie: number; recherches: number; duree_ms: number }): Promise<void> {
  const serveur = process.env.CLE_SERVEUR;
  if (!serveur || r.appels === 0) return;
  try {
    await appeler<boolean>("enregistrer_consommation", { p_cle_serveur: serveur, p_etape: etape, p_cle: cle, p_appels: r.appels, p_entree: r.entree, p_sortie: r.sortie, p_recherches: r.recherches, p_duree_ms: r.duree_ms });
  } catch {}
}

/**
 * Mémoire des recherches web : ce qu'une recherche a trouvé sur une société est gardé, puis relu au lieu de relancer la recherche.
 * Une recherche coûte un centime de dollar ; une même société revient souvent (analyse, puis atelier après le mandat, puis d'autres vendeurs du même métier).
 * Ne lève jamais d'erreur : sans base ou sans la fonction, la recherche est simplement relancée.
 */
export async function lireMemoWeb<T>(genre: string, cle: string, jours = 30): Promise<T | null> {
  const serveur = process.env.CLE_SERVEUR;
  if (!serveur) return null;
  try {
    return await appeler<T | null>("lire_memo_web", { p_cle_serveur: serveur, p_genre: genre, p_cle: cle, p_jours: jours }, 4_000);
  } catch {
    return null;
  }
}

export async function garderMemoWeb(genre: string, cle: string, valeur: unknown): Promise<void> {
  const serveur = process.env.CLE_SERVEUR;
  if (!serveur) return;
  try {
    await appeler<boolean>("garder_memo_web", { p_cle_serveur: serveur, p_genre: genre, p_cle: cle, p_valeur: valeur }, 4_000);
  } catch {}
}

export type Consommation = { passages: number; appels: number; entree: number; sortie: number; recherches: number; duree_s: number; duree_max_s: number };

/** Moyennes par étape sur la période. Null si le code de pilotage est faux. */
export async function lireConsommations(code: string, jours = 30): Promise<Record<string, Consommation> | null> {
  if (!jetonValide(code)) return null;
  return appeler<Record<string, Consommation> | null>("lire_consommations", { p_code: code, p_jours: jours });
}

/** Concurrents directs trouvés pour un vendeur : gardés trente jours, pour que la liste signée soit celle qu'il a vue. */
export async function garderConcurrents(vendeur: string, liste: { siren: string; source: string }[]): Promise<void> {
  const serveur = process.env.CLE_SERVEUR;
  if (!serveur || liste.length === 0) return;
  try {
    await appeler<number>("garder_concurrents", { p_cle_serveur: serveur, p_vendeur: vendeur, p_liste: liste });
  } catch {}
}

export async function lireConcurrents(vendeur: string): Promise<{ siren: string; source: string }[]> {
  const serveur = process.env.CLE_SERVEUR;
  if (!serveur) return [];
  try {
    return (await appeler<{ siren: string; source: string }[] | null>("lire_concurrents", { p_cle_serveur: serveur, p_vendeur: vendeur })) ?? [];
  } catch {
    return [];
  }
}

/** Dit si la clé posée sur le serveur est bien celle de la base, sans jamais la rendre. */
export async function cleServeurValide(cle: string): Promise<boolean> {
  return (await appeler<boolean | null>("cle_serveur_valide", { p_cle: cle })) === true;
}

/** Lecture réservée au serveur : les dossiers rattachés à une adresse, pour renvoyer un lien perdu. */
export async function liensParCourriel(cle: string, courriel: string): Promise<{ nom: string; jeton: string }[] | null> {
  return appeler("liens_par_courriel", { p_cle: cle, p_courriel: courriel });
}

export async function garderProspect(siren: string, courriel: string): Promise<boolean> {
  if (!cleValide(siren)) return false;
  return appeler<boolean>("garder_prospect", { p_siren: siren, p_courriel: courriel });
}

export async function lireProspects(code: string): Promise<{ siren: string; courriel: string; cree_le: string; signe: boolean }[] | null> {
  if (!jetonValide(code)) return null;
  return appeler("lire_prospects", { p_code: code });
}

/** Un fondateur valide (ou refuse) la qualité du signataire. Sans validation, la base refuse de noter un envoi. */
export async function validerQualite(code: string, dossier: string, etat: "a_verifier" | "validee" | "refusee"): Promise<boolean> {
  if (!jetonValide(code) || !jetonValide(dossier)) return false;
  return appeler<boolean>("valider_qualite", { p_code: code, p_dossier: dossier, p_etat: etat });
}

/** Enregistre les deux briefings d'un repreneur : celui qu'il lira, anonyme, et celui du cédant. */
export async function enregistrerBriefings(jeton: string, siren: string, briefings: Briefings): Promise<boolean> {
  if (!jetonValide(jeton) || !cleValide(siren)) return false;
  return appeler<boolean>("enregistrer_briefings", { p_jeton: jeton, p_siren: siren, p_briefings: briefings });
}

/** Ce que le repreneur lit avant de signer l'accord. La base ne rend que la partie anonyme. */
export async function lireBriefingRepreneur(jetonAccord: string): Promise<BriefingRepreneur | null> {
  if (!jetonValide(jetonAccord)) return null;
  return appeler<BriefingRepreneur | null>("lire_briefing_repreneur", { p_jeton: jetonAccord });
}

export type Travail = Record<string, { briefing?: BriefingVendeur | null; prepare_le?: string | null; statut_le?: string | null; echanges: { de: "repreneur" | "shlomo"; texte: string; le: string }[] }>;

/** Par repreneur : le briefing du cédant et les messages réellement reçus et envoyés. */
export async function lireTravail(jeton: string): Promise<Travail> {
  if (!jetonValide(jeton)) return {};
  return (await appeler<Travail | null>("lire_travail", { p_jeton: jeton })) ?? {};
}

/** Adresse du destinataire chez le repreneur, saisie par les fondateurs. Elle n'est jamais rendue au cédant. */
export async function fixerCourrielRepreneur(code: string, dossier: string, siren: string, courriel: string): Promise<boolean> {
  if (!jetonValide(dossier) || !cleValide(siren)) return false;
  return appeler<boolean>("fixer_courriel_repreneur", { p_code: code, p_dossier: dossier, p_siren: siren, p_courriel: courriel });
}

/** Coordonnées du décideur trouvées par le service de coordonnées. Écrites par le serveur ; une adresse saisie à la main n'est jamais remplacée. */
export async function fixerCoordonneesTrouvees(jeton: string, siren: string, c: { courriel?: string; telephone?: string }): Promise<boolean> {
  const cle = process.env.CLE_SERVEUR;
  if (!cle || !jetonValide(jeton) || !cleValide(siren) || (!c.courriel && !c.telephone)) return false;
  return (await appeler<boolean>("fixer_coordonnees_trouvees", { p_cle_serveur: cle, p_jeton: jeton, p_siren: siren, p_courriel: c.courriel ?? null, p_telephone: c.telephone ?? null })) ?? false;
}

/** Note un envoi qui vient de partir. `code` est le code de pilotage (poste) ou la clé du serveur (chef d'orchestre). */
export async function noterEnvoi(code: string, dossier: string, siren: string, e: { genre: "premier" | "relance"; destinataire: string; essai: boolean; texte: string }): Promise<boolean> {
  if (!jetonValide(dossier) || !cleValide(siren)) return false;
  return appeler<boolean>("noter_envoi", { p_code: code, p_dossier: dossier, p_siren: siren, p_genre: e.genre, p_destinataire: e.destinataire, p_essai: e.essai, p_texte: e.texte.slice(0, 6000) });
}

export type EnvoisRepreneur = { courriel?: string | null; relances: number; code_court: string; envois: { genre: "premier" | "relance"; essai: boolean; le: string }[] };

export async function lireEnvois(code: string, dossier: string): Promise<Record<string, EnvoisRepreneur> | null> {
  if (!jetonValide(dossier)) return null;
  return appeler<Record<string, EnvoisRepreneur> | null>("lire_envois", { p_code: code, p_dossier: dossier });
}

export type RepreneurOrchestre = {
  siren: string; nom: string; statut: StatutPresentation; statut_le?: string | null; canal?: string | null; relances: number; a_courriel: boolean; courriel?: string | null;
  code_court: string; decideur?: string | null; pret: boolean; accord: boolean; revelation?: string | null; a_relire: number; offre_acceptee?: boolean; premier_le?: string | null;
  /** Ajoutés par le tour du matin à partir du dossier complet (lire_dossier_serveur), pour suivre une conversation engagée. */
  conversation?: ConversationLue;
  acceptee_le?: string | null;
  /** Date de la plus ancienne offre de ce repreneur qui attend encore la réponse du cédant. */
  offre_en_attente_le?: string | null;
};
/** Où en est la conversation : qui a écrit en dernier, quand, et combien de nos messages sont restés sans réponse depuis son dernier mot. */
export type ConversationLue = { dernier_de: "shlomo" | "repreneur" | null; dernier_le: string | null; dernier_texte?: string | null; nos_messages_sans_reponse: number };
export type DossierOrchestre = { id: string; nom: string; essai: boolean; qualite?: "a_verifier" | "validee" | "refusee"; signe_le: string; echeance?: string | null; presentations: RepreneurOrchestre[] };

/** Tous les dossiers dont l'approche est autorisée, lus avec la clé du serveur. */
export async function lireOrchestre(cle: string): Promise<DossierOrchestre[] | null> {
  return appeler<DossierOrchestre[] | null>("lire_orchestre", { p_cle: cle });
}

/** Le lien court imprimé sur une lettre : rend le jeton de la page du repreneur, ou rien. */
export async function trouverAccord(codeCourt: string): Promise<string | null> {
  if (!/^[0-9a-f]{12}$/.test(codeCourt)) return null;
  return appeler<string | null>("trouver_accord", { p_code_court: codeCourt });
}

/** Ce que la base a fait d'un courriel reçu : à qui elle l'a rattaché, et l'étape avant et après. */
export type CourrielRange =
  | { deja: true }
  | { id: number; genre: "repreneur"; dossier: string; siren: string; nom: string; jeton_accord: string; essai: boolean; avant: StatutPresentation; apres: StatutPresentation }
  | { id: number; genre: "vendeur"; numero: string; nom: string; avant: string; apres: string }
  | { id: number; genre: "inconnu" };

/** Enregistre un courriel reçu, déjà classé. Lu avec la clé du serveur seulement. */
export async function recevoirCourriel(cle: string, c: { id: string; de: string; sujet: string; texte: string; codeCourt: string | null; classement: string; resume: string }): Promise<CourrielRange | null> {
  return appeler<CourrielRange | null>("recevoir_courriel", { p_cle: cle, p_courriel_id: c.id, p_de: c.de, p_sujet: c.sujet, p_texte: c.texte, p_code_court: c.codeCourt ?? "", p_classement: c.classement, p_resume: c.resume });
}

export async function lireDossierServeur(cle: string, dossier: string): Promise<DossierPoste | null> {
  if (!jetonValide(dossier)) return null;
  return appeler<DossierPoste | null>("lire_dossier_serveur", { p_cle: cle, p_dossier: dossier });
}

export async function proposerReponseServeur(cle: string, dossier: string, siren: string, r: { texte: string; situation: string; lecture: string; version: string; fautes: unknown[]; repli: boolean }): Promise<number | null> {
  if (!jetonValide(dossier) || !cleValide(siren)) return null;
  return appeler<number | null>("proposer_reponse_serveur", { p_cle: cle, p_dossier: dossier, p_siren: siren, p_texte: r.texte, p_situation: r.situation, p_lecture: r.lecture, p_version: r.version, p_fautes: r.fautes, p_repli: r.repli });
}

/** Tous les leads, pour le centre de commande. Null si le code de pilotage est faux. */
export async function lireCentre(code: string): Promise<import("./centre").Centre | null> {
  if (!jetonValide(code)) return null;
  return appeler("lire_centre", { p_code: code });
}

export async function suivreVendeur(code: string, v: { numero: string; nom: string; courriel?: string; note?: string }): Promise<boolean> {
  if (!jetonValide(code) || !cleValide(v.numero)) return false;
  return appeler<boolean>("suivre_vendeur", { p_code: code, p_numero: v.numero, p_nom: v.nom, p_courriel: v.courriel ?? "", p_note: v.note ?? "" });
}

export async function changerStatutVendeur(code: string, numero: string, statut: string): Promise<boolean> {
  if (!jetonValide(code) || !cleValide(numero)) return false;
  return appeler<boolean>("changer_statut_vendeur", { p_code: code, p_numero: numero, p_statut: statut });
}

/** Rattache une réponse orpheline à un repreneur, ou l'écarte (dossier null). */
export async function trierReponse(code: string, reponse: number, dossier: string | null, siren: string | null): Promise<boolean> {
  if (!jetonValide(code) || !Number.isInteger(reponse)) return false;
  if (dossier !== null && (!jetonValide(dossier) || !siren || !cleValide(siren))) return false;
  return appeler<boolean>("trier_reponse", { p_code: code, p_reponse: reponse, p_dossier: dossier, p_siren: siren });
}

/** Les décideurs dont l'adresse reste à chercher (une seule tentative chacun), lus avec la clé du serveur. */
export type CoordonneesACherche = { dossier: string; siren: string; nom: string; decideur: string; site?: string | null };
export async function coordonneesAChercher(cle: string, max = 6): Promise<CoordonneesACherche[]> {
  return (await appeler<CoordonneesACherche[] | null>("coordonnees_a_chercher", { p_cle: cle, p_max: max })) ?? [];
}

/** Note le résultat d'une recherche d'adresse : trouvée, ou « introuvable » pour ne pas la refaire. */
export async function noterCoordonneesCherchees(cle: string, dossier: string, siren: string, c: { courriel?: string; telephone?: string } | null): Promise<boolean> {
  if (!jetonValide(dossier) || !cleValide(siren)) return false;
  return (await appeler<boolean>("noter_coordonnees_cherchees", { p_cle: cle, p_dossier: dossier, p_siren: siren, p_courriel: c?.courriel ?? null, p_telephone: c?.telephone ?? null })) ?? false;
}

/** Ce qu'un repreneur qui a dit « pas celle-ci » rachèterait. Appelée depuis sa page, avec le jeton de son lien. */
export async function noterCriteresAcheteur(jeton: string, c: { metiers: string; zones: string; taille: string; note: string }): Promise<boolean> {
  if (!jetonValide(jeton)) return false;
  return appeler<boolean>("noter_criteres_acheteur", { p_jeton: jeton, p_metiers: c.metiers, p_zones: c.zones, p_taille: c.taille, p_note: c.note });
}

export type CritereAcheteur = { id: number; siren: string | null; nom: string | null; metiers: string; zones: string | null; taille: string | null; note: string | null; cree_le: string };

export async function lireCriteresAcheteurs(code: string): Promise<CritereAcheteur[] | null> {
  if (!jetonValide(code)) return null;
  return appeler<CritereAcheteur[] | null>("lire_criteres_acheteurs", { p_code: code });
}

export type StatutTransmission = "transmis" | "accepte" | "refuse" | "conclu" | "abandonne";
export type Transmission = { id: number; courtier: string; courriel: string | null; part: number | null; accord_vendeur_le: string; transmis_le: string; statut: StatutTransmission; statut_le: string; note: string | null };

/** Passage de main d'un dossier à un courtier qui conclut. Refusé sans la date de l'accord écrit du dirigeant. */
export async function transmettreCourtier(code: string, dossier: string, t: { courtier: string; courriel: string; part: number | null; accordVendeur: string; note: string }): Promise<number | null> {
  if (!jetonValide(code) || !jetonValide(dossier) || !/^\d{4}-\d{2}-\d{2}$/.test(t.accordVendeur)) return null;
  return appeler<number | null>("transmettre_courtier", { p_code: code, p_dossier: dossier, p_courtier: t.courtier, p_courriel: t.courriel, p_part: t.part, p_accord_vendeur: t.accordVendeur, p_note: t.note });
}

export async function changerStatutTransmission(code: string, id: number, statut: StatutTransmission): Promise<boolean> {
  if (!jetonValide(code) || !Number.isInteger(id)) return false;
  return appeler<boolean>("changer_statut_transmission", { p_code: code, p_id: id, p_statut: statut });
}

export async function lireTransmissions(code: string, dossier: string | null): Promise<Transmission[] | null> {
  if (!jetonValide(code) || (dossier !== null && !jetonValide(dossier))) return null;
  return appeler<Transmission[] | null>("lire_transmissions", { p_code: code, p_dossier: dossier });
}

/** Un courtier britannique demande, depuis /brokers, à recevoir des dossiers de Shlomo (modèle apporteur d'affaires). */
export type DemandeCourtier = { cabinet: string; nom: string; courriel: string; telephone: string; zones: string; dossiers: string; note: string };

export async function noterCourtier(d: DemandeCourtier): Promise<boolean> {
  return appeler<boolean>("noter_courtier", { p_cabinet: d.cabinet, p_nom: d.nom, p_courriel: d.courriel, p_telephone: d.telephone, p_zones: d.zones, p_dossiers: d.dossiers, p_note: d.note });
}

export type CourtierInteresse = { id: number; cabinet: string; nom: string; courriel: string; telephone: string | null; zones: string | null; dossiers: string | null; note: string | null; cree_le: string };

export async function lireCourtiers(code: string): Promise<CourtierInteresse[] | null> {
  if (!jetonValide(code)) return null;
  return appeler<CourtierInteresse[] | null>("lire_courtiers", { p_code: code });
}

/** Repreneurs inscrits depuis /buy (rachats de contrôle seulement, consentement daté). Rien n'est envoyé : l'équipe les rappelle. */
export async function inscrireRepreneur(i: import("./inscrits").Inscription, consentementTexte: string): Promise<boolean> {
  return appeler<boolean>("inscrire_repreneur", {
    p_nom: i.nom, p_courriel: i.courriel, p_telephone: i.telephone, p_genre: i.genre, p_societe: i.societe, p_secteurs: i.secteurs,
    p_regions: i.regions, p_budget: i.budget, p_financement: i.financement, p_experience: i.experience, p_majoritaire: i.majoritaire, p_consentement: i.consentement,
    p_consentement_texte: consentementTexte,
  });
}

export async function lireRepreneursInscrits(code: string): Promise<import("./inscrits").InscritLu[] | null> {
  if (!jetonValide(code)) return null;
  return appeler<import("./inscrits").InscritLu[] | null>("lire_repreneurs_inscrits", { p_code: code });
}

export async function retirerRepreneurInscrit(code: string, id: number): Promise<boolean> {
  if (!jetonValide(code) || !Number.isInteger(id)) return false;
  return appeler<boolean>("retirer_repreneur_inscrit", { p_code: code, p_id: id });
}

/** Méthode Shlomo, plancher de pistes : les dossiers dont l'approche est autorisée, avec tout ce qui a déjà été présenté. Clé du serveur. */
export async function lireACompleter(cle: string): Promise<import("./plancher").DossierACompleter[] | null> {
  return appeler<import("./plancher").DossierACompleter[] | null>("lire_a_completer", { p_cle: cle });
}

/** Ajoute des repreneurs trouvés par la recherche continue, avec une ligne au fil du vendeur. Rend le nombre ajouté. */
export async function ajouterRepreneurs(cle: string, dossier: string, repreneurs: unknown[], texte: string): Promise<number | null> {
  if (!jetonValide(dossier)) return null;
  return appeler<number | null>("ajouter_repreneurs", { p_cle: cle, p_dossier: dossier, p_repreneurs: repreneurs, p_texte: texte });
}

/** Dossier courtier : réponses du dirigeant et autorisations de remise à un courtier nommé (migration du 9 déc. 2026). */
export async function lirePreparation(jeton: string): Promise<import("./dossier-courtier").PreparationLue | null> {
  if (!jetonValide(jeton)) return null;
  return appeler<import("./dossier-courtier").PreparationLue | null>("lire_preparation", { p_jeton: jeton });
}

export async function lirePreparationPoste(code: string, dossier: string): Promise<import("./dossier-courtier").PreparationLue | null> {
  if (!jetonValide(code) || !jetonValide(dossier)) return null;
  return appeler<import("./dossier-courtier").PreparationLue | null>("lire_preparation_poste", { p_code: code, p_dossier: dossier });
}

export async function enregistrerPreparation(jeton: string, reponses: import("./dossier-courtier").Preparation): Promise<boolean> {
  if (!jetonValide(jeton)) return false;
  return appeler<boolean>("enregistrer_preparation", { p_jeton: jeton, p_reponses: reponses });
}

export async function proposerCourtier(code: string, dossier: string, courtier: string): Promise<number | null> {
  if (!jetonValide(code) || !jetonValide(dossier)) return null;
  return appeler<number | null>("proposer_courtier", { p_code: code, p_dossier: dossier, p_courtier: courtier });
}

export async function repondreCourtier(jeton: string, id: number, signataire: string, accord: boolean): Promise<boolean> {
  if (!jetonValide(jeton) || !Number.isInteger(id)) return false;
  return appeler<boolean>("repondre_courtier", { p_jeton: jeton, p_id: id, p_signataire: signataire, p_accord: accord });
}

/** Méthode Shlomo, brique 2 : la raison d'un refus et la date de retour (« pas maintenant »). Clé du serveur. */
export async function noterRefus(cle: string, dossier: string, siren: string, r: import("./refus").Refus): Promise<boolean> {
  if (!jetonValide(dossier) || !cleValide(siren)) return false;
  return Boolean(await appeler<boolean | null>("noter_refus", { p_cle: cle, p_dossier: dossier, p_siren: siren, p_raison: r.raison, p_retour: r.retour, p_envie: r.envie }));
}

/** Remet dans la liste « à préparer » les repreneurs dont la date de retour est venue (et les silences de plus de 90 jours, une fois). */
export async function reveillerPistes(cle: string): Promise<{ dossier: string; siren: string; nom: string }[]> {
  return (await appeler<{ dossier: string; siren: string; nom: string }[] | null>("reveiller_pistes", { p_cle: cle })) ?? [];
}

/** Méthode Shlomo, brique 3 : les dossiers à qui écrire le journal de la semaine (signataire vérifié, approche autorisée). Clé du serveur. */
export async function lireDossiersChasse(cle: string): Promise<{ jeton: string; nom: string; courriel: string | null; essai: boolean }[]> {
  return (await appeler<{ jeton: string; nom: string; courriel: string | null; essai: boolean }[] | null>("lire_dossiers_chasse", { p_cle: cle })) ?? [];
}

// ——— Mémoire de Shlomo (lib/memoire.ts) ———
/** Ce que Shlomo sait de ces sociétés, d'un dossier à l'autre. Clé du serveur. Les essais ne sont lus que si `essais`. */
export async function lireMemoire(cle: string, sirens: string[], essais: boolean): Promise<Record<string, import("./memoire").Memoire> | null> {
  const propres = [...new Set(sirens.filter((s) => cleValide(s)))].slice(0, 400);
  if (propres.length === 0) return {};
  return appeler("lire_memoire", { p_cle: cle, p_sirens: propres, p_essais: essais }, 6_000);
}

/** Les repreneurs qui ont dit oui, ou dit ce qu'ils cherchent, sur un dossier : proposés d'office aux dossiers qui leur ressemblent. */
export async function lireChauds(cle: string, essais: boolean): Promise<import("./memoire").Chaud[] | null> {
  return appeler("lire_chauds", { p_cle: cle, p_essais: essais }, 6_000);
}

/** Les repreneurs réellement contactés sur des dossiers réels, et ce qu'ils sont devenus : la matière de l'apprentissage. */
export async function lireIssues(cle: string): Promise<import("./memoire").Issue[] | null> {
  return appeler("lire_issues", { p_cle: cle }, 6_000);
}

export type LigneMemoire = {
  siren: string; nom: string; ville: string | null; dossiers: number; dossiers_reels: number; meilleur: string; dernier: string; oppose: boolean; essai: boolean;
  lecon: { motif: import("./memoire").Motif | null; revenir_le: string | null; resume: string | null; le: string; essai: boolean } | null; cherche: string | null;
  /** Dernière raison de refus notée sur un dossier (lib/refus.ts), et la date de retour la plus lointaine. */
  raison: string | null; retour_le: string | null;
};
export type VueMemoire = {
  repreneurs: LigneMemoire[];
  vendeurs: { siren: string; nom: string; statut: string; le: string; essai: boolean }[];
  courtiers: { nom: string; transmis: number; acceptes: number; conclus: number; dernier: string }[];
};
export type FicheMemoire = {
  siren: string; nom: string | null; oppose: boolean;
  passages: { dossier: string; dossier_nom: string; essai: boolean; rang: number; score: number | null; statut: string; le: string; presente_le: string; exclu: boolean; raison: string | null; raison_refus: string | null; retour_le: string | null; envie: string | null; reponses: { le: string; classement: string; resume: string | null }[]; envois: number }[];
  lecons: { id: number; le: string; classement: string | null; motif: import("./memoire").Motif | null; revenir_le: string | null; cherche: string | null; resume: string | null; essai: boolean; source: string; garder_jusqu_au: string }[];
  envies: { le: string; metiers: string; zones: string | null; taille: string | null; note: string | null }[];
  vendeur: { dossiers: number; mandat: boolean } | null;
};

export async function lireMemoirePilotage(code: string): Promise<VueMemoire | null> {
  if (!jetonValide(code)) return null;
  return appeler("lire_memoire_pilotage", { p_code: code });
}

export async function lireFicheMemoire(code: string, siren: string): Promise<FicheMemoire | null> {
  if (!jetonValide(code) || !cleValide(siren)) return null;
  return appeler("lire_fiche_memoire", { p_code: code, p_siren: siren });
}

/** Un fondateur note une leçon apprise hors courriel (appel, rencontre). */
export async function noterLecon(code: string, siren: string, l: { motif: string | null; revenirLe: string | null; cherche: string; resume: string }): Promise<number | null> {
  if (!jetonValide(code) || !cleValide(siren)) return null;
  return appeler("noter_lecon", { p_code: code, p_siren: siren, p_motif: l.motif, p_revenir_le: l.revenirLe, p_cherche: l.cherche, p_resume: l.resume });
}

/** Droit à l'effacement : tout ce que Shlomo a retenu d'une société et de son décideur. `opposer` la garde sur la liste « ne plus écrire ». */
export async function oublierSociete(code: string, siren: string, opposer: boolean): Promise<number | null> {
  if (!jetonValide(code) || !cleValide(siren)) return null;
  return appeler("oublier_societe", { p_code: code, p_siren: siren, p_opposer: opposer });
}

/** Durée de conservation : efface les leçons arrivées à leur terme (24 mois). */
export async function purgerMemoire(cle: string): Promise<number | null> {
  return appeler("purger_memoire", { p_cle: cle });
}

/** Une page publique affichée (compteur de visites sans cookie, lib/audience.ts). Ne bloque jamais la page. */
export async function enregistrerVisite(v: { chemin: string; source: string; pays: string | null; ville: string | null; appareil: string; visiteur: string }): Promise<void> {
  try {
    await appeler<boolean>("enregistrer_visite", { p_chemin: v.chemin, p_source: v.source, p_pays: v.pays, p_ville: v.ville, p_appareil: v.appareil, p_visiteur: v.visiteur }, 4_000);
  } catch {}
}

export type Audience = {
  jours: { jour: string; visiteurs: number; pages: number }[];
  pages: { chemin: string; vues: number; visiteurs: number }[];
  sources: { source: string; visiteurs: number }[];
  pays: { pays: string; visiteurs: number }[];
  appareils: { appareil: string; visiteurs: number }[];
  courtiers: { le: string; ville: string | null; pays: string | null; source: string; appareil: string; pages: number }[];
  total: { visiteurs: number; pages: number; aujourdhui: number; sept: number };
};

/** Chiffres d'audience des pages publiques, jour par jour (heure de Bruxelles). Null si le code de pilotage est faux. */
export async function lireAudience(code: string, jours = 30): Promise<Audience | null> {
  if (!jetonValide(code)) return null;
  return appeler<Audience | null>("lire_audience", { p_code: code, p_jours: jours });
}
