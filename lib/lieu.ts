/**
 * Le registre britannique écrit souvent les noms et les villes en capitales : on les rend lisibles.
 */
const PETITS_MOTS = new Set(["of", "on", "upon", "in", "the", "and", "le", "by", "under", "next", "de", "la"]);
const SIGLES = /^(UK|GB|PLC|LLP|LP|CIC|II|III|IV|[B-DF-HJ-NP-TV-Z]{2,4})$/;

/** « STOKE-ON-TRENT » devient « Stoke-on-Trent ». */
export function enMinuscules(ville: string): string {
  return ville
    .toLowerCase()
    .split(/([\s\-'’]+)/)
    .map((mot, i) => (i > 0 && PETITS_MOTS.has(mot) ? mot : mot.charAt(0).toUpperCase() + mot.slice(1)))
    .join("");
}

/** La ville telle qu'on l'écrit. Les deux autres paramètres sont gardés pour les appels existants. */
export function direVille(ville?: string, _zone?: string, _codePostal?: string): string | undefined {
  if (!ville?.trim()) return undefined;
  return enMinuscules(ville.trim());
}

/** Un nom de société écrit tout en capitales par le registre se lit mieux en minuscules ; un nom déjà composé est laissé tel quel. */
export function nomLisible(nom: string): string {
  if (nom !== nom.toUpperCase() || nom.length < 5) return nom;
  return nom
    .split(/(\s+|\(|\))/)
    .map((mot) => (mot === "LTD" ? "Ltd" : /[.&\d]/.test(mot) || SIGLES.test(mot) ? mot : enMinuscules(mot)))
    .join("")
    .replace(/\bLtd\b/g, "Ltd");
}
