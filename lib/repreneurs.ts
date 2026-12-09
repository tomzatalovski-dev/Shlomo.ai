import { chercherSociete, chercherProfil, RegistreIndisponible } from "./registre";
import { chercherParActiviteUK, compterActiviteUK } from "./uk/registre";
import { effectifPublie, rangDe } from "./taille";
import { avecApprentissage, avecMemoire, chaudsPour, contexteDe, juger, type Apprentissage, type SourceMemoire, type Verdict } from "./memoire";
import type { Critere, CandidatMasque, Metier, ProfilRepreneur, Repreneur, RepreneurMasque, RepreneurRevele, Societe } from "./types";

/**
 * Recherche sans IA au registre britannique : les sociétés des activités retenues, de la taille du vendeur ou plus grandes,
 * d'abord dans sa zone postale, puis dans sa région, puis dans le reste du Royaume-Uni.
 * Tout ce qui est affiché vient du registre. Rien n'est supposé.
 * Les profils gardent leurs noms d'origine : « departement » désigne la zone postale (LS pour Leeds), « region » la région, « national » le reste du pays.
 */

const LIEU: Record<ProfilRepreneur, string> = { departement: "your area", region: "your region", national: "elsewhere in the UK" };

/** Libellé d'un repreneur : son lien avec le métier du vendeur, puis sa zone. */
export function libelleProfil(profil: ProfilRepreneur, metier?: Metier): string {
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

export const livres = (n: number) => (Math.abs(n) >= 1_000_000 ? `£${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m` : `£${Math.round(n / 1000)}k`);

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
    // « Direct competitor » est la raison la plus forte : elle reste en titre même si un autre la porte déjà.
    if (/^Direct competitor/.test(r.raisons[0] ?? "")) return r;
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
export function avecConcurrent(r: Repreneur, concurrent: boolean): Repreneur {
  return concurrent ? { ...r, score: Math.min(97, r.score + 15), raisons: [RAISON_CONCURRENT, ...r.raisons], criteres: [...r.criteres, { nom: "Direct competitor", niveau: 3 }] } : r;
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

/** Classe les candidats de plusieurs lots, sans doublon, du meilleur au moins bon. */
export function classer(
  vendeur: Societe,
  lots: { profil: ProfilRepreneur; metier?: Metier; societes: Societe[] }[],
  maximum = 10,
  concurrents: Set<string> = new Set(),
  acheteurs: Map<string, number> = new Map(),
  /** Ce que la mémoire de Shlomo dit de chaque candidat (lib/memoire.ts) : écarté, ou des points et une raison. */
  juges: ReadonlyMap<string, Verdict> = new Map(),
  apprentissage: Apprentissage | null = null,
): Repreneur[] {
  const vus = new Set<string>();
  const retenus: Repreneur[] = [];
  for (const lot of lots) {
    for (const s of lot.societes) {
      if (vus.has(s.siren) || !retenable(vendeur, s)) continue;
      const verdict = juges.get(s.siren);
      // Il a déjà répondu non pour une raison qui vaut encore ici (métier, taille, date de retour, opposition) : on ne le repropose pas.
      if (verdict?.ecarte) continue;
      const direct = concurrents.has(s.siren);
      const achete = acheteurs.get(s.siren);
      // Un repreneur qui a dit oui à Shlomo, ou dit chercher ce métier, est connu : sa taille ne l'écarte pas plus qu'un concurrent.
      const connu = (verdict?.points ?? 0) >= 8;
      const rapport = rapportDeTaille(vendeur, s);
      // Un concurrent direct ou un acheteur avéré reste, quelle que soit sa taille : il a déjà montré qu'il s'intéresse au métier.
      if (!direct && !achete && !connu && ((rapport !== undefined && rapport > RAPPORT_MAXIMAL) || tropPetite(vendeur, s) || rangDe(s) === undefined)) continue;
      vus.add(s.siren);
      const note = avecMemoire(avecRachat(avecConcurrent(noter(vendeur, s, lot.profil, lot.metier), direct), achete), verdict);
      retenus.push(avecApprentissage(note, apprentissage, libelleProfil(lot.profil, lot.metier)));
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
    profil: libelleProfil(r.profil, r.metier),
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
    profil: libelleProfil(r.profil, r.metier),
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
  const contexte = contexteDe(vendeur, metiers, personnes(vendeur), options.dossier);
  // Lus pendant le parcours du registre : les repreneurs déjà chauds chez Shlomo, et ce que les issues passées ont appris.
  const chaudsLus = memoire ? memoire.chauds().catch(() => []) : Promise.resolve([]);
  const apprentissageLu = memoire ? memoire.apprentissage().catch(() => null) : Promise.resolve(null);

  // Le nombre total de sociétés de ces activités donne l'échelle du tri. S'il manque, la recherche continue.
  try {
    const totaux = await Promise.all(metiers.map((m) => compterActiviteUK(m.code).catch(() => undefined)));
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
  const ville = vendeur.ville?.trim();

  for (const m of metiers) {
    for (const lieu of ville ? [ville, undefined] : [undefined]) {
      tentes++;
      try {
        const lu = await chercherParActiviteUK({ sic: m.code, lieu, maximum: lieu ? 150 : 300 });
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
        suivre({ profil: lieu ? "departement" : "national", libelle: libelleProfil(lieu ? "departement" : "national", m), metier: m, trouvees: 0, echec: true, candidats: [] });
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
  const directsVus = new Set(concurrents.map((s) => s.siren));

  // Un deal en amène un autre : les repreneurs qui ont dit oui à Shlomo sur un dossier du même métier, ou dit qu'ils cherchent ce métier,
  // sont relus au registre et mis en tête des lots, même si la recherche par code ne les a pas trouvés.
  const chauds = chaudsPour(await chaudsLus, contexte, vendeur.siren, exclus).filter((c) => !directsVus.has(c.siren));
  const fichesChaudes = (await parGroupes(chauds, 4, (c) => chercherSociete(c.siren).catch(() => null))).filter((s): s is Societe => Boolean(s) && retenable(vendeur, s!));
  for (const s of fichesChaudes) lots.unshift({ profil: situer(vendeur, s), metier: meme, societes: [s] });
  examinees += fichesChaudes.filter((s) => !vues.has(s.siren)).length;

  // Ce que Shlomo sait de chaque candidat, lu en une fois.
  const juges = new Map<string, Verdict>();
  const juger_ = async (sirens: string[]) => {
    if (!memoire || sirens.length === 0) return;
    const lu = await memoire.lire(sirens).catch(() => ({}) as Record<string, never>);
    for (const s of sirens) juges.set(s, juger(lu[s], contexte));
  };
  await juger_([...new Set(lots.flatMap((l) => l.societes.map((s) => s.siren)))]);
  const apprentissage = await apprentissageLu;

  // Premier classement sur les profils, puis lecture de la fiche complète des meilleurs : leurs comptes départagent.
  const premiers = classer(vendeur, lots, FICHES_MAX, directsVus, new Map(), juges, apprentissage);
  const fiches = new Map<string, Societe>();
  await parGroupes(premiers, 4, async (r) => {
    const fiche = await chercherSociete(r.societe.siren).catch(() => null);
    if (fiche) fiches.set(fiche.siren, fiche);
  });
  let complets = lots.map((l) => ({ ...l, societes: l.societes.filter((s) => premiers.some((r) => r.societe.siren === s.siren)).map((s) => fiches.get(s.siren) ?? s) }));

  // Les acheteurs avérés : quand un candidat a été racheté par un groupe, c'est ce groupe qui a déjà acheté dans le métier.
  // Il prend la place de sa filiale : c'est lui qui décide du prochain rachat.
  const acheteurs = new Map<string, number>();
  const filiales = new Set<string>();
  const parents = [...fiches.values()].filter((f) => f.rachetee?.numero && f.rachetee.numero !== vendeur.siren && !exclus.has(f.rachetee.numero) && !memeGroupe(vendeur, f));
  const parNumero = new Map<string, Societe>();
  for (const f of parents) if (!parNumero.has(f.rachetee!.numero!) && parNumero.size < ACHETEURS_MAX) parNumero.set(f.rachetee!.numero!, f);
  const lus = await parGroupes([...parNumero.keys()], 4, (n) => chercherSociete(n).catch(() => null));
  for (const parent of lus) {
    if (!parent) continue;
    const filiale = parNumero.get(parent.siren);
    if (!filiale?.rachetee || !acheteurAvere(parent, filiale.rachetee.le)) continue;
    const lot = complets.find((l) => l.societes.some((s) => s.siren === filiale.siren));
    if (!lot) continue;
    acheteurs.set(parent.siren, Number(filiale.rachetee.le.slice(0, 4)));
    filiales.add(filiale.siren);
    complets.unshift({ profil: situer(vendeur, parent), metier: lot.metier, societes: [parent] });
  }
  complets = complets.map((l) => ({ ...l, societes: l.societes.filter((s) => !filiales.has(s.siren)) }));
  examinees += acheteurs.size;
  await juger_([...acheteurs.keys()].filter((s) => !juges.has(s)));
  const ecartes = [...juges.values()].filter((v) => v.ecarte).length;
  return { repreneurs: classer(vendeur, complets, 10, directsVus, acheteurs, juges, apprentissage), examinees, memoire: { ecartes, chauds: fichesChaudes.length } };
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
