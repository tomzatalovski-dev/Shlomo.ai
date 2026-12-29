"use client";

import { SITE } from "@/lib/marque";
import type { Metier, RepreneurMasque, ResumeIA, Societe, EvenementRepreneurs } from "@/lib/types";
import type { Estimation } from "@/lib/estimation";
import { MULTIPLE_BAS, MULTIPLE_HAUT, valeurComptable } from "@/lib/estimation";
import { euros } from "@/app/composants/scene";
import { direVille } from "@/lib/lieu";
import { optionEquipe } from "@/lib/equipe";
import { Logo } from "@/app/composants/Logo";

/**
 * Le rapport à emporter : à la fin de l'analyse, le dirigeant l'enregistre en PDF (ou l'imprime) pour le garder
 * ou le montrer à son associé. Il ne dit rien de plus que la page avant mandat : les noms des repreneurs et de leurs
 * dirigeants restent masqués, seuls les faits déjà affichés y figurent. Rien n'est stocké, rien n'est envoyé :
 * c'est le navigateur qui fabrique le PDF, avec l'impression.
 */

type Bilan = Extract<EvenementRepreneurs, { type: "bilan" }>;
type Indice = "rachat" | "croissance" | "alerte";

const INDICE: Record<Indice, string> = {
  rachat: "Has already bought a company",
  croissance: "Growing: opening, investment or rising activity announced",
  alerte: "Unfavourable news published: checked with you after the mandate",
};

