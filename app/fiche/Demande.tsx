"use client";

import { useState } from "react";

/** Le repreneur laisse ses coordonnées. Elles vont à l'équipe Shlomo, jamais au cédant. */
export default function Demande({ jeton }: { jeton: string }) {
  const [nom, setNom] = useState("");
  const [societe, setSociete] = useState("");
  const [contact, setContact] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "recu" | "echec">("saisie");

  if (etat === "recu") {
    return (
      <div className="carte apparait">
        <p className="message"><b>Request received.</b> The Shlomo team will reply by email with the next step: a short confidentiality agreement, then the name once the seller agrees. Nothing is passed to the seller without your agreement.</p>
      </div>
    );
  }

  return (
    <form
      className="carte"
      onSubmit={async (e) => {
        e.preventDefault();
        setEtat("envoi");
        const rep = await fetch("/api/interet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, nom, societe, contact }) }).catch(() => null);
        setEtat(rep?.ok ? "recu" : "echec");
      }}
    >
      <p className="message"><b>Find out more.</b> Leave your details, with no commitment: we reply by email.</p>
      <div className="champ"><label htmlFor="nom">Your name</label><input id="nom" value={nom} onChange={(e) => setNom(e.target.value)} required minLength={3} maxLength={120} autoComplete="name" /></div>
      <div className="champ"><label htmlFor="societe">Your company</label><input id="societe" value={societe} onChange={(e) => setSociete(e.target.value)} maxLength={160} autoComplete="organization" /></div>
      <div className="champ"><label htmlFor="contact">Email or phone</label><input id="contact" value={contact} onChange={(e) => setContact(e.target.value)} required minLength={5} maxLength={160} /></div>
      {etat === "echec" && <p className="message alerte">That didn't go through. Please try again in a moment.</p>}
      <div className="actions"><button className="bouton" type="submit" disabled={etat === "envoi"}>{etat === "envoi" ? "Sending…" : "I'd like to know more"}</button></div>
    </form>
  );
}
