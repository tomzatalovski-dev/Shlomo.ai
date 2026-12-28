import { montantCourt } from "./argent";
import { paysDeCle } from "./pays/regles";
import { chercherParActivite, chercherSociete, chercherProfil, chercherRachat, compterMetier, RegistreIndisponible } from "./registre";
import { effectifPublie, rangDe } from "./taille";
import type { Rachat } from "./uk/registre";
import { avecApprentissage, avecMemoire, chaudsPour, contexteDe, juger, type SourceMemoire, type Verdict } from "./memoire";
import type { Critere, CandidatMasque, Metier, ProfilRepreneur, Repreneur, RepreneurMasque, RepreneurRevele, Societe } from "./types";

/**
 * Recherche sans IA au registre britannique : les sociétés des activités retenues, de la taille du vendeur ou plus grandes,
 * d'abord dans sa zone postale, puis dans sa région, puis dans le reste du Royaume-Uni.
 * Tout ce qui est affiché vient du registre. Rien n'est supposé.
 * Les profils gardent leurs noms d'origine : « departement » désigne la zone postale (LS pour Leeds), « region » la région, « national » le reste du pays.
 */

const LIEU: Record<ProfilRepreneur, string> = { departement: "your area", region: "your region", national: "elsewhere in the UK" };

/** Libellé d'un repreneur : son lien avec le métier du vendeur, puis sa zone. Un fonds n'a pas de métier : il est dit investisseur. */
export function libelleProfil(profil: ProfilRepreneur, metier?: Metier, acquereur?: "groupe" | "fonds"): string {
  if (acquereur === "fonds") return `Investor in your sector, ${LIEU[profil]}`;
  return `${metier?.lien === "voisin" ? "Related trade" : "Same trade"}, ${LIEU[profil]}`;
}

const ZONE: Record<ProfilRepreneur, string> = { departement: "In your area", region: "In your region", national: "Elsewhere in the UK" };

/** Effectif médian approximatif de chaque rang, pour comparer deux sociétés quand l'une n'a pas publié le sien. */
const MEDIANE = [0, 5, 25, 120, 600];

const personnes = (s: Societe) => s.effectifRetenu ?? effectifPublie(s) ?? (rangDe(s) !== undefined ? MEDIANE[rangDe(s)!] : undefined);

/** Combien de fois le candidat est plus grand que le vendeur. Indéfini si l'un des deux n'a pas de taille connue. */
export function rapportDeTaille(vendeur: Societe, candidat: Societe): number | undefined {
  const v = personnes(vendeur);
  const c = personnes(candidat);
  // Deux sociétés dont on ne connaît que la catégorie de comptes, et la même : on ne sait pas laquelle est la plus grande.
  if (!v || !c) return undefined;
  return c / v;
}

export const livres = (n: number) => montantCourt(n);

/** Au-delà, des comptes ne disent plus rien de la société d'aujourd'hui : on ne les cite pas et ils ne comptent pas. */
export const COMPTES_RECENTS = 3;

/** En dessous, l'actif net de départ est trop petit pour qu'un pourcentage d'évolution veuille dire quelque chose. */
export const ACTIF_NET_DE_DEPART = 10_000;

/**
 * Note un candidat et écrit ses raisons, à partir des seuls faits du registre.
 * Cinq critères : lien avec le métier, proximité, taille, comptes, ancienneté.
 * Les petites sociétés britanniques publient un bilan, rarement un compte de résultat : la note s'appuie donc sur l'actif net,
 * son évolution et la trésorerie, et sur le résultat quand il est publié.
 * Les raisons sont rangées de la plus parlante à la moins parlante ; ce qui joue contre lui part dans les réserves, jamais dans les raisons.
 */
