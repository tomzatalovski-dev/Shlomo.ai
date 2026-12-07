"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { direVille } from "@/lib/lieu";

type Societe = { nom: string; formeJuridique: string | null; ville: string | null; siren: string };

const CLES = [
  { chiffre: "£0", texte: "to pay today" },
  { chiffre: "5%", texte: "of the sale price, minimum £5,000, only if the sale completes" },
  { chiffre: "24 months", texte: "of protection after each introduction" },
  { chiffre: "Anonymous", texte: "neither your name nor your town is mentioned" },
];

const ARTICLES = [
  { titre: "Purpose", texte: "You appoint Shlomo to find buyers for your company." },
  { titre: "Fee", texte: "Nothing to pay today. A fee of 5% of the sale price, minimum £5,000, only if the sale completes with a buyer introduced by Shlomo." },
  { titre: "Term", texte: "Twelve months from signature. The mandate carries a reference number, shown on your dashboard." },
  { titre: "Protection period", texte: "This fee remains due for 24 months after each introduction, each one being dated and recorded." },
  { titre: "Confidentiality", texte: "Buyers are approached without your name or your town being mentioned. You can strike off anyone you like before any contact." },
];

const dateLongue = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function Mandat() {
  const parametres = useSearchParams();
  const siren = parametres.get("siren") ?? "";
  const metiers = parametres.get("m") ?? "";
  const site = parametres.get("site") ?? "";
  const taille = /^\d{1,6}$/.test(parametres.get("e") ?? "") ? (parametres.get("e") as string) : "";
  const [societe, setSociete] = useState<Societe | null>(null);
  const [raison, setRaison] = useState("");
  const [nom, setNom] = useState("");
  const [courriel, setCourriel] = useState("");
  const [accord, setAccord] = useState(false);
  const [autorisation, setAutorisation] = useState(true);
  const [etat, setEtat] = useState<"saisie" | "envoi" | "signe">("saisie");
  const [erreur, setErreur] = useState<string | null>(null);
  const [date, setDate] = useState("");

  useEffect(() => {
    setDate(dateLongue());
    if (!/^(?:\d{8}|[A-Z]{2}\d{6})$/.test(siren)) return;
    // Mesure du parcours : la page du mandat a été ouverte pour ce dossier.
    fetch("/api/mesure", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ siren }), keepalive: true }).catch(() => {});
    fetch(`/api/societe?siren=${siren}`).then((r) => (r.ok ? r.json() : null)).then((s: Societe | null) => setSociete(s)).catch(() => {});
  }, [siren]);

  const signataire = nom.trim();
  const pret = accord && signataire.length > 2 && /^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/.test(courriel.trim()) && etat === "saisie";

  async function signer() {
    setEtat("envoi");
    setErreur(null);
    const rep = await fetch("/api/mandat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ siren, signataire, courriel: courriel.trim(), autorisation, metiers, site, raison, taille }),
    }).catch(() => null);
    const json = rep ? ((await rep.json().catch(() => null)) as { jeton?: string; erreur?: string } | null) : null;
    if (rep?.ok && json?.jeton) {
      // La signature est enregistrée : on le montre un instant avant de passer la main aux agents.
      setEtat("signe");
      setTimeout(() => window.location.assign(`/${autorisation ? "atelier" : "suivi"}?d=${json.jeton}`), 1400);
    } else {
      setErreur(json?.erreur ?? "Your signature could not be saved. Please try again.");
      setEtat("saisie");
    }
  }

  const retour = `/repreneurs?siren=${encodeURIComponent(siren)}${metiers ? `&m=${encodeURIComponent(metiers)}` : ""}${site ? `&site=${encodeURIComponent(site)}` : ""}${taille ? `&e=${taille}` : ""}${parametres.get("d") ? `&d=${encodeURIComponent((parametres.get("d") as string).slice(0, 500))}` : ""}`;

  return (
    <div className="page epure">
      <header className="haut">
        <a className="logo" href="/">Shlomo.ai</a>
        <span className="repere">{societe?.nom ? `${societe.nom} · ` : ""}step 4 of 6</span>
      </header>

      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <h1>Your mandate.</h1>
            <p className="sous">One page, five clauses. You sign at the bottom. Before the signature is accepted, our security check compares your name with the directors and owners listed at Companies House. Our team then confirms it within 24 hours, and the agents get to work.</p>
          </div>

          <ul className="cles">
            {CLES.map((c) => (
              <li key={c.chiffre}><b>{c.chiffre}</b><span>{c.texte}</span></li>
            ))}
          </ul>

          <article className="contrat">
            <header className="contrat-tete">
              <div>
                <p className="surtitre">Mandate to find buyers</p>
                <p className="date">{date ? `Dated ${date}` : " "}</p>
              </div>
              <span className="essai">Trial version, with no legal effect</span>
            </header>

            <div className="parties">
              <div>
                <span>The seller</span>
                <b>{societe?.nom ?? "Your company"}</b>
                <small>{[societe?.formeJuridique, direVille(societe?.ville ?? undefined), `Company no. ${siren}`].filter(Boolean).join(" · ")}</small>
              </div>
              <div>
                <span>The agent</span>
                <b>Shlomo.ai</b>
                <small>Finding and approaching buyers</small>
              </div>
            </div>

            <ol className="articles">
              {ARTICLES.map((a, i) => (
                <li key={a.titre}>
                  <span className="numero">Article {i + 1}</span>
                  <div><b>{a.titre}</b><p>{a.texte}</p></div>
                </li>
              ))}
            </ol>

            <div className="options">
              <label className="case">
                <input type="checkbox" checked={autorisation} onChange={(e) => setAutorisation(e.target.checked)} />
                <span><b>Delegated approach.</b> I authorise Shlomo to approach buyers on my behalf, without naming me and without showing me each message first. I alone decide whether to reveal my name and whether to accept an offer.</span>
              </label>
              <div className="champ">
                <label htmlFor="raison">Why are you selling? Optional: buyers respond better when they know.</label>
                <select id="raison" value={raison} onChange={(e) => setRaison(e.target.value)}>
                  <option value="">I'd rather not say</option>
                  <option value="retraite">Retirement</option>
                  <option value="projet">A new venture</option>
                  <option value="recentrage">Refocusing on other activities</option>
                </select>
              </div>
            </div>

            <section className="signature" aria-label="Signature">
              <div className="champ">
                <label htmlFor="signataire">Your full name</label>
                <input id="signataire" type="text" autoComplete="name" placeholder="First name and surname" value={nom} onChange={(e) => setNom(e.target.value)} disabled={etat !== "saisie"} />
                <small className="source">As it appears at Companies House. Only a current director or a registered owner of {societe?.nom ?? "the company"} can sign.</small>
              </div>
              <div className="champ">
                <label htmlFor="courriel">Your email address</label>
                <input id="courriel" type="email" autoComplete="email" placeholder="you@yourcompany.co.uk" value={courriel} onChange={(e) => setCourriel(e.target.value)} disabled={etat !== "saisie"} />
                <small className="source">We send your dashboard link and each step of your file there. An address at your company's domain speeds up the check.</small>
              </div>

              <div className={signataire ? "paraphe rempli" : "paraphe"} aria-hidden="true">
                <span className="trace-signature">{signataire || "Your signature"}</span>
                <small>{signataire ? `Signed electronically by ${signataire}${date ? `, on ${date}` : ""}` : "It appears here as soon as you type your name"}</small>
              </div>

              <label className="case">
                <input type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} disabled={etat !== "saisie"} />
                <span>I have read the mandate and I accept it.</span>
              </label>

              {erreur && <p className="message alerte" role="alert">{erreur}</p>}

              <div className="actions">
                <button className="bouton large" type="button" disabled={!pret} onClick={signer}>
                  {etat === "envoi" ? "Checking with Companies House…" : "Sign the mandate"}
                </button>
                <a className="lien" href={retour}>Back to the list</a>
              </div>
              <p className="source">The signature, the security check and its date are recorded in your file. The final mandate will be drafted with a solicitor.</p>
            </section>
          </article>
        </main>
      </div>

      {etat === "signe" && (
        <div className="voile" role="status">
          <div className="scelle">
            <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 15-17" /></svg>
            <b>Mandate signed</b>
            <span>{autorisation ? "Your agents are getting to work." : "Opening your dashboard."}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Mandat />
    </Suspense>
  );
}
