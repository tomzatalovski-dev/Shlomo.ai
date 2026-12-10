import type { Repreneur, Societe } from "./types";

/**
 * La mémoire de Shlomo : ce qu'il sait de chaque société croisée, d'un dossier à l'autre.
 * Elle sert à deux choses, et à rien d'autre :
 * 1. Ne pas écrire à l'aveugle. Un repreneur qui a dit « pas ce métier », « trop petit », « revenez en mars » ou « ne m'écrivez plus »
 *    n'est pas reproposé tant que sa réponse vaut. Un repreneur qui a dit oui sur un dossier remonte en tête du dossier suivant
 *    qui lui ressemble : un deal en amène un autre.
 * 2. Apprendre des issues. Quand assez de repreneurs ont été réellement contactés, on compte, raison par raison
 *    (concurrent direct, déjà acheteur, même zone…), lesquelles mènent le plus souvent à un « oui », et on ajuste la note.
 *    C'est du comptage, pas de la magie : sous SEUIL_APPRENTISSAGE issues réelles, rien ne bouge.
 * Rien ici n'écrit à personne. La mémoire ne fait que trier.
 */

export type Motif = "metier" | "taille_petit" | "taille_grand" | "taille" | "lieu" | "moment" | "prix" | "pas_acheteur" | "autre";
export const MOTIFS: Motif[] = ["metier", "taille_petit", "taille_grand", "lieu", "moment", "prix", "pas_acheteur", "autre"];

export const LIBELLE_MOTIF: Record<Motif, string> = {
  metier: "pas ce métier",
  taille_petit: "trop petit pour lui",
  taille_grand: "trop gros pour lui",
  taille: "pas la bonne taille",
  lieu: "trop loin",
  moment: "pas le moment",
  prix: "le prix",
  pas_acheteur: "n'achète pas de sociétés",
  autre: "autre raison",
};

/** Un passage dans un dossier, avec la raison de son refus quand il en a donné une (méthode Shlomo, brique 2 : lib/refus.ts). */
export type PassageMemoire = {
  dossier: string; statut: string; le: string; contacte: boolean; metiers: string[]; taille?: number | null; region?: string | null;
  raison?: string | null; retour_le?: string | null; envie?: string | null;
};

/** La raison d'un refus noté sur un dossier (lib/refus.ts), dite dans la langue de la mémoire. */
const DE_REFUS: Record<string, Motif> = { pas_notre_metier: "metier", trop_loin: "lieu", taille: "taille", pas_maintenant: "moment", prix: "prix", autre: "autre" };

/** Les refus notés sur les dossiers deviennent des leçons, comme une note du fondateur. */
export function leconsDesPassages(passages: PassageMemoire[]): Lecon[] {
  return passages
    .filter((p) => p.raison || p.retour_le || p.envie)
    .map((p) => ({ le: p.le, classement: "refus", motif: p.raison ? DE_REFUS[p.raison] ?? null : null, revenir_le: p.retour_le ?? null, cherche: p.envie ?? null, metiers: p.metiers, taille: p.taille, region: p.region }));
}
export type Lecon = { le: string; classement?: string | null; motif?: Motif | null; revenir_le?: string | null; cherche?: string | null; metiers: string[]; taille?: number | null; region?: string | null };
export type Envie = { le: string; metiers: string; zones?: string | null; taille?: string | null };
export type Memoire = { oppose: boolean; passages: PassageMemoire[]; lecons: Lecon[]; envies: Envie[] };

/** Le dossier pour lequel on cherche : ses activités, sa taille, sa région. */
export type Contexte = { codes: string[]; libelles: string[]; taille?: number; region?: string; dossier?: string };

/** Ce que la mémoire dit d'un candidat : l'écarter (et pourquoi), ou des points en plus ou en moins, avec la phrase qui va avec. */
export type Verdict = { ecarte?: string; points: number; raison?: string; reserve?: string };

/** Les étapes qui veulent dire « oui, ça m'intéresse ». */
export const POSITIFS = new Set(["interesse", "confidentialite_signee", "rendez_vous", "offre", "conclu"]);

