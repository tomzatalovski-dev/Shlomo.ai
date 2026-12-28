import { lireCle, PAYS_PAR_DEFAUT, type CodePays } from "./pays/regles";
import { registreDe, type Registre } from "./pays/registres";
import type { Societe } from "./types";
import { registreUKActif, type Rachat } from "./uk/registre";

/**
 * Le registre du produit. Chaque pays a le sien (lib/pays/registres.ts) ; la clé d'une société dit lequel interroger.
 * Seul le Royaume-Uni (Companies House) est ouvert : le champ `siren` y porte le numéro de société britannique (« company number »).
 */
export class RegistreIndisponible extends Error {
  /** Vrai quand la clé du registre n'est pas réglée : ce n'est pas une panne, le branchement n'est pas fait. */
  sansCle = false;
  registre = "Companies House";
}

/** Ce qu'on dit au visiteur quand le registre ne peut pas être lu. */
export function messageRegistre(e: RegistreIndisponible): string {
  return e.sansCle
    ? `Shlomo is not connected to ${e.registre} yet. The search opens as soon as that connection is switched on.`
    : `${e.registre} is not answering right now. It is not your entry: please try again in a moment.`;
}

export const registreActif = registreUKActif;

/** Lit le registre du pays. Un pays fermé ne rend rien, comme une société inconnue. */
async function lireDans<T>(pays: CodePays, sinon: T, lecture: (r: Registre) => Promise<T>): Promise<T> {
  const registre = registreDe(pays);
  if (!registre) return sinon;
  const indisponible = (texte: string, sansCle = false) => Object.assign(new RegistreIndisponible(texte), { sansCle, registre: registre.nom });
  if (!registre.actif()) throw indisponible("clé du registre absente", true);
  try {
    return await lecture(registre);
  } catch (e) {
    if (e instanceof RegistreIndisponible) throw e;
    throw indisponible(e instanceof Error ? e.message : "registre");
  }
}

/** La fiche complète d'une société : profil, dirigeants, contrôle, derniers comptes. Null si le registre ne la connaît pas. */
export async function chercherSociete(cle: string): Promise<Societe | null> {
  const { pays, numero } = lireCle(cle);
  return lireDans(pays, null, async (r) => {
    const propre = r.numero(numero);
    return propre ? r.societe(propre) : null;
  });
}

/** Le profil seul, sans dirigeants ni comptes : assez pour dire la taille et si la société peut être sollicitée. */
export async function chercherProfil(cle: string): Promise<Societe | null> {
  const { pays, numero } = lireCle(cle);
  const propre = registreDe(pays)?.numero(numero);
  return propre ? lireDans(pays, null, (r) => r.profil(propre)) : null;
}

/** Les sociétés actives qui portent ce nom, avec leur profil. `codePostal` : seules celles de la même zone postale sont gardées. */
export async function chercherParNom(nom: string, codePostal?: string, maximum = 4, pays: CodePays = PAYS_PAR_DEFAUT): Promise<Societe[]> {
  return lireDans(pays, [], async (r) => {
    // La zone postale : les lettres de tête d'un code britannique, les deux premiers chiffres ailleurs.
    const zone = (cp?: string) => cp?.toUpperCase().match(pays === "GB" ? /^[A-Z]{1,2}/ : /^\d{2}/)?.[0];
    const trouvees = (await r.parNom(nom, 8)).filter((t) => t.active && (!codePostal || zone(t.codePostal) === zone(codePostal))).slice(0, maximum);
    const fiches = await Promise.all(trouvees.map((t) => r.profil(lireCle(t.siren).numero).catch(() => null)));
    return fiches.filter((s): s is Societe => Boolean(s));
  });
}

/** Le groupe qui a racheté cette société, d'après le registre des contrôles. Rien si elle appartient à ses fondateurs, ou si le pays ne le publie pas. */
export async function chercherRachat(s: { siren: string; nom: string; anneeCreation?: number }): Promise<Rachat | undefined> {
  const { pays, numero } = lireCle(s.siren);
  const propre = registreDe(pays)?.numero(numero);
  return propre ? lireDans(pays, undefined, async (r) => r.rachat?.({ ...s, siren: propre })) : undefined;
}

export async function compterMetier(code: string, pays: CodePays = PAYS_PAR_DEFAUT): Promise<number | undefined> {
  return lireDans(pays, undefined, (r) => r.compter(code));
}

/** Les sociétés actives d'un métier, dans un lieu s'il est donné. Null quand le registre ne peut pas être lu. */
export async function chercherParActivite(c: { code: string; lieu?: string; maximum?: number; creeeAvant?: number }, pays: CodePays = PAYS_PAR_DEFAUT): Promise<{ societes: Societe[]; total: number } | null> {
  return registreDe(pays)?.parActivite(c) ?? null;
}