export function noter(vendeur: Societe, candidat: Societe, profil: ProfilRepreneur, metier?: Metier, annee = new Date().getFullYear()): Repreneur {
  const voisin = metier?.lien === "voisin";
  let score = (voisin ? 42 : 48) + (profil === "departement" ? 10 : profil === "region" ? 6 : 2);
  const atouts: { texte: string; force: number }[] = [];
  const reserves: string[] = [];
  const dire = (force: number, texte: string) => atouts.push({ texte, force });
  let taille: Critere["niveau"] = 1;
  let comptesPts = 0;
  let implantation = 0;

  const rapport = rapportDeTaille(vendeur, candidat);
  const exact = (vendeur.effectifRetenu ?? effectifPublie(vendeur)) !== undefined && effectifPublie(candidat) !== undefined;
  if (rapport !== undefined) {
    // Le bon repreneur est assez grand pour absorber le vendeur, pas au point de ne pas le voir.
    if (rapport >= 3 && rapport <= 10) score += 14;
    else if (rapport >= 1.5 && rapport < 3) score += 10;
    else if (rapport > 10 && rapport <= 30) score += 9;
    else if (rapport >= 0.8 && rapport < 1.5) score += 6;
    else if (rapport > 30) score += 4;
    else score += 2;
    taille = rapport >= 3 && rapport <= 10 ? 3 : (rapport >= 1.5 && rapport < 3) || (rapport > 10 && rapport <= 30) ? 2 : 1;
    if (exact) {
      const fois = rapport >= 10 ? Math.round(rapport / 5) * 5 : Math.round(rapport);
      // Une équipe plus petite que la vôtre n'est pas une raison d'acheter : elle part dans les réserves, pas dans les raisons.
      if (rapport < 0.8) reserves.push("Smaller team than yours");
      else dire(rapport >= 2 && rapport <= 10 ? 3 : 2, rapport > 30 ? "A much larger team than yours" : fois >= 2 ? `About ${fois} times your headcount` : "About your size");
    } else {
      // Sans effectif publié des deux côtés, on ne dit que ce que la catégorie des comptes prouve.
      const ecart = (rangDe(candidat) ?? 0) - (rangDe(vendeur) ?? 0);
      // Une catégorie de comptes plus petite que la vôtre n'est pas « de votre taille » : elle part dans les réserves.
      if (ecart < 0) reserves.push("Smaller than you, by the accounts it files");
      else dire(ecart >= 1 ? 2 : 1, ecart >= 1 ? "Larger than you, by the size of accounts it files" : "Similar in size to you, by the accounts it files");
    }
  }

  const comptes = candidat.finances.filter((f) => (f.actifNet !== undefined || f.resultat !== undefined || f.chiffreAffaires !== undefined) && f.annee >= annee - COMPTES_RECENTS);
  const dernier = comptes.at(-1);
  if (dernier?.actifNet !== undefined) {
    if (dernier.actifNet <= 0) {
      score -= 14;
      comptesPts -= 14;
      reserves.push(`Negative net assets in its ${dernier.annee} accounts`);
    } else {
      score += 6;
      comptesPts += 6;
      const sien = vendeur.finances.at(-1)?.actifNet;
      if (sien && sien > 0 && dernier.actifNet >= 2 * sien) {
        score += 4;
        comptesPts += 4;
        const fois = Math.round(dernier.actifNet / sien);
        // « 600 times yours » est vrai mais ne parle à personne : au-delà de vingt fois, on dit l'ordre de grandeur.
        dire(4, fois > 20 ? "Net assets far larger than yours" : `Net assets about ${fois >= 10 ? Math.round(fois / 5) * 5 : fois} times yours`);
      } else dire(2, `Positive net assets in its ${dernier.annee} accounts`);
    }
  }
  // L'évolution de l'actif net d'un exercice à l'autre : la société garde-t-elle ce qu'elle gagne ?
  // Deux comptes déposés la même année (changement de date de clôture) ne disent pas une évolution : on compare à une année antérieure.
  const positifs = comptes.filter((f) => f.actifNet !== undefined && f.actifNet > 0);
  const nets = positifs.filter((f) => f === positifs.at(-1) || f.annee < positifs.at(-1)!.annee);
  // Un point de départ minuscule (société dormante qui se met à travailler, « +292378 % ») ne dit pas une croissance : on ne compare qu'à partir de £10k.
  if (nets.length >= 2 && nets[0].actifNet! >= ACTIF_NET_DE_DEPART) {
    const evolution = nets.at(-1)!.actifNet! / nets[0].actifNet! - 1;
    if (evolution >= 0.1) {
      score += 5;
      comptesPts += 5;
      dire(6, evolution >= 4 ? `Growing: net assets more than five times higher than in ${nets[0].annee}` : `Growing: net assets up ${Math.round(evolution * 100)}% since ${nets[0].annee}`);
    } else if (evolution <= -0.1) {
      score -= 5;
      comptesPts -= 5;
      reserves.push(`Net assets down ${Math.round(-evolution * 100)}% since ${nets[0].annee}`);
    }
  }
  if (dernier?.tresorerie !== undefined && dernier.tresorerie >= 100_000) {
    const points = dernier.tresorerie >= 1_000_000 ? 6 : dernier.tresorerie >= 250_000 ? 4 : 2;
    score += points;
    comptesPts += points;
    // Un ordre de grandeur, pas le montant exact : avant le mandat, un chiffre précis désignerait la société.
    dire(5, dernier.tresorerie >= 1_000_000 ? "Over £1m of cash in the bank" : dernier.tresorerie >= 250_000 ? "Over £250k of cash in the bank" : "Over £100k of cash in the bank");
  }
  if (dernier?.resultat !== undefined) {
    if (dernier.resultat <= 0) {
      score -= 6;
      comptesPts -= 6;
      reserves.push(`Loss reported in ${dernier.annee}`);
    } else {
      score += 4;
      comptesPts += 4;
      dire(3, `Profit reported in ${dernier.annee}`);
    }
  }

  // Une société tenue par une autre appartient à un groupe : le fait, sans le nom du groupe.
  if ((candidat.detenuePar?.length ?? 0) > 0) {
    score += 3;
    implantation += 3;
    dire(1, "Part of a group");
  }

  const age = candidat.anneeCreation ? annee - candidat.anneeCreation : 0;
  if (age >= 10) {
    score += Math.min(5, 2 + Math.floor(age / 10));
    implantation += Math.min(5, 2 + Math.floor(age / 10));
    dire(0.5, age >= 25 ? `Trading for ${age} years` : "Trading for over ten years");
  }

  if (voisin && metier?.libelle) dire(0, `Its trade: ${metier.libelle.toLowerCase()}`);

  // Tri stable : à force égale, l'ordre d'écriture est gardé.
  const raisons = atouts.map((a, i) => ({ ...a, i })).sort((x, y) => y.force - x.force || x.i - y.i).map((a) => a.texte);
  const criteres: Critere[] = [
    { nom: "Trade", niveau: voisin ? 2 : 3 },
    { nom: "Proximity", niveau: profil === "departement" ? 3 : profil === "region" ? 2 : 1 },
    { nom: "Size", niveau: rapport === undefined ? null : taille },
    { nom: "Accounts", niveau: !dernier ? null : comptesPts >= 12 ? 3 : comptesPts >= 6 ? 2 : comptesPts > 0 ? 1 : 0 },
    { nom: "Track record", niveau: implantation >= 7 ? 3 : implantation >= 5 ? 2 : implantation >= 2 ? 1 : 0 },
  ];
  return { societe: candidat, profil, metier, score: Math.max(1, Math.min(score, 97)), raisons, reserves, criteres };
}

/** Deux repreneurs ne portent pas le même titre : le suivant met en avant sa raison suivante, s'il en a une autre. */
export function distinguer(repreneurs: Repreneur[]): Repreneur[] {
  const pris = new Set<string>();
  return repreneurs.map((r) => {
    // « Direct competitor » et « achète dans votre métier » sont les raisons les plus fortes : elles restent en titre même si un autre les porte déjà.
    if (/^Direct competitor|^Buys (companies|majority)/.test(r.raisons[0] ?? "")) return r;
    const libre = r.raisons.findIndex((x) => !pris.has(x));
    const raisons = libre > 0 ? [r.raisons[libre], ...r.raisons.filter((_, i) => i !== libre)] : r.raisons;
    if (raisons[0]) pris.add(raisons[0]);
    return { ...r, raisons };
  });
}

