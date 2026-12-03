import { analyserSaisie } from "@/lib/saisie";
import { COURRIEL } from "@/lib/qualite";
import { adresseDe, tropDappels } from "@/lib/limite";
import { preparerCarte, stripeActif } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });

/** Ouvre l'empreinte de carte du vendeur, juste avant la signature du mandat. Rien n'est débité. */
export async function POST(requete: Request) {
  if (!stripeActif()) return refus("Card check not available.", 404);
  if (tropDappels(`carte:${adresseDe(requete)}`, 5)) return refus("Too many attempts in a short time. Try again in a minute.", 429);
  const corps = (await requete.json().catch(() => null)) as { siren?: unknown; courriel?: unknown; nom?: unknown; societe?: unknown } | null;
  const saisie = analyserSaisie(typeof corps?.siren === "string" ? corps.siren : "");
  const courriel = typeof corps?.courriel === "string" ? corps.courriel.trim().toLowerCase().slice(0, 250) : "";
  const nom = typeof corps?.nom === "string" ? corps.nom.trim().slice(0, 120) : "";
  const societe = typeof corps?.societe === "string" ? corps.societe.trim().slice(0, 160) : "";
  if (saisie.type !== "siren") return refus("Company number missing or invalid.");
  if (!COURRIEL.test(courriel)) return refus("Enter a valid email address.");
  if (nom.length < 3) return refus("Enter your first name and surname.");
  try {
    return Response.json({ secret: await preparerCarte({ courriel, nom, siren: saisie.siren, societe }) });
  } catch {
    return refus("The card check could not start. Please try again.", 502);
  }
}
