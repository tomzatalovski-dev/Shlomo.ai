"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { montant } from "@/lib/argent";

const euros = (n: number) => montant(n);
const lire = (v: string) => Number(v.replace(/[^\d]/g, ""));

/** Le vendeur fixe lui-même la fourchette que Shlomo pourra annoncer. Tant qu'elle manque, aucun montant n'est donné à un repreneur. */
export function Prix({ jeton, validee, repere }: { jeton: string; validee: { bas: number; haut: number } | null; repere: { bas: number; haut: number } | null }) {
  const routeur = useRouter();
  const [ouvert, setOuvert] = useState(!validee);
  const [bas, setBas] = useState(String(validee?.bas ?? repere?.bas ?? ""));
  const [haut, setHaut] = useState(String(validee?.haut ?? repere?.haut ?? ""));
  const [etat, setEtat] = useState<"saisie" | "envoi">("saisie");
  const [erreur, setErreur] = useState("");
  const correct = lire(bas) >= 1000 && lire(haut) >= lire(bas);

  async function valider() {
    setEtat("envoi");
    setErreur("");
    const rep = await fetch("/api/suivi/prix", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, bas: lire(bas), haut: lire(haut) }) }).catch(() => null);
    setEtat("saisie");
    if (rep?.ok) {
      setOuvert(false);
      routeur.refresh();
    } else setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "It could not be saved. Please try again.");
  }

  if (validee && !ouvert) {
    return (
      <div className="carte">
        <p className="message"><b>Your price range: {euros(validee.bas)} to {euros(validee.haut)}.</b> Shlomo gives buyers these two figures and never any other.</p>
        <div className="actions"><button type="button" className="lien" onClick={() => setOuvert(true)}>Change</button></div>
      </div>
    );
  }

  return (
    <div className="carte">
      <p className="message"><b>Set your price range.</b> Until you do, Shlomo gives buyers no figure at all.</p>
      {repere && <p className="source">A guide from your filed accounts: {euros(repere.bas)} to {euros(repere.haut)} (average net profit multiplied by 4 to 8). This is not a valuation; the figure is yours to set.</p>}
      <div className="deux-champs">
        <div className="champ"><label htmlFor="prix-bas">Lower figure, in pounds</label><input id="prix-bas" inputMode="numeric" value={bas} onChange={(e) => setBas(e.target.value)} placeholder="400000" /></div>
        <div className="champ"><label htmlFor="prix-haut">Upper figure, in pounds</label><input id="prix-haut" inputMode="numeric" value={haut} onChange={(e) => setHaut(e.target.value)} placeholder="600000" /></div>
      </div>
      <p className="source">Both figures are given to buyers who ask for the price. Do not enter here the lowest price you would privately accept.</p>
      {erreur && <p className="message alerte" role="alert">{erreur}</p>}
      <div className="actions">
        <button type="button" className="bouton petit" disabled={!correct || etat === "envoi"} onClick={valider}>{etat === "envoi" ? "Saving…" : correct ? `Confirm ${euros(lire(bas))} to ${euros(lire(haut))}` : "Confirm my range"}</button>
        {validee && <button type="button" className="lien" onClick={() => setOuvert(false)}>Cancel</button>}
      </div>
    </div>
  );
}