/** Au-delà, un repreneur est trop gros pour qu'une société de cette taille l'intéresse, sauf s'il est concurrent direct. */
export const RAPPORT_MAXIMAL = 30;
/** En dessous, il est trop petit pour reprendre le vendeur. */
export const RAPPORT_MINIMAL = 0.8;

const cleNom = (n: string) => n.toLowerCase().replace(/\b(limited|ltd|plc|llp)\b/g, "").replace(/[^a-z0-9]/g, "");

/** Vrai si les deux sociétés appartiennent au même groupe : l'une contrôle l'autre, ou la même société les contrôle. On ne propose pas à un vendeur sa propre filiale. */
export function memeGroupe(vendeur: Societe, candidat: Societe): boolean {
  const duVendeur = (vendeur.detenuePar ?? []).map(cleNom);
  const duCandidat = (candidat.detenuePar ?? []).map(cleNom);
  return duCandidat.includes(cleNom(vendeur.nom)) || duVendeur.includes(cleNom(candidat.nom)) || duVendeur.some((n) => n.length >= 4 && duCandidat.includes(n));
}

/** Écarte ce qui ne peut pas être un repreneur, ou qu'on n'a pas le droit de solliciter. */
export function retenable(vendeur: Societe, candidat: Societe): boolean {
  return (
    candidat.siren !== vendeur.siren &&
    candidat.active &&
    !candidat.entrepreneurIndividuel &&
    // Une société à garantie, un organisme de bienfaisance ou une société dormante ne rachète pas comme le ferait un concurrent.
    !candidat.horsParcours &&
    rangDe(candidat) !== 0 &&
    !memeGroupe(vendeur, candidat) &&
    !candidat.refuseProspection &&
    // Comptes ou déclaration en retard au registre (NetMonkeys : rien déposé depuis 2022) : une société qui ne tient pas ses dépôts ne rachète pas.
    !candidat.depotsEnRetard
  );
}

const tropPetite = (vendeur: Societe, s: Societe) => {
  const rapport = rapportDeTaille(vendeur, s);
  if (rapport !== undefined && rapport < RAPPORT_MINIMAL) return true;
  const v = rangDe(vendeur);
  const c = rangDe(s);
  return v !== undefined && c !== undefined && c < v;
};

export type Passage = { profil: ProfilRepreneur; libelle: string; metier?: Metier; trouvees: number; echec?: boolean; candidats: CandidatMasque[] };

/** Dit, sans la nommer, ce qu'on a fait d'une société examinée. */
export function examiner(vendeur: Societe, s: Societe, profil: ProfilRepreneur, metier?: Metier): CandidatMasque {
  const fiche = { effectif: s.effectif, anneeCreation: s.anneeCreation };
  if (!s.active) return { ...fiche, retenu: false, motif: "No longer trading" };
  if (s.horsParcours) return { ...fiche, retenu: false, motif: "Not a company that buys businesses" };
  if (rangDe(s) === 0) return { ...fiche, retenu: false, motif: "Dormant company" };
  if (rangDe(s) === undefined) return { ...fiche, retenu: false, motif: "No accounts filed yet" };
  if (tropPetite(vendeur, s)) return { ...fiche, retenu: false, motif: "Too small to take you over" };
  const rapport = rapportDeTaille(vendeur, s);
  if (rapport !== undefined && rapport > RAPPORT_MAXIMAL) return { ...fiche, retenu: false, motif: "Too large to look at a company your size" };
  const note = noter(vendeur, s, profil, metier);
  return { ...fiche, retenu: true, score: note.score, raison: note.raisons[0], details: note.raisons.slice(1) };
}

export const RAISON_CONCURRENT = "Direct competitor: does the same work as you, according to the web";

/** Un concurrent direct, trouvé sur le web, est l'acheteur le plus naturel : c'est sa première raison, et il gagne des points. */
export function avecConcurrent(r: Repreneur, concurrent: boolean, plusPetit = false): Repreneur {
  // Un concurrent plus petit que le vendeur reste cité, mais il ne passe pas devant un repreneur de la bonne taille :
  // un courtier juge d'abord si l'acheteur peut payer (Bulman's, 73 salariés : six petits concurrents en tête de liste).
  const bonus = plusPetit ? 4 : 15;
  return concurrent ? { ...r, score: Math.min(97, r.score + bonus), raisons: [RAISON_CONCURRENT, ...r.raisons], criteres: [...r.criteres, { nom: "Direct competitor", niveau: plusPetit ? 2 : 3 }] } : r;
}

/** Beaucoup plus petit que le vendeur : moins d'un tiers de son équipe, ou deux catégories de comptes en dessous. Il ne peut pas le reprendre. */
export function bienTropPetite(vendeur: Societe, s: Societe): boolean {
  const rapport = rapportDeTaille(vendeur, s);
  if (rapport !== undefined && effectifPublie(s) !== undefined && rapport < 1 / 3) return true;
  const v = rangDe(vendeur);
  const c = rangDe(s);
  return v !== undefined && c !== undefined && v - c >= 2;
}

/** La raison qui fait d'un candidat un acheteur avéré : il a déjà pris le contrôle d'une société du métier, d'après le registre. */
export const raisonRachat = (annee: number) => `Has already bought a company in your trade (${annee})`;

/** Le meilleur signal d'achat qui soit : il l'a déjà fait. C'est sa première raison après « concurrent direct », et il gagne des points. */
export function avecRachat(r: Repreneur, annee?: number): Repreneur {
  if (!annee) return r;
  const premiere = /^Direct competitor/.test(r.raisons[0] ?? "") ? 1 : 0;
  const raisons = [...r.raisons.slice(0, premiere), raisonRachat(annee), ...r.raisons.slice(premiere)];
  return { ...r, score: Math.min(97, r.score + 12), raisons, criteres: [...r.criteres, { nom: "Has bought before", niveau: 3 }] };
}

export const RAISON_ACQUEREUR = { groupe: "Buys companies in your trade in the UK, according to the web", fonds: "Buys majority stakes in companies of your sector, according to the web" } as const;

