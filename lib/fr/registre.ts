import type { Registre } from "../pays/registres";
import { cleDe } from "../pays/regles";
import type { Societe } from "../types";

/**
 * France : l'annuaire des entreprises de l'État (API Recherche d'entreprises), sans clé, données ouvertes.
 * Repris de la première version française du produit. Pays fermé aujourd'hui : rien ne l'appelle tant que PAYS_OUVERTS ne contient pas FR.
 * Il ne publie ni bilan ni trésorerie, ni les prises de contrôle : un repreneur français est moins documenté qu'un britannique.
 */
const BASE = process.env.REGISTRE_FR_URL ?? "https://recherche-entreprises.api.gouv.fr";
export const SOURCE_FR = "Annuaire des Entreprises";

/** Neuf chiffres (SIREN) ; les quatorze du SIRET commencent par le SIREN. */
export function numeroFR(saisi: string): string | null {
  const propre = saisi.replace(/[\s.]/g, "");
  return /^\d{9}$/.test(propre) ? propre : /^\d{14}$/.test(propre) ? propre.slice(0, 9) : null;
}

/** Tranche d'effectif de l'INSEE : ce qu'on écrit, et le rang commun à tous les pays (lib/taille.ts). « NN » veut dire non renseigné : pas de taille. */
const EFFECTIFS: Record<string, { libelle: string; rang: number }> = {
  "00": { libelle: "No employees", rang: 1 },
  "01": { libelle: "1 to 2 employees", rang: 1 },
  "02": { libelle: "3 to 5 employees", rang: 1 },
  "03": { libelle: "6 to 9 employees", rang: 1 },
  "11": { libelle: "10 to 19 employees", rang: 2 },
  "12": { libelle: "20 to 49 employees", rang: 2 },
  "21": { libelle: "50 to 99 employees", rang: 3 },
  "22": { libelle: "100 to 199 employees", rang: 3 },
  "31": { libelle: "200 to 249 employees", rang: 3 },
  "32": { libelle: "250 to 499 employees", rang: 4 },
  "41": { libelle: "500 to 999 employees", rang: 4 },
  "42": { libelle: "1,000 to 1,999 employees", rang: 4 },
  "51": { libelle: "2,000 to 4,999 employees", rang: 4 },
  "52": { libelle: "5,000 to 9,999 employees", rang: 4 },
  "53": { libelle: "Over 10,000 employees", rang: 4 },
};

/** Sociétés commerciales et d'exercice libéral (nomenclature INSEE) : celles dont on peut vendre les parts, et qui peuvent racheter. */
const SOCIETES = ["5202", "5306", "5308", "5485", "5499", "5585", "5599", "5685", "5699", "5710", "5785", "5800"];

type Brut = {
  siren?: unknown; nom_complet?: string; nom_raison_sociale?: string; etat_administratif?: string; nature_juridique?: string | number; date_creation?: string; activite_principale?: string;
  tranche_effectif_salarie?: string; annee_tranche_effectif_salarie?: string | number; statut_diffusion?: string; nombre_etablissements_ouverts?: number;
  siege?: { libelle_commune?: string; code_postal?: string; adresse?: string; departement?: string; region?: string };
  dirigeants?: { nom?: string; prenoms?: string; denomination?: string; qualite?: string; type_dirigeant?: string; siren?: string; annee_de_naissance?: string }[];
  finances?: Record<string, { ca?: number | null; resultat_net?: number | null }> | null;
};

