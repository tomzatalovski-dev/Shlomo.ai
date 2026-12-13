import { BaseIndisponible, enregistrerPreparation } from "@/lib/base";
import { nettoyerPreparation } from "@/lib/dossier-courtier";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Le dirigeant enregistre ses réponses pour le dossier courtier. Seules les réponses valides sont gardées. */
export async function POST(requete: Request) {
  if (tropDappels(`preparation:${adresseDe(requete)}`, 20)) return Response.json({ erreur: "Too many requests. Try again in a moment." }, { status: 429 });
  const c = (await requete.json().catch(() => null)) as { jeton?: unknown; reponses?: unknown } | null;
  try {
    const fait = await enregistrerPreparation(String(c?.jeton ?? ""), nettoyerPreparation(c?.reponses));
    return Response.json(fait ? { fait } : { erreur: "Your answers could not be saved." }, { status: fait ? 200 : 409 });
  } catch (e) {
    return Response.json({ erreur: e instanceof BaseIndisponible ? "This could not be saved just now." : "Something went wrong." }, { status: 503 });
  }
}
