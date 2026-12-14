import type { MetadataRoute } from "next";

/** Pages publiques ouvertes aux moteurs de recherche ; les pages internes et les liens personnels restent fermés. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/leads", "/poste", "/pilotage", "/vendeurs", "/banc", "/lettre", "/lettre-vendeur", "/memoire", "/atelier", "/fiche", "/accord", "/crm", "/suivi", "/r/"],
    },
    sitemap: "https://shlomo.uk/sitemap.xml",
    host: "https://shlomo.uk",
  };
}