/**
 * Un acheteur actif du métier, trouvé sur le web (lib/acquereurs.ts) : c'est sa première raison après « concurrent direct ».
 * Un fonds est jugé sur ce qu'il investit, pas sur l'équipe de sa société de gestion : les réserves de taille ne le concernent pas.
 */
export function avecAcquereur(r: Repreneur, genre?: "groupe" | "fonds", taille: { plusPetit?: boolean; riche?: boolean } = {}): Repreneur {
  if (!genre) return r;
  // Un groupe plus petit que le vendeur par l'effectif : si son bilan est au moins deux fois le sien, c'est une holding qui a les moyens,
  // la réserve d'effectif ne dit rien ; sinon il ne passe pas devant un repreneur de la bonne taille (Barry Ives : n°1 « Up to 10 employees »).
  const petitSansMoyens = genre === "groupe" && taille.plusPetit && !taille.riche;
  const sansReserveDeTaille = genre === "fonds" || (genre === "groupe" && taille.plusPetit && taille.riche);
  const premiere = /^Direct competitor/.test(r.raisons[0] ?? "") ? 1 : 0;
  const raisons = [...r.raisons.slice(0, premiere), RAISON_ACQUEREUR[genre], ...r.raisons.slice(premiere).filter((x) => genre === "groupe" || !/team|headcount|size|Larger than you|Similar in size/i.test(x))];
  const reserves = sansReserveDeTaille ? r.reserves.filter((x) => !/^Smaller/.test(x)) : r.reserves;
  return { ...r, societe: { ...r.societe, acquereurWeb: genre }, score: Math.min(97, r.score + (petitSansMoyens ? 4 : genre === "groupe" ? 12 : 10)), raisons, reserves, criteres: [...r.criteres.filter((c) => genre === "groupe" || c.nom !== "Size"), { nom: "Active buyer", niveau: 3 }] };
}

/** Classe les candidats de plusieurs lots, sans doublon, du meilleur au moins bon. */
export function classer(vendeur: Societe, lots: { profil: ProfilRepreneur; metier?: Metier; societes: Societe[] }[], maximum = 10, concurrents: Set<string> = new Set(), acheteurs: Map<string, number> = new Map(), acquereurs: ReadonlyMap<string, "groupe" | "fonds"> = new Map()): Repreneur[] {
  const vus = new Set<string>();
  const retenus: Repreneur[] = [];
  for (const lot of lots) {
    for (const s of lot.societes) {
      if (vus.has(s.siren) || !retenable(vendeur, s)) continue;
      const achete = acheteurs.get(s.siren);
      // Un acheteur actif sans aucun compte déposé au Royaume-Uni n'a pas de taille lisible : on ne le propose pas.
      const actif = rangDe(s) !== undefined ? acquereurs.get(s.siren) : undefined;
      // Un concurrent direct beaucoup plus petit ne reprendra pas le vendeur : il n'est gardé que s'il a déjà racheté dans le métier.
      if (concurrents.has(s.siren) && !achete && bienTropPetite(vendeur, s)) continue;
      const direct = concurrents.has(s.siren);
      const rapport = rapportDeTaille(vendeur, s);
      // Un concurrent direct ou un acheteur avéré reste, quelle que soit sa taille : il a déjà montré qu'il s'intéresse au métier.
      if (!direct && !achete && !actif && ((rapport !== undefined && rapport > RAPPORT_MAXIMAL) || tropPetite(vendeur, s) || rangDe(s) === undefined)) continue;
      vus.add(s.siren);
      const sienNet = vendeur.finances.at(-1)?.actifNet;
      const riche = sienNet !== undefined && sienNet > 0 && (s.finances.at(-1)?.actifNet ?? 0) >= 2 * sienNet;
      retenus.push(avecAcquereur(avecRachat(avecConcurrent(noter(vendeur, s, lot.profil, lot.metier), direct, tropPetite(vendeur, s)), achete), actif, { plusPetit: tropPetite(vendeur, s), riche }));
    }
  }
  // À note égale : le plus gros actif net publié, puis la plus grande taille.
  const net = (r: Repreneur) => r.societe.finances.at(-1)?.actifNet ?? 0;
  const taille = (r: Repreneur) => rangDe(r.societe) ?? 0;
  const tries = retenus.sort((a, b) => b.score - a.score || net(b) - net(a) || taille(b) - taille(a));
  // Une filiale et sa maison mère sont un seul repreneur : on garde le mieux classé, pour ne pas écrire deux fois au même groupe.
  const unParGroupe: Repreneur[] = [];
  for (const r of tries) if (!unParGroupe.some((g) => memeGroupe(g.societe, r.societe))) unParGroupe.push(r);
  return distinguer(unParGroupe.slice(0, maximum));
}

/** Retire tout ce qui permettrait d'identifier le repreneur avant la signature du mandat. */
export function masquer(repreneurs: Repreneur[]): RepreneurMasque[] {
  return repreneurs.map((r, i) => ({
    rang: i + 1,
    profil: libelleProfil(r.profil, r.metier, r.societe.acquereurWeb),
    zone: ZONE[r.profil],
    // Un effectif exact désignerait la société : seul le plafond de sa catégorie sort.
    effectif: effectifMasque(r.societe),
    score: r.score,
    raison: r.raisons[0],
    details: r.raisons.slice(1),
    reserves: r.reserves,
    criteres: r.criteres,
  }));
}

const PLAFONDS = ["Dormant", "Up to 10 employees", "Up to 50 employees", "Up to 250 employees", "Over 250 employees"];
export function effectifMasque(s: Societe): string | undefined {
  const rang = rangDe(s);
  return rang === undefined ? undefined : PLAFONDS[rang];
}

/** Liste complète, réservée au vendeur qui a signé le mandat. */
export function reveler(repreneurs: Repreneur[]): RepreneurRevele[] {
  return repreneurs.map((r, i) => ({
    rang: i + 1,
    nom: r.societe.nom,
    siren: r.societe.siren,
    ville: r.societe.ville,
    effectif: r.societe.effectif,
    profil: libelleProfil(r.profil, r.metier, r.societe.acquereurWeb),
    score: r.score,
    raisons: r.raisons,
    reserves: r.reserves,
  }));
}

