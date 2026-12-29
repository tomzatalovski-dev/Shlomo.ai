/**
 * Le texte du mandat, une seule source : la fenêtre de signature (/explore) et le mandat signé (/suivi/mandat) le montrent à l'identique.
 * Version d'essai, sans valeur juridique, tant que le texte n'est pas validé.
 */
/**
 * Décision d'Auriane du 29 déc. 2026 : le vendeur paie une fois, remboursé si aucun repreneur ne se dit intéressé dans le délai.
 * Le prix est affiché mais RIEN n'est encaissé : il faut d'abord une structure, l'enregistrement HMRC, un mandat à effet juridique et l'envoi réel ouvert.
 */
export const PRIX_VENDEUR = "£49";
export const JOURS_PROMESSE = 90;

export const ARTICLES_MANDAT: readonly (readonly [string, string])[] = [
  ["Purpose", "You appoint Shlomo to find buyers for your company."],
  ["Fee", `Nothing to pay today. ${PRIX_VENDEUR} once, only when Shlomo starts writing to your buyers, and only after you have confirmed it. No commission to Shlomo on the sale: the broker who completes it agrees their own fee with you, and pays Shlomo out of it.`],
  ["Our promise", `Within ${JOURS_PROMESSE} days of your payment, at least one company we approached for you says in writing that it wants to know more about your business. If not, we refund the ${PRIX_VENDEUR} without you having to ask. A refusal, an automatic reply or a reply from a broker does not count. Days when you pause the search, or have not yet approved the messages, are not counted. This is not a promise of a sale or of a price.`],
  ["Change of mind", "You can cancel within 14 days of your payment, for any reason, and get it all back."],
  ["Broker", "When your file is ready, Shlomo proposes an established UK business broker. Your file goes to them only if you approve them by name, and they agree their own terms with you before any work starts."],
  ["Term", "Twelve months from signature."],
  ["Introductions", "Every buyer Shlomo introduces is recorded with its date, so the broker knows where each buyer came from."],
  ["Confidentiality", "Buyers are approached without your name or town. You can strike off anyone before any contact."],
];

/** Texte signé du 9 au 29 déc. 2026 : rien à payer. Gardé pour montrer à chacun ce qu'il a signé. */
export const ARTICLES_MANDAT_SANS_FRAIS: readonly (readonly [string, string])[] = [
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
export const SANS_FRAIS_DEPUIS = "2026-12-09T18:30:00Z";

/** Mise en ligne du texte à 49 £. */
export const PRIX_DEPUIS = "2026-12-29T19:10:00Z";

/** Le texte que ce mandat-là a signé. Les dates sont comparées comme des instants : la base peut les rendre avec un autre fuseau. */
export const articlesDuMandat = (signeLe: string) => {
  const t = Date.parse(signeLe);
  return t >= Date.parse(PRIX_DEPUIS) ? ARTICLES_MANDAT : t >= Date.parse(SANS_FRAIS_DEPUIS) ? ARTICLES_MANDAT_SANS_FRAIS : ARTICLES_MANDAT_5_POURCENT;
};

/** Le contrôle du signataire au registre est en ligne depuis la PR 25 (7 décembre 2026, après-midi). */
export const CONTROLE_REGISTRE_DEPUIS = "2026-12-07T15:00:00Z";

export const numeroMandat = (n?: number) => (n ? String(n).padStart(4, "0") : null);
