import { parPlanificateur } from "@/lib/limite";
import { lirePoste } from "@/lib/base";
import { prevenirEquipe } from "@/lib/courriel";
import { origineSure } from "@/lib/origine";
import { sceau } from "@/lib/agent-courtiers";
import { agentCourtiersActif } from "@/lib/reglement";
import { RELANCES, departRelance, due, empechement, lireEtat, programmerRelance } from "@/lib/relances";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const heure = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Brussels", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/**
 * Les relances aux courtiers (voir lib/relances.ts). Appelé chaque jour ouvré à 7 h UTC par le planificateur de Vercel
 * (`Authorization: Bearer CRON_SECRET`), ou à la main par un fondateur (`?c=`), `&sec=1` pour lire sans rien programmer.
 * Chaque relance du jour est programmée chez Resend pour 9 h 30 UTC et annoncée à l'équipe avec un lien « Stop ».
 * Le coupe-circuit `AGENT_COURTIERS=non` arrête aussi les relances.
 */
export async function GET(requete: Request) {
  const url = new URL(requete.url);
  const code = url.searchParams.get("c") ?? "";
  if (!parPlanificateur(requete) && !(code && (await lirePoste(code).catch(() => null)) !== null)) return Response.json({ erreur: "Accès refusé." }, { status: 401 });
  const sec = url.searchParams.get("sec") === "1";
  const maintenant = Date.now();
  const dues = RELANCES.filter((r) => due(r, maintenant));
  if (!dues.length) return Response.json({ relances: 0 });
  if (!agentCourtiersActif()) return Response.json({ relances: dues.length, arret: "AGENT_COURTIERS=non" });
  const etat = await lireEtat(dues);
  if (!etat) {
    if (!sec) await prevenirEquipe("[Relances] Rien n'est parti : lecture de Resend impossible", `${dues.length} relance(s) étaient prévues aujourd'hui (${dues.map((r) => r.a).join(", ")}). Le serveur n'a pas pu vérifier ce qui a été reçu et envoyé : il n'a rien programmé et réessaiera au prochain jour ouvré.`);
    return Response.json({ erreur: "Lecture de Resend impossible, rien n'est parti." }, { status: 502 });
  }
  const depart = departRelance(maintenant);
  const origine = origineSure(requete);
  const rendus = [];
  for (const r of dues) {
    const non = empechement(r, etat);
    if (non) { rendus.push({ id: r.id, programme: false, raison: non }); continue; }
    if (sec) { rendus.push({ id: r.id, programme: false, raison: "essai à sec", depart: depart.toISOString() }); continue; }
    const id = await programmerRelance(r, depart);
    if (id) await prevenirEquipe(`[Part ${heure(depart)} sauf stop] ${r.premier ? "Premier message" : "Relance"} à ${r.a}`, `${r.premier ? "Premier message approuvé" : "Relance unique approuvée"} par Auriane, programmé par le serveur.\n\nElle part ${heure(depart)} (heure de Bruxelles), sauf si vous l'arrêtez :\n${origine}/api/veto?id=${id}&s=${sceau(id)}\n\n— — —\n\n${r.premier ? "" : "Re: "}${r.sujet}\n\n${r.texte}`);
    else await prevenirEquipe(`[Relances] Le message à ${r.a} n'a pas pu être programmée`, "Rien n'est parti. Le serveur réessaiera au prochain jour ouvré.");
    rendus.push({ id: r.id, programme: Boolean(id), ...(id ? { depart: depart.toISOString() } : {}) });
  }
  return Response.json({ relances: dues.length, rendus });
}