const JOUR = 86_400_000;
const ilYa = (iso: string, maintenant: Date) => (maintenant.getTime() - new Date(iso).getTime()) / JOUR;
const croise = (a: string[], b: string[]) => a.some((x) => b.includes(x));
const annee = (iso: string) => new Date(iso).getUTCFullYear();
const moisAnnee = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** Les mots qui portent le sens d'un libellé d'activité : cinq lettres et plus, réduits à leurs cinq premières (« plastics » et « plastic »). */
function racines(texte: string): Set<string> {
  const vides = new Set(["other", "manuf", "activ", "servi", "busin", "compa", "speci", "gener", "relat", "small", "large", "produ", "suppl", "under", "aroun", "looki", "would", "about"]);
  return new Set((texte.toLowerCase().match(/\p{L}{5,}/gu) ?? []).map((m) => m.slice(0, 5)).filter((m) => !vides.has(m)));
}

/** Vrai si ce qu'il a dit chercher parle des activités de ce dossier : un code d'activité, ou un mot du libellé. */
export function chercheCeMetier(cherche: string, contexte: Pick<Contexte, "codes" | "libelles">): boolean {
  if (contexte.codes.some((c) => cherche.includes(c))) return true;
  const voulu = racines(cherche);
  return contexte.libelles.some((l) => [...racines(l)].some((r) => voulu.has(r)));
}

/** Ce que la mémoire dit d'un candidat pour ce dossier. */
export function juger(m: Memoire | undefined, contexte: Contexte, maintenant = new Date()): Verdict {
  if (!m) return { points: 0 };
  if (m.oppose) return { ecarte: "a demandé à ne plus être contacté", points: 0 };

  const lecons = [...m.lecons, ...leconsDesPassages(m.passages.filter((p) => p.dossier !== contexte.dossier))].filter((l) => ilYa(l.le, maintenant) <= 730).sort((a, b) => b.le.localeCompare(a.le));
  // « Revenez plus tard » : pas avant la date qu'il a donnée.
  const retour = lecons.find((l) => l.revenir_le);
  if (retour && new Date(retour.revenir_le!).getTime() > maintenant.getTime()) return { ecarte: `a demandé qu'on revienne après le ${retour.revenir_le}`, points: 0 };

  for (const l of lecons) {
    if (l.classement === "stop") return { ecarte: "a demandé à ne plus être contacté", points: 0 };
    switch (l.motif) {
      case "pas_acheteur":
        if (ilYa(l.le, maintenant) <= 365) return { ecarte: "a dit ne pas racheter de sociétés", points: 0 };
        break;
      case "metier":
        if (croise(l.metiers, contexte.codes)) return { ecarte: "a dit non à ce métier", points: 0 };
        break;
      case "taille_petit":
        if (l.taille && contexte.taille && contexte.taille <= l.taille * 1.2) return { ecarte: "trouvait une société de cette taille trop petite", points: 0 };
        break;
      case "taille_grand":
        if (l.taille && contexte.taille && contexte.taille >= l.taille * 0.8) return { ecarte: "trouvait une société de cette taille trop grosse", points: 0 };
        break;
      case "taille":
        if (l.taille && contexte.taille && contexte.taille >= l.taille * 0.8 && contexte.taille <= l.taille * 1.25) return { ecarte: "trouvait une société de cette taille mal ajustée", points: 0 };
        break;
      case "lieu":
        if (l.region && contexte.region && l.region === contexte.region) return { ecarte: "trouvait cette région trop loin", points: 0 };
        break;
      case "moment":
        if (!l.revenir_le && ilYa(l.le, maintenant) <= 180) return { ecarte: "a dit que ce n'était pas le moment, il y a moins de six mois", points: 0 };
        break;
    }
  }

  // La date qu'il avait donnée est passée : c'est le moment de revenir vers lui.
  if (retour && ilYa(retour.revenir_le!, maintenant) <= 180) return { points: 6, raison: `Asked Shlomo to get back in touch around ${moisAnnee(retour.revenir_le!)}` };

  const ailleurs = m.passages.filter((p) => p.dossier !== contexte.dossier);
  const conclu = ailleurs.find((p) => p.statut === "conclu");
  if (conclu) return { points: 12, raison: `Has already bought a business through Shlomo (${annee(conclu.le)})` };
  const oui = ailleurs.filter((p) => POSITIFS.has(p.statut) && ilYa(p.le, maintenant) <= 730).sort((a, b) => b.le.localeCompare(a.le));
  const ouiIci = oui.find((p) => croise(p.metiers, contexte.codes));
  if (ouiIci) return { points: 12, raison: `Already in touch with Shlomo: interested in a business like yours (${moisAnnee(ouiIci.le)})` };

  const envie = [...m.envies.map((e) => ({ le: e.le, texte: e.metiers })), ...lecons.filter((l) => l.cherche).map((l) => ({ le: l.le, texte: l.cherche! }))]
    .filter((e) => ilYa(e.le, maintenant) <= 730)
    .find((e) => chercheCeMetier(e.texte, contexte));
  if (envie) return { points: 10, raison: `Told Shlomo it wants to buy in your trade (${moisAnnee(envie.le)})` };
  if (oui[0]) return { points: 4, raison: `Already in touch with Shlomo about another business (${moisAnnee(oui[0].le)})` };

  // Contacté pour un dossier du même métier, sans suite, dans l'année : on ne l'écarte pas, mais il descend.
  const silence = ailleurs.find((p) => p.contacte && p.statut === "sans_suite" && !p.raison && croise(p.metiers, contexte.codes) && ilYa(p.le, maintenant) <= 365);
  if (silence) return { points: -6, reserve: `Did not follow up on a similar business in ${annee(silence.le)}` };
  return { points: 0 };
}

