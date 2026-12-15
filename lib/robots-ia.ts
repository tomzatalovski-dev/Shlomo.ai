/**
 * Robots des moteurs de recherche et des IA de recherche (15 déc. 2026).
 * Sert à deux choses : leur ouvrir le site dans robots.txt, et noter leurs passages
 * (Google, Bing, ChatGPT, Claude, Perplexity…) pour que les agents SEO et IA voient qui lit shlomo.uk.
 * Liste tirée du recensement Search Engine Journal (nov. 2026) ; les noms sont ceux annoncés par chaque éditeur.
 */

/** Robots qui indexent pour une recherche (Google, Bing) ou pour les réponses d'une IA. Tous bienvenus. */
export const ROBOTS_BIENVENUS = [
  "Googlebot",
  "Bingbot",
  "Google-Extended",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "Applebot-Extended",
  "DuckAssistBot",
  "Amzn-SearchBot",
  "MistralAI-User",
  "meta-webindexer",
  "CCBot",
] as const;

/** Nom lisible du robot d'après son user-agent, ou null si ce n'est pas un robot suivi. L'ordre compte : le plus précis d'abord. */
const MOTIFS: [RegExp, string][] = [
  [/OAI-SearchBot/i, "ChatGPT (recherche)"],
  [/ChatGPT-User/i, "ChatGPT (lecture pour un utilisateur)"],
  [/GPTBot/i, "OpenAI (entraînement)"],
  [/Claude-SearchBot/i, "Claude (recherche)"],
  [/Claude-User/i, "Claude (lecture pour un utilisateur)"],
  [/ClaudeBot/i, "Claude (entraînement)"],
  [/Perplexity-User/i, "Perplexity (lecture pour un utilisateur)"],
  [/PerplexityBot/i, "Perplexity (recherche)"],
  [/Google-Extended|Gemini/i, "Gemini"],
  [/Googlebot/i, "Google"],
  [/bingbot/i, "Bing (et Copilot, ChatGPT)"],
  [/Applebot/i, "Apple"],
  [/DuckAssistBot/i, "DuckDuckGo"],
  [/Amzn-SearchBot|Amazonbot/i, "Amazon"],
  [/MistralAI/i, "Mistral"],
  [/meta-webindexer|meta-externalagent/i, "Meta AI"],
  [/CCBot/i, "Common Crawl"],
  [/YandexBot/i, "Yandex"],
];

export function robotDe(ua: string | null | undefined): string | null {
  if (!ua) return null;
  for (const [motif, nom] of MOTIFS) if (motif.test(ua)) return nom;
  return null;
}

/** Chemin noté, sans paramètres ni fin de chemin superflue, borné à 40 caractères comme la base l'exige. */
export function cheminRobot(chemin: string): string {
  const propre = chemin.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return propre.slice(0, 40);
}