/** Le registre accepte 600 appels par cinq minutes. Une recherche s'en autorise au plus une centaine. */
const PROFILS_MAX = 45;
/** Seconde vague, seulement si la première a laissé trop peu de candidats possibles (Glentons, 84 salariés : 3 repreneurs). */
const PROFILS_SUPPLEMENT = 45;
const CANDIDATS_VISES = 10;
const FICHES_MAX = 12;
/** Une société de moins de trois ans n'a pas encore montré qu'elle peut en reprendre une autre. */
const AGE_MINIMAL = 3;

/** Lance les lectures par petits groupes : le registre n'aime pas cinquante appels d'un coup. */
async function parGroupes<T, R>(liste: T[], taille: number, lire: (x: T) => Promise<R>): Promise<R[]> {
  const rendus: R[] = [];
  for (let i = 0; i < liste.length; i += taille) rendus.push(...(await Promise.all(liste.slice(i, i + taille).map(lire))));
  return rendus;
}

/** Où se trouve un candidat par rapport au vendeur : sa zone postale, sa région, ou ailleurs. */
export function situer(vendeur: Societe, s: Societe): ProfilRepreneur {
  if (vendeur.departement && s.departement === vendeur.departement) return "departement";
  if (vendeur.region && s.region === vendeur.region) return "region";
  return "national";
}

/**
 * Interroge le registre, activité par activité : les sociétés du métier dans la ville du vendeur, puis dans tout le pays.
 * La recherche du registre ne dit pas la taille : le profil des plus proches est lu ensuite, un par un, puis la fiche complète
 * (comptes, dirigeants, contrôle) des mieux notés. `suivre` reçoit le compte de chaque passage.
 */
