import { COURRIEL } from "@/lib/qualite";
import { BaseIndisponible, noterCourtier } from "@/lib/base";
import { prevenirEquipe } from "@/lib/courriel";
import { adresseDe, tropDappels } from "@/lib/limite";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });

/**
 * Un courtier demande à devenir partenaire depuis /brokers. Rien ne lui est envoyé : la demande attend l'équipe, au poste,
 * et l'équipe en est prévenue par courriel pour lui répondre vite.
 */
export async function POST(requete: Request) {
  if (tropDappels(`courtiers:${adresseDe(requete)}`, 3)) return refus("Too many requests in a short time.", 429);
  const c = (await requete.json().catch(() => null)) as Record<string, unknown> | null;
  const d = {
    cabinet: texte(c?.cabinet, 160),
    nom: texte(c?.nom, 120),
    courriel: texte(c?.courriel, 250).toLowerCase(),
    telephone: texte(c?.telephone, 40),
    zones: texte(c?.zones, 300),
    dossiers: texte(c?.dossiers, 300),
    note: texte(c?.note, 1000),
  };
  if (d.cabinet.length < 2 || d.nom.length < 2) return refus("Please give your firm and your name.");
  if (!COURRIEL.test(d.courriel)) return refus("Please check your email address.");
  try {
    if (!(await noterCourtier(d))) return refus("This request could not be recorded. Please check the details.", 409);
    await prevenirEquipe(
      `Nouveau courtier sur /brokers : ${d.cabinet}`,
      [
        `${d.nom} (${d.cabinet}) demande à devenir courtier partenaire.`,
        `Courriel : ${d.courriel}`,
        ...(d.telephone ? [`Téléphone : ${d.telephone}`] : []),
        ...(d.zones ? [`Régions : ${d.zones}`] : []),
        ...(d.dossiers ? [`Dossiers : ${d.dossiers}`] : []),
        ...(d.note ? [`Message : ${d.note}`] : []),
        "",
        `La demande est au poste : ${origineSure(requete)}/poste`,
        "Rien ne lui a été envoyé : il attend votre réponse.",
      ].join("\n"),
    );
    return Response.json({ fait: true });
  } catch (e) {
    return refus("Could not be saved. Please try again in a moment.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
