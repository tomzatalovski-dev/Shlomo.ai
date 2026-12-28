"use client";

import { useState } from "react";
import { ETATS_US } from "@/lib/vendeur-us";

export type SocieteUS = { domaine: string; nom?: string; description?: string; points: string[] };

/** La fiche d'une société en ligne américaine et la demande de présentation. Les chiffres viennent du vendeur. */
export function VendeurUS({ societe }: { societe: SocieteUS }) {
  const [f, setF] = useState({ nom: "", courriel: "", etat: "", chiffreAffaires: "", benefice: "", note: "" });
  const [enLigne, setEnLigne] = useState(false);
  const [depuisUnAn, setDepuisUnAn] = useState(false);
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait">("saisie");
  const [message, setMessage] = useState("");
  const change = (cle: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [cle]: e.target.value });

  return (
    <>
      <section className="resultat-x">
        <span className="etiquette">Your company</span>
        <div className="carte-x">
          <div className="carte-x-tete">
            <div><b>{societe.nom ?? societe.domaine}</b><small>{societe.domaine}</small></div>
            <span className="pastille">US company · from your website</span>
          </div>
          {societe.description && <p className="texte-x">{societe.description}</p>}
          {societe.points.length > 0 && (
            <div className="bloc-x"><span className="etiquette">What will interest a buyer</span>
              <ul className="coches">{societe.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
          <p className="gris-x">The US has no public register of company accounts, so Shlomo can&apos;t look up your figures. You give them below.</p>
        </div>
      </section>

      <section className="resultat-x">
        <span className="etiquette">How it works in the US</span>
        <div className="carte-x">
          <ol className="etapes-us">
            <li>You tell us about your company and your figures</li>
            <li>A person at Shlomo reads your request and replies by email</li>
            <li>With your written approval, we introduce you to a US specialist by name</li>
          </ol>
          <p className="gris-x">The specialist finds the buyers, agrees the price with you and runs the sale. Shlomo only makes the introduction, and is paid by the specialist if your company sells.</p>
        </div>
      </section>

      <section className="resultat-x">
        <span className="etiquette">Ask for an introduction</span>
        {etat === "fait" ? (
          <div className="carte-x"><p className="texte-x"><b>Thank you.</b> A person at Shlomo will reply to {f.courriel}. Your company is not shown to anyone without your written approval.</p></div>
        ) : (
          <form className="carte-x" onSubmit={async (e) => {
            e.preventDefault();
            setEtat("envoi");
            setMessage("");
            const rep = await fetch("/api/vendeur-us", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, enLigne, depuisUnAn, domaine: societe.domaine, societe: societe.nom ?? "" }) }).catch(() => null);
            const lu = (await rep?.json().catch(() => null)) as { fait?: boolean; pourquoi?: string; erreur?: string } | null;
            if (rep?.ok && lu?.fait) return setEtat("fait");
            setMessage(lu?.pourquoi ?? lu?.erreur ?? "That didn't go through. Please try again in a moment.");
            setEtat("saisie");
          }}>
            <div className="champ"><label htmlFor="us-etat">State your company is run from</label>
              <select id="us-etat" required value={f.etat} onChange={change("etat")}>
                <option value="">Choose a state</option>
                {ETATS_US.map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="champ"><label htmlFor="us-ca">Yearly revenue, in dollars</label><input id="us-ca" required inputMode="decimal" placeholder="e.g. 400,000" value={f.chiffreAffaires} onChange={change("chiffreAffaires")} /></div>
            <div className="champ"><label htmlFor="us-benefice">Yearly profit, in dollars</label><input id="us-benefice" required inputMode="decimal" placeholder="e.g. 120,000" value={f.benefice} onChange={change("benefice")} /></div>
            <label className="case-us"><input type="checkbox" checked={enLigne} onChange={(e) => setEnLigne(e.target.checked)} /> It runs online: software, ecommerce, content or an app</label>
            <label className="case-us"><input type="checkbox" checked={depuisUnAn} onChange={(e) => setDepuisUnAn(e.target.checked)} /> It has been trading for at least a year</label>
            <div className="champ"><label htmlFor="us-nom">Your name</label><input id="us-nom" required minLength={2} autoComplete="name" value={f.nom} onChange={change("nom")} /></div>
            <div className="champ"><label htmlFor="us-courriel">Email</label><input id="us-courriel" required type="email" autoComplete="email" value={f.courriel} onChange={change("courriel")} /></div>
            <div className="champ"><label htmlFor="us-note">Anything else (optional)</label><input id="us-note" maxLength={1000} value={f.note} onChange={change("note")} /></div>
            <p className="gris-x">We use these details only to reply to you about selling your company. See our <a href="/confidentialite">privacy notice</a>.</p>
            {message && <p className="message alerte" role="alert">{message}</p>}
            <div className="actions"><button className="bouton" type="submit" disabled={etat === "envoi"}>{etat === "envoi" ? "Sending…" : "Ask for an introduction"}</button></div>
          </form>
        )}
      </section>
    </>
  );
}
