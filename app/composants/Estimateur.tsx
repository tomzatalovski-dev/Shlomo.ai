"use client";

import { useState } from "react";
import { enLivres, MULTIPLE_PETITES, MULTIPLE_TOUTES, reperes } from "@/lib/valeur-outil";

/** Le champ de l'outil de valeur : tout se calcule dans le navigateur, rien n'est envoyé. */
export function Estimateur() {
  const [valeur, setValeur] = useState("");
  const r = valeur.trim() ? reperes(valeur) : undefined;
  return (
    <div className="carte">
      <div className="champ">
        <label htmlFor="ebitda">Your annual profit before interest, tax, depreciation and amortisation (EBITDA), in pounds</label>
        <input id="ebitda" inputMode="decimal" autoComplete="off" placeholder="for example 150k or £150,000" value={valeur} onChange={(e) => setValeur(e.target.value)} />
      </div>
      {r?.possible === false && (
        <p className="sous">{r.raison === "negatif" ? "With a loss, a multiple of profit says nothing: buyers look at assets, contracts and turnaround potential instead." : "Type an amount between £1,000 and £50m, such as 150k or 1.2m."}</p>
      )}
      {r?.possible && (
        <div className="chiffres" aria-live="polite">
          <div className="chiffre"><span>At the median for UK sales under £2.5m ({MULTIPLE_PETITES}×)</span><b>{enLivres(r.petites)}</b></div>
          <div className="chiffre"><span>At the median for all UK sales under £250m ({MULTIPLE_TOUTES.toFixed(1)}×)</span><b>{enLivres(r.toutes)}</b></div>
        </div>
      )}
      {r?.possible && <p className="sous">A reference point from published medians: not a valuation and not a price.</p>}
      <p className="sous" style={{ fontSize: 14 }}>Calculated in your browser. Nothing you type is stored or sent.</p>
    </div>
  );
}
