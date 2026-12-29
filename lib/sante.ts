/** Ce que la vérification du matin a trouvé, dit en français simple, avec quoi faire. Liste vide : tout répond. */
export type Constat = { base: boolean; registre: boolean; courriel: boolean; /** Réponse du modèle courant et du modèle fin : 200 si tout va bien, 0 si injoignable, null sans clé. */ ia: number | null; iaFine: number | null };

const direIA = (nom: string, statut: number | null) => {
  if (statut === 200) return null;
  if (statut === null) return `${nom} : aucune clé n'est réglée (ANTHROPIC_API_KEY).`;
  if (statut === 401 || statut === 403) return `${nom} : la clé est refusée. Elle a sans doute expiré : en créer une sur platform.claude.com, la coller dans Vercel (ANTHROPIC_API_KEY), puis redéployer.`;
  if (statut === 0) return `${nom} : le service ne répond pas.`;
  return `${nom} : réponse ${statut}. Vérifier le crédit du compte sur platform.claude.com.`;
};

export function diagnostiquer(c: Constat): string[] {
  const ia = direIA("L'IA", c.ia);
  return [
    c.base ? null : "La base ne répond pas, ou la clé du serveur est fausse (CLE_SERVEUR) : dossiers et signatures sont arrêtés.",
    c.registre ? null : "Companies House ne répond pas : aucune analyse ne peut aboutir.",
    ia,
    // Une seule panne d'IA à la fois : si le modèle courant tombe, le modèle fin tombe avec lui.
    ia ? null : direIA("Le modèle qui écrit les messages", c.iaFine),
    c.courriel ? null : "L'envoi de courriels n'est pas réglé (RESEND_API_KEY, COURRIEL_EXPEDITEUR).",
  ].filter((x): x is string => x !== null);
}
