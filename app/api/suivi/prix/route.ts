import { BaseIndisponible, validerFourchette } from "@/lib/base";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Le vendeur confirme la fourchette de prix que Shlomo pourra annoncer aux repreneurs. */
export async function POST(requete: Request) {
  if (tropDappels(`prix:${adresseDe(requete)}`, 10)) return Response.json({ erreur: "Too many requests. Try again in a moment." }, { status: 429 });
  const c = (await requete.json().catch(() => null)) as { jeton?: unknown; bas?: unknown; haut?: unknown } | null;
  const bas = Math.round(Number(c?.bas));
  const haut = Math.round(Number(c?.haut));
  if (!Number.isFinite(bas) || !Number.isFinite(haut) || bas < 1000 || haut < bas) return Response.json({ erreur: "Enter two amounts, the second at least equal to the first." }, { status: 400 });
  try {
    const fait = await validerFourchette(String(c?.jeton ?? ""), bas, haut);
    return Response.json(fait ? { fait } : { erreur: "These amounts could not be saved." }, { status: fait ? 200 : 409 });
  } catch (e) {
    return Response.json({ erreur: e instanceof BaseIndisponible ? "This could not be saved just now." : "Something went wrong." }, { status: 503 });
  }
}
