/**
 * Le texte du mandat, une seule source : la fenêtre de signature (/explore) et le mandat signé (/suivi/mandat) le montrent à l'identique.
 * Version d'essai, sans valeur juridique, tant que le texte n'est pas validé.
 */
export const ARTICLES_MANDAT: readonly (readonly [string, string])[] = [
  ["Purpose", "You appoint Shlomo to find buyers for your company."],
  ["Fee", "Nothing to pay today, and no commission to Shlomo on the sale. Shlomo is paid by the broker who completes your sale, out of their own fee."],
  ["Broker", "When your file is ready, Shlomo proposes an established UK business broker. Your file goes to them only if you approve them by name, and they agree their own terms with you before any work starts."],
  ["Term", "Twelve months from signature."],
  ["Introductions", "Every buyer Shlomo introduces is recorded with its date, so the broker knows where each buyer came from."],
  ["Confidentiality", "Buyers are approached without your name or town. You can strike off anyone before any contact."],
];

/** Texte signé jusqu'au 9 déc. 2026 (mandats d'essai) : 5 % à la charge du vendeur. Gardé pour montrer à chacun ce qu'il a signé. */
export const ARTICLES_MANDAT_5_POURCENT: readonly (readonly [string, string])[] = [
  ["Purpose", "You appoint Shlomo to find buyers for your company."],
  ["Fee", "Nothing to pay today. 5% of the sale price, minimum £5,000, only if the sale completes with a buyer introduced by Shlomo."],
  ["Term", "Twelve months from signature."],
  ["Protection period", "The fee remains due for 24 months after each dated, recorded introduction."],
  ["Confidentiality", "Buyers are approached without your name or town. You can strike off anyone before any contact."],
];

/** Décision d'Auriane du 9 déc. 2026 : le vendeur ne paie rien à Shlomo. Mise en ligne de ce texte. */
export const SANS_FRAIS_DEPUIS = "2026-12-09T20:00:00Z";

/** Le texte que ce mandat-là a signé. */
export const articlesDuMandat = (signeLe: string) => (signeLe >= SANS_FRAIS_DEPUIS ? ARTICLES_MANDAT : ARTICLES_MANDAT_5_POURCENT);

/** Le contrôle du signataire au registre est en ligne depuis la PR 25 (7 décembre 2026, après-midi). */
export const CONTROLE_REGISTRE_DEPUIS = "2026-12-07T15:00:00Z";

export const numeroMandat = (n?: number) => (n ? String(n).padStart(4, "0") : null);
