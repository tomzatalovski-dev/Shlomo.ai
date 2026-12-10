import type { ExerciceFinancier, Societe } from "./types";
import { estimer } from "./estimation";

/**
 * Dossier courtier (modèle apporteur d'affaires, 9 déc. 2026) : ce qu'un courtier britannique doit recevoir pour décider en dix minutes
 * s'il prend le client, puis pour travailler. Trois parties : la preuve que le client vient de Shlomo, la fiche d'une page, les pièces du vendeur.
 * Ce module ne parle à aucune base : il valide les réponses du dirigeant et assemble le dossier, pour être testé seul.
 */

export const RAISONS = { retraite: "Retirement", sante: "Health or family", projet: "A new project", associes: "Partners going separate ways", autre: "Other" } as const;
export const CALENDRIERS = { "6m": "Within 6 months", "12m": "6 to 12 months", "24m": "1 to 2 years", libre: "No fixed date" } as const;
export const OBJETS = { parts: "The shares of the company", fonds: "The business and its assets only", ouvert: "Open to either" } as const;
export const LOCAUX = { loue: "Rented", possede: "Owned by the company", proprietaire: "Owned by me personally", aucun: "No premises" } as const;
export const SANS_LUI = { oui: "Yes", partiel: "Partly", non: "Not yet" } as const;

/** Les pièces que les courtiers anglais demandent au vendeur (doc du 9 déc. 2026, pièces 12 à 19). */
export const PIECES = {
  comptes: "Full accounts for the last three years, profit and loss included",
  situation: "Management accounts for the current year",
  salaries: "Staff list: role, years of service, pay",
  bail: "Lease of the premises, or title deeds",
  contrats: "Main customer and supplier contracts, leasing and hire agreements",
  assurances: "Insurance policies and business rates",
  clients: "Turnover by customer and by product",
  identite: "Your passport or driving licence, for the broker's anti-money-laundering check: shown to the broker directly, never uploaded",
} as const;

export type Annee = { annee: number; chiffreAffaires?: number; benefice?: number; retraitements?: number; detailRetraitements?: string };

export type Preparation = {
  raison?: keyof typeof RAISONS;
  raisonDetail?: string;
  calendrier?: keyof typeof CALENDRIERS;
  objet?: keyof typeof OBJETS;
  annees: Annee[];
  salaries?: number;
  joursDirigeant?: number;
  sansLui?: keyof typeof SANS_LUI;
  plusGrosClient?: number;
  locaux?: keyof typeof LOCAUX;
  finBail?: number;
  pointsForts?: string;
  risques?: string;
  pieces: (keyof typeof PIECES)[];
  /** Questions déjà vues par le dirigeant dans la conversation, répondues ou passées : on ne les repose pas. */
  vues?: string[];
};

export type AutorisationCourtier = { id: number; courtier: string; propose_le: string; signataire?: string | null; autorise_le?: string | null; refuse_le?: string | null };
export type PreparationLue = { reponses: Preparation | null; mis_a_jour_le?: string | null; autorisations: AutorisationCourtier[] };

const texte = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const nombre = (v: unknown, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/[^\d.-]/g, "")) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : undefined;
};
const choix = <T extends Record<string, string>>(v: unknown, liste: T) => (typeof v === "string" && v in liste ? (v as keyof T) : undefined);

