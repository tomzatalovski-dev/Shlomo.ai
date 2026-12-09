import type { Presentation } from "./base";
import { vivante } from "./plancher";
import { RAISONS_REFUS, type RaisonRefus } from "./refus";

/**
 * Méthode Shlomo, brique 3 : le journal de chasse.
 * Le vendeur ne doit jamais se demander si Shlomo travaille. Chaque semaine, ce que Shlomo a fait pour lui, compté à partir
 * de ce que la base garde (présentations, fil d'actualité) : rien n'est estimé, chaque nombre se recompte.
 */
export type Chasse = {
  depuis: string;
  examinees: number;
  ajoutes: number;
  messages: number;
  relances: number;
  reponses: number;
  interesses: number;
  vivantes: number;
  /** Où Shlomo cherche en ce moment, d'après les derniers repreneurs ajoutés. */
  cercle: string | null;
  /** Ce que les « non » ont appris, raison par raison (depuis le début du mandat). */
  appris: { raison: string; nombre: number }[];
  /** Repreneurs que Shlomo recontactera, avec la date. */
  retours: { nom: string; le: string }[];
};

type Fil = { texte: string; cree_le: string }[];
const SEMAINE = 7 * 86_400_000;

const RAISONS_EN: Record<RaisonRefus, string> = {
  pas_maintenant: "Not the right time yet",
  trop_loin: "Too far away",
  taille: "Not the right size for them",
  pas_notre_metier: "Not their trade",
  prix: "The price",
  autre_envie: "Looking for something else",
  autre: "Another reason",
};

const CERCLE: [RegExp, string][] = [
  [/^Related trade/i, "businesses in trades next to yours"],
  [/your area/i, "businesses in your trade, in your area"],
  [/your region/i, "businesses in your trade, in your region"],
  [/elsewhere in the UK/i, "businesses in your trade, across the UK"],
];

export function journalDeChasse(s: { presentations: Presentation[]; evenements: Fil; fiche?: { examinees?: number | null } | null; mandat?: { signe_le?: string } | null }, maintenant = new Date()): Chasse {
  const depuis = new Date(maintenant.getTime() - SEMAINE);
  const recent = (iso?: string | null) => Boolean(iso) && new Date(iso!).getTime() >= depuis.getTime() && new Date(iso!).getTime() <= maintenant.getTime();
  const fil = s.evenements.filter((e) => recent(e.cree_le));
  const compte = (motif: RegExp) => fil.filter((e) => motif.test(e.texte)).length;
  // Les sociétés examinées : celles de la recherche continue, plus celles de la recherche du mandat s'il a été signé cette semaine.
  let examinees = fil.reduce((t, e) => t + Number(e.texte.match(/(\d+) sociétés examinées/)?.[1] ?? 0), 0);
  if (recent(s.mandat?.signe_le) && s.fiche?.examinees) examinees += s.fiche.examinees;
  const ajoutes = s.presentations.filter((p) => recent(p.presente_le));
  const dernier = [...ajoutes].sort((a, b) => b.presente_le.localeCompare(a.presente_le))[0];
  const cercle = dernier?.profil ? CERCLE.find(([m]) => m.test(dernier.profil!))?.[1] ?? null : null;
  const parRaison = new Map<string, number>();
  for (const p of s.presentations) if (p.raison_refus && p.raison_refus in RAISONS_REFUS) parRaison.set(p.raison_refus, (parRaison.get(p.raison_refus) ?? 0) + 1);
  return {
    depuis: depuis.toISOString(),
    examinees,
    ajoutes: ajoutes.length,
    messages: compte(/^Message envoyé à /),
    relances: compte(/^Relance envoyée à /),
    reponses: compte(/ a répondu/),
    interesses: compte(/(se dit intéressé|a répondu et se dit intéressé)$/),
    vivantes: s.presentations.filter((p) => vivante({ siren: p.siren, statut: p.statut, canal: p.canal, exclu: p.exclu })).length,
    cercle,
    appris: [...parRaison].sort((a, b) => b[1] - a[1]).map(([r, n]) => ({ raison: RAISONS_EN[r as RaisonRefus], nombre: n })),
    retours: s.presentations
      .filter((p) => p.retour_le && !p.exclu && p.statut === "sans_suite")
      .sort((a, b) => a.retour_le!.localeCompare(b.retour_le!))
      .map((p) => ({ nom: p.nom, le: p.retour_le! })),
  };
}

const jour = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n === 1 ? un : plusieurs}`;

/** Les lignes de la semaine, dans l'ordre où le vendeur les lit. Rien de nul n'est dit, sauf les pistes en cours, toujours. */
export function lignesDeChasse(c: Chasse): string[] {
  return [
    c.examinees ? `${pluriel(c.examinees, "company", "companies")} examined at Companies House and on the web` : "",
    c.ajoutes ? `${pluriel(c.ajoutes, "new buyer")} added to your list` : "",
    c.messages ? `${pluriel(c.messages, "first message")} sent` : "",
    c.relances ? `${pluriel(c.relances, "follow-up")} sent` : "",
    c.reponses ? `${pluriel(c.reponses, "reply", "replies")} received${c.interesses ? `, ${c.interesses} interested` : ""}` : "",
    `${pluriel(c.vivantes, "buyer")} in play today`,
  ].filter(Boolean);
}

/** Le courriel du lundi au vendeur. Null s'il n'y a rien eu cette semaine : on n'écrit pas pour ne rien dire. */
export function courrielDeChasse(nom: string, c: Chasse, lien: string): { sujet: string; texte: string } | null {
  if (!c.examinees && !c.ajoutes && !c.messages && !c.relances && !c.reponses && c.retours.length === 0) return null;
  const blocs = [
    `Here is what Shlomo did for the sale of ${nom} over the last seven days.`,
    lignesDeChasse(c).map((l) => `- ${l}`).join("\n"),
    c.cercle ? `Where we are searching now: ${c.cercle}.` : "",
    c.appris.length ? `What the buyers who said no have taught us:\n${c.appris.map((a) => `- ${a.raison}: ${a.nombre}`).join("\n")}\nShlomo adjusts the search to this.` : "",
    c.retours.length ? `Buyers we will go back to:\n${c.retours.slice(0, 5).map((r) => `- ${r.nom}, on ${jour(r.le)}`).join("\n")}` : "",
    `Your dashboard, with every buyer and every step: ${lien}`,
    "The Shlomo team",
  ].filter(Boolean);
  return { sujet: `Your week with Shlomo: ${pluriel(c.vivantes, "buyer")} in play`, texte: blocs.join("\n\n") };
}

export const dateDeRetour = jour;
