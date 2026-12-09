import { BaseIndisponible, repondreCourtier } from "@/lib/base";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Le dirigeant autorise ou refuse, nom tapé, la remise de son dossier au courtier que Shlomo propose. */
export async function POST(requete: Request) {
  if (tropDappels(`courtier:${adresseDe(requete)}`, 10)) return Response.json({ erreur: "Too many requests. Try again in a moment." }, { status: 429 });
  const c = (await requete.json().catch(() => null)) as { jeton?: unknown; id?: unknown; signataire?: unknown; accord?: unknown } | null;
  const signataire = typeof c?.signataire === "string" ? c.signataire.trim().slice(0, 160) : "";
  if (signataire.length < 3) return Response.json({ erreur: "Type your full name, as on the engagement you signed." }, { status: 400 });
  try {
    const fait = await repondreCourtier(String(c?.jeton ?? ""), Number(c?.id), signataire, c?.accord === true);
    return Response.json(fait ? { fait } : { erreur: "The name must match the one on your signed engagement." }, { status: fait ? 200 : 409 });
  } catch (e) {
    return Response.json({ erreur: e instanceof BaseIndisponible ? "This could not be saved just now." : "Something went wrong." }, { status: 503 });
  }
}