/** Garde des réponses du dirigeant ce qui est valide, sans jamais rien inventer. */
export function nettoyerPreparation(brut: unknown): Preparation {
  const b = (brut && typeof brut === "object" ? brut : {}) as Record<string, unknown>;
  const annees = (Array.isArray(b.annees) ? b.annees : [])
    .map((a) => (a && typeof a === "object" ? (a as Record<string, unknown>) : {}))
    .map((a): Annee | null => {
      const annee = nombre(a.annee, 2000, 2100);
      if (!annee) return null;
      return {
        annee,
        chiffreAffaires: nombre(a.chiffreAffaires, 0, 1e10),
        benefice: nombre(a.benefice, -1e10, 1e10),
        retraitements: nombre(a.retraitements, -1e10, 1e10),
        detailRetraitements: texte(a.detailRetraitements, 300),
      };
    })
    .filter((a): a is Annee => a !== null && (a.chiffreAffaires !== undefined || a.benefice !== undefined))
    .filter((a, i, t) => t.findIndex((x) => x.annee === a.annee) === i)
    .sort((x, y) => y.annee - x.annee)
    .slice(0, 3);
  return {
    raison: choix(b.raison, RAISONS),
    raisonDetail: texte(b.raisonDetail, 500),
    calendrier: choix(b.calendrier, CALENDRIERS),
    objet: choix(b.objet, OBJETS),
    annees,
    salaries: nombre(b.salaries, 0, 100000),
    joursDirigeant: nombre(b.joursDirigeant, 0, 7),
    sansLui: choix(b.sansLui, SANS_LUI),
    plusGrosClient: nombre(b.plusGrosClient, 0, 100),
    locaux: choix(b.locaux, LOCAUX),
    finBail: nombre(b.finBail, 2000, 2200),
    pointsForts: texte(b.pointsForts, 1500),
    risques: texte(b.risques, 1500),
    pieces: (Array.isArray(b.pieces) ? b.pieces : []).filter((p): p is keyof typeof PIECES => typeof p === "string" && p in PIECES).filter((p, i, t) => t.indexOf(p) === i),
    vues: (Array.isArray(b.vues) ? b.vues : []).filter((v): v is string => typeof v === "string" && /^[a-zA-Z0-9_]{1,30}$/.test(v)).slice(0, 60),
  };
}

/** Bénéfice retraité : le bénéfice déclaré plus ce qui ne resterait pas chez un repreneur (salaire en trop du dirigeant, dépense exceptionnelle). */
export const beneficeRetraite = (a: Annee) => (a.benefice === undefined ? undefined : a.benefice + (a.retraitements ?? 0));

export type Manque = { cle: string; texte: string };

/** Ce qui manque encore pour que le dossier soit remis à un courtier. Une liste vide veut dire : prêt. */
export function manques(e: { preparation: Preparation | null; fourchette?: { bas: number; haut: number } | null; documents: number; autorisations: AutorisationCourtier[]; validationEquipe?: string }): Manque[] {
  const p = e.preparation;
  const m: Manque[] = [];
  if (!p?.raison || !p.calendrier || !p.objet) m.push({ cle: "questions", texte: "Reason for selling, timing and what is for sale" });
  if (!p || p.annees.filter((a) => a.benefice !== undefined && a.chiffreAffaires !== undefined).length < 3) m.push({ cle: "chiffres", texte: "Turnover and profit for the last three years" });
  if (!e.fourchette) m.push({ cle: "prix", texte: "The seller's price range" });
  if (!p || p.salaries === undefined || !p.locaux || p.sansLui === undefined) m.push({ cle: "societe", texte: "Staff, premises and how much the business depends on the owner" });
  const pieces = p?.pieces ?? [];
  if (e.documents === 0 || pieces.length < Object.keys(PIECES).length) m.push({ cle: "pieces", texte: `Documents: ${Object.keys(PIECES).length - pieces.length} of ${Object.keys(PIECES).length} still to provide` });
  if (!e.autorisations.some((a) => a.autorise_le)) m.push({ cle: "autorisation", texte: "The owner's written approval of the broker, by name" });
  if (e.validationEquipe !== undefined && e.validationEquipe !== "validee") m.push({ cle: "equipe", texte: "Shlomo team check of the signatory" });
  return m;
}

/** La société en une phrase, à partir du registre et des réponses. Aucun nom de client, aucune donnée inventée. */
export function enUnePhrase(s: Pick<Societe, "nom" | "anneeCreation" | "ville" | "region"> & { activite?: string | null }, p: Preparation | null, maintenant = new Date()): string {
  const morceaux = [s.activite ? s.activite.charAt(0).toLowerCase() + s.activite.slice(1) : "business"];
  const lieu = s.ville ?? s.region;
  if (lieu) morceaux.push(`based in ${lieu}`);
  if (s.anneeCreation) morceaux.push(`trading since ${s.anneeCreation} (${maintenant.getUTCFullYear() - s.anneeCreation} years)`);
  if (p?.salaries !== undefined) morceaux.push(`${p.salaries} staff`);
  return `${s.nom}: ${morceaux.join(", ")}.`;
}

