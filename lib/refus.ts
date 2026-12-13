/**
 * Méthode Shlomo, brique 2 : chaque « non » nous apprend.
 * Un refus a une raison. Shlomo la note, s'en sert pour la recherche suivante, et quand c'est « pas maintenant »,
 * revient vers le repreneur à la date qu'il a donnée (six mois à défaut). Un silence est recontacté une fois, 90 jours après.
 * Le recontact ne part jamais seul : le repreneur revient dans la liste « à préparer », et une personne relit le message.
 */
export type RaisonRefus = "pas_maintenant" | "trop_loin" | "taille" | "pas_notre_metier" | "prix" | "autre_envie" | "autre";

export const RAISONS_REFUS: Record<RaisonRefus, string> = {
  pas_maintenant: "pas le bon moment",
  trop_loin: "trop loin",
  taille: "trop petite ou trop grande",
  pas_notre_metier: "pas notre métier",
  prix: "le prix",
  autre_envie: "cherche autre chose",
  autre: "autre raison",
};

/** Ce que l'IA doit ajouter quand elle classe une réponse en « refus ». */
export const CONSIGNE_REFUS = `When the label is "refus", also give:
- "raison": exactly one of "pas_maintenant" (timing: not now, maybe later, busy, come back next year), "trop_loin" (location, too far, not our area), "taille" (too small or too big for them), "pas_notre_metier" (not their trade, not what they do), "prix" (price, valuation, cannot afford), "autre_envie" (not this one, but they say what they would buy), "autre" (anything else, or no reason given);
- "retour": the date they suggest to come back, as YYYY-MM-DD, only if they give one or a period ("next spring", "in six months"), otherwise an empty string;
- "envie": when the raison is "autre_envie", what they say they would buy, in French, in 20 words at most, otherwise an empty string.`;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export type Refus = { raison: RaisonRefus; retour: string | null; envie: string | null };

/** Lit la raison et la date de retour d'un refus classé par l'IA. Sans raison lisible : « autre », jamais une raison inventée. */
export function lireRefus(lu: { raison?: unknown; retour?: unknown; envie?: unknown } | null | undefined, maintenant = new Date()): Refus {
  const raison = (Object.keys(RAISONS_REFUS) as RaisonRefus[]).find((r) => r === lu?.raison) ?? "autre";
  let retour = typeof lu?.retour === "string" && DATE.test(lu.retour) ? lu.retour : null;
  // Une date passée, ou à plus de deux ans, n'est pas une date de retour.
  if (retour) {
    const t = new Date(`${retour}T00:00:00Z`).getTime();
    if (!Number.isFinite(t) || t <= maintenant.getTime() || t > maintenant.getTime() + 2 * 365 * 86_400_000) retour = null;
  }
  if (!retour && raison === "pas_maintenant") retour = dansMois(maintenant, 6);
  const envie = raison === "autre_envie" && typeof lu?.envie === "string" && lu.envie.trim() ? lu.envie.replace(/[<>]/g, "").trim().slice(0, 200) : null;
  return { raison, retour, envie };
}

export function dansMois(maintenant: Date, mois: number): string {
  const d = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() + mois, Math.min(maintenant.getUTCDate(), 28)));
  return d.toISOString().slice(0, 10);
}

/**
 * Ce que les refus d'un dossier changent à la recherche suivante. Deux refus pour la même raison suffisent :
 * - « pas notre métier » : on ne cherche plus dans les métiers voisins ;
 * - « trop loin » : on garde d'abord ceux de la zone et de la région.
 */
export function ajusterRecherche(raisons: (string | null | undefined)[]): { sansVoisins: boolean; procheDAbord: boolean } {
  const n = (r: RaisonRefus) => raisons.filter((x) => x === r).length;
  return { sansVoisins: n("pas_notre_metier") >= 2, procheDAbord: n("trop_loin") >= 2 };
}

/** Pour le message de recontact : le fait, dit simplement (« Shlomo wrote to the reader in March 2026; they did not reply »). */
export function contexteDeRetour(p: { raison_refus?: string | null; deja_contacte_le?: string | null }): string | null {
  if (!p.deja_contacte_le) return null;
  const t = new Date(p.deja_contacte_le);
  if (!Number.isFinite(t.getTime())) return null;
  const quand = t.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const suite = p.raison_refus === "pas_maintenant" ? "they replied that the timing was not right then" : p.raison_refus ? "they replied that it was not for them then" : "they did not reply";
  return `Shlomo wrote to the reader about this business in ${quand}; ${suite}.`;
}
