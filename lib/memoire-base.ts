import { lireChauds, lireIssues, lireMemoire } from "./base";
import { apprendre, type Apprentissage, type SourceMemoire } from "./memoire";

/** L'apprentissage change au rythme des réponses, pas des visites : on le recalcule au plus toutes les dix minutes. */
const DUREE = 10 * 60_000;
let enCache: { le: number; a: Apprentissage | null } | null = null;

/**
 * La mémoire telle que la recherche de repreneurs la lit, avec la clé du serveur.
 * Une panne de la base ne bloque jamais une recherche : sans mémoire, elle classe comme avant.
 * `essais` : lire aussi ce qui vient des dossiers d'essai (seulement pour un dossier d'essai).
 */
export function sourceMemoire(essais = false): SourceMemoire | undefined {
  const cle = process.env.CLE_SERVEUR ?? "";
  if (!cle) return undefined;
  return {
    lire: async (sirens) => (await lireMemoire(cle, sirens, essais).catch(() => null)) ?? {},
    chauds: async () => (await lireChauds(cle, essais).catch(() => null)) ?? [],
    apprentissage: async () => {
      if (enCache && Date.now() - enCache.le < DUREE) return enCache.a;
      const issues = await lireIssues(cle).catch(() => null);
      const a = issues ? apprendre(issues) : null;
      enCache = { le: Date.now(), a };
      return a;
    },
  };
}
