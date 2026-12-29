import { SITE } from "@/lib/marque";
import type { MetadataRoute } from "next";
import { ROBOTS_BIENVENUS } from "@/lib/robots-ia";

/** Pages internes et liens personnels : fermés à tous les robots. */
const FERME = ["/api/", "/leads", "/poste", "/pilotage", "/vendeurs", "/banc", "/lettre", "/lettre-vendeur", "/memoire", "/atelier", "/fiche", "/accord", "/crm", "/suivi", "/r/"];

/**
 * Pages publiques ouvertes à tous les moteurs. Les robots de Google, Bing et des IA de recherche
 * (ChatGPT, Claude, Perplexity, Gemini…) sont nommés un par un : un site qui les cite explicitement
 * ne laisse aucun doute à ceux qui lisent seulement leur propre groupe de règles (15 déc. 2026).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: [...ROBOTS_BIENVENUS], allow: "/", disallow: FERME },
      { userAgent: "*", allow: "/", disallow: FERME },
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
