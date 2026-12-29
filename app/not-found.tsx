import type { Metadata } from "next";
import { Logo } from "@/app/composants/Logo";

export const metadata: Metadata = { title: "Page not found — Shlomo AI" };

/** Une adresse inconnue : on le dit simplement, et on ramène le visiteur au départ du parcours. */
export default function Introuvable() {
  return (
    <div className="page epure blanc">
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <h1>This page doesn't exist.</h1>
            <p className="sous">The address may be incomplete. Start from your website or company number: Shlomo finds who has a real reason to buy your company.</p>
          </div>
          <div className="actions"><a className="bouton" href="/">Find my buyers</a><a className="lien" href="/retrouver">Find my file</a></div>
        </main>
      </div>
    </div>
  );
}
