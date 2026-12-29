import { createHash, timingSafeEqual } from "node:crypto";
import { sousLePlafond } from "./base";
import { plafondDe, type EtapePayante } from "./plafonds";

/**
 * Première barrière : limite par adresse, gardée en mémoire. Elle ne vaut que pour un serveur ;
 * les routes qui coûtent de l'IA passent en plus par `plafondAtteint`, tenu dans la base.
 */
const appels = new Map<string, number[]>();

export function tropDappels(cle: string, maximum = 10, fenetreMs = 60_000): boolean {
  const maintenant = Date.now();
  const recents = (appels.get(cle) ?? []).filter((t) => maintenant - t < fenetreMs);
  recents.push(maintenant);
  appels.set(cle, recents);
  // Ménage : un serveur qui reste allumé longtemps ne garde pas indéfiniment toutes les adresses vues.
  if (appels.size > 5_000) for (const [k, v] of appels) if (!v.some((t) => maintenant - t < 600_000)) appels.delete(k);
  return recents.length > maximum;
}

/**
 * L'appel vient-il du planificateur de Vercel (en-tête `Authorization: Bearer CRON_SECRET`) ?
 * Comparaison à temps constant : la durée de la réponse ne dit rien du secret.
 */
export function parPlanificateur(requete: Request, secret = process.env.CRON_SECRET ?? ""): boolean {
  if (!secret) return false;
  const recu = Buffer.from(requete.headers.get("authorization") ?? "");
  const attendu = Buffer.from(`Bearer ${secret}`);
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

export function adresseDe(requete: Request): string {
  return requete.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

/** L'adresse n'est jamais écrite en clair dans la base : seule une empreinte courte sert de clé. */
const empreinte = (adresse: string) => createHash("sha256").update(adresse).digest("hex").slice(0, 16);

/**
 * Plafonds tenus dans la base pour une route qui coûte de l'IA : par visiteur et par heure, puis pour tout le site et par jour.
 * Le plafond du site borne la dépense quoi qu'il arrive, même si un robot change d'adresse à chaque appel.
 */
export async function plafondAtteint(route: EtapePayante, requete: Request): Promise<"visiteur" | "site" | false> {
  const { heure: parHeure, jour: parJour } = plafondDe(route);
  if (!(await sousLePlafond(`${route}:${empreinte(adresseDe(requete))}`, 3600, parHeure))) return "visiteur";
  if (!(await sousLePlafond(`${route}:site`, 86400, parJour))) return "site";
  return false;
}

/** Première barrière d'une étape payante, en mémoire : trop d'appels de ce visiteur dans la minute. */
export const tropVite = (route: EtapePayante, requete: Request) => tropDappels(`${route}:${adresseDe(requete)}`, plafondDe(route).minute);

export const messagePlafond = (qui: "visiteur" | "site") =>
  qui === "visiteur" ? "You have run a lot of searches in a short time. Please try again in an hour." : "Shlomo is in high demand today. Please try again tomorrow, or write to us.";
