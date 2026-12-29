import { BaseIndisponible, cleServeurValide, lireDossierServeur, lireOrchestre, lirePoste, lireSuivi, noterConsommation } from "@/lib/base";
import { relever } from "@/lib/compteur";
import { parPlanificateur } from "@/lib/limite";
import { origineSure } from "@/lib/origine";
import { aPreparer, preparerDossier } from "@/lib/preparation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Un dossier de dix repreneurs prend une à deux minutes : deux par tour, les autres passent le lendemain. */
const DOSSIERS_PAR_TOUR = 2;
const DUREE_PAR_DOSSIER = 130_000;

/**
 * Termine les approches restées en route (lib/preparation.ts). Appelé chaque matin par le planificateur de Vercel, après le plancher de pistes
 * et avant le tour du chef d'orchestre ; ou à la demande par un fondateur (`?c=` code de pilotage, `&d=` pour viser un dossier, essai compris).
 * Rien n'est envoyé.
 */
export async function GET(requete: Request) {
  const url = new URL(requete.url);
  const code = url.searchParams.get("c") ?? "";
  const cle = process.env.CLE_SERVEUR ?? "";
  try {
    if (!parPlanificateur(requete) && !(code && (await lirePoste(code)) !== null)) return Response.json({ erreur: "Accès refusé." }, { status: 401 });
    if (!cle || !(await cleServeurValide(cle))) return Response.json({ erreur: "La clé du serveur manque ou n'est pas la bonne." }, { status: 503 });
    const dossiers = (await lireOrchestre(cle)) ?? [];
    const vise = url.searchParams.get("d");
    const attente = vise ? dossiers.filter((d) => d.id === vise).map((d) => ({ id: d.id, nom: d.nom, attente: 0 })) : aPreparer(dossiers);
    const faits: { nom: string; prepares?: boolean; erreur?: string }[] = [];
    for (const d of attente.slice(0, DOSSIERS_PAR_TOUR)) {
      const jeton = (await lireDossierServeur(cle, d.id).catch(() => null))?.jeton;
      const suivi = jeton ? await lireSuivi(jeton).catch(() => null) : null;
      if (!jeton || !suivi?.mandat?.autorisation_approche) { faits.push({ nom: d.nom, erreur: "dossier illisible ou approche non autorisée" }); continue; }
      let complet = false;
      const releve = await relever(async () => { complet = await preparerDossier({ jeton, suivi, origine: origineSure(requete), dureeMaximale: DUREE_PAR_DOSSIER }); });
      await noterConsommation("atelier", suivi.societe.siren, releve);
      faits.push({ nom: d.nom, prepares: complet });
    }
    return Response.json({ en_attente: attente.length, faits });
  } catch (e) {
    console.error("Tour de préparation :", e instanceof Error ? e.message : e);
    return Response.json({ erreur: "Le tour de préparation a échoué." }, { status: e instanceof BaseIndisponible ? 503 : 500 });
  }
}
