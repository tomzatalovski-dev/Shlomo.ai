import { Logo } from "@/app/composants/Logo";
/** Liens vers les pages légales, au pied du site. */
export function Pied() {
  return (
    <nav className="liens-pied" aria-label="Legal information">
      <a href="/a-propos">About us</a>
      <a href="/brokers">For brokers</a>
      <a href="/accountant">For accountants</a>
      <a href="/what-is-my-business-worth">Valuation calculator</a>
      <a href="/blog">Blog</a>
      <a href="/mentions-legales">Legal notice</a>
      <a href="/confidentialite">Privacy</a>
      <a href="/conditions">Terms of use</a>
      <a href="/retrouver">Find my file</a>
    </nav>
  );
}

/** Cadre commun aux pages légales. Tant que l'avocat ne les a pas validées, elles s'affichent comme des projets. */
export function PageLegale({ titre, chapeau, children }: { titre: string; chapeau: string; children: React.ReactNode }) {
  return (
    <div className="page blanc">
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <h1>{titre}</h1>
            <p className="sous">{chapeau}</p>
          </div>
          <p className="message alerte-douce"><b>Draft awaiting legal review.</b> The passages in square brackets will be completed once the company is incorporated and our solicitor has reviewed them. The service is in a trial phase: mandates and agreements signed on this site have, at this stage, no legal effect.</p>
          <article className="contrat legal">{children}</article>
          <Pied />
        </main>
      </div>
    </div>
  );
}