export async function trouverRepreneurs(
  vendeur: Societe,
  suivre: (p: Passage) => void = () => {},
  metier: (total: number) => void = () => {},
  metiers: Metier[] = vendeur.codeActivite ? [{ code: vendeur.codeActivite, libelle: "", lien: "meme" }] : [],
  /** Concurrents directs déjà trouvés ailleurs (recherche web), attendus avant le classement. */
  directs: Promise<Societe[]> = Promise.resolve([]),
  annee = new Date().getFullYear(),
  /** Sociétés déjà présentées à ce vendeur (recherche continue après le mandat) : jamais proposées une seconde fois. */
  exclus: ReadonlySet<string> = new Set(),
  /** La mémoire de Shlomo (lib/memoire-base.ts) et le dossier pour lequel on cherche. Sans elle, la recherche classe comme avant. */
  options: { memoire?: SourceMemoire; dossier?: string } = {},
): Promise<{ repreneurs: Repreneur[]; examinees: number; memoire: { ecartes: number; chauds: number } }> {
  if (metiers.length === 0) return { repreneurs: [], examinees: 0, memoire: { ecartes: 0, chauds: 0 } };
  const { memoire } = options;
  // On cherche d'abord dans le pays du vendeur, à son registre.
  const pays = paysDeCle(vendeur.siren);
  const contexte = contexteDe(vendeur, metiers, personnes(vendeur), options.dossier);
  // Lus pendant le parcours du registre : les repreneurs déjà chauds chez Shlomo, et ce que les issues passées ont appris.
  const chaudsLus = memoire ? memoire.chauds().catch(() => []) : Promise.resolve([]);
  const apprentissageLu = memoire ? memoire.apprentissage().catch(() => null) : Promise.resolve(null);

  // Le nombre total de sociétés de ces activités donne l'échelle du tri. S'il manque, la recherche continue.
  try {
    const totaux = await Promise.all(metiers.map((m) => compterMetier(m.code, pays).catch(() => undefined)));
    const total = totaux.reduce<number>((somme, t) => somme + (t ?? 0), 0);
    if (total) metier(total);
  } catch {}

  const vues = new Set<string>([vendeur.siren, ...exclus]);
  let examinees = 0;
  let tentes = 0;
  let reussis = 0;
  let derniereErreur: unknown;
  // Ce que la recherche du registre a rendu, rangé par proximité : la zone postale d'abord.
  const trouvees: { societe: Societe; profil: ProfilRepreneur; metier: Metier }[] = [];
  const recherches = cerclesDeRecherche(vendeur, annee);

  for (const m of metiers) {
    for (const { lieu, maximum, creeeAvant, profil } of recherches) {
      tentes++;
      try {
        const lu = await chercherParActivite({ code: m.code, lieu, maximum, creeeAvant }, pays);
        if (!lu) throw new Error("registre muet");
        reussis++;
        for (const s of lu.societes) {
          if (vues.has(s.siren)) continue;
          vues.add(s.siren);
          examinees++;
          if (s.anneeCreation !== undefined && annee - s.anneeCreation < AGE_MINIMAL) continue;
          trouvees.push({ societe: s, profil: situer(vendeur, s), metier: m });
        }
      } catch (e) {
        derniereErreur = e;
        suivre({ profil, libelle: libelleProfil(profil, m), metier: m, trouvees: 0, echec: true, candidats: [] });
      }
    }
  }
  if (tentes > 0 && reussis === 0) throw derniereErreur instanceof RegistreIndisponible ? derniereErreur : new RegistreIndisponible(derniereErreur instanceof Error ? derniereErreur.message : "registre");

  const ordre: ProfilRepreneur[] = ["departement", "region", "national"];
  // Un vendeur de plus de cinquante personnes ne sera repris que par une société établie : les plus anciennes sont lues d'abord.
  const ordonnees = ordonnerALire(trouvees, annee, (rangDe(vendeur) ?? 0) >= 3);
  const lireProfils = (liste: typeof trouvees) => parGroupes(liste, 8, async (t) => ({ ...t, societe: (await chercherProfil(t.societe.siren).catch(() => null)) ?? t.societe }));
  let profils = await lireProfils(ordonnees.slice(0, PROFILS_MAX));
  // La plupart des sociétés du métier sont plus petites que le vendeur : si la première vague en laisse trop peu, on lit la suivante.
  const possibles = profils.filter((t) => examiner(vendeur, t.societe, t.profil, t.metier).retenu).length;
  if (possibles < CANDIDATS_VISES && ordonnees.length > PROFILS_MAX) {
    profils = [...profils, ...(await lireProfils(ordonnees.slice(PROFILS_MAX, PROFILS_MAX + PROFILS_SUPPLEMENT)))];
  }

  const lots: { profil: ProfilRepreneur; metier: Metier; societes: Societe[] }[] = [];
  for (const m of metiers) {
    for (const profil of ordre) {
      const duLot = profils.filter((t) => t.profil === profil && t.metier.code === m.code);
      if (duLot.length === 0) continue;
      lots.push({ profil, metier: m, societes: duLot.map((t) => t.societe) });
      suivre({ profil, libelle: libelleProfil(profil, m), metier: m, trouvees: duLot.length, candidats: duLot.map((t) => examiner(vendeur, t.societe, profil, m)) });
    }
  }

  // Les concurrents directs : placés en tête des lots, pour qu'un doublon trouvé aussi par son code garde cette qualité.
  const concurrents = (await directs.catch(() => [])).filter((s) => retenable(vendeur, s) && !exclus.has(s.siren));
  const meme: Metier = { ...(metiers.find((m) => m.lien === "meme") ?? metiers[0]), lien: "meme" };
  for (const profil of ordre) {
    const societes = concurrents.filter((s) => situer(vendeur, s) === profil);
    if (societes.length) lots.unshift({ profil, metier: meme, societes });
  }
  examinees += concurrents.filter((s) => !vues.has(s.siren)).length;
  // Les acheteurs actifs trouvés sur le web arrivent avec les concurrents : ils sont classés en acheteurs, pas en concurrents.
  const actifs = new Map(concurrents.filter((s) => s.acquereurWeb).map((s) => [s.siren, s.acquereurWeb!] as const));
  const directsVus = new Set(concurrents.filter((s) => !s.acquereurWeb).map((s) => s.siren));

  // Un deal en amène un autre : les repreneurs qui ont dit oui à Shlomo sur un dossier du même métier, ou dit qu'ils cherchent ce métier,
  // sont relus au registre et mis en tête des lots, même si la recherche par code ne les a pas trouvés.
  const chauds = chaudsPour(await chaudsLus, contexte, vendeur.siren, exclus).filter((c) => !directsVus.has(c.siren) && !actifs.has(c.siren));
  const fichesChaudes = (await parGroupes(chauds, 4, (c) => chercherSociete(c.siren).catch(() => null))).filter((x): x is Societe => Boolean(x) && retenable(vendeur, x!));
  for (const x of fichesChaudes) lots.unshift({ profil: situer(vendeur, x), metier: meme, societes: [x] });
  examinees += fichesChaudes.filter((x) => !vues.has(x.siren)).length;

  // Ce que Shlomo sait de chaque candidat, lu en une fois. Qui a déjà dit non pour une raison qui vaut encore ici
  // (métier, taille, région, date de retour, opposition) sort des lots : il ne sera ni lu, ni proposé.
  const juges = new Map<string, Verdict>();
  const jugerTous = async (sirens: string[]) => {
    if (!memoire || sirens.length === 0) return;
    const lu = await memoire.lire(sirens).catch(() => ({}) as Record<string, never>);
    for (const n of sirens) juges.set(n, juger(lu[n], contexte));
  };
  await jugerTous([...new Set(lots.flatMap((l) => l.societes.map((x) => x.siren)))]);
  const ecarte = (n: string) => Boolean(juges.get(n)?.ecarte);
  for (const l of lots) l.societes = l.societes.filter((x) => !ecarte(x.siren));

  // Premier classement sur les profils, puis lecture de la fiche complète des meilleurs : leurs comptes départagent.
  let { lues: premiers, fiches } = await approfondir(vendeur, lots, classer(vendeur, lots, FICHES_PLAFOND, directsVus, undefined, actifs), directsVus, undefined, undefined, actifs);
  // Toujours moins de dix après les fiches (KCP, Croydon : 45 profils lus, tous en ville, 9 repreneurs gardés) :
  // on lit la seconde vague de profils, plus loin, puis les fiches de ses meilleurs. Les fiches déjà lues ne coûtent rien de plus.
  const gardes = () => classer(vendeur, lots.map((l) => ({ ...l, societes: l.societes.filter((s) => premiers.some((r) => r.societe.siren === s.siren)).map((s) => fiches.get(s.siren) ?? s) })), CANDIDATS_VISES, directsVus, undefined, actifs).length;
  if (profils.length <= PROFILS_MAX && ordonnees.length > profils.length && gardes() < CANDIDATS_VISES) {
    const suite = await lireProfils(ordonnees.slice(profils.length, profils.length + PROFILS_SUPPLEMENT));
    profils = [...profils, ...suite];
    for (const m of metiers) {
      for (const profil of ordre) {
        const duLot = suite.filter((t) => t.profil === profil && t.metier.code === m.code);
        if (duLot.length === 0) continue;
        lots.push({ profil, metier: m, societes: duLot.map((t) => t.societe) });
        suivre({ profil, libelle: libelleProfil(profil, m), metier: m, trouvees: duLot.length, candidats: duLot.map((t) => examiner(vendeur, t.societe, profil, m)) });
      }
    }
    const dejaLues = fiches;
    // Les candidats déjà lus sont classés sur leur fiche : ceux qu'elle a écartés ne reprennent pas la place des nouveaux.
    const connus = lots.map((l) => ({ ...l, societes: l.societes.map((s) => dejaLues.get(s.siren) ?? s) }));
    ({ lues: premiers, fiches } = await approfondir(vendeur, lots, classer(vendeur, connus, FICHES_PLAFOND + FICHES_MAX, directsVus, undefined, actifs), directsVus, (n) => (dejaLues.has(n) ? Promise.resolve(dejaLues.get(n)!) : chercherSociete(n).catch(() => null)), FICHES_PLAFOND + FICHES_MAX, actifs));
  }
  let complets = lots.map((l) => ({ ...l, societes: l.societes.filter((s) => premiers.some((r) => r.societe.siren === s.siren)).map((s) => fiches.get(s.siren) ?? s) }));

  // Les acheteurs avérés : quand une société du métier a été rachetée par un groupe, c'est ce groupe qui a déjà acheté dans le métier.
  // Il prend la place de sa filiale : c'est lui qui décide du prochain rachat.
  // Méthode Shlomo, acheteurs en série : on regarde aussi le registre des contrôles des sociétés dont on n'a lu que le profil
  // (souvent trop petites pour racheter, ce sont elles qu'on rachète), et un groupe qui en a racheté plusieurs passe devant.
  const rachats = new Map<string, Rachat>();
  for (const f of fiches.values()) if (f.rachetee) rachats.set(f.siren, f.rachetee);
  const aScruter = profils
    .filter((t) => !fiches.has(t.societe.siren) && t.societe.active !== false && (t.societe.anneeCreation === undefined || annee - t.societe.anneeCreation >= 2))
    .slice(0, CONTROLES_MAX);
  await parGroupes(aScruter, 8, async (t) => {
    const r = await chercherRachat(t.societe).catch(() => undefined);
    if (r) rachats.set(t.societe.siren, r);
  });
  const series = acheteursEnSerie(rachats, vendeur, exclus);
  const acheteurs = new Map<string, number>();
  const nombres = new Map<string, number>();
  const filiales = new Set<string>();
  const parNumero = new Map([...series].slice(0, ACHETEURS_MAX));
  const lus = await parGroupes([...parNumero.keys()], 4, (n) => chercherSociete(n).catch(() => null));
  for (const parent of lus) {
    if (!parent) continue;
    const serie = parNumero.get(parent.siren);
    if (!serie || !acheteurAvere(parent, serie.derniere) || memeGroupe(vendeur, parent)) continue;
    // Le métier et le lot de sa filiale la plus récente : c'est par elle qu'il entre dans le métier du vendeur.
    const filiale = serie.filiales[0];
    const lot = complets.find((l) => l.societes.some((x) => x.siren === filiale)) ?? (() => {
      const t = profils.find((x) => x.societe.siren === filiale);
      return t ? { profil: t.profil, metier: t.metier, societes: [] as Societe[] } : undefined;
    })();
    if (!lot) continue;
    acheteurs.set(parent.siren, Number(serie.derniere.slice(0, 4)));
    nombres.set(parent.siren, serie.filiales.length);
    for (const f of serie.filiales) filiales.add(f);
    complets.unshift({ profil: situer(vendeur, parent), metier: lot.metier, societes: [parent] });
  }
  complets = complets.map((l) => ({ ...l, societes: l.societes.filter((x) => !filiales.has(x.siren)) }));
  examinees += acheteurs.size;
  // Les groupes acheteurs ajoutés ici passent aussi par la mémoire.
  await jugerTous([...acheteurs.keys()].filter((n) => !juges.has(n)));
  complets = complets.map((l) => ({ ...l, societes: l.societes.filter((x) => !ecarte(x.siren)) }));
  // On classe large, puis la mémoire (oui passés, silences) et l'apprentissage ajustent les notes avant de garder les dix premiers :
  // un repreneur connu classé onzième sans elle peut ainsi entrer dans la liste.
  const apprentissage = await apprentissageLu;
  const classes = classer(vendeur, complets, memoire ? 40 : 10, directsVus, acheteurs, actifs)
    .map((r) => enSerie(r, nombres.get(r.societe.siren) ?? 0))
    .map((r) => avecApprentissage(avecMemoire(r, juges.get(r.societe.siren)), apprentissage, libelleProfil(r.profil, r.metier)));
  const ecartes = [...juges.values()].filter((v) => v.ecarte).length;
  return { repreneurs: classes.sort((a, b) => b.score - a.score).slice(0, 10), examinees, memoire: { ecartes, chauds: fichesChaudes.length } };
}

