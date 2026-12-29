import { SITE } from "./marque";

/**
 * Adresse du site à mettre dans les liens envoyés par courriel (tableau de bord, accord, lien court).
 * On ne recopie jamais telle quelle l'adresse de la requête : un en-tête « Host » trafiqué pourrait sinon
 * glisser le lien secret d'un vendeur vers un autre site. Seuls les hôtes connus sont gardés.
 */
const PAR_DEFAUT = SITE;
const CONNUS = [/^shlomo-ai\.vercel\.app$/, /^(www\.)?shlomo\.uk$/, /^shlomo-ai-[a-z0-9-]+-elx-team\.vercel\.app$/, /^localhost(:\d+)?$/, /^127\.0\.0\.1(:\d+)?$/];

export function origineSure(requete: Request | string): string {
  const reglee = (process.env.ORIGINE_SITE ?? "").trim().replace(/\/+$/, "");
  if (/^https:\/\/[a-z0-9.-]+$/i.test(reglee)) return reglee;
  try {
    const u = new URL(typeof requete === "string" ? requete : requete.url);
    return CONNUS.some((r) => r.test(u.host)) ? u.origin : PAR_DEFAUT;
  } catch {
    return PAR_DEFAUT;
  }
}

/** La même règle pour une page, qui ne reçoit que les en-têtes. */
export const origineDesEntetes = (h: { get: (nom: string) => string | null }): string => origineSure(`${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? ""}`);