const nombre = (n: number) => (n >= 10_000 ? "10,000+" : n.toLocaleString("en-GB"));
const duree = (s: number) => (s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`);

export type DonneesRapport = {
  societe: Societe;
  annonce?: number;
  description: string;
  resume: ResumeIA | null;
  valeur: Estimation | null;
  metiers: (Metier & { total?: number })[];
  totalMarche: number;
  segments: { profil: string; libelle: string; vus: number; retenus: number }[];
  totalMetier: number | null;
  liste: RepreneurMasque[];
  examinees: number;
  bilans: Record<number, Bilan>;
  indices: Record<number, Indice[]>;
  interets: Record<number, string>;
  decideurs: Record<number, string>;
  secondes: number;
};

/** Ouvre la fenêtre d'impression ; le titre du document devient le nom proposé pour le PDF. */
export function imprimerRapport(nom: string) {
  const avant = document.title;
  document.title = `Shlomo AI report - ${nom}`;
  const remettre = () => { document.title = avant; window.removeEventListener("afterprint", remettre); };
  window.addEventListener("afterprint", remettre);
  window.print();
}

export function BoutonRapport({ nom, discret = false }: { nom: string; discret?: boolean }) {
  return (
    <button type="button" className={discret ? "lien" : "bouton petit"} onClick={() => imprimerRapport(nom)}>
      Download my report (PDF)
    </button>
  );
}

export function Rapport(d: DonneesRapport) {
  const s = d.societe;
  // La valeur comptable n'est montrée que là où aucun résultat n'est publié : un plancher, pas un prix.
  const comptable = d.valeur?.possible && !d.valeur.saisi ? undefined : valeurComptable(s.finances);
  const dernier = s.finances.at(-1);
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const origine = typeof window !== "undefined" ? window.location.origin : SITE;
  const lien = `${origine}/explore?q=${encodeURIComponent(s.siren)}`;
  const n = d.liste.length;
  const equipe = optionEquipe(s, d.annonce);
  const chiffres: [string, string][] = [
    ["Incorporated", s.anneeCreation ? String(s.anneeCreation) : "Not published"],
    [d.annonce ? "Team, from your website" : "Employees, from your accounts", d.annonce ? `About ${d.annonce}` : (s.effectif ?? "Not published").replace(/\s*employees?$/, "")],
    dernier?.chiffreAffaires !== undefined ? [`Turnover ${dernier.annee}`, euros(dernier.chiffreAffaires)] : [`Net assets${dernier ? ` ${dernier.annee}` : ""}`, euros(dernier?.actifNet)],
    dernier?.resultat !== undefined ? [`Profit ${dernier.annee}`, euros(dernier.resultat)] : [`Cash${dernier ? ` ${dernier.annee}` : ""}`, euros(dernier?.tresorerie)],
  ];

  return (
    <article className="rapport" aria-hidden="true">
      <header className="rapport-tete">
        <span className="rapport-logo"><Logo /></span>
        <span>{date}</span>
      </header>
      <h1>{s.nom}</h1>
      <p className="rapport-sous">Sale readiness report · {[s.formeJuridique, direVille(s.ville, s.departement, s.codePostal), `Company no. ${s.siren}`].filter(Boolean).join(" · ")}</p>

      <section>
        <h2>Your company</h2>
        <dl className="rapport-chiffres">
          {chiffres.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}
        </dl>
        {d.description && <p>{d.description}</p>}
        {d.resume?.pointsForts.length ? (
          <>
            <h3>What will interest a buyer</h3>
            <ul>{d.resume.pointsForts.map((p) => <li key={p}>{p}</li>)}</ul>
          </>
        ) : null}
      </section>

      {(d.valeur?.possible || comptable) && (
        <section>
          <h2>What it could be worth</h2>
          {d.valeur?.possible && <p className="rapport-gros">{euros(d.valeur.bas)} to {euros(d.valeur.haut)}</p>}
          {d.valeur?.possible && (
            <p className="rapport-note">
              {d.valeur.saisi
                ? `From the yearly profit typed by the owner (${euros(d.valeur.resultatMoyen)}), not checked against filed accounts, multiplied by ${MULTIPLE_BAS} to ${MULTIPLE_HAUT}.`
                : `Average profit of ${euros(d.valeur.resultatMoyen)} in the filed accounts (${d.valeur.annees.join(", ")}), multiplied by ${MULTIPLE_BAS} to ${MULTIPLE_HAUT}.`}{" "}
              A starting point, not a valuation: cash, debt and what the owner pays themselves are not counted, and the owner sets the price.
            </p>
          )}
          {!d.valeur?.possible && comptable && <p className="rapport-note">The filed accounts don&apos;t show profit, so no value is worked out here.</p>}
          {comptable && <p>Book value in the {comptable.annee} accounts: <b>{euros(comptable.montant)}</b> of net assets. A profitable company usually sells for more than its book value.</p>}
        </section>
      )}

      {d.metiers.length > 0 && (
        <section>
          <h2>Your market</h2>
          {d.totalMarche > 0 && <p><b>{nombre(d.totalMarche)}</b> active UK companies in your market.</p>}
          <table>
            <tbody>
              {d.metiers.map((m) => (
                <tr key={m.code}><td>{m.libelle || `SIC ${m.code}`}<small>{m.lien === "meme" ? "Your trade" : "Related trade"} · SIC {m.code}</small></td><td className="rapport-nombre">{m.total ? nombre(m.total) : "—"}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {d.segments.length > 0 && (
        <section>
          <h2>Who would buy</h2>
          <table>
            <tbody>
              {d.segments.map((x) => <tr key={x.libelle}><td>{x.libelle}</td><td className="rapport-nombre">{x.vus} read in detail · {x.retenus} compatible</td></tr>)}
            </tbody>
          </table>
          {d.totalMetier !== null && <p className="rapport-note">Out of {nombre(d.totalMetier)} companies in your trade in the UK.</p>}
        </section>
      )}

      <section>
        <h2>Your buyers, ranked</h2>
        <p>{n} potential buyer{n > 1 ? "s" : ""} out of {nombre(d.examinees)} companies screened on the register. Their names and the people who decide are kept confidential until you appoint Shlomo.</p>
        <ol className="rapport-repreneurs">
          {d.liste.map((r) => (
            <li key={r.rang}>
              <div className="rapport-repreneur-tete"><b>Buyer {r.rang}</b><span>{r.score}/100</span></div>
              <p><b>{d.bilans[r.rang]?.titre ?? r.raison}</b></p>
              {r.details.length > 0 && <p className="rapport-note">{r.details.join(" · ")}</p>}
              {d.bilans[r.rang]?.lignes.length ? <p className="rapport-note">{d.bilans[r.rang].annee} balance sheet: {d.bilans[r.rang].lignes.join(" · ")}</p> : null}
              {d.indices[r.rang]?.map((g) => <p key={g} className="rapport-note">{INDICE[g]}</p>)}
              {d.interets[r.rang] && <p className="rapport-note"><i>What it would gain:</i> {d.interets[r.rang]}</p>}
              {d.decideurs[r.rang] && <p className="rapport-note">Person who decides identified: {d.decideurs[r.rang]}, from Companies House</p>}
              {[r.profil, r.effectif].filter(Boolean).length > 0 && <p className="rapport-note">{[r.profil, r.effectif].filter(Boolean).join(" · ")}</p>}
            </li>
          ))}
        </ol>
      </section>

      {equipe && (
        <section>
          <h2>{equipe.titre}</h2>
          <p>{equipe.intro}</p>
          {equipe.voies.map((v) => <p key={v.nom}><b>{v.nom}.</b> {v.texte}</p>)}
          <p className="rapport-note">{equipe.role} {equipe.source}</p>
        </section>
      )}

      <section className="rapport-suite">
        <h2>Next step</h2>
        <p>When you sign the mandate, Shlomo shows you every buyer by name, and you strike off anyone you don&apos;t want approached. Buyers are approached without your name or town. Seeing them costs nothing. You pay £49 once, only when we start writing to them, refunded if none says in writing within 90 days that they want to know more. No commission to Shlomo: an established UK broker you approve completes the sale and pays Shlomo out of their own fee.</p>
        <p>See this analysis again, on your latest accounts: <b>{lien}</b></p>
      </section>

      <footer className="rapport-pied">
        Prepared by Shlomo AI in {duree(d.secondes)} from the Companies House register, filed accounts and the companies&apos; own websites. This report is for information only: it is not a valuation and not financial advice.
      </footer>
    </article>
  );
}
