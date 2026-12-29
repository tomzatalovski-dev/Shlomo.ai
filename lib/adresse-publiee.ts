import { domaineDe } from "./coordonnees";
import { decoderEntites, lectureInterdite, lirePage, pagesLegales, texteBrut } from "./site";

/** Les boîtes générales d'une société, de la plus à la moins proche de la direction. Jamais celles du service client, des ventes, des candidatures ou des données personnelles. */
const BOITES = ["info", "enquiries", "enquiry", "inquiries", "office", "hello", "contact", "contactus", "admin", "mail", "reception", "general"];

const sansPonctuation = (t: string) => t.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const sansForme = (nom: string) => sansPonctuation(nom).replace(/\b(the|limited|ltd|llp|plc|uk|group|holdings?|company|co)\b/g, " ").replace(/\s+/g, " ").trim();

/** Vrai si le site parle bien de cette société : son numéro ou son nom y figure. Un site confondu ferait écrire à une autre société. */
export function siteDeLaSociete(texte: string, domaine: string, societe: { nom: string; siren?: string }): boolean {
  if (societe.siren && new RegExp(`(?<![0-9a-z])${societe.siren.replace(/^0+/, "0*")}(?!\\d)`, "i").test(texte)) return true;
  const nom = sansForme(societe.nom);
  if (nom.length < 4) return false;
  return ` ${sansPonctuation(texte)} `.includes(` ${nom} `) || domaine.split(".")[0].replace(/-/g, "") === nom.replace(/ /g, "");
}

/** L'adresse générale écrite sur les pages lues, au nom de domaine de la société. Une adresse nominative n'est jamais prise : seul le service de coordonnées en fournit. */
export function adresseGenerale(html: string, domaine: string): string | undefined {
  const vues = [...decoderEntites(html).matchAll(/([a-z0-9._-]{2,40})@([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)]
    .filter((m) => m[2].toLowerCase().replace(/^www\./, "") === domaine)
    .map((m) => m[1].toLowerCase());
  const boite = BOITES.find((b) => vues.includes(b));
  return boite ? `${boite}@${domaine}` : undefined;
}

/**
 * Quand le service ne trouve pas le dirigeant : l'adresse générale que la société publie elle-même (« info@… »).
 * Gratuit. Respecte le robots.txt, et rend undefined si le site n'est pas sûrement le sien.
 */
export async function adressePubliee(societe: { nom: string; siren?: string }, site?: string | null): Promise<string | undefined> {
  const domaine = domaineDe(site);
  if (!domaine) return undefined;
  const lire = (hote: string, chemin = "", delai = 7000) => lirePage(`https://${hote}/${chemin}`, delai).catch(() => null);
  const [robots, nu, www] = await Promise.all([lire(domaine, "robots.txt", 4000), lire(domaine), lire(`www.${domaine}`)]);
  if (robots && lectureInterdite(robots)) return undefined;
  const accueil = nu ?? www;
  if (!accueil) return undefined;
  const hote = nu ? domaine : `www.${domaine}`;
  const chemins = [...new Set(["contact", "contact-us", ...pagesLegales(accueil, domaine)])].slice(0, 8);
  const pages = [accueil, ...(await Promise.all(chemins.map((c) => lire(hote, c))))].filter((p): p is string => Boolean(p));
  if (!siteDeLaSociete(pages.map(texteBrut).join(" "), domaine, societe)) return undefined;
  return adresseGenerale(pages.join("\n"), domaine);
}