/** Les chiffres à montrer, années les plus récentes d'abord : ceux du dirigeant d'abord, ceux du registre à défaut. */
export function chiffres(p: Preparation | null, registre: ExerciceFinancier[]): { annee: number; chiffreAffaires?: number; benefice?: number; retraite?: number; source: "seller" | "filed" }[] {
  const lignes = new Map<number, { annee: number; chiffreAffaires?: number; benefice?: number; retraite?: number; source: "seller" | "filed" }>();
  for (const f of registre) if (f.chiffreAffaires !== undefined || f.resultat !== undefined) lignes.set(f.annee, { annee: f.annee, chiffreAffaires: f.chiffreAffaires, benefice: f.resultat, source: "filed" });
  for (const a of p?.annees ?? []) lignes.set(a.annee, { annee: a.annee, chiffreAffaires: a.chiffreAffaires, benefice: a.benefice, retraite: beneficeRetraite(a), source: "seller" });
  return [...lignes.values()].sort((x, y) => y.annee - x.annee).slice(0, 3);
}

/** Repère de valeur de Shlomo : la même méthode que sur /explore, appliquée au bénéfice retraité quand le dirigeant l'a donné. */
export function repereValeur(p: Preparation | null, registre: ExerciceFinancier[]): { bas: number; haut: number; base: "adjusted" | "filed" } | null {
  const retraites: ExerciceFinancier[] = (p?.annees ?? [])
    .map((a) => ({ annee: a.annee, chiffreAffaires: a.chiffreAffaires, resultat: beneficeRetraite(a) }))
    .filter((a) => a.resultat !== undefined)
    .sort((x, y) => x.annee - y.annee);
  if (retraites.length) {
    const e = estimer(retraites);
    if (e.possible) return { bas: e.bas, haut: e.haut, base: "adjusted" };
  }
  const e = estimer(registre);
  return e.possible ? { bas: e.bas, haut: e.haut, base: "filed" } : null;
}

/** Réponses à plat, telles que la conversation les manie : une clé par question. */
export type ReponsesPlates = Record<string, string | number | string[] | undefined>;

/** Du dossier enregistré vers la conversation. Les retraitements, demandés une fois, valent pour chaque année. */
export function versConversation(p: Preparation | null, annees: number[]): ReponsesPlates {
  const r: ReponsesPlates = {
    raison: p?.raison, raisonDetail: p?.raisonDetail, calendrier: p?.calendrier, objet: p?.objet, salaries: p?.salaries, joursDirigeant: p?.joursDirigeant,
    sansLui: p?.sansLui, plusGrosClient: p?.plusGrosClient, locaux: p?.locaux, finBail: p?.finBail, pointsForts: p?.pointsForts, risques: p?.risques,
    pieces: p?.pieces.length ? p.pieces : undefined,
  };
  for (const annee of annees) {
    const a = p?.annees.find((x) => x.annee === annee);
    r[`ca${annee}`] = a?.chiffreAffaires;
    r[`be${annee}`] = a?.benefice;
  }
  const avecRetraitement = p?.annees.find((a) => a.retraitements !== undefined);
  r.retraitements = avecRetraitement?.retraitements;
  r.detailRetraitements = avecRetraitement?.detailRetraitements;
  return r;
}

/** De la conversation vers le dossier enregistré, en passant par la même validation que tout le reste. */
export function depuisConversation(r: ReponsesPlates, annees: number[], vues: string[]): Preparation {
  return nettoyerPreparation({
    ...r,
    pieces: Array.isArray(r.pieces) ? r.pieces : [],
    annees: annees.map((annee) => ({ annee, chiffreAffaires: r[`ca${annee}`], benefice: r[`be${annee}`], retraitements: r.retraitements, detailRetraitements: r.detailRetraitements })),
    vues,
  });
}
