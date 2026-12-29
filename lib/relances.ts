import { agentCourtiersActif, domaineDe } from "./reglement";

/**
 * Les relances aux courtiers, envoyées par le serveur (21 déc. 2026).
 * Avant, elles partaient de la boîte Resend ouverte dans l'appli du Mac d'Auriane : appli fermée, rien ne partait.
 * Ici, chaque relance est une ligne écrite d'avance : un destinataire, un objet et un texte déjà approuvés par Auriane sur carte.
 * Le serveur n'écrit rien lui-même et n'ajoute aucun destinataire. Ajouter une ligne = une nouvelle approbation.
 *
 * Une relance ne part que si, chez Resend (la seule source lue) :
 * - le cabinet n'a rien écrit depuis le premier message ;
 * - rien ne lui a été envoyé ni programmé depuis le premier message (une relance déjà partie, arrêtée par un Stop, ou une réponse de l'agent).
 * Si l'une des deux lectures échoue, rien ne part.
 */
export type Relance = {
  /** Sert à ne jamais envoyer deux fois la même. */
  id: string;
  a: string;
  /** L'objet du premier message : la relance part en « Re: … ». */
  sujet: string;
  /** Le texte entier, signature comprise, tel qu'approuvé. */
  texte: string;
  /** Le jour du premier message (AAAA-MM-JJ). */
  premierLe: string;
  /** Un premier message à un cabinet jamais contacté : l'objet part tel quel, et rien ne part si un seul courriel a déjà été échangé avec lui depuis `premierLe`. */
  premier?: true;
  /** Le jour où la relance doit partir (AAAA-MM-JJ). Passé ce jour, elle se rattrape pendant 6 jours, puis s'éteint. */
  le: string;
};

const texteRelance = (appel: string, note: string, ref: string, avant = "") =>
  `${appel}\n\n${avant}Following up on my note of ${note}, with one thing I should have said: we're at the very start, and a first broker saying yes is what lets us go and raise money to grow. So the first firms on board get founding terms, and a yes commits you to nothing.\n\nA one-word answer is fine: can I send you the first owner who wants to sell?\n\nTom\nShlomo AI · shlomo.uk/brokers?ref=${ref}-relance`;


const VAGUE2 = "Your next seller hasn't called you yet";

const texteVague3 = (appel: string, quoi: string, ref: string) =>
  `${appel}\n\nPlenty of the owners who'll sell ${quoi} in the next few years haven't told anyone yet. Not their staff, not their accountant, and not you.\n\nWe find them. We read Companies House for owner-run firms whose directors are nearing retirement, and we're about to write to them, before anyone else does. When one says yes, we want it to be your phone that rings.\n\nI'll be straight with you: we're at the very start. A first broker saying yes is the milestone that lets us go and raise the money to do this at scale, so it matters a great deal to us. That's why the first few firms get founding terms: nothing up front, a share of your fee only if a sale completes, and that share stays where we set it together for as long as we work together.\n\nSaying yes commits you to nothing. It just means the first owner goes to you.\n\nWhat would land on your desk: shlomo.uk/sample-broker-pack.pdf\n\nCan I put you down for the first one?\n\nTom Zatalovski\nShlomo AI · shlomo.uk/brokers?ref=${ref}`;

const premier = (id: string, a: string, appel: string, quoi: string): Relance => ({ id: `${id}-0`, a, sujet: VAGUE2, texte: texteVague3(appel, quoi, id), premier: true, premierLe: "2026-12-01", le: "2027-01-04" });

/**
 * 3e vague : cinq premiers messages (texte « premiers pas », le même que Ventura), préparés par l'agent marketing le 28 déc. 2026
 * (/mnt/project-files/courtiers-vague-3/vague-3-messages.md), envoi le lundi 4 janv. 2027, accord d'Auriane sur carte.
 */
