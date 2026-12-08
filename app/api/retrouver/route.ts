import { liensParCourriel } from "@/lib/base";
import { courrielActif, envoyer } from "@/lib/courriel";
import { COURRIEL } from "@/lib/qualite";
import { adresseDe, tropDappels } from "@/lib/limite";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Renvoie par courriel les liens de suivi rattachés à une adresse. La réponse est la même que l'adresse soit connue ou non :
 * on ne révèle jamais si une société a un dossier chez Shlomo.
 */
export async function POST(requete: Request) {
  if (tropDappels(`retrouver:${adresseDe(requete)}`, 4)) return Response.json({ erreur: "Too many requests. Try again in a minute." }, { status: 429 });
  const c = (await requete.json().catch(() => null)) as { courriel?: unknown } | null;
  const courriel = typeof c?.courriel === "string" ? c.courriel.trim().toLowerCase() : "";
  if (!COURRIEL.test(courriel)) return Response.json({ erreur: "Enter the email address you gave when you signed the mandate." }, { status: 400 });
  if (!courrielActif() || !process.env.CLE_SERVEUR) return Response.json({ erreur: "Email sending is not switched on yet. Write to us to get your link back." }, { status: 503 });
  try {
    const liens = (await liensParCourriel(process.env.CLE_SERVEUR, courriel)) ?? [];
    const origine = origineSure(requete);
    if (liens.length) await envoyer(courriel, "Your Shlomo dashboard link", `Hello,\n\nHere ${liens.length > 1 ? "are your dashboard links" : "is your dashboard link"}:\n${liens.map((l) => `${l.nom}: ${origine}/suivi?d=${l.jeton}`).join("\n")}\n\nIf you did not ask for this, ignore this message.`);
  } catch {}
  return Response.json({ fait: true });
}
