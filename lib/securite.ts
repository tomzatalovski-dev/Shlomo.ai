import type { Actionnaire, Dirigeant, Societe } from "./types";
import { lire, type DepotUK } from "./uk/registre";

/**
 * Agent de sécurité du mandat : avant toute signature, le signataire est confronté au registre officiel (Companies House).
 * Règles fixes plutôt qu'un modèle d'IA : un modèle peut être trompé par ce qu'on lui écrit, une règle non.
 *
 * Ce que ce contrôle prouve : le nom tapé est celui d'un dirigeant ou d'un propriétaire déclaré, et la société n'est ni fermée ni en procédure.
 * Ce qu'il ne prouve pas : que la personne derrière l'écran est bien celle-là. Le nom d'un dirigeant est public.
 * D'où les alertes, et la validation par un fondateur avant tout envoi à un repreneur.
 */
export const VERSION_SECURITE = "1";

export type Niveau = "ok" | "alerte" | "bloquant";
/** `texte` pour l'équipe, `en` pour le courtier britannique qui lit le dossier de transmission. */
export type Point = { code: string; niveau: Niveau; texte: string; en?: string };
export type Verdict = "conforme" | "a_verifier" | "refuse";

export type ControleSecurite = {
  version: string;
  fait_le: string;
  source: "Companies House";
  verdict: Verdict;
  /** La personne du registre à qui le nom correspond. */
  personne?: { nom: string; role: "dirigeant" | "proprietaire" | "dirigeant_et_proprietaire"; fonction?: string; part?: number; depuis?: string; identiteVerifiee?: string };
  points: Point[];
  /** Phrase montrée au signataire quand la signature est refusée. Jamais de nom tiré du registre dedans. */
  motif?: string;
};

const mots = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^\s*(?:(?:mr|mrs|ms|miss|mx|dr|sir|dame|lord|lady|prof)\.?\s+)+/, "")
    .split(/[^a-z]+/)
    .filter((m) => m.length >= 2);

/**
 * Le nom tapé correspond-il à ce nom du registre ? Il faut le nom de famille du registre (son dernier mot) et au moins un prénom,
 * et aucun mot tapé qui n'y figure pas : « John Smith » vaut pour « John Michael Smith », pas « John Smith Brown ».
 */
export function memePersonne(tape: string, registre: string): boolean {
  const t = mots(tape);
  const r = mots(registre);
  if (t.length < 2 || r.length < 2) return false;
  const famille = r.at(-1)!;
  if (!t.includes(famille)) return false;
  const reste = new Set(r);
  return t.every((m) => reste.has(m)) && t.some((m) => m !== famille);
}

const WEBMAIL = /^(?:gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|mac|gmx|mail|protonmail|proton|zoho|yandex|btinternet|sky|virginmedia|talktalk|orange|free|laposte|sfr|wanadoo)\./;
/** Adresses jetables : personne de sérieux ne signe un mandat avec. */
const JETABLES = /^(?:mailinator|guerrillamail|sharklasers|10minutemail|temp-mail|tempmail|yopmail|trashmail|dispostable|maildrop|getnada|throwawaymail|mintemail|fakeinbox|moakt|emailondeck|mohmal|tempr)\./;

/** Le domaine de l'adresse : « societe » (celui du site), « webmail », « jetable » ou « autre ». */
export function sorteDAdresse(courriel: string, site?: string | null): "societe" | "webmail" | "jetable" | "autre" {
  const domaine = courriel.split("@")[1]?.toLowerCase().trim() ?? "";
  if (JETABLES.test(domaine)) return "jetable";
  const hote = site?.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].trim();
  if (hote && hote.includes(".") && (domaine === hote || domaine.endsWith(`.${hote}`))) return "societe";
  if (WEBMAIL.test(domaine)) return "webmail";
  return "autre";
}

const ETATS_FERMES: Record<string, string> = {
  dissolved: "dissoute", liquidation: "en liquidation", administration: "sous administration", receivership: "sous administration judiciaire",
  "voluntary-arrangement": "en accord avec ses créanciers", "insolvency-proceedings": "en procédure collective", "converted-closed": "fermée", closed: "fermée",
};

const jours = (de: string, a: Date) => Math.floor((a.getTime() - Date.parse(de)) / 86_400_000);