const VAGUE3: Relance[] = [
  premier("scottishbc", "info@scottishbusinesscentre.com", "Hello,", "an engineering or manufacturing firm in Scotland"),
  premier("citybb", "sales@citybusinessbrokers.co.uk", "Hi Kevin,", "a business in the Midlands"),
  premier("amos", "commercial@amosestates.com", "Hi Colin,", "a business in Essex"),
  premier("hornblower", "ask@hornblower-businesses.co.uk", "Hello,", "an engineering or industrial firm"),
  premier("britishbb", "info@britishbusinessbrokers.co.uk", "Hello,", "a business in the UK"),
  // iwoca manda (place de marché de cession lancée en oct. 2026) : texte propre, approuvé par Auriane sur carte le 29 déc. 2026
  // Phrase sur le paiement corrigée le même jour : manda prend aussi un montant fixe à l'acheteur, à l'entrée en exclusivité (iwoca.co.uk/manda).
  // (/mnt/project-files/vague-4-janv/recherche-28-dec.md). Il ne promet pas de part fixe : le cabinet n'entre pas dans PREMIERS_PARTENAIRES.
  {
    id: "iwoca-0",
    a: "brokers@iwoca.co.uk",
    sujet: "Owner-run sellers for manda",
    texte: "Hello,\n\nmanda is new, and its first months will be decided by how many good sellers come in. That's the part we work on.\n\nWe read Companies House for owner-run UK firms whose directors are nearing retirement, and we're about to write to them, before anyone else does. When one says yes, we'd like the next step to be a platform that takes its fee from the seller only when the sale completes, which is why manda caught our eye.\n\nWe're at the very start ourselves, so the first partners get founding terms: nothing up front, a share of your fee only if a sale completes.\n\nWhat a seller file looks like: https://shlomo.uk/sample-broker-pack.pdf\n\nWho on your side looks after introducers?\n\nTom Zatalovski\nShlomo AI · https://shlomo.uk/brokers?ref=iwoca",
    premier: true,
    premierLe: "2026-12-01",
    le: "2027-01-04",
  },
];

/**
 * Relance unique approuvée par Auriane sur carte le 13 déc. 2026 (« Oui, une relance unique », 5 jours ouvrés après l'envoi),
 * texte « premiers pas » du 16 déc. 2026. Mise en ligne le 23 déc. : pour ne pas écrire la veille de Noël à des cabinets fermés,
 * toutes partent le lundi 4 janv. 2027. Eddisons (formulaire, pas d'adresse) reste hors serveur.
 */
export const RELANCES: Relance[] = [
  { id: "dealflowagent-1", a: "hello@dealflowagent.com", sujet: "Referral partner: owners who have already agreed to be introduced", texte: texteRelance("Hi Joe,", "14 December", "dealflowagent"), premierLe: "2026-12-14", le: "2027-01-04" },
  { id: "turnerbutler-1", a: "enquiries@turnerbutler.co.uk", sujet: "For Rupert Cattell: owners ready to sell, success-only", texte: texteRelance("Hi Rupert,", "14 December", "turnerbutler"), premierLe: "2026-12-14", le: "2027-01-04" },
  { id: "abercorn-1", a: "info@abercornbusinessbrokers.com", sujet: "Owner-managed sellers under £2m, introduced on a success-only basis", texte: texteRelance("Hello,", "14 December", "abercorn"), premierLe: "2026-12-14", le: "2027-01-04" },
  { id: "ventura-1", a: "johnsouthern@venturabusinessbrokers.co.uk", sujet: VAGUE2, texte: texteRelance("Hi John,", "16 December", "ventura"), premierLe: "2026-12-16", le: "2027-01-04" },
  { id: "idealexit-1", a: "support@idealexit.com", sujet: VAGUE2, texte: texteRelance("Hello,", "16 December", "idealexit"), premierLe: "2026-12-16", le: "2027-01-04" },
  { id: "bizionary-1", a: "hello@bizionary.co.uk", sujet: VAGUE2, texte: texteRelance("Hello,", "16 December", "bizionary"), premierLe: "2026-12-16", le: "2027-01-04" },
  ...VAGUE3,
  { id: "lansley-1", a: "info@lansleycommercial.co.uk", sujet: VAGUE2, texte: texteRelance("Hi Jason,", "17 December", "lansley", "Happy New Year. "), premierLe: "2026-12-17", le: "2027-01-04" },
  { id: "beardsley-1", a: "info@beardsleytheobalds.co.uk", sujet: VAGUE2, texte: texteRelance("Hi Roger,", "17 December", "beardsley", "Happy New Year. "), premierLe: "2026-12-17", le: "2027-01-04" },
];

const JOUR = 24 * 3600 * 1000;
const jour = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** La relance est-elle à faire aujourd'hui ? Un jour ouvré, du jour prévu jusqu'à 6 jours après. */
export function due(r: Relance, maintenant = Date.now()): boolean {
  const semaine = new Date(maintenant).getUTCDay();
  return semaine !== 0 && semaine !== 6 && maintenant >= jour(r.le) && maintenant < jour(r.le) + 7 * JOUR;
}

