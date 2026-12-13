import { BaseIndisponible, cleServeurValide, lireDossiersChasse, lirePoste, lireSuivi } from "@/lib/base";
import { courrielDeChasse, journalDeChasse } from "@/lib/chasse";
import { courrielActif, envoyer } from "@/lib/courriel";
import { equipe } from "@/lib/envoi";
import { nomLisible } from "@/lib/lieu";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Méthode Shlomo, brique 3 : le courriel du lundi au vendeur, « votre semaine avec Shlomo ».
 * Appelé chaque lundi par le planificateur de Vercel (`Authorization: Bearer CRON_SECRET`), ou à la main par un fondateur (`?c=`, `&sec=1` pour lire sans envoyer).
 * Seulement les dossiers dont le signataire est vérifié et l'approche autorisée. Un dossier d'essai écrit à l'équipe, jamais au vendeur.
 * Rien n'est écrit une semaine où rien ne s'est passé.
 */
export async function GET(requete: Request) {
  const url = new URL(requete.url);
  const secret = process.env.CRON_SECRET;
  const parPlanificateur = Boolean(secret) && requete.headers.get("authorization") === `Bearer ${secret}`;
  const code = url.searchParams.get("c") ?? "";
  const cle = process.env.CLE_SERVEUR ?? "";
  try {
    if (!parPlanificateur && !(code && (await lirePoste(code)) !== null)) return Response.json({ erreur: "Accès refusé." }, { status: 401 });
    if (!cle || !(await cleServeurValide(cle))) return Response.json({ erreur: "La clé du serveur manque ou n'est pas la bonne." }, { status: 503 });
    const sec = url.searchParams.get("sec") === "1" || !courrielActif();
    const origine = origineSure(requete);
    const rendus = [];
    for (const d of await lireDossiersChasse(cle)) {
      const suivi = await lireSuivi(d.jeton).catch(() => null);
      if (!suivi) continue;
      const m = courrielDeChasse(nomLisible(d.nom), journalDeChasse(suivi), `${origine}/suivi?d=${d.jeton}`);
      if (!m) { rendus.push({ nom: d.nom, envoye: false, raison: "rien cette semaine" }); continue; }
      const a = d.essai ? equipe() : d.courriel;
      const sujet = d.essai ? `[Essai] ${m.sujet}` : m.sujet;
      const envoye = !sec && Boolean(a) && (await envoyer(a!, sujet, m.texte).catch(() => false));
      rendus.push({ nom: d.nom, essai: d.essai, envoye, ...(sec ? { apercu: m } : {}) });
    }
    return Response.json({ dossiers: rendus.length, rendus });
  } catch (e) {
    return Response.json({ erreur: "Le journal de la semaine a échoué." }, { status: e instanceof BaseIndisponible ? 503 : 500 });
  }
}
