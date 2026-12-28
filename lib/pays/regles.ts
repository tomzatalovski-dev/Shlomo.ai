/**
 * Les pays de Shlomo : ce qui change d'un pays à l'autre, écrit à un seul endroit.
 * Ce fichier ne contient que des données : il peut être lu par le navigateur comme par le serveur. Les registres sont dans lib/pays/registres.ts.
 *
 * Aujourd'hui seul le Royaume-Uni est ouvert. Pour ouvrir un pays :
 *  1. ses règles ici (monnaie, email à froid) ;
 *  2. son registre dans lib/pays/registres.ts ;
 *  3. en base, accepter ses numéros : lire_a_completer (20261207_coordonnees_au_tour_du_matin.sql) et la mémoire (20261209_memoire.sql) n'admettent que la forme britannique ;
 *  4. la saisie (lib/saisie.ts), les zones de recherche (lib/uk/lieux.ts), les textes, le mandat et la conclusion de la vente dans ce pays ;
 *  5. son code dans la variable PAYS_OUVERTS (« GB,FR »).
 */
export type CodePays = string;

/**
 * Peut-on écrire par email à une société qui n'a rien demandé ?
 * `permis` : oui, avec identité et désinscription. `accord` : il faut son accord d'abord. `a_verifier` : pas étudié, donc pas d'envoi.
 * Étude du 9 décembre 2026 (doc « Shlomo à l'international »).
 */
export type CourrielFroid = "permis" | "accord" | "a_verifier";
export type ReglesPays = { nom: string; devise: string; courrielFroid: CourrielFroid };

export const PAYS_PAR_DEFAUT = "GB";

export const PAYS: Readonly<Record<CodePays, ReglesPays>> = {
  GB: { nom: "United Kingdom", devise: "GBP", courrielFroid: "permis" },
  FR: { nom: "France", devise: "EUR", courrielFroid: "permis" },
  IE: { nom: "Ireland", devise: "EUR", courrielFroid: "permis" },
  US: { nom: "United States", devise: "USD", courrielFroid: "permis" },
  // Permis seulement vers une adresse impersonnelle (info@) : on ne sait pas encore les distinguer, donc on n'envoie pas.
  BE: { nom: "Belgium", devise: "EUR", courrielFroid: "accord" },
  DE: { nom: "Germany", devise: "EUR", courrielFroid: "accord" },
  NL: { nom: "Netherlands", devise: "EUR", courrielFroid: "accord" },
  ES: { nom: "Spain", devise: "EUR", courrielFroid: "accord" },
  DK: { nom: "Denmark", devise: "DKK", courrielFroid: "accord" },
  // Permis seulement si l'adresse est publiée et le message lié au métier : à vérifier au cas par cas.
  CA: { nom: "Canada", devise: "CAD", courrielFroid: "a_verifier" },
  AU: { nom: "Australia", devise: "AUD", courrielFroid: "a_verifier" },
  IT: { nom: "Italy", devise: "EUR", courrielFroid: "a_verifier" },
};

/** Le nom anglais d'un pays, même s'il n'est pas dans la table (« JP » : Japan). */
export const direPays = (code: CodePays) => (Object.hasOwn(PAYS, code) ? PAYS[code].nom : new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code);

export const reglesDe = (pays: CodePays): ReglesPays | undefined => (Object.hasOwn(PAYS, pays) ? PAYS[pays] : undefined);

/**
 * La clé d'une société dans tout le produit (le champ `siren`). Une société britannique garde son numéro nu (« 05098701 »),
 * comme dans tous les dossiers déjà en base ; ailleurs, le numéro est précédé du pays (« FR:552032534 »), pour que deux pays ne se confondent jamais.
 */
export function lireCle(cle: string): { pays: CodePays; numero: string } {
  const m = cle.trim().match(/^([A-Z]{2}):(.+)$/);
  return m ? { pays: m[1], numero: m[2] } : { pays: PAYS_PAR_DEFAUT, numero: cle };
}
export const cleDe = (pays: CodePays, numero: string) => (pays === PAYS_PAR_DEFAUT ? numero : `${pays}:${numero}`);
export const paysDeCle = (cle: string): CodePays => lireCle(cle).pays;

/** Les pays où l'on accepte des vendeurs. Le Royaume-Uni l'est toujours ; un code inconnu est ignoré. */
export function paysOuverts(reglage = process.env.PAYS_OUVERTS): CodePays[] {
  const voulus = (reglage ?? "").split(",").map((x) => x.trim().toUpperCase()).filter((x) => reglesDe(x));
  return [...new Set([PAYS_PAR_DEFAUT, ...voulus])];
}
export const paysOuvert = (pays: CodePays) => paysOuverts().includes(pays);

/** Garder aussi les acheteurs étrangers sans société britannique (lib/acquereurs.ts). Éteint par défaut : ils sont montrés au vendeur, mais aucun message ne leur est encore écrit. */
export const repreneursDuMonde = () => process.env.REPRENEURS_MONDE === "oui";