export type Entree = {
  signataire: string;
  courriel: string;
  site?: string | null;
  societe: Pick<Societe, "active" | "statutRegistre" | "procedures" | "depotsEnRetard" | "dirigeants" | "actionnaires" | "detenuePar" | "horsParcours">;
  /** Dates (AAAA-MM-JJ) des derniers changements d'adresse du siège, lus dans l'historique des dépôts. */
  changementsDeSiege?: string[];
};

/** Le contrôle lui-même, sans réseau : tout ce qu'il lit est dans l'entrée. */
export function evaluer(e: Entree, maintenant = new Date()): ControleSecurite {
  const points: Point[] = [];
  const s = e.societe;
  let motif: string | undefined;

  // 1. La société peut-elle être vendue ?
  const etat = s.statutRegistre ?? (s.active ? "active" : "inconnu");
  if (!s.active) {
    points.push({ code: "societe_fermee", niveau: "bloquant", texte: `La société est ${ETATS_FERMES[etat] ?? `inscrite « ${etat} »`} au registre.`, en: `The company is listed as ${etat} at Companies House.` });
    motif = "Companies House does not list this company as active, so a mandate cannot be signed for it.";
  } else points.push({ code: "societe_active", niveau: "ok", texte: "La société est active au registre.", en: "The company is active at Companies House." });
  if (s.horsParcours) points.push({ code: "hors_parcours", niveau: "bloquant", texte: s.horsParcours, en: "This type of entity cannot be sold through Shlomo." });
  if (s.procedures) points.push({ code: "procedures", niveau: "alerte", texte: "Le registre garde la trace d'une procédure collective passée.", en: "The register shows a past insolvency history." });
  if (s.depotsEnRetard) points.push({ code: "retard", niveau: "alerte", texte: "Comptes ou déclaration annuelle en retard au registre.", en: "Accounts or confirmation statement overdue." });

  // 2. Le nom tapé est-il celui d'un dirigeant en fonction ou d'un propriétaire déclaré ?
  const dirigeant: Dirigeant | undefined = s.dirigeants.find((d) => !d.societe && memePersonne(e.signataire, d.nom));
  const proprietaire: Actionnaire | undefined = (s.actionnaires ?? []).find((a) => memePersonne(e.signataire, a.nom));
  let personne: ControleSecurite["personne"];
  if (!dirigeant && !proprietaire) {
    points.push({ code: "nom_inconnu", niveau: "bloquant", texte: `« ${e.signataire} » ne correspond à aucun dirigeant en fonction ni à aucun propriétaire déclaré.`, en: `"${e.signataire}" matches no current director and no person with significant control.` });
    motif ??= "The name you typed does not match any current director or person with significant control listed at Companies House for this company. Type your full name as it appears on the register.";
  } else {
    personne = {
      nom: dirigeant?.nom ?? proprietaire!.nom,
      role: dirigeant && proprietaire ? "dirigeant_et_proprietaire" : dirigeant ? "dirigeant" : "proprietaire",
      ...(dirigeant?.qualite ? { fonction: dirigeant.qualite } : {}),
      ...(proprietaire ? { part: proprietaire.part } : {}),
      ...(dirigeant?.depuis ? { depuis: dirigeant.depuis } : {}),
      ...(dirigeant?.identiteVerifiee ? { identiteVerifiee: dirigeant.identiteVerifiee } : {}),
    };
    const role = dirigeant && proprietaire ? `${dirigeant.qualite ?? "dirigeant"} et propriétaire déclaré` : dirigeant ? (dirigeant.qualite ?? "dirigeant") : "propriétaire déclaré";
    points.push({ code: "nom_reconnu", niveau: "ok", texte: `Le nom correspond à ${personne.nom}, ${role}, au registre.`, en: `The name matches ${personne.nom}, ${dirigeant && proprietaire ? `${dirigeant.qualite ?? "director"} and person with significant control` : dirigeant ? (dirigeant.qualite ?? "director") : "person with significant control"}, at Companies House.` });

    // Un dirigeant nommé il y a moins de trois mois : c'est la marque des prises de contrôle frauduleuses d'une société.
    if (dirigeant?.depuis && jours(dirigeant.depuis, maintenant) < 90) {
      points.push({ code: "nomination_recente", niveau: "alerte", texte: `Dirigeant nommé il y a ${jours(dirigeant.depuis, maintenant)} jours seulement.`, en: `Director appointed only ${jours(dirigeant.depuis, maintenant)} days ago.` });
    }
    if (dirigeant) {
      points.push(dirigeant.identiteVerifiee
        ? { code: "identite_verifiee", niveau: "ok", texte: `Companies House a vérifié son identité (le ${dirigeant.identiteVerifiee}).`, en: `Companies House has verified this director's identity (${dirigeant.identiteVerifiee}).` }
        : { code: "identite_non_verifiee", niveau: "alerte", texte: "Aucune vérification d'identité de ce dirigeant n'apparaît au registre.", en: "No identity verification of this director appears at Companies House." });
    }
    // Celui qui signe doit pouvoir engager la vente : s'il ne détient rien et que d'autres détiennent, il leur faudra leur accord.
    const autres = (s.actionnaires ?? []).filter((a) => a !== proprietaire && a.part >= 25);
    if (!proprietaire && (autres.length > 0 || (s.detenuePar ?? []).length > 0)) {
      const qui = [...autres.map((a) => a.nom), ...(s.detenuePar ?? [])].join(", ");
      points.push({ code: "pas_proprietaire", niveau: "alerte", texte: `Le signataire dirige mais ne détient pas la société : la vente demandera l'accord de ${qui}.`, en: `The signatory runs the company but does not own it: the sale will need the consent of ${qui}.` });
    }
  }

  // 3. L'adresse donnée.
  const adresse = sorteDAdresse(e.courriel, e.site);
  if (adresse === "jetable") {
    points.push({ code: "adresse_jetable", niveau: "bloquant", texte: `Adresse jetable (${e.courriel}).`, en: `Disposable email address (${e.courriel}).` });
    motif ??= "Please use a permanent email address: temporary addresses cannot be used to sign a mandate.";
  } else if (adresse === "societe") points.push({ code: "adresse_societe", niveau: "ok", texte: "L'adresse est au nom de domaine du site de la société.", en: "The email address is at the company's website domain." });
  else if (adresse === "webmail") points.push({ code: "adresse_webmail", niveau: "alerte", texte: `Adresse de messagerie grand public (${e.courriel.split("@")[1]}) : elle ne rattache pas la personne à la société.`, en: `Personal webmail address (${e.courriel.split("@")[1]}): it does not link the person to the company.` });
  else points.push({ code: "adresse_autre", niveau: "alerte", texte: e.site ? `Le domaine de l'adresse (${e.courriel.split("@")[1]}) n'est pas celui du site (${e.site}).` : "Aucun site connu pour rattacher l'adresse à la société.", en: e.site ? `The email domain (${e.courriel.split("@")[1]}) is not the website's (${e.site}).` : "No known website to link the email address to the company." });

  // 4. Siège déplacé récemment : autre marque classique de détournement.
  const recent = (e.changementsDeSiege ?? []).find((d) => jours(d, maintenant) < 90);
  if (recent) points.push({ code: "siege_deplace", niveau: "alerte", texte: `Adresse du siège changée le ${recent}.`, en: `Registered office address changed on ${recent}.` });

  const verdict: Verdict = points.some((p) => p.niveau === "bloquant") ? "refuse" : points.some((p) => p.niveau === "alerte") ? "a_verifier" : "conforme";
  return { version: VERSION_SECURITE, fait_le: maintenant.toISOString(), source: "Companies House", verdict, ...(personne ? { personne } : {}), points, ...(verdict === "refuse" ? { motif: motif ?? "This mandate cannot be signed for now." } : {}) };
}

/** Les changements d'adresse du siège (dépôts AD01), les plus récents. Vide si l'historique ne répond pas : ce n'est alors qu'un point de moins. */
export async function lireChangementsDeSiege(numero: string): Promise<string[]> {
  const lu = await lire<{ items?: DepotUK[] }>(`/company/${numero}/filing-history?category=address&items_per_page=10`).catch(() => null);
  return (lu?.items ?? []).filter((d) => d.type === "AD01" && d.date).map((d) => d.date!);
}

/**
 * Un même nom qui signe pour plusieurs sociétés sans rapport : à regarder de près.
 * `autres` : les autres dossiers (nom du signataire, société). Rend les sociétés concernées.
 */
export function memeSignataireAilleurs(signataire: string, siren: string, autres: { signataire: string; siren: string; nom: string }[]): string[] {
  return autres.filter((a) => a.siren !== siren && memePersonne(signataire, a.signataire) && memePersonne(a.signataire, signataire)).map((a) => a.nom);
}

export const VERDICTS: Record<Verdict, string> = { conforme: "Conforme", a_verifier: "À vérifier", refuse: "Refusé" };
