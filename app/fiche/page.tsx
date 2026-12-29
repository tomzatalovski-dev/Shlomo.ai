import type { Metadata } from "next";
import { lireFiche, mesurer } from "@/lib/base";
import { lignesFiche } from "@/lib/fiche";
import Demande from "./Demande";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Company for sale, anonymous profile — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Présentation anonyme remise aux repreneurs : aucun nom, aucun SIREN, aucune ville. */
export default async function Page({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const jeton = (await searchParams).f ?? "";
  const fiche = await lireFiche(jeton).catch(() => null);
  if (fiche) await mesurer("presentation_ouverte", jeton);

  return (
    <div className="page">
      <header className="haut">
        <a className="logo" href="/"><Logo /></a>
      </header>
      <div className="corps seul">
        <main className="resultat">
          {!fiche ? (
            <>
              <h1>This profile is not available.</h1>
              <p className="sous">The link is incomplete, or the company is no longer for sale.</p>
            </>
          ) : (
            <>
              <div>
                <h1>A company is for sale.</h1>
                <p className="sous">An anonymous profile, for buyers contacted by Shlomo. The name will be given to you once a non-disclosure agreement is signed.</p>
              </div>
              {fiche.presentation && (
                <div className="carte">
                  <p className="source">The company, in a few lines</p>
                  <p className="lettre" style={{ minHeight: 0 }}>{fiche.presentation}</p>
                </div>
              )}
              <div className="carte">
                <dl className="fiche">
                  {lignesFiche(fiche).map((l) => (
                    <div key={l.libelle}><dt>{l.libelle}</dt><dd>{l.valeur}</dd></div>
                  ))}
                </dl>
                <p className="source">Figures taken from filed accounts, rounded to protect the seller's anonymity.</p>
              </div>
              <Demande jeton={jeton} />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
