import type { Actionnaire, Dirigeant, ExerciceFinancier, Societe } from "../types";
import { direTypeComptes, lireComptes, tailleSelonComptes } from "./comptes";
import { regionUK, zonePostale } from "./lieux";
import { natureUK } from "./nature";

/**
 * Royaume-Uni : le registre des sociétés (Companies House), par son interface officielle.
 * Données publiques sous Open Government Licence v3 : réutilisation commerciale permise, source à citer.
 * La clé (`COMPANIES_HOUSE_API_KEY`) est gratuite ; sans elle, toutes les fonctions rendent null et le parcours le dit.
 * Limite du registre : 600 appels par cinq minutes.
 */
const BASE = process.env.COMPANIES_HOUSE_URL ?? "https://api.company-information.service.gov.uk";
export const SOURCE_UK = "Companies House";
export const registreUKActif = () => Boolean(process.env.COMPANIES_HOUSE_API_KEY);

/** Un numéro de société : huit caractères, chiffres seuls en Angleterre et au pays de Galles, deux lettres en tête ailleurs (SC, NI, OC…). */
export const NUMERO_UK = /^(?:\d{8}|[A-Z]{2}\d{6})$/;
export function numeroUK(saisi: string): string | null {
  const propre = saisi.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const complet = /^\d{1,8}$/.test(propre) ? propre.padStart(8, "0") : propre;
  return NUMERO_UK.test(complet) ? complet : null;
}

const entete = () => ({ authorization: `Basic ${Buffer.from(`${process.env.COMPANIES_HOUSE_API_KEY}:`).toString("base64")}` });

/** Attentes avant de relire quand le registre dit « trop d'appels » (429) : il compte 600 appels par cinq minutes, partagés par toutes les recherches. */
export const ATTENTES_429 = [1_500, 4_000];
/** Une seule reprise, courte, quand le registre tombe un instant (réseau coupé, réponse 5xx). */
export const ATTENTE_PANNE = 600;

/**
 * Mémoire courte du registre : la même fiche est relue à l'analyse, à la recherche, à la signature puis à la préparation.
 * Dix minutes, sur ce serveur seulement, et en ligne seulement (les essais relisent toujours). Le texte brut est gardé, pas l'objet :
 * personne ne peut modifier par mégarde la fiche d'un autre visiteur. Deux lectures simultanées de la même page n'en font qu'une.
 */
const DUREE_MEMOIRE = 10 * 60_000;
const TAILLE_MEMOIRE = 16_000_000;
const memoire = new Map<string, { le: number; texte: string | null }>();
const enCours = new Map<string, Promise<string | null>>();
let poids = 0;

function garder(url: string, texte: string | null) {
  poids += (texte?.length ?? 0) - (memoire.get(url)?.texte?.length ?? 0);
  memoire.delete(url);
  memoire.set(url, { le: Date.now(), texte });
  // Les plus anciennes sortent d'abord : une Map garde l'ordre d'arrivée.
  for (const [k, v] of memoire) {
    if (poids <= TAILLE_MEMOIRE) break;
    memoire.delete(k);
    poids -= v.texte?.length ?? 0;
  }
}