/** La fiche d'une société française. Aucune valeur manquante n'est inventée. */
export function versSocieteFR(r: Brut): Societe {
  const forme = String(r.nature_juridique ?? "");
  const individuel = forme === "1000";
  const taille = EFFECTIFS[r.tranche_effectif_salarie ?? ""];
  const annee = Number(r.date_creation?.slice(0, 4) || NaN);
  const naissance = (a?: string) => (/^\d{4}/.test(a ?? "") ? { anneeNaissance: Number(a!.slice(0, 4)) } : {});
  return {
    siren: cleDe("FR", String(r.siren)),
    nom: r.nom_complet ?? r.nom_raison_sociale ?? "",
    active: r.etat_administratif === "A",
    ...(SOCIETES.includes(forme) ? {} : { horsParcours: "This is not a company with shares to sell: Shlomo only handles the sale of a company's shares." }),
    ...(individuel ? { entrepreneurIndividuel: true } : {}),
    ...(r.statut_diffusion === "P" ? { refuseProspection: true } : {}),
    anneeCreation: Number.isFinite(annee) ? annee : undefined,
    codeActivite: r.activite_principale,
    effectif: taille?.libelle,
    trancheEffectif: taille ? String(taille.rang) : undefined,
    anneeEffectif: r.annee_tranche_effectif_salarie ? Number(r.annee_tranche_effectif_salarie) : undefined,
    ville: r.siege?.libelle_commune,
    codePostal: r.siege?.code_postal,
    adresse: r.siege?.adresse,
    departement: r.siege?.departement,
    region: r.siege?.region,
    etablissements: r.nombre_etablissements_ouverts,
    dirigeants: (r.dirigeants ?? [])
      .filter((d) => !/commissaire aux comptes/i.test(d.qualite ?? ""))
      .map((d) => ({
        nom: (d.denomination ?? [d.prenoms, d.nom].filter(Boolean).join(" ")).trim(),
        qualite: d.qualite,
        ...(d.denomination || d.type_dirigeant === "personne morale" ? { societe: true, ...(d.siren && numeroFR(d.siren) ? { siren: cleDe("FR", numeroFR(d.siren)!) } : {}) } : naissance(d.annee_de_naissance)),
      }))
      .filter((d) => d.nom),
    // Un chiffre d'affaires de zéro avec des comptes confidentiels veut dire « non communiqué », pas « aucune vente ».
    finances: Object.entries(r.finances ?? {})
      .map(([a, f]) => ({ annee: Number(a), chiffreAffaires: f.ca || undefined, resultat: f.resultat_net ?? undefined }))
      .filter((f) => Number.isFinite(f.annee))
      .sort((a, b) => a.annee - b.annee),
    source: SOURCE_FR,
  };
}

async function lire(parametres: Record<string, string>): Promise<{ societes: Societe[]; total: number }> {
  const url = `${BASE}/search?${new URLSearchParams(parametres)}`;
  const appeler = () => fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(12_000), cache: "no-store" });
  let rep = await appeler();
  if (rep.status === 429) {
    const demande = Number(rep.headers.get("retry-after")) * 1000;
    await new Promise((r) => setTimeout(r, Math.min(demande > 0 ? demande : 1_500, 5_000)));
    rep = await appeler();
  }
  if (!rep.ok) throw new Error(`${SOURCE_FR} : réponse ${rep.status}`);
  const lu = (await rep.json()) as { results?: Brut[]; total_results?: number };
  return { societes: (lu.results ?? []).map(versSocieteFR), total: lu.total_results ?? lu.results?.length ?? 0 };
}

const ACTIVES = { etat_administratif: "A" };
/** Le registre rend 25 sociétés par page. */
const PAR_PAGE = 25;

async function societe(numero: string): Promise<Societe | null> {
  const { societes } = await lire({ q: numero, per_page: "1" });
  return societes.find((s) => s.siren === cleDe("FR", numero)) ?? null;
}

export const registreFR: Registre = {
  nom: SOURCE_FR,
  actif: () => true,
  numero: numeroFR,
  societe,
  profil: societe,
  parNom: async (nom, maximum) => (await lire({ q: nom, ...ACTIVES, per_page: String(Math.min(maximum, PAR_PAGE)) })).societes,
  // `lieu` est ici un code de département. L'ancienneté ne se filtre pas à la source : elle se trie après.
  parActivite: async ({ code, lieu, maximum = 100, creeeAvant }) => {
    const societes: Societe[] = [];
    let total = 0;
    for (let page = 1; page <= Math.min(Math.ceil(maximum / PAR_PAGE), 8); page++) {
      const lu = await lire({ activite_principale: code, nature_juridique: SOCIETES.join(","), ...ACTIVES, ...(lieu ? { departement: lieu } : {}), per_page: String(PAR_PAGE), page: String(page) });
      total = lu.total;
      societes.push(...lu.societes);
      if (page * PAR_PAGE >= total) break;
    }
    return { total, societes: societes.filter((s) => !creeeAvant || (s.anneeCreation !== undefined && s.anneeCreation < creeeAvant)).slice(0, maximum) };
  },
  compter: async (code) => (await lire({ activite_principale: code, ...ACTIVES, per_page: "1" })).total,
};
