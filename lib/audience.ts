import { HOTE, SITE } from "./marque";
import { createHash } from "node:crypto";

/**
 * Compteur de visites du site, sans cookie ni identifiant posé sur l'appareil (14 déc. 2026).
 * Un visiteur est reconnu le temps d'une journée par une empreinte non réversible (adresse + navigateur + jour + secret) :
 * le lendemain, la même personne a une autre empreinte. Rien n'est écrit en clair, rien n'est suivi d'un jour à l'autre.
 */

/** Pages publiques comptées. Les pages internes (pilotage, centre de commande, poste…) ne le sont jamais. */
const PUBLIQUES = new Set(["/", "/explore", "/brokers", "/buy", "/accountant", "/a-propos", "/conditions", "/confidentialite", "/mentions-legales", "/retrouver", "/suivi", "/suivi/mandat", "/accord", "/fiche"]);

export function cheminCompte(chemin: unknown): string | null {
  if (typeof chemin !== "string") return null;
  const propre = chemin.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (PUBLIQUES.has(propre)) return propre;
  return /^\/blog(\/[a-z0-9-]{1,34})?$/.test(propre) ? propre : null;
}

/** Robots, aperçus de liens et scanners de messagerie : pas des visiteurs. */
const ROBOT = /bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|pagespeed|curl|wget|python|axios|node-fetch|go-http|java\/|vercel|facebookexternalhit|embedly|whatsapp|telegram|discord|skype|proofpoint|mimecast|barracuda|scan/i;
export const estRobot = (ua: string) => !ua || ROBOT.test(ua);

export function appareilDe(ua: string): "téléphone" | "tablette" | "ordinateur" {
  if (/ipad|tablet/i.test(ua)) return "tablette";
  if (/mobi|iphone|android/i.test(ua)) return "téléphone";
  return "ordinateur";
}

/** D'où vient la visite : un marqueur posé dans le lien (?ref= ou ?utm_source=), sinon le site précédent, sinon « direct ». */
export function sourceDe(adresse: unknown, precedente: unknown): string {
  const lire = (u: unknown) => {
    try {
      return typeof u === "string" && u ? new URL(u, SITE) : null;
    } catch {
      return null;
    }
  };
  const page = lire(adresse);
  const marque = page?.searchParams.get("ref") ?? page?.searchParams.get("utm_source");
  if (marque) return marque.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40) || "direct";
  const avant = lire(precedente);
  if (!avant || !/^https?:$/.test(avant.protocol)) return "direct";
  const hote = avant.hostname.replace(/^www\./, "").toLowerCase();
  if (hote === HOTE || hote.endsWith(".vercel.app") || hote === "localhost") return "interne";
  return hote.slice(0, 60);
}

export function empreinteDuJour(adresse: string, ua: string, secret: string, jour = new Date().toISOString().slice(0, 10)): string {
  return createHash("sha256").update(`${jour}|${secret}|${adresse}|${ua}`).digest("hex").slice(0, 16);
}

export function villeDe(entete: string | null): string | null {
  if (!entete) return null;
  try {
    return decodeURIComponent(entete).slice(0, 60);
  } catch {
    return null;
  }
}
