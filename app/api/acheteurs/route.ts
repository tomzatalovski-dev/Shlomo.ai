import { BaseIndisponible, inscrireRepreneur } from "@/lib/base";
import { prevenirEquipe } from "@/lib/courriel";
import { BUDGETS, CONSENTEMENT, FINANCEMENTS, GENRES_POSTE, MAJORITAIRE, SECTEURS, TOUTE_REGION, TOUT_SECTEUR, lireInscription } from "@/lib/inscrits";
import { adresseDe, tropDappels } from "@/lib/limite";
import { origineSure } from "@/lib/origine";
import { REGIONS_UK } from "@/lib/uk/lieux";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });

/** Un repreneur s'inscrit depuis /buy. Rien ne lui est envoyé automatiquement : l'équipe est prévenue et le contacte quand un dossier correspond. */
export async function POST(requete: Request) {
  if (tropDappels(`acheteurs:${adresseDe(requete)}`, 3)) return refus("Too many requests in a short time.", 429);
  const lu = lireInscription((await requete.json().catch(() => null)) as Record<string, unknown> | null);
  if ("erreur" in lu) return refus(lu.erreur);
  const i = lu.inscription;
  try {
    if (!(await inscrireRepreneur(i, `${MAJORITAIRE} ${CONSENTEMENT}`))) return refus("This registration could not be recorded. Please check the details.", 409);
    await prevenirEquipe(
      `Nouveau repreneur sur /buy : ${i.societe || i.nom}`,
      [
        `${i.nom}${i.societe ? ` (${i.societe})` : ""}, ${GENRES_POSTE[i.genre].toLowerCase()}, cherche une société à racheter.`,
        `Courriel : ${i.courriel}`,
        ...(i.telephone ? [`Téléphone : ${i.telephone}`] : []),
        `Secteurs : ${i.secteurs.includes(TOUT_SECTEUR) ? "tous" : i.secteurs.map((s) => SECTEURS[s].libelle).join(", ")}`,
        `Régions : ${i.regions.includes(TOUTE_REGION) ? "tout le Royaume-Uni" : i.regions.map((r) => REGIONS_UK[r]).join(", ")}`,
        ...(i.budget ? [`Prix : ${BUDGETS[i.budget].libelle}`] : []),
        ...(i.financement.length ? [`Financement déclaré, non vérifié : ${i.financement.map((f) => FINANCEMENTS[f].poste).join(", ")}`] : []),
        ...(i.experience ? [`Parcours : ${i.experience}`] : []),
        "",
        `L'inscription est au poste : ${origineSure(requete)}/poste`,
        "Rien ne lui a été envoyé.",
      ].join("\n"),
    );
    return Response.json({ fait: true });
  } catch (e) {
    return refus("Could not be saved. Please try again in a moment.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
