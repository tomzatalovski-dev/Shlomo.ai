import { cleServeurValide } from "@/lib/base";
import { courrielActif, prevenirEquipe } from "@/lib/courriel";
import { sonderModeleCourant, sonderModeleFin } from "@/lib/ia";
import { parPlanificateur } from "@/lib/limite";
import { chercherSociete } from "@/lib/registre";
import { diagnostiquer } from "@/lib/sante";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Une société qui existera encore longtemps au registre : elle sert seulement à vérifier qu'il répond (Tesco PLC). */
const TEMOIN = "00445790";

/**
 * La visite médicale du matin, avant les autres tours : la base, le registre, l'IA et l'envoi de courriels répondent-ils ?
 * L'équipe ne reçoit un courriel que si quelque chose ne va pas. La panne d'IA du 14 décembre 2026 (clé expirée) aurait été dite le matin même.
 */
export async function GET(requete: Request) {
  if (!parPlanificateur(requete)) return Response.json({ erreur: "Accès refusé." }, { status: 401 });
  const cle = process.env.CLE_SERVEUR ?? "";
  const [base, registre, courant, fin] = await Promise.all([
    cle ? cleServeurValide(cle).catch(() => false) : false,
    chercherSociete(TEMOIN).then(Boolean, () => false),
    sonderModeleCourant(),
    sonderModeleFin(),
  ]);
  const pannes = diagnostiquer({ base, registre, courriel: courrielActif(), ia: courant?.statut ?? null, iaFine: fin?.statut ?? null });
  if (pannes.length) {
    console.error("Santé :", pannes.join(" | "));
    await prevenirEquipe(`Shlomo : ${pannes.length} panne${pannes.length > 1 ? "s" : ""} ce matin`, `${pannes.map((p) => `- ${p}`).join("\n")}\n\nVérifié automatiquement avant le tour du matin.`);
  }
  return Response.json({ sain: pannes.length === 0, pannes }, { status: pannes.length ? 503 : 200 });
}
