import type { AccordSigne, Offre } from "./base";
import type { Signal, Societe } from "./types";
import { environ } from "./uk/bilan";

/**
 * Fiche de qualification d'un repreneur, pour le courtier qui conclut (plan du 15 déc. 2026, point 3).
 * Le courtier ne veut pas une liste de noms : il veut savoir qui peut payer, comment, et quand.
 * Tout vient de ce que Shlomo a déjà : comptes déposés du repreneur, accord signé, offre déposée, signaux de la recherche.
 * Ce qui manque est dit, avec la question à poser, au lieu d'être deviné. En anglais : c'est le courtier qui lit.
 */

export type Etat = "ok" | "alerte" | "manque";
export type PointQualif = { cle: "nda" | "moyens" | "financement" | "calendrier" | "historique" | "prix"; etat: Etat; texte: string };
export type Qualification = { points: PointQualif[]; questions: string[]; resume: string };

export type Financement = "fonds_propres" | "banque" | "vendeur" | "investisseurs" | "mixte" | "inconnu";

const MOTS: [Exclude<Financement, "mixte" | "inconnu">, RegExp][] = [
  ["fonds_propres", /\b(cash|own funds?|own resources|reserves|retained|balance sheet|equity from the business|self[- ]funded|no (bank|debt|finance))\b/i],
  ["banque", /\b(bank|loan|debt|lend(er|ing)|facility|hsbc|barclays|lloyds|natwest|santander|asset finance|invoice finance)\b/i],
  ["vendeur", /\b(deferred|vendor (loan|finance)|earn[- ]?out|staged|instal?ments?|seller finance)\b/i],
  ["investisseurs", /\b(investors?|private equity|fund|backers?|shareholders? (will )?inject|equity partner|family office)\b/i],
];

/** Lit la ligne « financement » d'une offre telle que le repreneur l'a écrite. */
export function lireFinancement(texte?: string | null): Financement {
  if (!texte?.trim()) return "inconnu";
  const trouves = MOTS.filter(([, re]) => re.test(texte)).map(([f]) => f);
  if (trouves.length === 0) return "inconnu";
  return trouves.length === 1 ? trouves[0] : "mixte";
}

const FINANCEMENT_EN: Record<Financement, string> = {
  fonds_propres: "own funds",
  banque: "bank finance",
  vendeur: "deferred or vendor-financed payment",
  investisseurs: "outside investors",
  mixte: "a mix of sources",
  inconnu: "not stated",
};

/** L'offre qui compte : la plus récente qui n'a pas été refusée, sinon la plus récente. */
export function offreRetenue(offres?: Offre[] | null): Offre | undefined {
  const triees = [...(offres ?? [])].sort((a, b) => b.deposee_le.localeCompare(a.deposee_le));
  return triees.find((o) => o.reponse !== "refusee") ?? triees[0];
}

export type EntreeQualif = {
  accord?: AccordSigne | null;
  offres?: Offre[] | null;
  signaux?: Signal[] | null;
  /** La fiche du repreneur au registre, quand on a pu la lire. */
  societe?: Pick<Societe, "finances" | "rachetee" | "detenuePar" | "acquereurWeb"> | null;
  /** Fourchette de prix du vendeur. */
  fourchette?: { bas: number; haut: number } | null;
  /** Année de référence, pour écarter des comptes trop vieux (tests). */
  annee?: number;
};

