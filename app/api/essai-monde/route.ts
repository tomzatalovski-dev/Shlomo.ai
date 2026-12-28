import { chercherAcquereurs } from "@/lib/acquereurs";
import { clore, ouvrir } from "@/lib/compteur";
import { tropDappels } from "@/lib/limite";
import type { Societe } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Branche d'essai, jamais fusionnée : trois sociétés fixées ici, et seulement sur une version d'essai.
const CAS: Record<string, { s: Partial<Societe>; texte?: string; metiers: string[] }> = {
  glentons: { s: { siren: "08929153", nom: "GLENTONS BAKERY LIMITED", ville: "Ashington", comte: "Northumberland", effectif: "84 employees", trancheEffectif: "2" }, texte: "Family bakery making bread, savouries and cakes, sold in its own shops in Northumberland and to wholesale customers.", metiers: ["Manufacture of bread; fresh pastry goods and cakes"] },
  kcp: { s: { siren: "01594750", nom: "K.C.P. COMPUTER SERVICES LIMITED", ville: "South Croydon", comte: "Surrey", effectif: "4 employees", trancheEffectif: "1" }, texte: "IT support and managed computer services for small businesses.", metiers: ["Computer consultancy activities"] },
  sel: { s: { siren: "05169406", nom: "CORNISH SEA SALT COMPANY LIMITED", ville: "Helston", effectif: "54 employees", trancheEffectif: "2" }, texte: "Harvests sea salt by hand in Cornwall and sells flakes, flavoured salts and seasonings to retailers, food service and food manufacturers.", metiers: ["Extraction of salt", "Manufacture of condiments and seasonings"] },
};

export async function GET(requete: Request) {
  if (process.env.VERCEL_ENV !== "preview") return new Response("Not found", { status: 404 });
  if (tropDappels("essai-monde", 12, 3_600_000)) return new Response("Trop d'essais", { status: 429 });
  const cas = CAS[new URL(requete.url).searchParams.get("cas") ?? ""];
  if (!cas) return new Response("Cas inconnu", { status: 400 });
  process.env.REPRENEURS_MONDE = "oui";
  const releve = ouvrir();
  const debut = Date.now();
  const r = await chercherAcquereurs({ active: true, dirigeants: [], finances: [], ...cas.s } as unknown as Societe, cas.texte, cas.metiers);
  const t = (globalThis as { __trace?: { texte: string | null; requetes: string[]; pages: unknown[] } }).__trace;
  return Response.json({ secondes: Math.round((Date.now() - debut) / 1000), etrangers: r?.etrangers ?? null, nommes: r?.nommes, requetes: t?.requetes, pages: t?.pages.length, texte: t?.texte, erreur: (globalThis as { __err?: string }).__err, conso: clore(releve) });
}
