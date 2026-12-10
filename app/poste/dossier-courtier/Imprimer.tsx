"use client";

/** Ouvre la fenêtre d'impression : dans Safari comme ailleurs, elle propose « Enregistrer en PDF ». */
export default function Imprimer() {
  return <button type="button" className="bouton petit" onClick={() => window.print()}>Print or save as PDF</button>;
}
