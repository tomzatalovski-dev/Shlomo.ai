import type { NextFetchEvent, NextRequest } from "next/server";
import { CLE_BASE, URL_BASE } from "./lib/acces-base";
import { cheminRobot, robotDe } from "./lib/robots-ia";

/**
 * Note le passage des robots de Google, Bing et des IA de recherche sur les pages publiques (15 déc. 2026).
 * Ne change jamais la réponse : la page part comme d'habitude, la note s'écrit ensuite, et une panne de la base est ignorée.
 * Rien n'est noté pour une personne : seuls les robots reconnus par leur nom le sont, sans adresse.
 */
export function proxy(requete: NextRequest, evenement: NextFetchEvent) {
  const robot = robotDe(requete.headers.get("user-agent"));
  if (!robot) return;
  evenement.waitUntil(
    fetch(`${URL_BASE}/rest/v1/rpc/noter_passage_robot`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: CLE_BASE },
      body: JSON.stringify({ p_robot: robot, p_chemin: cheminRobot(requete.nextUrl.pathname) }),
      signal: AbortSignal.timeout(3_000),
    }).then(
      () => undefined,
      () => undefined,
    ),
  );
}

/** Pages publiques et fichiers lus par les robots ; jamais l'API, les pages internes ni les fichiers du site. */
export const config = {
  matcher: [
    "/",
    "/brokers",
    "/explore",
    "/a-propos",
    "/accountant",
    "/conditions",
    "/confidentialite",
    "/mentions-legales",
    "/guides/:path*",
    "/blog",
    "/blog/:path*",
    "/robots.txt",
    "/sitemap.xml",
    "/llms.txt",
    "/f028d4356a063a7d3f27b062f392de3f.txt",
  ],
};
