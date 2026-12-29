import type { Suivi } from "@/lib/base";
import { articlesDuMandat, CONTROLE_REGISTRE_DEPUIS, numeroMandat } from "@/lib/mandat";
import { nomLisible } from "@/lib/lieu";
import Imprimer from "./Imprimer";
import { Logo } from "@/app/composants/Logo";

const jour = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
const heure = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
const plusUnAn = (iso: string) => {
  const d = new Date(iso);
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
};

export function Cadre({ jeton, children }: { jeton?: string; children: React.ReactNode }) {
  return (
    <div className="page epure">
      <header className="haut sans-impression">
        <a className="logo" href="/"><Logo /></a>
        {jeton && <a className="lien" href={`/suivi?d=${encodeURIComponent(jeton)}`}>Back to my dashboard</a>}
      </header>
      {children}
    </div>
  );
}

export function Acte({ suivi, mandat: m, jeton }: { suivi: Suivi; mandat: NonNullable<Suivi["mandat"]>; jeton: string }) {
  const numero = numeroMandat(m.numero);
  const societe = nomLisible(suivi.societe.nom);
  const echeance = m.echeance ?? plusUnAn(m.signe_le);
  const controle = m.signe_le >= CONTROLE_REGISTRE_DEPUIS;

  return (
    <Cadre jeton={jeton}>
      <div className="acte-actions sans-impression">
        <Imprimer />
      </div>
      <main className="acte-m">
        <header className="acte-tete">
          <b className="acte-marque"><Logo /></b>
          <span>{numero ? `Mandate no. ${numero}` : "Mandate"}</span>
        </header>

        <div>
          <h1>Mandate to find a buyer</h1>
          <p className="acte-gris">Signed on {jour(m.signe_le)} at {heure(m.signe_le)} (UK time)</p>
        </div>

        <section className="acte-parties">
          <div>
            <span>The company</span>
            <b>{societe}</b>
            <small>Company number {suivi.societe.siren}</small>
          </div>
          <div>
            <span>Signed for the company by</span>
            <b>{m.signataire}</b>
            {suivi.courriel && <small>{suivi.courriel}</small>}
          </div>
          <div>
            <span>Appointed</span>
            <b>Shlomo AI</b>
            <small>To find buyers for the company</small>
          </div>
        </section>

        <ol className="acte-articles">
          {articlesDuMandat(m.signe_le).map(([titre, texte]) => (
            <li key={titre}>
              <b>{titre}</b>
              <p>{titre === "Term" ? `Twelve months, from ${jour(m.signe_le)} to ${jour(echeance)}.` : texte}</p>
            </li>
          ))}
          <li>
            <b>Approach</b>
            <p>{m.autorisation_approche ? `${societe} authorises Shlomo to approach buyers on its behalf, without naming it. No message goes to a buyer without the signatory's yes.` : "Shlomo is not authorised to approach buyers yet."}</p>
          </li>
        </ol>

        <section className="acte-signature">
          <div>
            <span>Signature</span>
            <b className="acte-nom">{m.signataire}</b>
            <small>Signed electronically on {jour(m.signe_le)} at {heure(m.signe_le)}.</small>
            {controle && <small>Name checked against the Companies House register at the time of signing.</small>}
          </div>
        </section>

        <footer className="acte-pied">Trial version of the mandate, with no legal effect until its final wording is published.{m.version ? ` Text version ${m.version}.` : ""} Keep this document with your company records.</footer>
      </main>
    </Cadre>
  );
}
