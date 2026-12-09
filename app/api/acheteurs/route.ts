import { BaseIndisponible, inscrireRepreneur } from "@/lib/base";
import { CONSENTEMENT, MAJORITAIRE, lireInscription } from "@/lib/inscrits";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });

/** Un repreneur s'inscrit depuis /buy. Rien ne lui est envoyé automatiquement : l'équipe le rappelle quand un dossier correspond. */
export async function POST(requete: Request) {
  if (tropDappels(`acheteurs:${adresseDe(requete)}`, 3)) return refus("Too many requests in a short time.", 429);
  const lu = lireInscription((await requete.json().catch(() => null)) as Record<string, unknown> | null);
  if ("erreur" in lu) return refus(lu.erreur);
  try {
    return (await inscrireRepreneur(lu.inscription, `${MAJORITAIRE} ${CONSENTEMENT}`))
      ? Response.json({ fait: true })
      : refus("This registration could not be recorded. Please check the details.", 409);
  } catch (e) {
    return refus("Could not be saved. Please try again in a moment.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
