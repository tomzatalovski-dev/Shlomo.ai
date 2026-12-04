"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Evenement, Metier, Proposition, ResumeIA, Societe } from "@/lib/types";
import { ecartNet } from "@/lib/taille";
import { societesQuiDirigent } from "@/lib/filiale";
import { direVille } from "@/lib/lieu";
import { Avance, Compteur, attendre, euros, useFile } from "@/app/composants/scene";
import { MULTIPLE_BAS, MULTIPLE_HAUT, estimer, fourchette } from "@/lib/estimation";

type Ligne = { texte: string; etat: "ok" | "alerte" };

function Dossier() {
  const parametres = useSearchParams();
  const q = parametres.get("q") ?? "";
  const siteDonne = parametres.get("site") ?? "";
  /** Site à conserver si le SIREN doit être saisi à la main : celui donné au départ. */
  const siteAGarder = siteDonne || (/\./.test(q) && !/\s/.test(q) ? q : "");

  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [encours, setEncours] = useState<string | null>("Reading your entry");
  const [avance, setAvance] = useState({ pct: 4, texte: "Reading your entry" });
  const [societe, setSociete] = useState<Societe | null>(null);
  const [tuiles, setTuiles] = useState(0);
  const [evolution, setEvolution] = useState(false);
  const [site, setSite] = useState<{ domaine: string; titre?: string; description?: string } | null>(null);
  const [resume, setResume] = useState<ResumeIA | null>(null);
  const [faits, setFaits] = useState<{ texte: string; source: string }[]>([]);
  const [faitsVus, setFaitsVus] = useState(0);
  const [annonces, setAnnonces] = useState<Extract<Evenement, { type: "annonces" }> | null>(null);
  const [points, setPoints] = useState(0);
  const [description, setDescription] = useState("");
  const [besoinSiren, setBesoinSiren] = useState<string | null>(null);
  const [hors, setHors] = useState<string | null>(null);
  const [auRegistre, setAuRegistre] = useState(false);
  const [decide, setDecide] = useState<"moi" | "groupe" | null>(null);
  const [propositions, setPropositions] = useState<Proposition[]>([]);
  const [metier, setMetier] = useState<{ libelle?: string; liste: (Metier & { total?: number })[] } | null>(null);
  const [activites, setActivites] = useState(0);
  const [resultatSaisi, setResultatSaisi] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [fini, setFini] = useState(false);
  const [valide, setValide] = useState(false);

  // Chaque événement réel du serveur est joué à son tour, à un rythme lisible.
  const jouer = useFile<Evenement>(async (e) => {
    if (e.type === "encours") {
      setEncours(e.texte);
      setAvance((a) => ({ pct: Math.min(a.pct + 22, 88), texte: e.texte }));
      await attendre(900);
    } else if (e.type === "journal") {
      setLignes((l) => [...l, { texte: e.texte, etat: e.etat }]);
      await attendre(550);
    } else if (e.type === "site") {
      setSite(e);
      if (e.description) setDescription((d) => d || e.description!);
      await attendre(500);
    } else if (e.type === "annonces") {
      setAnnonces(e);
      await attendre(400);
    } else if (e.type === "faits") {
      setFaits(e.faits);
      for (let i = 1; i <= e.faits.length; i++) {
        setFaitsVus(i);
        await attendre(380);
      }
    } else if (e.type === "societe") {
      setSociete(e.societe);
      if (e.societe.horsParcours) return;
      setAvance({ pct: 55, texte: "Reading your company record and filed accounts" });
      for (let i = 1; i <= 4; i++) {
        await attendre(700);
        setTuiles(i);
      }
      if (e.societe.finances.length >= 2) {
        await attendre(700);
        setEvolution(true);
        await attendre(900);
      }
    } else if (e.type === "resume") {
      setResume(e.resume);
      const texte = e.resume.description;
      for (let i = 0; i < texte.length; i += 2) {
        setDescription(texte.slice(0, i + 2));
        await attendre(16);
      }
      setDescription(texte);
      for (let i = 1; i <= e.resume.pointsForts.length; i++) {
        await attendre(550);
        setPoints(i);
      }
    } else if (e.type === "metiers") {
      setMetier(e);
      for (let i = 1; i <= e.liste.length; i++) {
        await attendre(600);
        setActivites(i);
      }
    } else if (e.type === "hors_parcours") {
      setHors(e.message);
      setEncours(null);
    } else if (e.type === "besoin_siren") {
      setPropositions(e.propositions ?? []);
      setBesoinSiren(e.message);
      setEncours(null);
    } else if (e.type === "erreur") {
      // Une panne passagère du registre ne doit pas coûter un visiteur : on relance une fois, seul, avant de lui montrer l'erreur.
      let dejaRelance = !/not answering|connection|unexpected/i.test(e.message);
      if (!dejaRelance) try {
        dejaRelance = sessionStorage.getItem("relance") === window.location.search;
        if (!dejaRelance) sessionStorage.setItem("relance", window.location.search);
      } catch {
        // Sans mémoire de session, on ne peut pas savoir si la relance a déjà eu lieu : on ne relance pas, pour ne jamais boucler.
        dejaRelance = true;
      }
      if (!dejaRelance) {
        setEncours("Companies House is slow to answer, trying again");
        await attendre(3500);
        window.location.reload();
        return;
      }
      setErreur(e.message);
      setEncours(null);
    } else if (e.type === "fin") {
      try { sessionStorage.removeItem("relance"); } catch {}
      await attendre(400);
      setAvance({ pct: 100, texte: "Step 1 complete" });
      setEncours(null);
      setFini(true);
    }
  });

  useEffect(() => {
    const flux = new EventSource(`/api/analyse?q=${encodeURIComponent(q)}${siteDonne ? `&site=${encodeURIComponent(siteDonne)}` : ""}`);
    let termine = false;
    flux.onmessage = (m) => {
      const e = JSON.parse(m.data) as Evenement;
      if (e.type === "fin" || e.type === "erreur" || e.type === "besoin_siren" || e.type === "hors_parcours") {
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
  }, [q, siteDonne, jouer]);

  const dernier = societe?.finances.at(-1);
  const avant = societe && societe.finances.length >= 2 ? societe.finances.at(-2) : undefined;
  // Les petites sociétés britanniques publient leur bilan : l'évolution se lit sur l'actif net, ou sur le chiffre d'affaires quand il est publié.
  const mesure = dernier?.chiffreAffaires && avant?.chiffreAffaires ? "chiffreAffaires" : dernier?.actifNet && avant?.actifNet && dernier.actifNet > 0 && avant.actifNet > 0 ? "actifNet" : undefined;
  const hausse = mesure ? Math.round((dernier![mesure]! / avant![mesure]! - 1) * 100) : undefined;

  const estimation = societe ? estimer(societe.finances) : null;
  // Un chiffre absent n'est pas un trou : soit aucun compte n'est déposé, soit les comptes déposés ne le donnent pas.
  const sansChiffre = annonces?.comptes === "aucun_depot" ? "No accounts filed" : "Not in your accounts";
  const saisi = Number(resultatSaisi.replace(/[^\d]/g, ""));
  const aLaMain = saisi > 0 ? fourchette(saisi) : null;

  // Quand le site annonce une équipe nettement plus grande que le registre, un seul chiffre sert à chercher : on dit lequel.
  const annonce = societe && resume?.effectifAnnonce && ecartNet(societe, resume.effectifAnnonce) ? resume.effectifAnnonce : undefined;
  const taille = annonce && !auRegistre ? annonce : undefined;

  // Présidée ou gérée par une autre société : avant d'aller plus loin, on demande qui décide de la vente.
  const tenuePar = societe ? societesQuiDirigent(societe) : [];

  const titre = erreur
    ? "The search stopped."
    : hors
      ? "This organisation can't be sold through Shlomo."
    : besoinSiren
      ? propositions.length ? "Is this your company?" : "I need your company number."
      : valide
        ? "Profile confirmed. I'm looking for your buyers."
        : fini
          ? "Here is what I understand about your company."
          : societe
            ? "I've found your company."
            : "I'm reading your company.";

  const tuile = (i: number, libelle: string, contenu: React.ReactNode) =>
    i <= tuiles ? (
      <div className="chiffre apparait"><span>{libelle}</span><b>{contenu}</b></div>
    ) : (
      <div className="chiffre attente" aria-hidden="true"><span>{libelle}</span><b /></div>
    );

  return (
    <div className="page epure">
      <header className="haut">
        <a className="logo" href="/">Shlomo.ai</a>
        <span className="repere">{societe?.nom ? `${societe.nom} · ` : ""}step 1 of 6</span>
      </header>

      <div className="corps">
        <aside className="journal">
          <div className="qui">
            <b>{societe?.nom ?? site?.titre ?? q}</b>
            <span>{societe ? `Company no. ${societe.siren}` : "Search in progress"}</span>
          </div>
          <h2>{encours ? "Shlomo is working on step 1 of 6" : "Step 1 of 6"}</h2>
          <ul className="lignes" aria-live="polite">
            {lignes.map((l, i) => (
              <li key={i} className={l.etat === "alerte" ? "alerte apparait" : "apparait"}>{l.texte}</li>
            ))}
            {encours && <li className="encours">{encours}…</li>}
          </ul>
          <p className="promesse">Nothing is sent without your say-so.</p>
        </aside>

        <main className="resultat">
          <div>
            <h1>{titre}</h1>
            <p className="sous">{fini && !valide ? "Check it at a glance. You can edit the description." : !erreur && !besoinSiren && !valide && !hors ? "Each piece of information appears as soon as I find it." : valide ? "Opening the search for your buyers." : ""}</p>
          </div>

          {!erreur && !besoinSiren && !hors && <Avance pct={avance.pct} texte={avance.texte} trace={lignes[lignes.length - 1]?.texte} />}

          {erreur && (
            <div className="carte">
              <p className="message">{erreur}</p>
              <div className="actions">
                <button type="button" className="bouton petit" onClick={() => window.location.reload()}>Try again</button>
                <a className="lien" href="/">Back to the home page</a>
              </div>
            </div>
          )}

          {hors && (
            <div className="carte">
              <p className="message"><b>{societe?.nom}</b>{societe?.formeJuridique ? ` · ${societe.formeJuridique}` : ""}</p>
              <p className="message">{hors}</p>
              <div className="actions"><a className="bouton petit" href="/">Try another company number</a></div>
            </div>
          )}

          {besoinSiren && (
            <div className="carte">
              <p className="message">{besoinSiren}</p>
              {propositions.length > 0 && (
                <div className="liste">
                  {propositions.map((p) => (
                    <a key={p.siren} className="ligne choix" href={`/dossier?q=${p.siren}${siteAGarder ? `&site=${encodeURIComponent(siteAGarder)}` : ""}`}>
                      <span><b>{p.nom}</b><small>{[p.codePostal, p.ville, `Company no. ${p.siren}`].filter(Boolean).join(" · ")}</small></span>
                      <span className="lien">That's it</span>
                    </a>
                  ))}
                </div>
              )}
              <form className="rappel" action="/dossier" method="get">
                <label className="cache" htmlFor="siren">Company name or number</label>
                <input id="siren" name="q" placeholder="Company name or number" autoComplete="organization" required />
                {siteAGarder && <input type="hidden" name="site" value={siteAGarder} />}
                <button className="bouton" type="submit">Continue</button>
              </form>
            </div>
          )}

          {!societe && !erreur && !besoinSiren && (
            <div className="carte vide" aria-label="Company record being read">
              <span className="os" style={{ width: "35%", height: 18 }} />
              <span className="os" style={{ width: "90%" }} />
              <span className="os" style={{ width: "70%" }} />
            </div>
          )}

          {societe && !societe.horsParcours && (
            <div className="carte apparait">
              <div className="tete">
                <div>
                  <div className="nom">{societe.nom}</div>
                  <div className="lieu">
                    {[societe.formeJuridique, direVille(societe.ville, societe.departement, societe.codePostal), societe.codeActivite && `SIC ${societe.codeActivite}`].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="statut">{societe.active ? "Found at Companies House" : "Not active according to the register"}</span>
              </div>

              <div className="chiffres">
                {tuile(1, "Incorporated", societe.anneeCreation ? <Compteur valeur={societe.anneeCreation} duree={600} /> : "Not published")}
                {taille
                  ? tuile(2, "Team, from your website", `About ${taille}`)
                  : tuile(2, `${societe.anneeEffectif ? `Employees (${societe.anneeEffectif})` : "Size, from your accounts"}`, (societe.effectif ?? "Not published").replace(/\s*employees?$/, ""))}
                {dernier?.chiffreAffaires !== undefined
                  ? tuile(3, `Turnover ${dernier.annee}`, <Compteur valeur={dernier.chiffreAffaires} format={euros} />)
                  : tuile(3, `Net assets${dernier ? ` ${dernier.annee}` : ""}`, dernier?.actifNet !== undefined ? <Compteur valeur={dernier.actifNet} format={euros} /> : sansChiffre)}
                {dernier?.resultat !== undefined
                  ? tuile(4, `Profit ${dernier.annee}`, <Compteur valeur={dernier.resultat} format={euros} />)
                  : tuile(4, `Cash${dernier ? ` ${dernier.annee}` : ""}`, dernier?.tresorerie !== undefined ? <Compteur valeur={dernier.tresorerie} format={euros} /> : sansChiffre)}
              </div>

              {annonce && (
                <p className="note-taille">
                  {auRegistre
                    ? <>Your filed accounts say: {(societe.effectif ?? "no headcount").toLowerCase()}{societe.anneeEffectif ? ` (${societe.anneeEffectif})` : ""}; your website mentions {annonce} people. I'm searching from the register's figure. </>
                    : <>Your website mentions {annonce} people; your filed accounts say: {(societe.effectif ?? "no headcount").toLowerCase()}{societe.anneeEffectif ? ` (${societe.anneeEffectif})` : ""}, which leaves out contractors. I'm looking for buyers at least as large as {annonce} people. </>}
                  <button type="button" className="lien" onClick={() => setAuRegistre((v) => !v)}>{auRegistre ? "Use my website's figure" : "Use the register's figure"}</button>
                </p>
              )}

              {evolution && dernier && avant && mesure && (
                <div className="evolution apparait">
                  <div className="colonnes" aria-hidden="true">
                    <div><i style={{ height: Math.max(8, Math.round((avant[mesure]! / Math.max(avant[mesure]!, dernier[mesure]!)) * 56)) }} /><span>{avant.annee}</span></div>
                    <div><i className="fort" style={{ height: Math.max(8, Math.round((dernier[mesure]! / Math.max(avant[mesure]!, dernier[mesure]!)) * 56)) }} /><span>{dernier.annee}</span></div>
                  </div>
                  <p className="message">
                    {mesure === "chiffreAffaires" ? "Turnover" : "Net assets"} {hausse !== undefined && hausse >= 0 ? `up ${hausse}%` : `down ${Math.abs(hausse ?? 0)}%`} between {avant.annee} and {dernier.annee}, from {euros(avant[mesure])} to {euros(dernier[mesure])}
                    {avant.resultat !== undefined && dernier.resultat !== undefined ? `; profit went from ${euros(avant.resultat)} to ${euros(dernier.resultat)}` : ""}.
                  </p>
                </div>
              )}

              {fini && estimation && (
                <div className="valeur apparait">
                  <p className="source">Rough order of value</p>
                  {!estimation.possible && estimation.raison === "trop_grande" ? (
                    <p className="message">I don't give a range for a company this size: a multiple of net profit would mislead. Its value depends on operating profit, cash, debt and contracts, and calls for a professional valuation.</p>
                  ) : estimation.possible ? (
                    <>
                      <p className="fourchette"><Compteur valeur={estimation.bas} format={euros} /> to <Compteur valeur={estimation.haut} format={euros} /></p>
                      <p className="message">
                        Average net profit of {euros(estimation.resultatMoyen)} ({estimation.annees.join(", ")}), multiplied by {MULTIPLE_BAS} to {MULTIPLE_HAUT}. It is a starting point, not a valuation: cash, debt and what you pay yourself are not taken into account.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="message">
                        {estimation.raison === "sans_comptes"
                          ? (annonces?.comptes === "aucun_depot" ? "No accounts are filed at Companies House yet" : "Like most small companies, your filed accounts show a balance sheet but no profit figure") + ": I won't guess a number. Enter your average annual net profit to get a rough order of value."
                          : "Your last published result is a loss: a multiple of profit would say nothing. If that year was exceptional, enter your net profit for a normal year."}
                      </p>
                      <div className="rappel">
                        <label className="cache" htmlFor="resultat">Average annual net profit, in pounds</label>
                        <input id="resultat" inputMode="numeric" placeholder="Annual net profit, in pounds" value={resultatSaisi} onChange={(e) => setResultatSaisi(e.target.value)} />
                      </div>
                      {aLaMain && (
                        <>
                          <p className="fourchette">{euros(aLaMain.bas)} to {euros(aLaMain.haut)}</p>
                          <p className="message">Your figure, multiplied by {MULTIPLE_BAS} to {MULTIPLE_HAUT}. It is a starting point, not a valuation: cash, debt and what you pay yourself are not taken into account.</p>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {tuiles >= 4 && (
                <div className="champ apparait">
                  <label htmlFor="description">What you do, in a few sentences</label>
                  <textarea
                    id="description"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional: what you sell, to whom, and what sets you apart. It helps me target better."
                    disabled={valide}
                  />
                </div>
              )}

              {resume && points > 0 && (
                <div>
                  <p className="source" style={{ marginBottom: 10 }}>What will interest a buyer</p>
                  <ul className="points">{resume.pointsForts.slice(0, points).map((p) => <li key={p} className="apparait">{p}</li>)}</ul>
                </div>
              )}

              {annonces && annonces.liste.length > 0 && (
                <div className="apparait">
                  <p className="source" style={{ marginBottom: 10 }}>Filings that matter to a sale · Companies House{annonces.total > annonces.liste.length ? ` · ${annonces.liste.length} of ${annonces.total}` : ""}</p>
                  <ul className="points">
                    {annonces.liste.map((a) => (
                      <li key={a.date + a.detail}>
                        {a.date.split("-").reverse().join("/")}{a.detail ? ` · ${a.detail}` : ""} <a className="origine" href={a.url} target="_blank" rel="noreferrer nofollow">Companies House</a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {faitsVus > 0 && (
                <div>
                  <p className="source" style={{ marginBottom: 10 }}>What the web says about you · each fact links to its source</p>
                  <ul className="points">
                    {faits.slice(0, faitsVus).map((f) => {
                      let domaine = "source";
                      try { domaine = new URL(f.source).hostname.replace(/^www\./, ""); } catch {}
                      return <li key={f.source + f.texte} className="apparait">{f.texte} <a className="origine" href={f.source} target="_blank" rel="noreferrer nofollow">{domaine}</a></li>;
                    })}
                  </ul>
                </div>
              )}

              {metier && activites > 0 && (
                <div>
                  <p className="source" style={{ marginBottom: 10 }}>
                    Where I'll look for your buyers{metier.libelle ? ` · your trade as I understand it: ${metier.libelle}` : ""}
                  </p>
                  <ul className="activites">
                    {metier.liste.slice(0, activites).map((m) => (
                      <li key={m.code} className="apparait">
                        <b>{m.libelle || `SIC ${m.code}`}</b>
                        <small>{[m.lien === "meme" ? "Your trade" : "Related trade", `SIC ${m.code}`, m.total ? `${m.total >= 10000 ? "over 10,000" : m.total.toLocaleString("en-GB")} active companies in the UK` : null].filter(Boolean).join(" · ")}</small>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {fini && societe.dirigeants.length > 0 && (
                <p className="source apparait">
                  Directors on the register: {societe.dirigeants.slice(0, 4).map((d) => (d.qualite ? `${d.nom} (${d.qualite})` : d.nom)).join(", ")}
                </p>
              )}

              {fini && !valide && tenuePar.length > 0 && decide !== "moi" && (
                <div className="apparait">
                  <p className="message">
                    <b>Your company is controlled by {tenuePar.join(" and ")}.</b>{" "}
                    {decide === "groupe"
                      ? "The sale is therefore decided at group level. Shlomo works with the person who decides: come back with their agreement, or start the search from the company that owns this one."
                      : "Who decides to sell it?"}
                  </p>
                  {decide === null && (
                    <div className="actions">
                      <button className="bouton petit" type="button" onClick={() => setDecide("moi")}>It's my own holding company, I decide</button>
                      <button className="bouton petit" type="button" onClick={() => setDecide("groupe")}>A group decides</button>
                    </div>
                  )}
                  {decide === "groupe" && <div className="actions"><a className="bouton petit" href="/">Search another company</a><button className="lien" type="button" onClick={() => setDecide(null)}>Back</button></div>}
                </div>
              )}

              {fini && !valide && (tenuePar.length === 0 || decide === "moi") && (
                <div className="actions apparait">
                  <button
                    className="bouton"
                    type="button"
                    onClick={() => {
                      setValide(true);
                      const m = metier?.liste.map(({ code, libelle, lien }) => ({ code, libelle, lien }));
                      const domaine = site?.domaine ?? "";
                      window.location.assign(`/repreneurs?siren=${societe.siren}${m?.length ? `&m=${encodeURIComponent(JSON.stringify(m))}` : ""}${domaine ? `&site=${encodeURIComponent(domaine)}` : ""}${taille ? `&e=${taille}` : ""}${!domaine && description.trim().length >= 80 ? `&d=${encodeURIComponent(description.trim().slice(0, 500))}` : ""}`);
                    }}
                  >
                    That's all correct, confirm
                  </button>
                  <a className="lien" href="/">This isn't my company</a>
                </div>
              )}

              {fini && <p className="source">Source: Companies House. Contains public sector information licensed under the Open Government Licence v3.0. The figures are those the company has filed.</p>}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Dossier />
    </Suspense>
  );
}