/** Le départ : 9 h 30 UTC le jour même (9 h 30 en Angleterre l'hiver), et toujours au moins 2 heures après l'annonce. */
export function departRelance(maintenant = Date.now()): Date {
  const d = new Date(maintenant);
  const prevu = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 9, 30);
  return new Date(Math.max(prevu, maintenant + 2 * 3600 * 1000));
}

type Ligne = { id?: string; from?: string; to?: string[]; created_at?: string };

async function lister(chemin: string, depuis: number): Promise<Ligne[] | null> {
  const cle = process.env.RESEND_API_KEY;
  if (!cle) return null;
  const tout: Ligne[] = [];
  let apres = "";
  for (let page = 0; page < 10; page++) {
    const rep = await fetch(`https://api.resend.com/${chemin}?limit=100${apres ? `&after=${apres}` : ""}`, { headers: { authorization: `Bearer ${cle}` }, signal: AbortSignal.timeout(8_000), cache: "no-store" }).catch(() => null);
    if (!rep?.ok) return null;
    const lu = (await rep.json().catch(() => null)) as { data?: Ligne[]; has_more?: boolean } | null;
    if (!lu || !Array.isArray(lu.data)) return null;
    tout.push(...lu.data);
    const dernier = lu.data[lu.data.length - 1];
    // La liste va du plus récent au plus ancien : on s'arrête dès qu'on est remonté avant le premier message.
    if (!lu.has_more || !dernier?.id || (dernier.created_at && Date.parse(dernier.created_at) < depuis)) return tout;
    apres = dernier.id;
  }
  return null;
}

export type Etat = { recus: Ligne[]; envoyes: Ligne[] };

/** Ce que Resend a reçu et envoyé depuis le plus ancien premier message. `null` : lecture impossible, rien ne doit partir. */
export async function lireEtat(relances: Relance[]): Promise<Etat | null> {
  if (!relances.length) return { recus: [], envoyes: [] };
  const depuis = Math.min(...relances.map((r) => jour(r.premierLe)));
  const [recus, envoyes] = await Promise.all([lister("emails/receiving", depuis), lister("emails", depuis)]);
  return recus && envoyes ? { recus, envoyes } : null;
}

const apres = (l: Ligne, t: number) => Boolean(l.created_at) && Date.parse(l.created_at!) >= t;

/** Pourquoi une relance ne part pas, ou `null` si elle peut partir. */
export function empechement(r: Relance, etat: Etat): string | null {
  const domaine = domaineDe(r.a);
  if (!domaine) return "adresse illisible";
  if (etat.recus.some((l) => apres(l, jour(r.premierLe)) && domaineDe(l.from ?? "") === domaine)) return "le cabinet a écrit depuis le premier message";
  // Le premier message est du jour `premierLe` : tout envoi à partir du lendemain est une suite (relance, réponse de l'agent, envoi arrêté).
  // Pour un premier message, tout envoi depuis `premierLe` compte : on n'écrit pas deux fois une première fois.
  if (etat.envoyes.some((l) => apres(l, jour(r.premierLe) + (r.premier ? 0 : JOUR)) && (l.to ?? []).some((x) => domaineDe(x) === domaine))) return "un message lui a déjà été envoyé ou programmé depuis le premier";
  return null;
}

/** Programme la relance chez Resend. Rend l'identifiant, ou null. La clé d'idempotence écarte un double appel le même jour. */
export async function programmerRelance(r: Relance, depart: Date): Promise<string | null> {
  const cle = process.env.RESEND_API_KEY;
  const de = process.env.COURRIEL_EXPEDITEUR;
  if (!cle || !de || !agentCourtiersActif()) return null;
  const rep = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${cle}`, "content-type": "application/json", "Idempotency-Key": `relance-${r.id}` },
    body: JSON.stringify({ from: de, to: [r.a], subject: r.premier || /^re:/i.test(r.sujet) ? r.sujet : `Re: ${r.sujet}`, text: r.texte, scheduled_at: depart.toISOString() }),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  }).catch(() => null);
  if (!rep?.ok) return null;
  return ((await rep.json().catch(() => null)) as { id?: string } | null)?.id ?? null;
}
