import type { ExerciceFinancier, Societe } from "../types";
import { controleUK, lire, lireDerniersComptes, nomOfficier, versSociete, type ControleUK, type OfficierUK, type ProfilUK, type Trouvee } from "./registre";

/**
 * Les vendeurs probables au Royaume-Uni, repérés par le moteur de Shlomo lui-même : des sociétés saines dont tous ceux qui
 * dirigent ont atteint l'âge où l'on transmet, sans relève visible au registre. C'est un indice, pas une intention :
 * la liste sert aux fondateurs à choisir à qui envoyer son rapport, jamais à écrire « vous allez vendre ».
 * Rien n'est envoyé d'ici.
 */

export const AGE_DE_TRANSMISSION = 60;
/** Une société plus jeune a rarement un dirigeant qui pense à transmettre ce qu'il a bâti. */
export const ANCIENNETE_MINIMALE = 15;

export type DirigeantAge = { nom: string; age: number };

export type VendeurProbableUK = {
  societe: Societe;
  /** Les administrateurs personnes physiques en fonction, du plus âgé au plus jeune. */
  dirigeants: DirigeantAge[];
  /** « forte » : tous ont atteint l'âge de transmission. « moyenne » : un plus jeune est en place, peut-être la relève. */
  priorite: "forte" | "moyenne";
  /** Les faits qui fondent la priorité, en clair, tous lus au registre. */
  indices: string[];
};

/** Âge révolu à la date donnée, d'après le mois et l'année de naissance que publie le registre. */
export function ageDe(naissance: { month?: number; year?: number } | undefined, aujourdhui = new Date()): number | undefined {
  if (!naissance?.year) return undefined;
  const mois = aujourdhui.getUTCFullYear() * 12 + aujourdhui.getUTCMonth() + 1 - (naissance.year * 12 + (naissance.month ?? 6));
  return Math.floor(mois / 12);
}

/** Les administrateurs personnes physiques en fonction, avec leur âge, du plus âgé au plus jeune. */
export function dirigeantsAges(officiers: OfficierUK[], aujourdhui = new Date()): { dirigeants: DirigeantAge[]; societeAdministratrice: boolean } {
  const actifs = officiers.filter((o) => !o.resigned_on && /director|llp-member|llp-designated-member/.test(o.officer_role ?? ""));
  const dirigeants: DirigeantAge[] = [];
  for (const o of actifs) {
    if (/^corporate/.test(o.officer_role ?? "")) continue;
    const age = ageDe(o.date_of_birth, aujourdhui);
    if (age !== undefined) dirigeants.push({ nom: nomOfficier(o.name), age });
  }
  return { dirigeants: dirigeants.sort((a, b) => b.age - a.age), societeAdministratrice: actifs.some((o) => /^corporate/.test(o.officer_role ?? "")) };
}

/** Premier tri, sur la seule liste des administrateurs : le plus âgé a-t-il atteint l'âge de transmission ? */
export function aLAgeDeTransmettre(officiers: OfficierUK[], aujourdhui = new Date()): boolean {
  const { dirigeants, societeAdministratrice } = dirigeantsAges(officiers, aujourdhui);
  return !societeAdministratrice && (dirigeants[0]?.age ?? 0) >= AGE_DE_TRANSMISSION;
}

/** Comptes qui disent une société trop grande pour Shlomo (banque d'affaires), une filiale, ou une coquille vide. */
const COMPTES_EXCLUS = /^(dormant|group|full|medium|audit-exemption-subsidiary|filing-exemption-subsidiary)$/;

/**
 * Le jugement complet, sur ce que le registre dit d'une société. Null avec la raison quand elle ne se prête pas à l'approche.
 * Fonction pure : les lectures se font avant.
 */
export function jugerVendeur(
  profil: ProfilUK,
  officiers: OfficierUK[],
  controle: ControleUK[],
  finances: ExerciceFinancier[],
  aujourdhui = new Date(),
): { vendeur: VendeurProbableUK } | { ecartee: string } {
  const societe = versSociete(profil, { officiers, controle, finances });
  if (!societe.active || societe.horsParcours) return { ecartee: "pas une société qui se vend" };
  if (profil.has_insolvency_history) return { ecartee: "antécédent d'insolvabilité" };
  if (profil.accounts?.overdue || profil.confirmation_statement?.overdue) return { ecartee: "dépôts en retard au registre" };
  const typeComptes = profil.accounts?.last_accounts?.type ?? "";
  if (COMPTES_EXCLUS.test(typeComptes)) return { ecartee: `comptes « ${typeComptes} »` };
  if (controleUK(controle).detenuePar.length) return { ecartee: "contrôlée par une autre société" };

  const { dirigeants, societeAdministratrice } = dirigeantsAges(officiers, aujourdhui);
  if (societeAdministratrice) return { ecartee: "administrée par une société" };
  const aine = dirigeants[0];
  if (!aine || aine.age < AGE_DE_TRANSMISSION) return { ecartee: "aucun dirigeant de 60 ans ou plus" };

  const dernier = finances.at(-1);
  if (dernier?.actifNet !== undefined && dernier.actifNet <= 0) return { ecartee: "actif net nul ou négatif" };
  if (dernier?.effectif !== undefined && dernier.effectif < 2) return { ecartee: "moins de deux salariés" };

  const releve = dirigeants.some((d) => d.age < AGE_DE_TRANSMISSION);
  const annee = aujourdhui.getUTCFullYear();
  const indices = [dirigeants.length > 1 ? `Directors aged ${dirigeants.map((d) => d.age).join(", ")}` : `Sole director, aged ${aine.age}`];
  indices.push(releve ? "A younger director is already in place" : "No younger director on the register");
  if (societe.anneeCreation) indices.push(`Trading for ${annee - societe.anneeCreation} years`);
  if (dernier?.actifNet !== undefined) {
    const avant = finances.at(-2)?.actifNet;
    indices.push(`Net assets £${Math.round(dernier.actifNet / 1000)}k${avant !== undefined && avant > 0 ? (dernier.actifNet >= avant ? ", growing" : ", down on the year before") : ""}`);
  } else indices.push("Accounts filed on time, figures not machine-readable");
  if (dernier?.effectif !== undefined) indices.push(`${dernier.effectif} employees`);
  return { vendeur: { societe, dirigeants, priorite: releve ? "moyenne" : "forte", indices } };
}

