"use client";

import { useState } from "react";

/**
 * Le repreneur à qui cette société ne convient pas dit ce qu'il rachèterait.
 * Idée reprise des meilleurs courtiers (fichier d'acheteurs avec leurs critères) : un « non » devient une piste pour le prochain vendeur.
 * Ses réponses vont à l'équipe Shlomo, jamais au vendeur.
 */
export default function PasCelleCi({ jeton }: { jeton: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [f, setF] = useState({ metiers: "", zones: "", taille: "", note: "" });
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait" | "rate">("saisie");

  if (etat === "fait") return <p className="source">Thank you. Shlomo will only come back to you with a business that matches what you are looking for.</p>;
  if (!ouvert) return <p className="source">Not the right fit? <button type="button" className="lien" onClick={() => setOuvert(true)}>Tell us what you would buy</button> and we will only contact you about businesses that match.</p>;

  const champ = (cle: keyof typeof f, libelle: string, aide: string, requis = false) => (
    <div className="champ">
      <label htmlFor={`c-${cle}`}>{libelle}</label>
      <input id={`c-${cle}`} placeholder={aide} value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })} required={requis} minLength={requis ? 3 : undefined} maxLength={cle === "note" ? 1000 : 300} />
    </div>
  );

  return (
    <form className="carte" onSubmit={async (e) => {
      e.preventDefault();
      setEtat("envoi");
      const rep = await fetch("/api/criteres", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, ...f }) }).catch(() => null);
      setEtat(rep?.ok ? "fait" : "rate");
    }}>
      <p className="message"><b>What would you buy?</b> A few words are enough. This goes to Shlomo only, never to the seller.</p>
      {champ("metiers", "Kind of business", "e.g. precision engineering, HVAC maintenance", true)}
      {champ("zones", "Where", "e.g. South West England, anywhere in the UK")}
      {champ("taille", "Size", "e.g. 10 to 50 staff, turnover £1m to £5m")}
      {champ("note", "Anything else", "e.g. we are looking for recurring contracts")}
      {etat === "rate" && <p className="message alerte">That didn't go through. Please try again in a moment.</p>}
      <div className="actions">
        <button className="bouton" type="submit" disabled={etat === "envoi"}>{etat === "envoi" ? "Sending…" : "Send"}</button>
        <button className="lien" type="button" onClick={() => setOuvert(false)}>Cancel</button>
      </div>
    </form>
  );
}