/** Les raisons qui pèsent le plus restent en tête : concurrent direct, puis acheteur avéré, puis ce que la mémoire sait. */
const FORTES = /^(Direct competitor|Has already bought a company)/;

/** Applique le verdict de la mémoire à un repreneur classé. */
export function avecMemoire(r: Repreneur, v: Verdict | undefined): Repreneur {
  if (!v || (v.points === 0 && !v.raison && !v.reserve)) return r;
  const avant = r.raisons.filter((x) => FORTES.test(x)).length;
  const raisons = v.raison ? [...r.raisons.slice(0, avant), v.raison, ...r.raisons.slice(avant)] : r.raisons;
  const reserves = v.reserve ? [...r.reserves, v.reserve] : r.reserves;
  const criteres = v.points > 0 ? [...r.criteres, { nom: "Known to Shlomo", niveau: 3 as const }] : r.criteres;
  return { ...r, score: Math.max(1, Math.min(97, r.score + v.points)), raisons, reserves, criteres };
}

// ——— Apprentissage ———

/** En dessous, pas assez d'issues réelles pour qu'un écart veuille dire quelque chose : rien ne bouge. */
export const SEUIL_APPRENTISSAGE = 30;
/** Il faut au moins ce nombre de repreneurs portant une raison pour lui donner un poids. */
export const SEUIL_SIGNAL = 5;
/** Lissage : chaque raison part du taux moyen, comme si elle avait déjà dix issues au taux moyen. */
const LISSAGE = 10;
/** Au plus, ce que l'apprentissage ajoute ou retire à une note : il départage, il ne renverse pas le classement. */
export const POINTS_MAX = 6;
/** Sans réponse au bout de ce délai après le premier message, l'issue compte comme un « non ». */
export const JOURS_SANS_REPONSE = 21;

export type Signal = "concurrent" | "a_achete" | "connu" | "meme_metier" | "metier_voisin" | "zone" | "region" | "loin" | "croissance" | "groupe" | "tresorerie";
export const LIBELLE_SIGNAL: Record<Signal, string> = {
  concurrent: "Concurrent direct",
  a_achete: "A déjà racheté dans le métier",
  connu: "Déjà connu de Shlomo",
  meme_metier: "Même métier",
  metier_voisin: "Métier voisin",
  zone: "Même zone",
  region: "Même région",
  loin: "Ailleurs au Royaume-Uni",
  croissance: "En croissance",
  groupe: "Fait partie d'un groupe",
  tresorerie: "Trésorerie de plus de 100 000 £",
};

/** Les raisons d'un repreneur, ramenées à des signaux comparables d'un dossier à l'autre. */
export function signaux(raisons: string[], profil?: string | null): Signal[] {
  const s = new Set<Signal>();
  for (const r of raisons) {
    if (/^Direct competitor/.test(r)) s.add("concurrent");
    else if (/^Has already bought/.test(r)) s.add("a_achete");
    else if (/^(Already in touch with Shlomo|Told Shlomo)/.test(r)) s.add("connu");
    else if (/^Growing/.test(r)) s.add("croissance");
    else if (/^Part of a group/.test(r)) s.add("groupe");
    else if (/cash in the bank/.test(r)) s.add("tresorerie");
  }
  if (profil) {
    s.add(/^Related trade/.test(profil) ? "metier_voisin" : "meme_metier");
    s.add(/your area/.test(profil) ? "zone" : /your region/.test(profil) ? "region" : "loin");
  }
  return [...s];
}

