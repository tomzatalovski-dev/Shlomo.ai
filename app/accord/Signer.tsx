"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Signature de l'accord de confidentialité par le repreneur. */
export default function Signer({ jeton, decideur }: { jeton: string; decideur: string }) {
  const routeur = useRouter();
  const [nom, setNom] = useState(decideur);
  const [qualite, setQualite] = useState("");
  const [accepte, setAccepte] = useState(false);
  const [etat, setEtat] = useState<"saisie" | "envoi">("saisie");
  const [erreur, setErreur] = useState("");
  const signataire = nom.trim();
  const pret = signataire.length >= 3 && accepte && etat === "saisie";

  async function signer() {
    setEtat("envoi");
    setErreur("");
    const rep = await fetch("/api/accord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, signataire, qualite, accepte }) }).catch(() => null);
    if (rep?.ok) routeur.refresh();
    else {
      setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "The signature could not be recorded. Please try again.");
      setEtat("saisie");
    }
  }

  return (
    <section className="signature" aria-label="Signature">
      <div className="deux-champs">
        <div className="champ"><label htmlFor="signataire">Your full name</label><input id="signataire" autoComplete="name" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={120} disabled={etat !== "saisie"} /></div>
        <div className="champ"><label htmlFor="qualite">Your position</label><input id="qualite" autoComplete="organization-title" value={qualite} onChange={(e) => setQualite(e.target.value)} maxLength={120} placeholder="Director, managing director…" disabled={etat !== "saisie"} /></div>
      </div>
      <div className={signataire ? "paraphe rempli" : "paraphe"} aria-hidden="true">
        <span className="trace-signature">{signataire || "Your signature"}</span>
        <small>{signataire ? `Signed electronically by ${signataire}` : "It appears here as you type your name"}</small>
      </div>
      <label className="case">
        <input type="checkbox" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} disabled={etat !== "saisie"} />
        <span>I have read the agreement and accept it on behalf of my company.</span>
      </label>
      {erreur && <p className="message alerte" role="alert">{erreur}</p>}
      <div className="actions"><button className="bouton large" type="button" disabled={!pret} onClick={signer}>{etat === "envoi" ? "Saving…" : "Sign the agreement"}</button></div>
      <p className="source">Your signature is recorded and dated. The name of the business is shared with you on this page as soon as the seller gives the go-ahead.</p>
    </section>
  );
}
