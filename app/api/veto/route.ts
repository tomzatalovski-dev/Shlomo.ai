import { annuler, sceauValide } from "@/lib/agent-courtiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Le « Stop » d'Auriane sur une réponse programmée par l'agent des courtiers.
 * Ouvrir le lien n'annule rien (une messagerie peut ouvrir les liens d'elle-même pour les vérifier) : la page montre un bouton,
 * et seul l'appui sur ce bouton annule l'envoi chez Resend.
 */
const page = (titre: string, corps: string, statut = 200) =>
  new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titre}</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;color:#111"><h1 style="font-size:1.4rem">${titre}</h1>${corps}</body></html>`,
    { status: statut, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } },
  );

function lire(url: URL): { id: string; s: string } | null {
  const id = url.searchParams.get("id") ?? "";
  const s = url.searchParams.get("s") ?? "";
  return /^[0-9a-zA-Z-]{8,80}$/.test(id) && sceauValide(id, s) ? { id, s } : null;
}

export async function GET(requete: Request) {
  const v = lire(new URL(requete.url));
  if (!v) return page("Lien non reconnu", "<p>Ce lien d'arrêt n'est pas valable.</p>", 404);
  return page(
    "Arrêter cette réponse ?",
    `<p>La réponse au courtier n'est pas encore partie. Appuyez pour l'annuler : elle ne partira pas, et rien d'autre ne change.</p><form method="post" action="/api/veto?id=${encodeURIComponent(v.id)}&s=${v.s}"><button style="font-size:1rem;padding:.7rem 1.2rem;border-radius:.5rem;border:1px solid #111;background:#111;color:#fff;cursor:pointer">Stop, ne pas envoyer</button></form>`,
  );
}

export async function POST(requete: Request) {
  const v = lire(new URL(requete.url));
  if (!v) return page("Lien non reconnu", "<p>Ce lien d'arrêt n'est pas valable.</p>", 404);
  const ok = await annuler(v.id);
  return ok
    ? page("Réponse arrêtée", "<p>Elle ne partira pas. Le courriel du courtier reste dans la boîte tom@shlomo.uk et dans le centre de commande.</p>")
    : page("Annulation impossible", "<p>La réponse est peut-être déjà partie, ou le service d'envoi ne répond pas. Vérifiez dans Resend (Emails) avant de recommencer.</p>", 502);
}
