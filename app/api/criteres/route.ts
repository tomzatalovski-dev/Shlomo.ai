import { noterCriteresAcheteur } from "@/lib/base";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Un repreneur dit « pas celle-ci » et ce qu'il rachèterait : le fichier d'acheteurs de Shlomo. Rien ne va au vendeur. */
export async function POST(requete: Request) {
  if (tropDappels(`criteres:${adresseDe(requete)}`, 5)) return Response.json({ erreur: "Too many requests." }, { status: 429 });
  const c = (await requete.json().catch(() => null)) as Record<string, unknown> | null;
  const metiers = texte(c?.metiers, 300);
  if (metiers.length < 3) return Response.json({ erreur: "Tell us at least which kind of business you would buy." }, { status: 400 });
  const fait = await noterCriteresAcheteur(texte(c?.jeton, 40), { metiers, zones: texte(c?.zones, 200), taille: texte(c?.taille, 120), note: texte(c?.note, 1000) }).catch(() => false);
  return Response.json({ fait }, { status: fait ? 200 : 409 });
}
