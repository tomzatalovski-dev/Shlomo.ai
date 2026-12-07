/**
 * Le texte du mandat, une seule source : la fenêtre de signature (/explore) et le mandat signé (/suivi/mandat) le montrent à l'identique.
 * Version d'essai, sans valeur juridique, tant que le texte n'est pas validé.
 */
export const ARTICLES_MANDAT: readonly (readonly [string, string])[] = [
  ["Purpose", "You appoint Shlomo to find buyers for your company."],
  ["Fee", "Nothing to pay today. 5% of the sale price, minimum £5,000, only if the sale completes with a buyer introduced by Shlomo."],
  ["Term", "Twelve months from signature."],
  ["Protection period", "The fee remains due for 24 months after each dated, recorded introduction."],
  ["Confidentiality", "Buyers are approached without your name or town. You can strike off anyone before any contact."],
];

/** Le contrôle du signataire au registre est en ligne depuis la PR 25 (7 décembre 2026, après-midi). */
export const CONTROLE_REGISTRE_DEPUIS = "2026-12-07T15:00:00Z";

export const numeroMandat = (n?: number) => (n ? String(n).padStart(4, "0") : null);
