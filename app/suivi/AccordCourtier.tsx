"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AutorisationCourtier } from "@/lib/dossier-courtier";

const jour = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

/**
 * Le courtier qui conclut la vente : Shlomo le propose, le dirigeant l'autorise par écrit, nom tapé.
 * Sans cette autorisation, aucune information sur la société ne part chez un courtier.
 */
export function AccordCourtier({ jeton, autorisations }: { jeton: string; autorisations: AutorisationCourtier[] }) {
  const routeur = useRouter();
  const [nom, setNom] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const ouvertes = autorisations.filter((a) => !a.autorise_le && !a.refuse_le);
  const closes = autorisations.filter((a) => a.autorise_le || a.refuse_le);

  async function repondre(id: number, accord: boolean) {
    setOccupe(true);
    setErreur("");
    const rep = await fetch("/api/suivi/courtier", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, id, signataire: nom, accord }) }).catch(() => null);
    setOccupe(false);
    if (rep?.ok) { setNom(""); routeur.refresh(); }
    else setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "It could not be saved. Please try again.");
  }

  return (
    <div className="carte">
      <p className="message"><b>The broker who completes your sale.</b> Shlomo finds your buyers and prepares your file; an established UK business broker handles the final negotiation and completion. Nothing about your company is shared with a broker until you approve them here, by name.</p>
      {autorisations.length === 0 && <p className="source">No broker proposed yet. Shlomo will suggest one when your file is ready.</p>}
      {ouvertes.map((a) => (
        <div key={a.id} className="ligne" style={{ display: "block" }}>
          <p className="message">Shlomo proposes to share your file with <b>{a.courtier}</b>. The broker will then contact you and propose their own terms; nothing is agreed until you sign with them.</p>
          <div className="champ"><label htmlFor={`c-${a.id}`}>Your full name, as on your signed engagement</label><input id={`c-${a.id}`} value={nom} maxLength={160} onChange={(e) => setNom(e.target.value)} autoComplete="name" /></div>
          <div className="actions">
            <button type="button" className="bouton petit" disabled={occupe || nom.trim().length < 3} onClick={() => repondre(a.id, true)}>I approve {a.courtier}</button>
            <button type="button" className="lien" disabled={occupe || nom.trim().length < 3} onClick={() => repondre(a.id, false)}>No, not this broker</button>
          </div>
        </div>
      ))}
      {closes.map((a) => (
        <div key={a.id} className="ligne">
          <span className="quoi"><b>{a.courtier}</b><small>{a.autorise_le ? `Approved by ${a.signataire} on ${jour(a.autorise_le)}` : `Declined on ${jour(a.refuse_le!)}`}</small></span>
        </div>
      ))}
      {erreur && <p className="message alerte" role="alert">{erreur}</p>}
    </div>
  );
}