/** Au plus trente registres des contrôles lus en plus : un appel chacun, dans la limite du registre (600 par cinq minutes). */
const CONTROLES_MAX = 30;

/**
 * Regroupe les rachats par groupe acheteur : combien de sociétés du métier il a rachetées, et la plus récente.
 * Les plus actifs d'abord, puis les plus récents. Jamais le vendeur, ni un groupe déjà présenté.
 */
export function acheteursEnSerie(rachats: ReadonlyMap<string, Rachat>, vendeur: Societe, exclus: ReadonlySet<string> = new Set()): Map<string, { filiales: string[]; derniere: string }> {
  const groupes = new Map<string, { filiales: { siren: string; le: string }[] }>();
  for (const [siren, r] of rachats) {
    if (!r.numero || r.numero === vendeur.siren || exclus.has(r.numero) || siren === vendeur.siren) continue;
    const g = groupes.get(r.numero) ?? { filiales: [] };
    g.filiales.push({ siren, le: r.le });
    groupes.set(r.numero, g);
  }
  return new Map(
    [...groupes]
      .map(([n, g]) => {
        const tries = g.filiales.sort((a, b) => b.le.localeCompare(a.le));
        return [n, { filiales: tries.map((f) => f.siren), derniere: tries[0].le }] as const;
      })
      .sort((a, b) => b[1].filiales.length - a[1].filiales.length || b[1].derniere.localeCompare(a[1].derniere)),
  );
}

/** Un groupe qui a racheté plusieurs sociétés du métier le dit dans sa raison, et passe devant celui qui n'en a racheté qu'une. */
export function enSerie(r: Repreneur, nombre: number): Repreneur {
  if (nombre < 2) return r;
  const raisons = r.raisons.map((x) => (/^Has already bought a company in your trade \((\d{4})\)$/.test(x) ? x.replace(/\)$/, `; ${nombre} in all`) + ")" : x));
  return { ...r, score: Math.min(97, r.score + Math.min(8, 4 * (nombre - 1))), raisons };
}


