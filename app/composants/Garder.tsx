"use client";

import { useState } from "react";

/**
 * Pas prêt à signer : le dirigeant laisse son adresse, l'équipe garde le fil (liste des prospects du poste).
 * Les concurrents (OffDeal, Baton) gardent tous une porte pour le dirigeant « pas encore prêt » : sans elle,
 * un vendeur curieux qui ne veut pas signer aujourd'hui repart sans laisser de trace.
 */
export function Garder({ siren, invite = "Not ready to sign today? Leave your email and we'll keep your place." }: { siren: string; invite?: string }) {
  const [courriel, setCourriel] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait" | "rate">("saisie");
  if (etat === "fait") return <p className="source">Noted. Nothing is sent to any buyer. Come back whenever you like with your company number: the search runs again on your latest accounts.</p>;
  return (
    <form className="garder" onSubmit={async (e) => {
      e.preventDefault();
      setEtat("envoi");
      const rep = await fetch("/api/prospect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ siren, courriel }) }).catch(() => null);
      setEtat(rep?.ok ? "fait" : "rate");
    }}>
      <label htmlFor="rappel">{invite}</label>
      <span>
        <input id="rappel" type="email" required autoComplete="email" placeholder="you@yourcompany.co.uk" value={courriel} onChange={(e) => setCourriel(e.target.value)} />
        <button type="submit" className="lien" disabled={etat === "envoi"}>{etat === "envoi" ? "Sending…" : etat === "rate" ? "Try again" : "Keep my file"}</button>
      </span>
    </form>
  );
}