export function qualifier(e: EntreeQualif): Qualification {
  const points: PointQualif[] = [];
  const questions: string[] = [];
  const offre = offreRetenue(e.offres);
  const annee = e.annee ?? new Date().getFullYear();

  // 1. Accord de confidentialité.
  if (e.accord) points.push({ cle: "nda", etat: "ok", texte: `NDA signed by ${e.accord.signataire}${e.accord.qualite ? ` (${e.accord.qualite})` : ""}.` });
  else points.push({ cle: "nda", etat: "manque", texte: "No NDA signed yet." });

  // 2. Moyens : les derniers comptes déposés, contre le prix visé (offre, sinon milieu de la fourchette).
  const vise = offre?.prix ?? (e.fourchette ? (e.fourchette.bas + e.fourchette.haut) / 2 : undefined);
  const dernier = e.societe?.finances?.at(-1);
  const frais = dernier && dernier.annee >= annee - 3 ? dernier : undefined;
  if (frais && (frais.tresorerie !== undefined || frais.actifNet !== undefined)) {
    const morceaux: string[] = [];
    if (frais.tresorerie !== undefined) morceaux.push(`cash ${environ(frais.tresorerie)}`);
    if (frais.actifNet !== undefined) morceaux.push(`net assets ${environ(frais.actifNet)}`);
    const base = `Filed accounts ${frais.annee}: ${morceaux.join(", ")}`;
    if (frais.actifNet !== undefined && frais.actifNet <= 0) {
      points.push({ cle: "moyens", etat: "alerte", texte: `${base}. Negative net assets: any price would need outside money.` });
      questions.push("Your filed accounts show negative net assets: who would fund the purchase, and can you show it?");
    } else if (vise !== undefined && frais.tresorerie !== undefined && frais.tresorerie >= vise) {
      points.push({ cle: "moyens", etat: "ok", texte: `${base}. Cash alone covers a price of ${environ(vise)}.` });
    } else if (vise !== undefined && frais.tresorerie !== undefined && frais.tresorerie >= vise * 0.3) {
      points.push({ cle: "moyens", etat: "ok", texte: `${base}. Cash covers at least 30% of ${environ(vise)}: a usual deposit, the rest bank or deferred.` });
    } else if (vise !== undefined) {
      points.push({ cle: "moyens", etat: "alerte", texte: `${base}. Below 30% of ${environ(vise)} in cash: the price depends on finance.` });
      questions.push("Most of the price would need finance: do you have a lender or backer in principle?");
    } else {
      points.push({ cle: "moyens", etat: "ok", texte: `${base}.` });
    }
  } else {
    points.push({ cle: "moyens", etat: "manque", texte: "No recent cash or net assets in the filed accounts (small-company accounts)." });
    questions.push("Could you share proof of funds once heads of terms are agreed?");
  }

  // 3. Financement, tel que le repreneur l'a écrit dans son offre.
  const financement = lireFinancement(offre?.financement);
  if (offre?.financement && financement !== "inconnu") {
    points.push({ cle: "financement", etat: "ok", texte: `Funding: ${FINANCEMENT_EN[financement]} (“${offre.financement.trim().slice(0, 140)}”).` });
  } else if (offre?.financement) {
    points.push({ cle: "financement", etat: "alerte", texte: `Funding, in the buyer's words: “${offre.financement.trim().slice(0, 140)}”. Source unclear.` });
    questions.push("Where would the money come from: own funds, a bank, investors, or part paid later?");
  } else {
    points.push({ cle: "financement", etat: "manque", texte: "Funding not stated." });
    questions.push("How would you fund the purchase: own funds, a bank, investors, or part paid later?");
  }

  // 4. Calendrier.
  if (offre?.calendrier?.trim()) points.push({ cle: "calendrier", etat: "ok", texte: `Timetable: “${offre.calendrier.trim().slice(0, 120)}”.` });
  else {
    points.push({ cle: "calendrier", etat: "manque", texte: "Completion date not stated." });
    questions.push("What completion date are you aiming for?");
  }

  // 5. Historique de rachats : signal de la recherche, acheteur actif trouvé sur le web.
  const rachats = (e.signaux ?? []).filter((s) => s.genre === "rachat");
  if (rachats.length > 0) points.push({ cle: "historique", etat: "ok", texte: `Has bought before: ${rachats[0].texte}${rachats.length > 1 ? ` (+${rachats.length - 1} more)` : ""}.` });
  else if (e.societe?.acquereurWeb) points.push({ cle: "historique", etat: "ok", texte: e.societe.acquereurWeb === "fonds" ? "A fund that takes majority stakes." : "A group known to buy in this trade." });
  else {
    points.push({ cle: "historique", etat: "manque", texte: "No past acquisition found." });
    questions.push("Have you bought a company before? If so, which and when?");
  }

  // 6. Prix offert contre la fourchette du vendeur.
  if (offre && e.fourchette) {
    const { bas, haut } = e.fourchette;
    const etat: Etat = offre.prix >= bas ? "ok" : "alerte";
    const ou = offre.prix > haut ? "above the owner's range" : offre.prix >= bas ? "within the owner's range" : `${Math.round((1 - offre.prix / bas) * 100)}% below the owner's range`;
    points.push({ cle: "prix", etat, texte: `Offer of £${Math.round(offre.prix).toLocaleString("en-GB")}, ${ou}${offre.reponse === "refusee" ? "; declined by the owner" : offre.reponse === "acceptee" ? "; accepted by the owner" : ""}.` });
  } else if (offre) {
    points.push({ cle: "prix", etat: "ok", texte: `Offer of £${Math.round(offre.prix).toLocaleString("en-GB")}.` });
  } else {
    points.push({ cle: "prix", etat: "manque", texte: "No written offer yet." });
  }

  const ok = points.filter((p) => p.etat === "ok").length;
  const alertes = points.filter((p) => p.etat === "alerte").length;
  const resume = alertes > 0 ? `${ok} of ${points.length} checked, ${alertes} to watch` : `${ok} of ${points.length} checked`;
  return { points, questions, resume };
}
