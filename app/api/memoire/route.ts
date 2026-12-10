import { BaseIndisponible, noterLecon, oublierSociete } from "@/lib/base";
import { adresseDe, tropDappels } from "@/lib/limite";
import { MOTIFS } from "@/lib/memoire";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });
const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Gestes de la page Mémoire, réservés aux fondateurs (code de pilotage vérifié par la base à chaque appel). */
export async function POST(requete: Request) {
  if (tropDappels(`memoire:${adresseDe(requete)}`, 20)) return refus("Trop d'appels en peu de temps.", 429);
  const c = (await requete.json().catch(() => null)) as Record<string, unknown> | null;
  const code = texte(c?.code, 40);
  const siren = texte(c?.siren, 12).toUpperCase();
  const action = texte(c?.action, 20);
  try {
    if (action === "lecon") {
      const motif = MOTIFS.find((m) => m === c?.motif) ?? null;
      const revenir = texte(c?.revenir, 10);
      const revenirLe = /^\d{4}-\d{2}-\d{2}$/.test(revenir) ? revenir : null;
      const cherche = texte(c?.cherche, 300);
      const resume = texte(c?.resume, 300);
      if (!motif && !revenirLe && cherche.length < 3 && resume.length < 3) return refus("Écrivez au moins ce qu'il a dit.");
      return (await noterLecon(code, siren, { motif, revenirLe, cherche, resume })) ? Response.json({ fait: true }) : refus("Accès refusé.", 403);
    }
    if (action === "oublier") {
      const n = await oublierSociete(code, siren, c?.opposer !== false);
      return n === null ? refus("Accès refusé.", 403) : Response.json({ fait: true, effaces: n });
    }
    return refus("Action inconnue.");
  } catch (e) {
    return refus("L'opération a échoué. Réessayez dans un instant.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
