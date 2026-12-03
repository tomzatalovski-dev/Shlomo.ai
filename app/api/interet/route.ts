import { BaseIndisponible, jetonValide, manifesterInteret, mesurer } from "@/lib/base";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });

/** Un repreneur, depuis la présentation anonyme, demande à en savoir plus. */
export async function POST(requete: Request) {
  if (tropDappels(`interet:${adresseDe(requete)}`, 3)) return refus("Too many requests in a short time.", 429);
  const corps = (await requete.json().catch(() => null)) as { jeton?: unknown; nom?: unknown; societe?: unknown; contact?: unknown } | null;
  const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const jeton = texte(corps?.jeton, 40);
  const nom = texte(corps?.nom, 120);
  const contact = texte(corps?.contact, 160);
  if (!jetonValide(jeton) || nom.length < 3 || contact.length < 5) return refus("Incomplete request.");
  try {
    const recu = await manifesterInteret(jeton, { nom, societe: texte(corps?.societe, 160), contact });
    if (recu) await mesurer("interet", jeton);
    return recu ? Response.json({ recu: true }) : refus("This profile is no longer available.", 404);
  } catch (e) {
    return refus("Could not be saved. Please try again in a moment.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
