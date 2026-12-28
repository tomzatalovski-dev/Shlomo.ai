import { prevenirEquipe } from "@/lib/courriel";
import { adresseDe, tropDappels } from "@/lib/limite";
import { paysOuvert } from "@/lib/pays/regles";
import { lireDemandeUS, refusUS } from "@/lib/vendeur-us";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });
const dollars = (n: number) => `${n.toLocaleString("en-US")} $`;

/**
 * Le vendeur d'une société en ligne américaine demande à être présenté. Rien n'est écrit en base et rien ne part vers une plateforme :
 * l'équipe reçoit la demande par courriel et répond elle-même.
 */
export async function POST(requete: Request) {
  if (!paysOuvert("US")) return refus("Not found.", 404);
  if (tropDappels(`vendeur-us:${adresseDe(requete)}`, 6)) return refus("Too many requests in a short time.", 429);
  const d = lireDemandeUS((await requete.json().catch(() => null)) as Record<string, unknown> | null);
  if (typeof d === "string") return refus(d);
  const pourquoi = refusUS(d);
  if (pourquoi) return Response.json({ fait: false, pourquoi });
  const parti = await prevenirEquipe(
    `Vendeur américain : ${d.societe || d.domaine}`,
    [
      `${d.nom} demande à être présenté pour vendre ${d.societe || d.domaine} (${d.domaine}), ${d.etat}.`,
      `Courriel : ${d.courriel}`,
      `Chiffre d'affaires annuel : ${dollars(d.chiffreAffaires)} ; bénéfice annuel : ${dollars(d.benefice)} (chiffres donnés par le vendeur, non vérifiés)`,
      ...(d.note ? [`Message : ${d.note}`] : []),
      "",
      "Rien ne lui a été envoyé, et aucune plateforme n'est prévenue. Avant de le présenter : accord écrit de la plateforme sur un apporteur installé en Europe, puis accord écrit du vendeur qui la nomme.",
    ].join("\n"),
  );
  // Sans base, le courriel est la seule trace : s'il ne part pas, le vendeur doit le savoir.
  return parti ? Response.json({ fait: true }) : refus("Your request could not be sent. Please try again in a moment.", 503);
}
