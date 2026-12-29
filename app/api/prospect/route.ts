import { garderProspect } from "@/lib/base";
import { COURRIEL } from "@/lib/qualite";
import { prevenirEquipe } from "@/lib/courriel";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Un dirigeant laisse son adresse avant le mandat, pour retrouver son dossier plus tard. */
export async function POST(requete: Request) {
  if (tropDappels(`prospect:${adresseDe(requete)}`, 5)) return Response.json({ erreur: "Too many requests." }, { status: 429 });
  const c = (await requete.json().catch(() => null)) as { siren?: unknown; courriel?: unknown } | null;
  const courriel = typeof c?.courriel === "string" ? c.courriel.trim().toLowerCase() : "";
  if (!COURRIEL.test(courriel)) return Response.json({ erreur: "Invalid email address." }, { status: 400 });
  const fait = await garderProspect(String(c?.siren ?? ""), courriel).catch(() => false);
  if (fait) await prevenirEquipe("Un dirigeant a laissé son adresse", `Avant de signer, il a gardé son dossier pour plus tard.\nSociété : ${String(c?.siren ?? "")}\nCourriel : ${courriel}\n\nRien ne lui a été envoyé.`);
  return Response.json({ fait }, { status: fait ? 200 : 409 });
}