/** Du plus probable au moins probable : priorité forte, puis la plus grande équipe, puis le dirigeant le plus âgé. */
export function ordonnerVendeursUK(liste: VendeurProbableUK[]): VendeurProbableUK[] {
  const equipe = (v: VendeurProbableUK) => v.societe.finances.at(-1)?.effectif ?? 0;
  return [...liste].sort((a, b) => (a.priorite !== b.priorite ? (a.priorite === "forte" ? -1 : 1) : equipe(b) - equipe(a) || b.dirigeants[0].age - a.dirigeants[0].age));
}

/** Lance au plus `n` lectures à la fois : le registre accepte 600 appels par cinq minutes. */
async function parLots<T, R>(liste: T[], n: number, faire: (x: T) => Promise<R>): Promise<R[]> {
  const sortie: R[] = new Array(liste.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, liste.length) }, async () => {
    while (i < liste.length) {
      const k = i++;
      sortie[k] = await faire(liste[k]);
    }
  }));
  return sortie;
}

/**
 * Les propriétaires déclarés d'une société. Une erreur du registre (trop d'appels, délai dépassé) est retentée une fois,
 * puis signalée : la prendre pour « aucun propriétaire » laisserait passer des filiales et des sociétés déjà vendues.
 * Un 404 veut dire que rien n'est déclaré, ce qui n'est pas une erreur.
 */
export async function lireControle(numero: string, attente = 1_500): Promise<ControleUK[] | "illisible"> {
  const chemin = `/company/${numero}/persons-with-significant-control?items_per_page=25`;
  // lire patiente déjà quand le registre est saturé (429) ; une autre erreur ne se règle pas en relisant.
  try {
    return (await lire<{ items?: ControleUK[] }>(chemin, 8_000, (ms) => new Promise((r) => setTimeout(r, attente === 0 ? 0 : ms))))?.items ?? [];
  } catch {
    return "illisible";
  }
}

export type FiltreVendeursUK = { sic: string; lieu?: string; maximum?: number; depuis?: number };
export type ResultatVendeursUK = { vendeurs: VendeurProbableUK[]; total: number; lues: number; ageOk: number; ecartees: Record<string, number> };

/**
 * Sociétés d'un métier (et d'un lieu, si donné) créées il y a au moins quinze ans, dont tous les dirigeants ont 60 ans ou plus.
 * Deux temps : la liste des administrateurs de chaque société (un appel), puis la fiche complète des seules retenues.
 * Environ 60 sociétés lues coûtent 60 à 120 appels au registre.
 */
export async function chercherVendeursUK(f: FiltreVendeursUK, aujourdhui = new Date()): Promise<ResultatVendeursUK | null> {
  const p = new URLSearchParams({
    sic_codes: f.sic, company_status: "active", company_type: "ltd",
    incorporated_to: `${aujourdhui.getUTCFullYear() - ANCIENNETE_MINIMALE}-12-31`,
    size: String(Math.min(f.maximum ?? 60, 100)), start_index: String(f.depuis ?? 0),
  });
  if (f.lieu) p.set("location", f.lieu);
  const lu = await lire<{ items?: Trouvee[]; hits?: number }>(`/advanced-search/companies?${p}`, 15_000);
  if (!lu) return null;
  const trouvees = lu.items ?? [];
  const ecartees: Record<string, number> = {};
  const ecarter = (raison: string) => (ecartees[raison] = (ecartees[raison] ?? 0) + 1);

  const officiersDe = new Map<string, OfficierUK[]>();
  await parLots(trouvees, 6, async (t) => {
    const o = await lire<{ items?: OfficierUK[] }>(`/company/${t.company_number}/officers?items_per_page=50`).catch(() => null);
    if (o?.items && aLAgeDeTransmettre(o.items, aujourdhui)) officiersDe.set(t.company_number, o.items);
    else ecarter("aucun dirigeant de 60 ans ou plus");
  });

  const vendeurs: VendeurProbableUK[] = [];
  await parLots([...officiersDe.keys()], 4, async (numero) => {
    const [profil, controle, finances] = await Promise.all([
      lire<ProfilUK>(`/company/${numero}`).catch(() => null),
      lireControle(numero),
      lireDerniersComptes(numero),
    ]);
    if (!profil) return ecarter("fiche illisible");
    // Sans la liste des propriétaires, on ne sait pas si la société est une filiale ou déjà vendue : on ne la propose pas.
    if (controle === "illisible") return ecarter("propriétaires illisibles au registre");
    const j = jugerVendeur(profil, officiersDe.get(numero)!, controle, finances, aujourdhui);
    if ("ecartee" in j) ecarter(j.ecartee);
    else vendeurs.push(j.vendeur);
  });
  return { vendeurs: ordonnerVendeursUK(vendeurs), total: Number(lu.hits ?? trouvees.length), lues: trouvees.length, ageOk: officiersDe.size, ecartees };
}
