import type { Metadata } from "next";
import { BaseIndisponible, lireSuivi } from "@/lib/base";
import { Acte, Cadre } from "./Acte";

export const dynamic = "force-dynamic";
// L'adresse contient le jeton secret du dossier : ni indexation, ni fuite vers d'autres sites.
export const metadata: Metadata = { title: "Your signed mandate — Shlomo.ai", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * Le mandat signé, tel que le dirigeant peut le montrer (associé, comptable, banque) : une feuille A4 à l'écran, un PDF à l'impression.
 * Tout vient du dossier enregistré à la signature ; rien n'est recalculé ni inventé.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { d: jeton = "" } = await searchParams;
  let suivi = null;
  try {
    suivi = await lireSuivi(jeton);
  } catch (e) {
    if (!(e instanceof BaseIndisponible)) throw e;
    return <Cadre><main className="acte-m"><p>Your mandate is temporarily unavailable. Please try again in a few minutes.</p></main></Cadre>;
  }
  if (!suivi?.mandat) return <Cadre><main className="acte-m"><p>This link is not recognised.</p></main></Cadre>;

  return <Acte suivi={suivi} mandat={suivi.mandat} jeton={jeton} />;
}