export async function lire<T>(chemin: string, delai = 8_000, attendre: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<T | null> {
  if (!registreUKActif()) return null;
  const url = chemin.startsWith("http") ? chemin : `${BASE}${chemin}`;
  const rendre = (texte: string | null) => (texte === null ? null : (JSON.parse(texte) as T));
  if (process.env.NODE_ENV !== "production") return rendre(await demander(url, delai, attendre));
  const garde = memoire.get(url);
  if (garde && Date.now() - garde.le < DUREE_MEMOIRE) return rendre(garde.texte);
  let lecture = enCours.get(url);
  if (!lecture) {
    lecture = demander(url, delai, attendre).then((texte) => (garder(url, texte), texte)).finally(() => enCours.delete(url));
    enCours.set(url, lecture);
  }
  return rendre(await lecture);
}

/** Le texte de la réponse, ou null si la page n'existe pas. */
async function demander(url: string, delai: number, attendre: (ms: number) => Promise<void>): Promise<string | null> {
  const appeler = () => fetch(url, { headers: entete(), signal: AbortSignal.timeout(delai), cache: "no-store" });
  let rep: Response | null = await appeler().catch((e: unknown) => {
    if (e instanceof Error && /Timeout|Abort/.test(e.name)) throw e;
    return null;
  });
  if (!rep || rep.status >= 500) {
    await attendre(ATTENTE_PANNE);
    rep = await appeler();
  }
  // Deux recherches en même temps peuvent dépasser la limite un instant : on patiente un peu au lieu d'abandonner la recherche entière.
  for (const ms of ATTENTES_429) {
    if (rep.status !== 429) break;
    const demande = Number(rep.headers.get("retry-after")) * 1000;
    await attendre(Math.min(Number.isFinite(demande) && demande > 0 ? demande : ms, 5_000));
    rep = await appeler();
  }
  if (rep.status === 404) return null;
  if (!rep.ok) throw new Error(`Companies House : réponse ${rep.status}`);
  return JSON.stringify(await rep.json());
}

export type Adresse = { address_line_1?: string; address_line_2?: string; locality?: string; region?: string; postal_code?: string; country?: string };
export type ProfilUK = {
  company_name: string; company_number: string; company_status?: string; type?: string; date_of_creation?: string; sic_codes?: string[];
  registered_office_address?: Adresse; accounts?: { last_accounts?: { type?: string; made_up_to?: string }; overdue?: boolean }; has_insolvency_history?: boolean; has_charges?: boolean;
  confirmation_statement?: { overdue?: boolean };
};
/** `identity_verification_details` : présent quand Companies House a enregistré la vérification d'identité de la personne (loi ECCTA, depuis nov. 2025). */
export type VerificationUK = { identity_verified_on?: string; appointment_verification_start_on?: string; appointment_verification_end_on?: string };
export type OfficierUK = { name: string; officer_role?: string; occupation?: string; appointed_on?: string; resigned_on?: string; date_of_birth?: { month?: number; year?: number }; identity_verification_details?: VerificationUK };

/** Date de la vérification d'identité enregistrée au registre, si elle est en cours de validité. */
export function identiteVerifiee(v: VerificationUK | undefined, aujourdhui = new Date().toISOString().slice(0, 10)): string | undefined {
  if (!v) return undefined;
  if (v.appointment_verification_end_on && v.appointment_verification_end_on <= aujourdhui) return undefined;
  return v.identity_verified_on ?? v.appointment_verification_start_on ?? undefined;
}
export type ControleUK = { kind?: string; name?: string; notified_on?: string; ceased_on?: string; natures_of_control?: string[]; identification?: { registration_number?: string } };
export type DepotUK = { category?: string; type?: string; date?: string; description?: string; description_values?: Record<string, string>; links?: { document_metadata?: string } };

/** « COCKERHAM, Mark Ian » s'écrit « Mark Ian Cockerham ». Un nom de société est laissé tel quel. */
export function nomOfficier(nom: string): string {
  const [famille, prenoms] = nom.split(",").map((x) => x.trim());
  if (!prenoms) return nom.trim();
  const capitale = (t: string) => t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
  return `${prenoms} ${capitale(famille)}`;
}

const ROLES: Record<string, string> = { director: "Director", "corporate-director": "Corporate director", "llp-member": "LLP member", "llp-designated-member": "LLP designated member", "corporate-llp-member": "Corporate LLP member", "corporate-llp-designated-member": "Corporate LLP designated member" };

/** Les dirigeants en fonction : administrateurs et membres. Les secrétaires ne dirigent pas. */
export function dirigeantsUK(officiers: OfficierUK[]): Dirigeant[] {
  return officiers
    .filter((o) => !o.resigned_on && ROLES[o.officer_role ?? ""])
    .map((o) => ({
      nom: nomOfficier(o.name),
      qualite: ROLES[o.officer_role!],
      ...(/^corporate/.test(o.officer_role!) ? { societe: true } : {}),
      ...(o.date_of_birth?.year ? { anneeNaissance: o.date_of_birth.year } : {}),
      ...(o.occupation ? { occupation: o.occupation } : {}),
      ...(o.appointed_on ? { depuis: o.appointed_on } : {}),
      ...(identiteVerifiee(o.identity_verification_details) ? { identiteVerifiee: identiteVerifiee(o.identity_verification_details) } : {}),
    }));
}

/** Part détenue, lue dans la nature du contrôle déclaré : 75 (75 à 100 %), 50 (plus de 50 %), 25 (plus de 25 %), 0 (influence sans part chiffrée). */
export function partDeclaree(natures: string[] = []): 0 | 25 | 50 | 75 {
  const t = natures.join(" ");
  if (/75-to-100/.test(t)) return 75;
  if (/50-to-75/.test(t)) return 50;
  if (/25-to-50/.test(t)) return 25;
  return 0;
}

/** « Mr John Michael Smith » s'écrit « John Michael Smith » : le titre ne dit rien du genre qu'on doive écrire. */
export const sansTitre = (nom: string) => nom.replace(/^\s*(?:(?:mr|mrs|ms|miss|mx|dr|sir|dame|lord|lady|prof)\.?\s+)+/i, "").trim();

/**
 * Une société a-t-elle été rachetée ? Le contrôle d'une autre société, déclaré bien après la création, en est la trace.
 * Le registre des contrôles n'existe que depuis avril 2016 : un contrôle notifié avant 2017 peut être bien plus ancien, on ne le compte pas.
 * Une holding qui porte le même nom que la société est une réorganisation de ses propriétaires, pas un rachat.
 */
export function rachatDeclare(societe: { nom: string; creation?: string }, liste: ControleUK[]): Rachat | undefined {
  const distinctifs = (n: string) => n.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((m) => m.length >= 4 && !/^(limited|group|holdings?|company|services|trading|international|investments?|bidco|topco|midco)$/.test(m));
  const siens = new Set(distinctifs(societe.nom));
  for (const c of liste) {
    if (c.ceased_on || !/corporate-entity|legal-person/.test(c.kind ?? "") || !c.name || !c.notified_on) continue;
    if (partDeclaree(c.natures_of_control) < 50) continue;
    if (c.notified_on < "2017-01-01") continue;
    if (societe.creation && Date.parse(c.notified_on) - Date.parse(societe.creation) < 365 * 86_400_000) continue;
    if (distinctifs(c.name).some((m) => siens.has(m))) continue;
    return { par: c.name, numero: numeroUK(c.identification?.registration_number ?? "") ?? undefined, le: c.notified_on };
  }
  return undefined;
}

export type Rachat = { par: string; numero?: string; le: string };

/**
 * Méthode Shlomo, acheteurs en série : le seul registre des contrôles d'une société (un appel), pour savoir si un groupe l'a rachetée.
 * Sert aux sociétés du métier dont on n'a lu que le profil : souvent trop petites pour racheter, elles sont justement celles qu'on rachète.
 */
export async function rachatUK(s: { siren: string; nom: string; anneeCreation?: number }): Promise<Rachat | undefined> {
  const controle = await lire<{ items?: ControleUK[] }>(`/company/${s.siren}/persons-with-significant-control?items_per_page=25`).catch(() => null);
  // Sans la date exacte de création, on prend la fin de l'année : un changement de contrôle dans l'année de création n'est pas un rachat.
  return controle?.items ? rachatDeclare({ nom: s.nom, creation: s.anneeCreation ? `${s.anneeCreation}-12-31` : undefined }, controle.items) : undefined;
}

/** Qui exerce aujourd'hui un contrôle déclaré : des sociétés (c'est une filiale) ou des personnes (ce sont les propriétaires). */
export function controleUK(liste: ControleUK[]): { detenuePar: string[]; proprietaires: number; actionnaires: Actionnaire[] } {
  const actuels = liste.filter((c) => !c.ceased_on);
  const personnes = actuels.filter((c) => /^individual/.test(c.kind ?? "") && c.name);
  return {
    detenuePar: actuels.filter((c) => /corporate-entity|legal-person/.test(c.kind ?? "") && c.name).map((c) => c.name!),
    proprietaires: personnes.length,
    // Les propriétaires déclarés, de la plus grosse part à la plus petite : c'est le majoritaire qui dit oui à un rachat.
    actionnaires: personnes.map((c) => ({ nom: sansTitre(c.name!), part: partDeclaree(c.natures_of_control) })).sort((a, b) => b.part - a.part),
  };
}

/** Le comté de l'adresse (« Essex », « Northumberland »), sans les noms de pays que certains sièges écrivent à sa place. */
export function comteDe(region?: string): string | undefined {
  const r = region?.trim();
  if (!r || r.length < 3 || /^(england|scotland|wales|northern ireland|united kingdom|uk|great britain|gb)$/i.test(r)) return undefined;
  return r;
}

export function versSociete(p: ProfilUK, plus: { officiers?: OfficierUK[]; controle?: ControleUK[]; finances?: ExerciceFinancier[] } = {}): Societe {
  const a = p.registered_office_address ?? {};
  const nature = natureUK(p.type, p.company_status);
  const typeComptes = p.accounts?.last_accounts?.type;
  const dernier = plus.finances?.at(-1);
  const taille = tailleSelonComptes(typeComptes);
  const tenue = plus.controle ? controleUK(plus.controle) : undefined;
  return {
    siren: p.company_number,
    nom: p.company_name,
    active: p.company_status === "active",
    ...(p.company_status ? { statutRegistre: p.company_status } : {}),
    ...(p.has_insolvency_history ? { procedures: true } : {}),
    ...(p.accounts?.overdue || p.confirmation_statement?.overdue ? { depotsEnRetard: true } : {}),
    formeJuridique: nature.libelle,
    ...(nature.horsParcours ? { horsParcours: nature.horsParcours } : {}),
    anneeCreation: p.date_of_creation ? Number(p.date_of_creation.slice(0, 4)) : undefined,
    codeActivite: p.sic_codes?.[0],
    ...(p.sic_codes && p.sic_codes.length > 1 ? { codesActivite: p.sic_codes } : {}),
    // L'effectif exact quand les comptes le donnent, sinon la borne que fixe la catégorie des comptes.
    // « 0 employee » se lit dans les comptes d'une société où seuls les dirigeants travaillent, ou dont l'activité tourne ailleurs :
    // l'écrire ferait fuir un repreneur sur un chiffre qui ne dit pas l'activité. On garde alors la catégorie des comptes.
    effectif: dernier?.effectif ? `${dernier.effectif} employee${dernier.effectif === 1 ? "" : "s"}` : taille?.libelle,
    anneeEffectif: dernier?.effectif ? dernier.annee : undefined,
    ville: a.locality,
    codePostal: a.postal_code,
    adresse: [a.address_line_1, a.address_line_2, a.locality, a.postal_code].filter(Boolean).join(", ") || undefined,
    departement: zonePostale(a.postal_code),
    region: regionUK(a.postal_code),
    ...(comteDe(a.region) ? { comte: comteDe(a.region) } : {}),
    trancheEffectif: taille ? String(taille.rang) : undefined,
    dirigeants: plus.officiers ? dirigeantsUK(plus.officiers) : [],
    finances: plus.finances ?? [],
    source: SOURCE_UK,
    typeComptes: direTypeComptes(typeComptes),
    ...(tenue ? { detenuePar: tenue.detenuePar, proprietaires: tenue.proprietaires, actionnaires: tenue.actionnaires } : {}),
    ...(plus.controle ? (() => {
      const rachat = rachatDeclare({ nom: p.company_name, creation: p.date_of_creation }, plus.controle);
      return rachat ? { rachetee: rachat } : {};
    })() : {}),
  };
}

/** Les derniers comptes déposés, lus chiffre par chiffre. Vide si le dépôt est un PDF scanné ou si le registre ne répond pas. */
export async function lireDerniersComptes(numero: string): Promise<ExerciceFinancier[]> {
  const depots = await lire<{ items?: DepotUK[] }>(`/company/${numero}/filing-history?category=accounts&items_per_page=5`).catch(() => null);
  const dernier = depots?.items?.find((d) => d.links?.document_metadata);
  if (!dernier?.links?.document_metadata) return [];
  try {
    // Le contenu est servi par une redirection vers un lien temporaire : l'en-tête d'identification ne suit pas, ce qui est voulu.
    const rep = await fetch(`${dernier.links.document_metadata}/content`, { headers: { ...entete(), accept: "application/xhtml+xml" }, signal: AbortSignal.timeout(12_000), cache: "no-store" });
    if (!rep.ok || !/xhtml|html|xml/.test(rep.headers.get("content-type") ?? "")) return [];
    return lireComptes(await rep.text());
  } catch {
    return [];
  }
}

/** La fiche complète d'une société : profil, dirigeants, contrôle, derniers comptes. */
export async function chercherSocieteUK(saisi: string): Promise<Societe | null> {
  const numero = numeroUK(saisi);
  if (!numero) return null;
  const profil = await lire<ProfilUK>(`/company/${numero}`);
  if (!profil) return null;
  const [officiers, controle, finances] = await Promise.all([
    lire<{ items?: OfficierUK[] }>(`/company/${numero}/officers?items_per_page=50`).catch(() => null),
    lire<{ items?: ControleUK[] }>(`/company/${numero}/persons-with-significant-control?items_per_page=25`).catch(() => null),
    lireDerniersComptes(numero),
  ]);
  return versSociete(profil, { officiers: officiers?.items ?? [], controle: controle?.items ?? [], finances });
}

export type Trouvee = { company_name: string; company_number: string; company_status?: string; company_type?: string; date_of_creation?: string; sic_codes?: string[]; registered_office_address?: Adresse };

/** Les sociétés actives d'un métier, dans une ville si elle est donnée. La recherche ne dit pas la taille : elle se lit ensuite, société par société. */
export async function chercherParActiviteUK(c: { sic: string; lieu?: string; maximum?: number; depuis?: number; creeeAvant?: number }): Promise<{ societes: Societe[]; total: number } | null> {
  const p = new URLSearchParams({ sic_codes: c.sic, company_status: "active", company_type: "ltd", size: String(Math.min(c.maximum ?? 200, 5000)), start_index: String(c.depuis ?? 0) });
  if (c.lieu) p.set("location", c.lieu);
  // Seulement les sociétés créées avant cette année : les plus établies, celles qui ont une équipe et des comptes.
  if (c.creeeAvant) p.set("incorporated_to", `${c.creeeAvant - 1}-12-31`);
  const lu = await lire<{ items?: Trouvee[]; hits?: number }>(`/advanced-search/companies?${p}`, 15_000);
  if (!lu) return registreUKActif() ? { societes: [], total: 0 } : null;
  return {
    total: Number(lu.hits ?? lu.items?.length ?? 0),
    societes: (lu.items ?? []).map((t) => versSociete({ company_name: t.company_name, company_number: t.company_number, company_status: t.company_status, type: t.company_type, date_of_creation: t.date_of_creation, sic_codes: t.sic_codes, registered_office_address: t.registered_office_address })),
  };
}

/** Le profil seul, en un appel : il dit le type de société, son statut et la catégorie de ses comptes, donc sa taille. */
export async function profilUK(numero: string): Promise<Societe | null> {
  const profil = await lire<ProfilUK>(`/company/${numero}`);
  return profil ? versSociete(profil) : null;
}

/** Combien de sociétés actives portent ce code d'activité. */
export async function compterActiviteUK(sic: string): Promise<number | undefined> {
  const lu = await lire<{ hits?: number }>(`/advanced-search/companies?${new URLSearchParams({ sic_codes: sic, company_status: "active", size: "1" })}`, 10_000);
  return lu?.hits === undefined ? undefined : Number(lu.hits);
}

/** Recherche par nom, pour retrouver au registre une société nommée sur le web. */
export async function chercherParNomUK(nom: string, maximum = 5): Promise<{ siren: string; nom: string; ville?: string; codePostal?: string; active: boolean }[]> {
  const lu = await lire<{ items?: { title: string; company_number: string; company_status?: string; address?: Adresse }[] }>(`/search/companies?q=${encodeURIComponent(nom)}&items_per_page=${maximum}`).catch(() => null);
  return (lu?.items ?? []).map((i) => ({ siren: i.company_number, nom: i.title, ville: i.address?.locality, codePostal: i.address?.postal_code, active: i.company_status === "active" }));
}

export type EvenementUK = { date: string; genre: "controle" | "dirigeant" | "capital" | "procedure" | "garantie"; texte: string };

/**
 * Ce que l'historique des dépôts dit d'une cession : changements de contrôle, de dirigeants, de capital, procédures, garanties données aux prêteurs.
 * C'est l'équivalent britannique des annonces légales, en plus précis : chaque changement de contrôle y est daté et nommé.
 */
export function lireEvenement(d: DepotUK): EvenementUK | null {
  if (!d.date) return null;
  const v = d.description_values ?? {};
  const nom = v.psc_name ?? v.officer_name ?? "";
  const t = d.type ?? "";
  if (d.category === "persons-with-significant-control") {
    if (/^PSC0[1-3]$/.test(t)) return { date: d.date, genre: "controle", texte: t === "PSC02" ? `${nom || "A company"} took control` : "A new person took control" };
    if (t === "PSC07") return { date: d.date, genre: "controle", texte: "A person with control stepped out" };
    return null;
  }
  if (d.category === "officers") {
    if (/^AP0[12]$/.test(t)) return { date: d.date, genre: "dirigeant", texte: "Director appointed" };
    if (t === "TM01") return { date: d.date, genre: "dirigeant", texte: "Director left" };
    return null;
  }
  if (d.category === "capital") return { date: d.date, genre: "capital", texte: "Change to share capital" };
  if (d.category === "insolvency") return { date: d.date, genre: "procedure", texte: "Insolvency filing" };
  if (d.category === "mortgage") return { date: d.date, genre: "garantie", texte: /MR04|satisf/i.test(t + (d.description ?? "")) ? "Charge satisfied" : "Charge registered with a lender" };
  return null;
}

export async function lireEvenementsUK(numero: string): Promise<EvenementUK[]> {
  const lu = await lire<{ items?: DepotUK[] }>(`/company/${numero}/filing-history?items_per_page=100`).catch(() => null);
  return (lu?.items ?? []).map(lireEvenement).filter((e): e is EvenementUK => e !== null);
}
