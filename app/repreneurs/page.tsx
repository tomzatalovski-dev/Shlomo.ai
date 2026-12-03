"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { CandidatMasque, EvenementRepreneurs, RepreneurMasque, RepreneurRevele } from "@/lib/types";
import { Avance, Compteur, attendre, useFile } from "@/app/composants/scene";

type Ligne = { texte: string; etat: "ok" | "alerte" };
type Recent = CandidatMasque & { cle: number; libelle: string };

/** Ce que la veille révèle avant le mandat : le genre du fait, jamais le fait lui-même, qui nommerait le repreneur. */
const INDICE: Record<"rachat" | "croissance" | "alerte", string> = {
  rachat: "Has already bought a company",
  croissance: "Growing: opening, investment or rising activity announced",
  alerte: "Unfavourable news has been published about it: we check it with you after the mandate",
};

const nombre = (n: number) => (n >= 10_000 ? "over 10,000" : n.toLocaleString("en-GB"));

/** Pas prêt à signer : le dirigeant laisse son adresse, on garde le fil. */
function Garder({ siren }: { siren: string }) {
  const [courriel, setCourriel] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait" | "rate">("saisie");
  if (etat === "fait") return <p className="source">Noted. Your buyers will be waiting: come back whenever you like with your company number.</p>;
  return (
    <form className="garder" onSubmit={async (e) => {
      e.preventDefault();
      setEtat("envoi");
      const rep = await fetch("/api/prospect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ siren, courriel }) }).catch(() => null);
      setEtat(rep?.ok ? "fait" : "rate");
    }}>
      <label htmlFor="rappel">Not ready to sign today? Leave your email and we'll keep your place.</label>
      <span>
        <input id="rappel" type="email" required autoComplete="email" placeholder="you@yourcompany.co.uk" value={courriel} onChange={(e) => setCourriel(e.target.value)} />
        <button type="submit" className="lien" disabled={etat === "envoi"}>{etat === "envoi" ? "Sending…" : etat === "rate" ? "Try again" : "Keep my file"}</button>
      </span>
    </form>
  );
}

function Repreneurs() {
  const parametres = useSearchParams();
  const siren = parametres.get("siren") ?? "";
  const metiers = parametres.get("m") ?? "";
  const site = parametres.get("site") ?? "";
  const taille = /^\d{1,6}$/.test(parametres.get("e") ?? "") ? `&e=${parametres.get("e")}` : "";
  // Sans site, la description validée sur la fiche dit ce que fait le vendeur : elle suit le parcours.
  const description = (parametres.get("d") ?? "").slice(0, 500);
  const suite = `${metiers ? `&m=${encodeURIComponent(metiers)}` : ""}${taille}${description ? `&d=${encodeURIComponent(description)}` : ""}`;
  const versMandat = `${suite}${site ? `&site=${encodeURIComponent(site)}` : ""}`;
  const signe = parametres.get("signe") === "1";
  const par = parametres.get("par") ?? "";
  // Après la signature, la recherche a déjà été montrée : on la rejoue vite.
  const rythme = signe ? 0.15 : 1;

  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [encours, setEncours] = useState<string | null>("Preparing the search");
  const [avance, setAvance] = useState({ pct: 4, texte: "Preparing the search" });
  const [vendeur, setVendeur] = useState<{ nom: string; siren: string } | null>(null);
  const [metier, setMetier] = useState<number | null>(null);
  const [compte, setCompte] = useState({ vues: 0, non: 0, oui: 0 });
  const [examen, setExamen] = useState("");
  const [recents, setRecents] = useState<Recent[]>([]);
  const [liste, setListe] = useState<RepreneurMasque[] | null>(null);
  const [reveles, setReveles] = useState<RepreneurRevele[] | null>(null);
  const [examinees, setExaminees] = useState(0);
  const [indices, setIndices] = useState<Record<number, ("rachat" | "croissance" | "alerte")[]>>({});
  const [interets, setInterets] = useState<Record<number, string>>({});
  const [bilans, setBilans] = useState<Record<number, Extract<EvenementRepreneurs, { type: "bilan" }>>>({});
  const [veille, setVeille] = useState<"non" | "encours" | "faite">("non");
  const [erreur, setErreur] = useState<string | null>(null);

  // Chaque événement réel du serveur est joué à son tour, à un rythme lisible.
  const jouer = useFile<EvenementRepreneurs>(async (e) => {
    if (e.type === "indices") {
      setIndices((i) => ({ ...i, [e.rang]: e.genres }));
      setVeille("faite");
      await attendre(700 * rythme);
    } else if (e.type === "encours") {
      if (/announced publicly/.test(e.texte)) setVeille("encours");
      setEncours(e.texte);
      setAvance((a) => ({ pct: Math.min(a.pct + 12, 85), texte: e.texte }));
      await attendre(800 * rythme);
    } else if (e.type === "journal") {
      setLignes((l) => [...l, { texte: e.texte, etat: e.etat }]);
      await attendre(450 * rythme);
    } else if (e.type === "veille_faite") {
      setVeille("faite");
    } else if (e.type === "interet") {
      setInterets((x) => ({ ...x, [e.rang]: e.texte }));
      await attendre(500 * rythme);
    } else if (e.type === "bilan") {
      setBilans((b) => ({ ...b, [e.rang]: e }));
      await attendre(700 * rythme);
    } else if (e.type === "vendeur") {
      setVendeur(e);
    } else if (e.type === "metier") {
      setMetier(e.total);
      await attendre(1300 * rythme);
    } else if (e.type === "passage") {
      if (e.echec || e.candidats.length === 0) return;
      setAvance((a) => ({ pct: Math.min(a.pct + 14, 88), texte: `Examining companies: ${e.libelle.toLowerCase()}` }));
      const pas = Math.max(180, Math.min(850, 9000 / e.candidats.length)) * rythme;
      for (const c of e.candidats) {
        setExamen(`Examining a company: ${(c.effectif ?? "size not published").toLowerCase()}${c.anneeCreation ? `, incorporated in ${c.anneeCreation}` : ""}…`);
        await attendre(pas);
        setCompte((n) => ({ vues: n.vues + 1, non: n.non + (c.retenu ? 0 : 1), oui: n.oui + (c.retenu ? 1 : 0) }));
        setRecents((r) => [...r, { ...c, cle: Math.random(), libelle: e.libelle }].slice(-6));
      }
      setExamen("");
    } else if (e.type === "repreneurs" || e.type === "reveles") {
      setEncours("Ranking the buyers");
      setAvance({ pct: 94, texte: "Ranking the buyers" });
      await attendre(1500 * rythme);
      setExaminees(e.examinees);
      if (e.type === "reveles") {
        setReveles(e.liste);
        setListe([]);
      } else setListe(e.liste);
    } else if (e.type === "erreur") {
      setErreur(e.message);
      setEncours(null);
    } else if (e.type === "fin") {
      setAvance({ pct: 100, texte: "Search complete" });
      setVeille((v) => (v === "encours" ? "faite" : v));
      setEncours(null);
    }
  });

  useEffect(() => {
    const flux = new EventSource(`/api/repreneurs?siren=${encodeURIComponent(siren)}${suite}${site ? `&site=${encodeURIComponent(site)}` : ""}${signe ? "&mandat=test" : ""}`);
    let termine = false;
    flux.onmessage = (m) => {
      const e = JSON.parse(m.data) as EvenementRepreneurs;
      if (e.type === "fin" || e.type === "erreur") {
        termine = true;
        flux.close();
      }
      jouer(e);
    };
    flux.onerror = () => {
      flux.close();
      if (!termine) jouer({ type: "erreur", message: "The connection dropped. Reload the page to restart the search." });
    };
    return () => flux.close();
  }, [siren, suite, site, signe, jouer]);

  // La note affichée tient compte de ce que le web a montré, et l'ordre suit la note : un signal de difficulté coûte dix points,
  // un rachat déjà annoncé en rapporte six. Chaque correction est écrite sur la carte.
  const correction = (rang: number) => (veille !== "faite" ? 0 : (indices[rang]?.includes("alerte") ? -10 : 0) + (indices[rang]?.includes("rachat") ? 6 : 0));
  const noteDe = (r: { rang: number; score: number }) => Math.max(1, Math.min(97, r.score + correction(r.rang)));
  const premiers = (liste?.slice(0, 3) ?? []).slice().sort((x, y) => noteDe(y) - noteDe(x) || x.rang - y.rang);
  const suivants = liste?.slice(3) ?? [];
  const n = liste?.length ?? 0;
  const aDesNoms = Boolean(reveles && reveles.length > 0);
  const cherche = liste === null && !erreur;

  const acheteurs = Object.values(indices).filter((g) => g.includes("rachat") && !g.includes("alerte")).length;
  const accroche = acheteurs > 0
    ? `${acheteurs === 1 ? "One of your top three buyers has" : `${acheteurs} of your top three buyers have`} already bought a company. Sign the mandate to see ${acheteurs === 1 ? "its name" : "their names"} and start the approach.`
    : "Sign the mandate to see the names and start the approach.";

  const titre = erreur
    ? "The search stopped."
    : aDesNoms
      ? "Mandate signed. Here are your buyers."
      : liste === null
        ? "I'm looking for your buyers."
        : n === 0
          ? "The register doesn't show an obvious buyer yet."
          : n <= 3
            ? n > 1 ? "Your best buyers." : "Your best buyer."
            : "Your three best buyers.";

  const [premier, ...autres] = premiers;
  const carte = (r: (typeof premiers)[number], grand: boolean, place: number) => (
    <article key={r.rang} className={grand ? "repreneur-net grand" : "repreneur-net"} style={{ animationDelay: `${(r.rang - 1) * 0.45}s` }}>
      <div className="tete">
        <span className="rang-net">{place}</span>
        <span className="profil-net">{r.profil}</span>
        <span className="score-net"><b><Compteur valeur={noteDe(r)} duree={1200} format={(v) => String(Math.round(v))} /></b> sur 100</span>
      </div>
      <h2>{bilans[r.rang]?.titre ?? r.raison}.</h2>
      {(bilans[r.rang]?.titre ? [r.raison, ...r.details] : r.details).length > 0 && <p className="details-net">{(bilans[r.rang]?.titre ? [r.raison, ...r.details] : r.details).join(" · ")}</p>}
      {bilans[r.rang] && bilans[r.rang].lignes.length > 0 && (
        <p className="indice-net bilan-net"><b>{bilans[r.rang].annee} balance sheet read line by line.</b> {bilans[r.rang].lignes.join(" · ")}</p>
      )}
      {bilans[r.rang]?.reserves.map((x) => <p key={x} className="indice-net alerte">To check: {x.charAt(0).toLowerCase() + x.slice(1)}</p>)}
      {veille === "encours" && !indices[r.rang] && <p className="indice-net attente">Reading what it has announced publicly…</p>}
      {indices[r.rang]?.map((g) => <p key={g} className={`indice-net ${g}`}>{INDICE[g]}</p>)}
      {veille === "faite" && indices[r.rang]?.length === 0 && <p className="indice-net">Nothing notable announced publicly.</p>}
      {r.reserves?.map((x) => <p key={x} className="indice-net alerte">To check: {x.charAt(0).toLowerCase() + x.slice(1)}</p>)}
      {interets[r.rang] && <p className="interet-net"><span>What it would gain, according to Shlomo</span>{interets[r.rang]}</p>}
      {r.criteres && r.criteres.length > 0 && (
        <ul className="criteres-net" aria-label="What makes up the score">
          {r.criteres.map((c) => (
            <li key={c.nom}>
              <span>{c.nom}</span>
              {c.niveau === null ? <small>not published</small> : <i aria-label={`${c.niveau} out of 3`}>{[1, 2, 3].map((n) => <b key={n} className={n <= (c.niveau ?? 0) ? "plein" : undefined} />)}</i>}
            </li>
          ))}
          {veille === "faite" && indices[r.rang]?.includes("rachat") && <li><span>Acquisition announced</span><small>+6 points</small></li>}
          {veille === "faite" && indices[r.rang]?.includes("alerte") && <li><span>Unfavourable news published</span><small>−10 points</small></li>}
        </ul>
      )}
      <p className="pied-net"><span className="masque">Name hidden</span>{[r.zone, r.effectif].filter(Boolean).join(" · ")}</p>
    </article>
  );

  return (
    <div className="page epure">
      <header className="haut">
        <a className="logo" href="/">Shlomo.ai</a>
        <span className="repere">{vendeur?.nom ? `${vendeur.nom} · ` : ""}step 4 of 6</span>
      </header>

      <main className="colonne">
        <div className="entete">
          <h1>{titre}</h1>
          {cherche && <p className="sous">I start from every company in your trade and keep only those with a reason to buy you.</p>}
          {aDesNoms && <p className="sous">Trial mandate signed by {par || "you"}, with no legal effect. Only you can see the names.</p>}
          {liste !== null && n === 0 && !erreur && !aDesNoms && (
            <p className="sous">{metiers ? "No company your size or larger appears in these trades." : "No company your size or larger appears under your SIC code. Give your website address at step 1: I will also search related trades."}</p>
          )}
          {!erreur && (compte.vues > 0 || metier !== null) && (
            <p className="bilan" aria-live="polite">
              {compte.vues > 0 ? <><b><Compteur valeur={compte.vues} duree={500} format={nombre} /></b> compan{compte.vues > 1 ? "ies" : "y"} examined, <b><Compteur valeur={compte.oui} duree={500} format={nombre} /></b> compatible</> : "Search in progress"}
              {metier !== null && <>, out of <Compteur valeur={metier} duree={1100} format={nombre} /> {metiers ? "in your trades" : "in your trade"} in the UK</>}.
              {!cherche && n > 0 && !aDesNoms ? " Names appear once the mandate is signed." : ""}
            </p>
          )}
        </div>

        {!erreur && <Avance pct={avance.pct} texte={avance.texte} trace={examen || lignes[lignes.length - 1]?.texte} />}

        {erreur && (
          <div className="carte">
            <p className="message">{erreur}</p>
            <div className="actions"><a className="lien" href="/">Back to the home page</a></div>
          </div>
        )}

        {cherche && <p className="examen" aria-live="off">{examen || " "}</p>}

        {cherche && recents.length > 0 && (
          <div className="flux">
            {recents.map((c) => (
              <div key={c.cle} className={c.retenu ? "flux-ligne apparait" : "flux-ligne ecartee apparait"}>
                <span className="quoi"><b>{c.retenu ? c.raison : "Set aside"}</b><small>{c.retenu ? (c.details ?? []).join(" · ") : c.motif}</small></span>
                <span className="ou">{[c.libelle, c.effectif].filter(Boolean).join(" · ")}</span>
                <span className="note">{c.retenu ? c.score : "—"}</span>
              </div>
            ))}
          </div>
        )}

        {aDesNoms && (
          <div className="flux apparait">
            {reveles!.map((r) => (
              <div key={r.siren} className="flux-ligne">
                <span className="quoi"><b>{r.rang}. {r.nom}</b><small>{[r.ville, r.effectif, ...r.raisons, ...(r.reserves ?? []).map((x) => `To check: ${x.charAt(0).toLowerCase() + x.slice(1)}`)].filter(Boolean).join(" · ")}</small></span>
                <span className="ou">{r.profil}<br /><a href={`https://find-and-update.company-information.service.gov.uk/company/${r.siren}`} target="_blank" rel="noreferrer">Companies House record</a></span>
                <span className="note">{r.score}</span>
              </div>
            ))}
          </div>
        )}

        {premier && (
          <section className="podium" aria-label="Your best buyers">
            {carte(premier, true, 1)}
            {autres.length > 0 && <div className="duo">{autres.map((r, i) => carte(r, false, i + 2))}</div>}
          </section>
        )}

        {suivants.length > 0 && (
          <section className="apparait">
            <p className="intertitre">Les {suivants.length} suivants</p>
            <div className="flux">
              {suivants.map((r) => (
                <div key={r.rang} className="flux-ligne">
                  <span className="quoi"><b>{r.raison}</b>{r.details.length + (r.reserves?.length ?? 0) > 0 && <small>{[...r.details, ...(r.reserves ?? []).map((x) => `To check: ${x.charAt(0).toLowerCase() + x.slice(1)}`)].join(" · ")}</small>}{interets[r.rang] && <small className="interet-fin">What it would gain, selon Shlomo : {interets[r.rang]}</small>}
                  {r.criteres && r.criteres.length > 0 && (
                    <span className="criteres-net fins" aria-label="What makes up the score">
                      {r.criteres.map((c) => (
                        <span key={c.nom} className="critere">
                          {c.nom}
                          {c.niveau === null ? <small>not published</small> : <i aria-label={`${c.niveau} out of 3`}>{[1, 2, 3].map((n) => <b key={n} className={n <= (c.niveau ?? 0) ? "plein" : undefined} />)}</i>}
                        </span>
                      ))}
                    </span>
                  )}</span>
                  <span className="ou">{[r.profil, r.effectif].filter(Boolean).join(" · ")}</span>
                  <span className="note">{r.score}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {n > 0 && (
          <section className="appel apparait">
            <h2>{accroche}</h2>
            <p>Free so far. A 5% fee, minimum £5,000, only if the sale completes with a buyer introduced by Shlomo.</p>
            <a className="bouton" href={`/mandat?siren=${encodeURIComponent(siren)}${versMandat}`}>Sign the mandate</a>
            <Garder siren={siren} />
          </section>
        )}

        {lignes.length > 0 && (
          <details className="detail">
            <summary>{encours ? "See what Shlomo is doing" : "See the search in detail"}</summary>
            <ul className="lignes">
              {lignes.map((l, i) => <li key={i} className={l.etat === "alerte" ? "alerte" : undefined}>{l.texte}</li>)}
              {encours && <li className="encours">{encours}…</li>}
            </ul>
          </details>
        )}
        <p className="promesse">Nothing is sent without your say-so.</p>
      </main>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Repreneurs />
    </Suspense>
  );
}
