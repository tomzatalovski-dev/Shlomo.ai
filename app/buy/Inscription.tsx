"use client";

import { useState } from "react";
import { BUDGETS, CONSENTEMENT, GENRES, MAJORITAIRE, SECTEURS, TOUTE_REGION, TOUT_SECTEUR, type BudgetInscrit, type GenreInscrit } from "@/lib/inscrits";
import { REGIONS_UK } from "@/lib/uk/lieux";

type Champs = { nom: string; courriel: string; telephone: string; genre: GenreInscrit | ""; societe: string; budget: BudgetInscrit | ""; experience: string };

/** Un repreneur s'inscrit. L'inscription attend l'équipe Shlomo, au poste ; rien ne part automatiquement. */
export default function Inscription() {
  const [f, setF] = useState<Champs>({ nom: "", courriel: "", telephone: "", genre: "", societe: "", budget: "", experience: "" });
  const [secteurs, setSecteurs] = useState<string[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [majoritaire, setMajoritaire] = useState(false);
  const [consentement, setConsentement] = useState(false);
  const [minoritaire, setMinoritaire] = useState(false);
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait" | "rate">("saisie");
  const [erreur, setErreur] = useState("");

  if (etat === "fait") {
    return (
      <div className="carte">
        <p className="message"><b>You are registered.</b> When a company that matches what you are looking for is for sale, a person at Shlomo will contact you at {f.courriel}. You can withdraw at any time by replying STOP.</p>
      </div>
    );
  }

  const champ = (cle: "nom" | "courriel" | "telephone" | "societe", libelle: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="champ">
      <label htmlFor={`a-${cle}`}>{libelle}</label>
      <input id={`a-${cle}`} value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })} maxLength={cle === "societe" ? 160 : 250} {...props} />
    </div>
  );

  const basculer = (valeurs: string[], poser: (v: string[]) => void, cle: string, tout: string) => {
    if (cle === tout) return poser(valeurs.includes(tout) ? [] : [tout]);
    const sans = valeurs.filter((v) => v !== tout);
    poser(sans.includes(cle) ? sans.filter((v) => v !== cle) : [...sans, cle]);
  };

  const choix = (titre: string, options: [string, string][], valeurs: string[], poser: (v: string[]) => void, tout: string) => (
    <fieldset className="choix-multiples">
      <legend>{titre}</legend>
      {options.map(([cle, libelle]) => (
        <label key={cle} className="case">
          <input type="checkbox" checked={valeurs.includes(cle)} onChange={() => basculer(valeurs, poser, cle, tout)} />
          <span>{libelle}</span>
        </label>
      ))}
    </fieldset>
  );

  if (minoritaire) {
    return (
      <div className="carte">
        <p className="message"><b>This service is only for buyers taking control.</b> Shlomo introduces companies to buyers who will own at least half of the business. We are not able to arrange minority investments, so we cannot register you as an investor. If you later want to buy a company outright, you are welcome back.</p>
        <div className="actions"><button className="lien" type="button" onClick={() => setMinoritaire(false)}>Back to the form</button></div>
      </div>
    );
  }

  return (
    <form className="carte" onSubmit={async (e) => {
      e.preventDefault();
      setEtat("envoi");
      setErreur("");
      const corps = { ...f, secteurs, regions, majoritaire, consentement, budget: f.budget || null };
      const rep = await fetch("/api/acheteurs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
      if (rep?.ok) return setEtat("fait");
      setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "That didn't go through. Please try again in a moment.");
      setEtat("rate");
    }}>
      {champ("nom", "Your name", { required: true, minLength: 2, autoComplete: "name" })}
      {champ("courriel", "Email", { required: true, type: "email", autoComplete: "email" })}
      {champ("telephone", "Phone (optional)", { type: "tel", autoComplete: "tel", maxLength: 40 })}
      <div className="champ">
        <label htmlFor="a-genre">You are</label>
        <select id="a-genre" required value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value as GenreInscrit })}>
          <option value="" disabled>Choose one</option>
          {Object.entries(GENRES).map(([cle, libelle]) => <option key={cle} value={cle}>{libelle}</option>)}
        </select>
      </div>
      {(f.genre === "societe" || f.genre === "family_office" || f.genre === "search_fund") && champ("societe", "Company or fund name (optional)", { autoComplete: "organization" })}
      {choix("Sectors you would buy in", [[TOUT_SECTEUR, "Any sector"], ...Object.entries(SECTEURS).map(([c, s]) => [c, s.libelle] as [string, string])], secteurs, setSecteurs, TOUT_SECTEUR)}
      {choix("Where in the UK", [[TOUTE_REGION, "Anywhere in the UK"], ...Object.entries(REGIONS_UK)], regions, setRegions, TOUTE_REGION)}
      <div className="champ">
        <label htmlFor="a-budget">Price you could pay, including any finance (optional)</label>
        <select id="a-budget" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value as BudgetInscrit })}>
          <option value="">I'd rather not say</option>
          {Object.entries(BUDGETS).map(([cle, b]) => <option key={cle} value={cle}>{b.libelle}</option>)}
        </select>
      </div>
      <div className="champ">
        <label htmlFor="a-experience">Your background, in a few words (optional)</label>
        <textarea id="a-experience" rows={3} maxLength={1000} value={f.experience} onChange={(e) => setF({ ...f, experience: e.target.value })} placeholder="e.g. 15 years running a logistics depot, looking to buy my own business" />
      </div>
      <div className="options">
        <label className="case">
          <input type="checkbox" checked={majoritaire} onChange={(e) => setMajoritaire(e.target.checked)} required />
          <span><b>{MAJORITAIRE}</b> <button className="lien" type="button" onClick={() => setMinoritaire(true)}>I only want a minority stake</button></span>
        </label>
        <label className="case">
          <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} required />
          <span>{CONSENTEMENT}</span>
        </label>
      </div>
      <p className="source">We use these details only to tell you about companies for sale that match. We never show them to a seller without asking you first. See our <a href="/confidentialite">privacy notice</a>.</p>
      {etat === "rate" && <p className="message alerte">{erreur}</p>}
      <div className="actions">
        <button className="bouton" type="submit" disabled={etat === "envoi"}>{etat === "envoi" ? "Sending…" : "Register as a buyer"}</button>
      </div>
    </form>
  );
}
