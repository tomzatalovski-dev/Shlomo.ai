"use client";

import { useState } from "react";

type Champs = { cabinet: string; nom: string; courriel: string; telephone: string; zones: string; dossiers: string; note: string };

/** Un courtier se manifeste. La demande est gardée pour l'équipe Shlomo (poste de négociation) ; rien ne part automatiquement. */
export default function Partenaire() {
  const [f, setF] = useState<Champs>({ cabinet: "", nom: "", courriel: "", telephone: "", zones: "", dossiers: "", note: "" });
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait" | "rate">("saisie");
  const [erreur, setErreur] = useState("");

  if (etat === "fait") {
    return (
      <div className="carte">
        <p className="message"><b>Thank you.</b> A person at Shlomo will reply to {f.courriel} to talk about the regions and businesses you cover. Nothing is sent to you automatically.</p>
      </div>
    );
  }

  const champ = (cle: keyof Champs, libelle: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="champ">
      <label htmlFor={`b-${cle}`}>{libelle}</label>
      <input id={`b-${cle}`} value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })} maxLength={cle === "note" ? 1000 : 300} {...props} />
    </div>
  );

  return (
    <form className="carte" onSubmit={async (e) => {
      e.preventDefault();
      setEtat("envoi");
      setErreur("");
      const rep = await fetch("/api/courtiers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
      if (rep?.ok) return setEtat("fait");
      setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "That didn't go through. Please try again in a moment.");
      setEtat("rate");
    }}>
      {champ("cabinet", "Your firm", { required: true, minLength: 2, autoComplete: "organization", placeholder: "e.g. Smith & Co Business Transfer" })}
      {champ("nom", "Your name", { required: true, minLength: 2, autoComplete: "name" })}
      {champ("courriel", "Email", { required: true, type: "email", autoComplete: "email" })}
      {champ("telephone", "Phone (optional)", { type: "tel", autoComplete: "tel" })}
      {champ("zones", "Where you work", { placeholder: "e.g. North West England, all of the UK" })}
      {champ("dossiers", "Businesses you take on", { placeholder: "e.g. trades and services, £500k to £5m" })}
      {champ("note", "Anything else (optional)")}
      <p className="source">We use these details only to reply to you and to discuss sending you files. See our <a href="/confidentialite">privacy notice</a>.</p>
      {etat === "rate" && <p className="message alerte">{erreur}</p>}
      <div className="actions">
        <button className="bouton" type="submit" disabled={etat === "envoi"}>{etat === "envoi" ? "Sending…" : "Become a partner broker"}</button>
      </div>
    </form>
  );
}
