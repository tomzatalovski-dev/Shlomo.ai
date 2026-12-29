import { appareilDe, cheminCompte, empreinteDuJour, estRobot, sourceDe, villeDe } from "@/lib/audience";
import { enregistrerVisite } from "@/lib/base";
import { adresseDe, tropDappels } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Une page publique a été affichée. Aucun cookie lu ni posé ; l'adresse n'est jamais écrite. */
export async function POST(requete: Request) {
  const adresse = adresseDe(requete);
  if (tropDappels(`visite:${adresse}`, 30)) return new Response(null, { status: 204 });
  const ua = requete.headers.get("user-agent") ?? "";
  const corps = (await requete.json().catch(() => null)) as { u?: unknown; r?: unknown } | null;
  const chemin = cheminCompte(corps?.u);
  if (!chemin || estRobot(ua)) return new Response(null, { status: 204 });
  // En ligne, un vrai secret est toujours réglé ; la dernière valeur ne sert que sur un poste de travail.
  const secret = process.env.CRON_SECRET ?? process.env.SUPABASE_SECRET_KEY ?? process.env.CLE_SERVEUR ?? "essai-local";
  await enregistrerVisite({
    chemin,
    source: sourceDe(corps?.u, corps?.r),
    pays: requete.headers.get("x-vercel-ip-country"),
    ville: villeDe(requete.headers.get("x-vercel-ip-city")),
    appareil: appareilDe(ua),
    visiteur: empreinteDuJour(adresse, ua, secret),
  });
  return new Response(null, { status: 204 });
}
