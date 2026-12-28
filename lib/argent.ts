import { PAYS_PAR_DEFAUT, reglesDe, type CodePays } from "./pays/regles";

/**
 * Tous les montants montrés par Shlomo passent par ici : la monnaie est celle du pays, la livre par défaut.
 * L'écriture reste anglaise (« €520,000 ») : c'est la langue du site.
 */
const SYMBOLES: Record<string, string> = { GBP: "£", EUR: "€", USD: "$", CAD: "CA$", AUD: "A$" };

export function symbole(pays: CodePays = PAYS_PAR_DEFAUT): string {
  const devise = reglesDe(pays)?.devise;
  // Un pays inconnu ne doit jamais s'afficher en livres.
  if (!devise) throw new Error(`Pays sans monnaie : ${pays}`);
  return SYMBOLES[devise] ?? `${devise} `;
}

/** « £520,000 ». */
export const montant = (n: number, pays?: CodePays) => `${symbole(pays)}${Math.round(n).toLocaleString("en-GB")}`;

/** « £1.2m », « £340k ». */
export const montantCourt = (n: number, pays?: CodePays) =>
  Math.abs(n) >= 1_000_000 ? `${symbole(pays)}${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m` : `${symbole(pays)}${Math.round(n / 1000)}k`;
