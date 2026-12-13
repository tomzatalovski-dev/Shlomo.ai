"use client";

export default function Imprimer() {
  return <button className="bouton sans-impression" type="button" onClick={() => window.print()}>Download as PDF</button>;
}
