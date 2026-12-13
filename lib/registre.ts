import type { Societe } from "./types";
import { chercherParNomUK, chercherSocieteUK, compterActiviteUK, numeroUK, profilUK, rachatUK, registreUKActif, type Rachat } from "./uk/registre";

/**
 * Le registre du produit : celui des sociétés britanniques (Companies House).
 * Le champ `siren` d'une société porte ici son numéro de société britannique (« company number »).
 * L'ancien registre français reste dans `lib/fr/registre.ts`, pour les outils internes qui s'en servent encore.
 */
export class RegistreIndisponible extends Error {
  /** Vrai quand la clé du registre n'est pas réglée : ce n'est pas une panne, le branchement n'est pas fait. */
  sansCle = false;
}

/** Ce qu'on dit au visiteur quand le registre ne peut pas être lu. */
export function messageRegistre(e: RegistreIndisponible): string {
  return e.sansCle
    ? "Shlomo is not connected to Companies House yet. The search opens as soon as that connection is switched on."
    : "Companies House is not answering right now. It is not your entry: please try again in a moment.";
}

export const registreActif = registreUKActif;

async function proteger<T>(lecture: () => Promise<T>): Promise<T> {
  if (!registreUKActif()) {
    const e = new RegistreIndisponible("clé du registre absente");
    e.sansCle = true;
    throw e;
  }
  try {
    return await lecture();
  } catch (e) {
    if (e instanceof RegistreIndisponible) throw e;
    throw new RegistreIndisponible(e instanceof Error ? e.message : "registre");
  }
}

/** La fiche complète d'une société : profil, dirigeants, contrôle, derniers comptes. Null si le registre ne la connaît pas. */
export async function chercherSociete(numero: string): Promise<Societe | null> {
  return proteger(() => chercherSocieteUK(numero));
}

/** Le profil seul, sans dirigeants ni comptes : assez pour dire la taille et si la société peut être sollicitée. */
export async function chercherProfil(numero: string): Promise<Societe | null> {
  const propre = numeroUK(numero);
  return propre ? proteger(() => profilUK(propre)) : null;
}

/** Les sociétés actives qui portent ce nom, avec leur profil. `codePostal` : seules celles de la même zone postale sont gardées. */
export async function chercherParNom(nom: string, codePostal?: string, maximum = 4): Promise<Societe[]> {
  return proteger(async () => {
    const zone = (cp?: string) => cp?.toUpperCase().match(/^[A-Z]{1,2}/)?.[0];
    const trouvees = (await chercherParNomUK(nom, 8)).filter((t) => t.active && (!codePostal || zone(t.codePostal) === zone(codePostal))).slice(0, maximum);
    const fiches = await Promise.all(trouvees.map((t) => profilUK(t.siren).catch(() => null)));
    return fiches.filter((s): s is Societe => Boolean(s));
  });
}

/** Le groupe qui a racheté cette société, d'après le registre des contrôles. Rien si elle appartient à ses fondateurs. */
export async function chercherRachat(s: { siren: string; nom: string; anneeCreation?: number }): Promise<Rachat | undefined> {
  const propre = numeroUK(s.siren);
  return propre ? proteger(() => rachatUK({ ...s, siren: propre })) : undefined;
}

export async function compterMetier(code: string): Promise<number | undefined> {
  return proteger(() => compterActiviteUK(code));
}
