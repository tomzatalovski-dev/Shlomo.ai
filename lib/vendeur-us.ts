import type { Exploitant } from "./exploitant";
import { lireMontant } from "./estimation";

/**
 * Le vendeur d'une société en ligne américaine. Il n'y a pas de registre public des comptes aux États-Unis : les chiffres viennent de lui.
 * Shlomo le présente à un spécialiste américain et s'arrête là : ni acheteur contacté, ni prix, ni mandat. Au-delà d'une simple présentation,
 * plusieurs États exigent une licence de courtier ; en Floride, elle est exigée même pour trouver le vendeur (Fla. Stat. 475.01 et 475.41).
 * Étude du 28 décembre 2026, doc « Shlomo à l'international ». Ouvert seulement quand PAYS_OUVERTS contient « US ».
 */
export const ETATS_US = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia", "Florida", "Georgia", "Hawaii",
  "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi",
  "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma",
  "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington",
  "West Virginia", "Wisconsin", "Wyoming",
] as const;

/** Les États où même la recherche d'un vendeur contre rémunération demande une licence. */
const ETATS_FERMES: readonly string[] = ["Florida"];

/** Les seuils d'entrée publiés par les places de marché américaines : un an d'activité, 2 000 $ de bénéfice par mois. */
export const BENEFICE_MINIMUM = 24_000;

/**
 * La société américaine qui exploite un site, s'il y en a une. Une « Inc. » dont le texte ne dit pas le pays peut être canadienne :
 * on la garde, et l'État demandé dans le formulaire tranche. Une forme d'un autre pays (GmbH, SAS, Pty Ltd) n'est jamais américaine.
 */
export function exploitantAmericain(exploitants: Exploitant[]): Exploitant | undefined {
  return exploitants.find((e) => e.etranger && (e.pays === "the United States" || (!e.pays && /\b(?:Inc|LLC|L\.L\.C|Corp|Corporation)\.?$/i.test(e.nom))));
}

export type DemandeUS = { domaine: string; societe: string; nom: string; courriel: string; etat: string; enLigne: boolean; depuisUnAn: boolean; chiffreAffaires: number; benefice: number; note: string };

const texte = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\r\n]+/g, " ").trim().slice(0, max) : "");

/** Relit ce que le vendeur a envoyé. Renvoie la demande, ou la phrase à lui montrer. */
export function lireDemandeUS(c: Record<string, unknown> | null): DemandeUS | string {
  const nom = texte(c?.nom, 120);
  const courriel = texte(c?.courriel, 250).toLowerCase();
  const domaine = texte(c?.domaine, 253).toLowerCase();
  const etat = texte(c?.etat, 40);
  if (!/^[a-z0-9.-]+\.[a-z]{2,24}$/.test(domaine)) return "Start again from the home page with your website address.";
  if (nom.length < 2) return "Please give your name.";
  if (!/^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/.test(courriel)) return "Please check your email address.";
  if (!(ETATS_US as readonly string[]).includes(etat)) return "Please choose the state your company is run from.";
  const chiffreAffaires = lireMontant(texte(c?.chiffreAffaires, 30).replace(/\$/g, ""));
  const benefice = lireMontant(texte(c?.benefice, 30).replace(/\$/g, ""));
  if (chiffreAffaires === undefined) return "Type your yearly revenue in dollars, for example 400,000 or 400k.";
  if (benefice === undefined) return "Type your yearly profit in dollars, for example 120,000 or 120k.";
  if (benefice > chiffreAffaires) return "Your profit is higher than your revenue. Please check both figures.";
  return { domaine, societe: texte(c?.societe, 160), nom, courriel, etat, enLigne: c?.enLigne === true, depuisUnAn: c?.depuisUnAn === true, chiffreAffaires, benefice, note: texte(c?.note, 1000) };
}

/** Pourquoi Shlomo ne peut pas présenter cette société aujourd'hui. Rien si elle peut l'être. Aucune coordonnée n'est gardée dans ce cas. */
export function refusUS(d: Pick<DemandeUS, "etat" | "enLigne" | "depuisUnAn" | "benefice">): string | undefined {
  if (ETATS_FERMES.includes(d.etat)) return `${d.etat} requires a broker license for what we do, and we don't hold one. We can't introduce your company. A licensed ${d.etat} business broker can help you.`;
  if (!d.enLigne) return "For now we can only introduce US companies that run online: software, ecommerce, content, apps. A local business sells best through a broker in your state.";
  if (!d.depuisUnAn) return "The US marketplaces we looked at ask for at least one year of trading. Come back once you have passed it.";
  if (d.benefice < BENEFICE_MINIMUM) return "One of the main US marketplaces asks for about $2,000 of profit a month on average. Below that, we don't think an introduction would help you yet.";
  return undefined;
}
