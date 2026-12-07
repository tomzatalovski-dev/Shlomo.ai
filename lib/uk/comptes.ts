import type { ExerciceFinancier } from "../types";

/**
 * Royaume-Uni : lecture des comptes déposés au registre, au format iXBRL (une page web dont chaque chiffre porte une étiquette).
 * Les petites sociétés déposent un bilan, rarement un compte de résultat : on lit donc d'abord l'actif net, la trésorerie et l'effectif,
 * et le chiffre d'affaires ou le résultat quand ils y sont. Rien n'est estimé : un chiffre absent reste absent.
 */
const ETIQUETTES: Record<string, keyof Omit<ExerciceFinancier, "annee">> = {
  NetAssetsLiabilities: "actifNet",
  CashBankOnHand: "tresorerie",
  CashBankInHand: "tresorerie",
  AverageNumberEmployeesDuringPeriod: "effectif",
  TurnoverRevenue: "chiffreAffaires",
  Turnover: "chiffreAffaires",
  ProfitLoss: "resultat",
  ProfitLossForPeriod: "resultat",
};

/** « 1,507,650 » vaut 1507650 ; « (12,300) » ou sign="-" vaut -12300 ; scale="3" multiplie par mille. */
export function nombreIxbrl(texte: string, attributs: string): number | null {
  const propre = texte.replace(/<[^>]+>/g, "").trim();
  if (!propre || propre === "-") return /fixed-zero|zerodash/i.test(attributs) ? 0 : null;
  const negatif = /sign="-"/.test(attributs) || /^\(.*\)$/.test(propre);
  const chiffres = /numcommadecimal|numdotcomma/i.test(attributs) ? propre.replace(/[^\d,]/g, "").replace(",", ".") : propre.replace(/[^\d.]/g, "");
  const valeur = Number(chiffres);
  if (!chiffres || !Number.isFinite(valeur)) return null;
  const echelle = Number(attributs.match(/scale="(-?\d+)"/)?.[1] ?? 0);
  return Math.round(valeur * 10 ** echelle) * (negatif ? -1 : 1);
}

/** Les contextes disent à quelle date ou période un chiffre se rapporte. On écarte ceux qui portent un détail (une ligne d'un tableau, pas le total). */
function contextes(xhtml: string): Map<string, number> {
  const annees = new Map<string, number>();
  for (const m of xhtml.matchAll(/<xbrli:context[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/xbrli:context>/gi)) {
    if (/<xbrli:segment|<xbrli:scenario/i.test(m[2])) continue;
    const date = m[2].match(/<xbrli:(?:instant|endDate)>\s*(\d{4})-\d{2}-\d{2}/i);
    if (date) annees.set(m[1], Number(date[1]));
  }
  return annees;
}

/** Les exercices lus dans un dépôt de comptes : le dernier, et le précédent quand il est rappelé. Du plus ancien au plus récent. */
export function lireComptes(xhtml: string): ExerciceFinancier[] {
  const annees = contextes(xhtml);
  const parAnnee = new Map<number, ExerciceFinancier>();
  for (const m of xhtml.matchAll(/<ix:nonFraction\b([^>]*)>([\s\S]*?)<\/ix:nonFraction>/gi)) {
    const nom = m[1].match(/\bname="[^":]*:?([^"]+)"/)?.[1];
    const champ = nom ? ETIQUETTES[nom] : undefined;
    const annee = annees.get(m[1].match(/\bcontextRef="([^"]+)"/i)?.[1] ?? "");
    if (!champ || !annee) continue;
    const valeur = nombreIxbrl(m[2], m[1]);
    if (valeur === null) continue;
    const exercice = parAnnee.get(annee) ?? { annee };
    // La première valeur lue pour une étiquette est celle du tableau principal ; les notes la répètent.
    if (exercice[champ] === undefined) exercice[champ] = valeur;
    parAnnee.set(annee, exercice);
  }
  return [...parAnnee.values()].filter((e) => Object.keys(e).length > 1).sort((a, b) => a.annee - b.annee);
}

const TYPES: Record<string, string> = {
  "micro-entity": "Micro-entity accounts", small: "Small company accounts", "total-exemption-full": "Small company accounts",
  "total-exemption-small": "Small company accounts", "unaudited-abridged": "Small company accounts (abridged)", "audited-abridged": "Small company accounts (abridged)",
  "audit-exemption-subsidiary": "Subsidiary accounts", medium: "Medium company accounts", full: "Full accounts", group: "Group accounts", dormant: "Dormant accounts",
  "filing-exemption-subsidiary": "Subsidiary accounts", initial: "Initial accounts", interim: "Interim accounts",
};
export const direTypeComptes = (type?: string | null) => (type ? (TYPES[type] ?? type.replace(/-/g, " ")) : undefined);

/**
 * Ce que la catégorie des comptes dit de la taille, d'après les seuils légaux : une micro-entité compte au plus 10 salariés,
 * une petite société au plus 50, une moyenne au plus 250. C'est une borne, pas un effectif.
 */
export function tailleSelonComptes(type?: string | null): { rang: 0 | 1 | 2 | 3 | 4; libelle: string } | null {
  if (!type) return null;
  if (type === "dormant") return { rang: 0, libelle: "Dormant" };
  if (type === "micro-entity") return { rang: 1, libelle: "Up to 10 employees" };
  if (/small|abridged|total-exemption/.test(type)) return { rang: 2, libelle: "Up to 50 employees" };
  if (type === "medium") return { rang: 3, libelle: "Up to 250 employees" };
  // Des comptes complets sont déposés par les sociétés moyennes et grandes, mais aussi par de petites sociétés auditées : on retient la borne du milieu.
  if (type === "full") return { rang: 3, libelle: "Full accounts filed" };
  // Des comptes consolidés sont déposés par de grands groupes, mais aussi par de petites sociétés familiales qui ont une ou deux filiales : borne du milieu, comme « full ».
  if (type === "group") return { rang: 3, libelle: "Group accounts filed" };
  return null;
}
