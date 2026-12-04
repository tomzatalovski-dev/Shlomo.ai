import type { Societe } from "./types";

/** Ramène un nom à ses lettres et chiffres, sans accent ni forme juridique : « La Fourche SAS » devient « lafourche ». */
export function normaliser(nom: string): string {
  return nom
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(limited|ltd|plc|llp|lp|cic|company|co|group|holdings?|uk|the)\b/g, " ")
    .replace(/[^a-z0-9]/g, "");
}

/** Noms sous lesquels chercher la société : celui lu par l'IA, les morceaux du titre, le nom de domaine. */
export function nomsCandidats(domaine: string, titre?: string, nomLu?: string): string[] {
  const noms: string[] = [];
  if (nomLu) noms.push(nomLu);
  for (const morceau of (titre ?? "").split(/[|·•:–—]| - /)) {
    const m = morceau.trim();
    if (m && m.split(/\s+/).length <= 4) noms.push(m);
  }
  const racine = domaine.replace(/^www\./, "").split(".")[0];
  if (racine) noms.push(racine.replace(/-/g, " "));
  const vus = new Set<string>();
  return noms.filter((n) => {
    const cle = normaliser(n);
    if (cle.length < 3 || vus.has(cle)) return false;
    vus.add(cle);
    return true;
  }).slice(0, 3);
}

/** Noms portés par une fiche du registre : « ALAN (ALAN SA) » donne « alan » et « alan ». */
function nomsDe(s: Societe): string[] {
  const dedans = [...s.nom.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]);
  return [s.nom.replace(/\([^)]*\)/g, " "), ...dedans].map(normaliser).filter(Boolean);
}

/** Dit à quel point une fiche du registre correspond au site : nom, puis adresse retrouvée dans le texte du site. */
export function correspondance(s: Societe, candidat: string, texteSite: string): number {
  const c = normaliser(candidat);
  if (!c) return 0;
  let note = 0;
  for (const n of nomsDe(s)) {
    if (n === c) note = Math.max(note, 3);
    else if (c.length >= 4 && (n.startsWith(c) || c.startsWith(n)) && n.length >= 4) note = Math.max(note, 2);
    else if (c.length >= 5 && n.includes(c)) note = Math.max(note, 1);
  }
  if (note === 0) return 0;
  if (s.codePostal && texteSite.includes(s.codePostal)) note += 2;
  else if (s.ville && s.ville.length >= 4 && normaliser(texteSite).includes(normaliser(s.ville))) note += 1;
  return note;
}

/**
 * Choisit la société du site parmi les fiches du registre.
 * `sure` n'est donné que si une seule fiche porte ce nom exact et que son adresse figure sur le site.
 * Sinon, les fiches plausibles sont proposées au vendeur, qui choisit ; s'il n'y en a pas, il saisit son SIREN.
 */
export function choisirSociete(fiches: { candidat: string; societes: Societe[]; lu?: boolean }[], texteSite: string): { sure?: Societe; propositions: Societe[] } {
  const notes = new Map<string, { societe: Societe; note: number }>();
  for (const f of fiches) {
    for (const s of f.societes) {
      if (s.entrepreneurIndividuel) continue;
      const note = correspondance(s, f.candidat, texteSite);
      if (note > (notes.get(s.siren)?.note ?? 0)) notes.set(s.siren, { societe: s, note });
    }
  }
  // À note égale, la plus grande d'abord : une société qui a un site est rarement la plus petite de ses homonymes.
  const taille = (s: Societe) => Number(s.trancheEffectif) || 0;
  const classees = [...notes.values()].sort((a, b) => b.note - a.note || taille(b.societe) - taille(a.societe));
  const [premiere, seconde] = classees;
  let sure = premiere && premiere.note >= 4 && (!seconde || seconde.note < premiere.note) ? premiere.societe : undefined;
  // Le nom légal écrit sur le site lui-même (pied de page, conditions), porté à l'identique par une seule société active : c'est elle.
  if (!sure) {
    const lus = fiches.filter((f) => f.lu && /\b(limited|ltd|llp|plc)\b/i.test(f.candidat));
    const exactes = new Map<string, Societe>();
    for (const f of lus) for (const s of f.societes) if (s.active && normaliser(s.nom) === normaliser(f.candidat)) exactes.set(s.siren, s);
    if (exactes.size === 1) sure = [...exactes.values()][0];
  }
  // On ne propose que ce qui a une vraie chance d'être la bonne : l'adresse figure sur le site,
  // ou le nom exact n'est porté que par une ou deux sociétés. Trois homonymes au hasard n'aident personne.
  const memeNom = classees.filter((c) => c.note >= 3);
  const proposees = classees.filter((c) => c.note >= 4 || (c.note === 3 && memeNom.length <= 2));
  return { sure, propositions: proposees.slice(0, 3).map((c) => c.societe) };
}

/** Distance d'édition entre deux textes courts (lettres ajoutées, retirées ou changées). */
function distance(a: string, b: string): number {
  let avant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const ligne = [i];
    for (let j = 1; j <= b.length; j++) ligne[j] = Math.min(avant[j] + 1, ligne[j - 1] + 1, avant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    avant = ligne;
  }
  return avant[b.length];
}

/**
 * Ressemblance, de 0 à 1, entre le nom tapé par le vendeur et un nom du registre, fautes de frappe comprises :
 * « whiton precison » ressemble à 0,87 à « WHITTON PRECISION LIMITED », et à 0,3 à « PRECISION BIM TALENT LTD ».
 */
export function ressemblance(tape: string, registre: string): number {
  const a = normaliser(tape);
  const b = normaliser(registre.replace(/\([^)]*\)/g, " "));
  if (!a || !b) return 0;
  if (a === b) return 1;
  const brute = Math.max(0, 1 - distance(a, b) / Math.max(a.length, b.length));
  // Le début du nom suffit souvent au vendeur (« Pret » pour « PRET A MANGER (EUROPE) LIMITED »).
  if (a.length >= 3 && b.startsWith(a)) return Math.max(brute, 0.8);
  if (a.length >= 5 && b.includes(a)) return Math.max(brute, 0.7);
  return brute;
}

/** Range les fiches trouvées par nom de la plus ressemblante à la moins, et écarte celles qui n'ont presque rien de commun avec la saisie. */
export function rangerParRessemblance<T extends { nom: string }>(tape: string, fiches: T[], seuil = 0.5): T[] {
  return fiches
    .map((f, i) => ({ f, i, r: ressemblance(tape, f.nom) }))
    .filter((x) => x.r >= seuil)
    .sort((x, y) => y.r - x.r || x.i - y.i)
    .map((x) => x.f);
}
