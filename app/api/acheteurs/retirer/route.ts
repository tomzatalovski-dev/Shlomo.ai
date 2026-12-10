import { retirerRepreneurInscrit } from "@/lib/base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Au poste : efface l'inscription d'un repreneur qui a demandé à être retiré (STOP, droit d'effacement). Demande le code de pilotage. */
export async function POST(requete: Request) {
  const c = (await requete.json().catch(() => null)) as { code?: unknown; id?: unknown } | null;
  const code = typeof c?.code === "string" ? c.code : "";
  const id = Number(c?.id);
  const fait = await retirerRepreneurInscrit(code, id).catch(() => false);
  return fait ? Response.json({ fait: true }) : Response.json({ erreur: "Refusé." }, { status: 403 });
}
