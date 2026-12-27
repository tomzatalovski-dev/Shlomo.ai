import type { FaitsApproche } from "./approche";

/**
 * Métiers très rares : quand le registre ne compte qu'une poignée de sociétés dans le métier du vendeur,
 * son métier et son effectif exact suffisent à le reconnaître (vu le 26 déc. 2026 : « extraction of salt, 54 employees »,
 * 29 sociétés au Royaume-Uni). Le repreneur ne lit alors qu'un secteur large et une tranche d'effectif.
 */
export const SEUIL_METIER_RARE = 200;

/** Un compte inconnu (registre muet) est traité comme rare : dans le doute, on en dit moins. */
export const metierRare = (total: number | undefined) => total === undefined || total < SEUIL_METIER_RARE;

/** Les grands secteurs, par les deux premiers chiffres du code SIC, écrits pour se lire devant « business ». */
const SECTEURS: [number, number, string][] = [
  [1, 3, "farming, forestry or fishing"],
  [5, 33, "production"],
  [35, 39, "utilities or environmental"],
  [41, 43, "construction"],
  [45, 47, "wholesale or retail"],
  [49, 53, "transport or logistics"],
  [55, 56, "hospitality"],
  [58, 63, "media or technology"],
  [64, 68, "financial or property"],
  [69, 75, "professional services"],
  [77, 82, "business services"],
  [85, 85, "education"],
  [86, 88, "health or care"],
  [90, 93, "leisure"],
];

export function secteurLarge(code?: string | null): string {
  const division = Number((code ?? "").slice(0, 2));
  return SECTEURS.find(([de, a]) => division >= de && division <= a)?.[2] ?? "specialist";
}

/** « 54 employees » devient « 50 to 99 employees ». Ce qui n'est pas un effectif exact (« Up to 50 employees ») reste tel quel. */
export function trancheEffectif(effectif?: string | null): string | undefined {
  const exact = effectif?.match(/^\s*(\d[\d,]*)\s+employees?\s*$/i);
  if (!exact) return effectif ?? undefined;
  const n = Number(exact[1].replace(/,/g, ""));
  if (n < 1) return undefined;
  const [de, a] = [[1, 9], [10, 19], [20, 49], [50, 99], [100, 249]].find(([, fin]) => n <= fin) ?? [250, 0];
  return a ? `${de} to ${a} employees` : "250 or more employees";
}

/** Vraie pour tout rachat, et sans rien qui vienne du site du vendeur. */
export const GAIN_DISCRET = "It would give you a trained team and an established client base, already in place, rather than building them from scratch.";

/**
 * Les faits du message, sans ce qui trahirait un vendeur au métier rare : ni métier précis, ni effectif exact, ni élément de son site,
 * ni « même métier que vous » (le repreneur connaît les quelques sociétés de son métier), ni zone.
 * `metierVendeur` et `effectifVendeur` doivent déjà être le secteur et la tranche.
 */
export function faitsDiscrets(f: FaitsApproche): FaitsApproche {
  return { ...f, profil: "Related trade, elsewhere in the UK", raisons: [], interet: GAIN_DISCRET };
}