/**
 * Où chercher, du plus proche au plus loin : la ville du vendeur, son comté, puis tout le pays.
 * Le registre rend les sociétés d'un métier dans un ordre quelconque, et la plupart sont des sociétés d'une ou deux personnes
 * (Barry Ives, transporteur : sur 76 000 sociétés de transport routier, les premières rendues sont des chauffeurs à leur compte).
 * Au-delà de la ville, on ne demande donc que des sociétés établies, celles qui ont une équipe et des comptes :
 * plus de quinze ans pour un vendeur de plus de dix personnes, plus de huit ans sinon.
 */
export function cerclesDeRecherche(vendeur: Societe, annee = new Date().getFullYear()): { lieu?: string; maximum: number; creeeAvant?: number; profil: ProfilRepreneur }[] {
  const ville = vendeur.ville?.trim();
  const comte = vendeur.comte?.trim();
  const etabli = annee - ((rangDe(vendeur) ?? 0) >= 2 ? 15 : 8);
  return [
    ...(ville ? [{ lieu: ville, maximum: 150, profil: "departement" as const }] : []),
    ...(comte && comte.toLowerCase() !== ville?.toLowerCase() ? [{ lieu: comte, maximum: 150, creeeAvant: (rangDe(vendeur) ?? 0) >= 2 ? etabli : undefined, profil: "region" as const }] : []),
    { maximum: 300, creeeAvant: etabli, profil: "national" as const },
  ];
}

/** Fiches complètes lues d'emblée, puis par tranches, jusqu'à dix repreneurs retenus ou ce plafond (une fiche coûte cinq appels au registre). */
const FICHES_PLAFOND = 28;
const TRANCHE_FICHES = 8;

/**
 * Lit la fiche complète des candidats dans l'ordre du classement, jusqu'à en garder dix.
 * Le profil seul trompe souvent : une société qui dépose des comptes « small » peut n'avoir que cinq salariés,
 * et sa fiche l'écarte (Barry Ives : sur douze fiches lues, cinq repreneurs gardés). On lit donc la tranche suivante tant qu'il en manque.
 */
export async function approfondir(
  vendeur: Societe,
  lots: { profil: ProfilRepreneur; metier: Metier; societes: Societe[] }[],
  candidats: Repreneur[],
  directs: Set<string>,
  lire: (siren: string) => Promise<Societe | null> = (n) => chercherSociete(n).catch(() => null),
  plafond = FICHES_PLAFOND,
  actifs: ReadonlyMap<string, "groupe" | "fonds"> = new Map(),
): Promise<{ lues: Repreneur[]; fiches: Map<string, Societe> }> {
  const fiches = new Map<string, Societe>();
  let lus = 0;
  while (lus < candidats.length && lus < plafond) {
    const tranche = candidats.slice(lus, Math.min(plafond, lus + (lus === 0 ? FICHES_MAX : TRANCHE_FICHES)));
    await parGroupes(tranche, 4, async (r) => {
      const fiche = await lire(r.societe.siren);
      if (fiche) fiches.set(fiche.siren, fiche);
    });
    lus += tranche.length;
    const lues = new Set(candidats.slice(0, lus).map((r) => r.societe.siren));
    const gardes = classer(vendeur, lots.map((l) => ({ ...l, societes: l.societes.filter((s) => lues.has(s.siren)).map((s) => fiches.get(s.siren) ?? s) })), CANDIDATS_VISES, directs, undefined, actifs);
    if (gardes.length >= CANDIDATS_VISES) break;
  }
  return { lues: candidats.slice(0, lus), fiches };
}

/** Au plus quatre groupes lus en plus : une fiche complète coûte cinq appels au registre. */
const ACHETEURS_MAX = 4;

/**
 * Un groupe qui a pris le contrôle d'une société est un acheteur avéré s'il existait avant (deux ans au moins),
 * ou si son nom dit un véhicule de rachat (Bidco, Topco, Acquisitions). Une holding créée l'année même
 * par les propriétaires de la société est une réorganisation, pas un rachat.
 */
export function acheteurAvere(parent: Societe, le: string): boolean {
  if (!parent.active || parent.horsParcours) return false;
  if (/\b(bidco|topco|midco|acquisitions?)\b/i.test(parent.nom)) return true;
  return parent.anneeCreation !== undefined && Number(le.slice(0, 4)) - parent.anneeCreation >= 2;
}

/**
 * L'ordre dans lequel les candidats rendus par la recherche sont lus (une quarantaine au plus, faute de mieux sans base locale).
 * Les plus proches d'abord, le métier du vendeur avant les voisins. Dans chaque groupe, les noms de groupe d'abord (« Group »,
 * « Holdings » : souvent des sociétés qui en ont déjà réuni plusieurs), puis les âges en alternance (3 à 9 ans, 10 à 24 ans,
 * 25 ans et plus) : une société de huit ans en pleine croissance n'est plus systématiquement lue après une société de quarante ans.
 */
export function ordonnerALire<T extends { societe: Societe; profil: ProfilRepreneur; metier: Metier }>(trouvees: T[], annee = new Date().getFullYear(), anciennesDAbord = false): T[] {
  const ordre: ProfilRepreneur[] = ["departement", "region", "national"];
  const groupes = new Map<string, T[]>();
  for (const t of trouvees) {
    const cle = `${ordre.indexOf(t.profil)}-${t.metier.lien === "voisin" ? 1 : 0}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), t]);
  }
  const rendu: T[] = [];
  for (const cle of [...groupes.keys()].sort()) {
    const liste = groupes.get(cle)!;
    const nomDeGroupe = (t: T) => /\b(group|holdings?)\b/i.test(t.societe.nom);
    rendu.push(...liste.filter(nomDeGroupe));
    const age = (t: T) => (t.societe.anneeCreation === undefined ? 15 : annee - t.societe.anneeCreation);
    const tranches = [(a: number) => a < 10, (a: number) => a >= 10 && a < 25, (a: number) => a >= 25].map((dans) => liste.filter((t) => !nomDeGroupe(t) && dans(age(t))).sort((a, b) => age(b) - age(a)));
    if (anciennesDAbord) rendu.push(...tranches[2], ...tranches[1], ...tranches[0]);
    else for (let i = 0; tranches.some((t) => i < t.length); i++) for (const t of tranches) if (t[i]) rendu.push(t[i]);
  }
  return rendu;
}
