import { registreFR } from "../fr/registre";
import type { Societe } from "../types";
import { chercherParActiviteUK, chercherParNomUK, chercherSocieteUK, compterActiviteUK, numeroUK, profilUK, rachatUK, registreUKActif, SOURCE_UK, type Rachat } from "../uk/registre";
import { lireCle, paysOuvert, type CodePays } from "./regles";

/** Ce qu'un registre national doit savoir faire pour que le moteur tourne dans son pays. Les numéros sont ceux du pays, sans préfixe ; les sociétés rendues portent leur clé (lib/pays/regles.ts). */
export type Registre = {
  nom: string;
  /** Faux quand la clé d'accès manque. */
  actif: () => boolean;
  /** Le numéro mis en forme, ou null s'il n'a pas la forme du pays. */
  numero: (saisi: string) => string | null;
  societe: (numero: string) => Promise<Societe | null>;
  profil: (numero: string) => Promise<Societe | null>;
  parNom: (nom: string, maximum: number) => Promise<{ siren: string; nom: string; ville?: string; codePostal?: string; active: boolean }[]>;
  parActivite: (c: { code: string; lieu?: string; maximum?: number; creeeAvant?: number }) => Promise<{ societes: Societe[]; total: number } | null>;
  compter: (code: string) => Promise<number | undefined>;
  /** Le groupe qui a racheté cette société, si le pays publie les prises de contrôle. */
  rachat?: (s: { siren: string; nom: string; anneeCreation?: number }) => Promise<Rachat | undefined>;
};

const registreUK: Registre = {
  nom: SOURCE_UK,
  actif: registreUKActif,
  numero: numeroUK,
  societe: chercherSocieteUK,
  profil: profilUK,
  parNom: chercherParNomUK,
  parActivite: ({ code, ...reste }) => chercherParActiviteUK({ sic: code, ...reste }),
  compter: compterActiviteUK,
  rachat: rachatUK,
};

const REGISTRES: Readonly<Record<CodePays, Registre>> = { GB: registreUK, FR: registreFR };

/** Le registre d'un pays ouvert. Rien si le pays est fermé ou si son registre n'est pas branché. */
export const registreDe = (pays: CodePays): Registre | undefined => (paysOuvert(pays) && Object.hasOwn(REGISTRES, pays) ? REGISTRES[pays] : undefined);

/** Une clé de société que Shlomo accepte aujourd'hui, déjà mise en forme : pays ouvert, numéro de la bonne forme. */
export function cleValide(cle: string): boolean {
  const { pays, numero } = lireCle(cle);
  return registreDe(pays)?.numero(numero) === numero;
}