export type Issue = { profil?: string | null; raisons: string[]; statut: string; statut_le?: string | null; premier_le?: string | null };
export type Poids = { n: number; oui: number; points: number };
export type Apprentissage = { issues: number; oui: number; actif: boolean; poids: Partial<Record<Signal, Poids>> };

/** L'issue d'un repreneur contacté : oui, non, ou pas encore connue (on ne la compte pas). */
export function issue(i: Issue, maintenant = new Date()): "oui" | "non" | null {
  if (POSITIFS.has(i.statut)) return "oui";
  if (i.statut === "sans_suite") return "non";
  if (["contacte", "relance"].includes(i.statut) && i.premier_le && ilYa(i.premier_le, maintenant) >= JOURS_SANS_REPONSE) return "non";
  return null;
}

/** Compte, raison par raison, combien de repreneurs contactés ont dit oui, et en tire un poids borné. */
export function apprendre(liste: Issue[], maintenant = new Date()): Apprentissage {
  const connues = liste.map((i) => ({ i, o: issue(i, maintenant) })).filter((x): x is { i: Issue; o: "oui" | "non" } => x.o !== null);
  const oui = connues.filter((x) => x.o === "oui").length;
  const actif = connues.length >= SEUIL_APPRENTISSAGE;
  const taux = connues.length ? oui / connues.length : 0;
  const poids: Partial<Record<Signal, Poids>> = {};
  for (const { i, o } of connues) {
    for (const s of signaux(i.raisons, i.profil)) {
      const p = (poids[s] ??= { n: 0, oui: 0, points: 0 });
      p.n++;
      if (o === "oui") p.oui++;
    }
  }
  for (const p of Object.values(poids)) {
    if (!actif || p.n < SEUIL_SIGNAL) continue;
    const lisse = (p.oui + LISSAGE * taux) / (p.n + LISSAGE);
    const ecart = (lisse - taux) / Math.max(taux, 0.05);
    p.points = Math.max(-POINTS_MAX, Math.min(POINTS_MAX, Math.round(ecart * 8)));
  }
  return { issues: connues.length, oui, actif, poids };
}

/** Ajoute à la note ce que les issues passées disent de ses raisons. Sans apprentissage actif, ne change rien. */
export function avecApprentissage(r: Repreneur, a: Apprentissage | null | undefined, libelleProfil?: string): Repreneur {
  if (!a?.actif) return r;
  const total = signaux(r.raisons, libelleProfil).reduce((t, s) => t + (a.poids[s]?.points ?? 0), 0);
  const points = Math.max(-POINTS_MAX, Math.min(POINTS_MAX, total));
  return points ? { ...r, score: Math.max(1, Math.min(97, r.score + points)) } : r;
}

// ——— Lecture depuis la base ———

/** Un repreneur qui a dit oui, ou dit ce qu'il cherche, sur un autre dossier. */
export type Chaud = { siren: string; nom: string; le: string; metiers: string[]; cherche?: string | null };

/** D'où la recherche lit la mémoire. Sans source, elle cherche comme avant. */
export type SourceMemoire = {
  lire: (sirens: string[]) => Promise<Record<string, Memoire>>;
  chauds: () => Promise<Chaud[]>;
  apprentissage: () => Promise<Apprentissage | null>;
};

/** Les chauds qui correspondent à ce dossier : un oui sur le même métier, ou une envie qui en parle. Quatre au plus. */
export function chaudsPour(chauds: Chaud[], contexte: Contexte, vendeur: string, exclus: ReadonlySet<string> = new Set()): Chaud[] {
  return chauds
    .filter((c) => c.siren !== vendeur && !exclus.has(c.siren))
    .filter((c) => croise(c.metiers, contexte.codes) || (c.cherche ? chercheCeMetier(c.cherche, contexte) : false))
    .slice(0, 4);
}

export function contexteDe(vendeur: Societe, metiers: { code: string; libelle: string }[], taille?: number, dossier?: string): Contexte {
  return { codes: metiers.map((m) => m.code), libelles: metiers.map((m) => m.libelle).filter(Boolean), taille, region: vendeur.region, dossier };
}
