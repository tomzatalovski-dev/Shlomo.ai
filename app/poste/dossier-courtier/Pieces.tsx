"use client";

import { useState } from "react";
import { creerZip } from "@/lib/zip";

/**
 * Les pièces déposées par le vendeur, jointes au dossier courtier : un lien par pièce, et toutes en une seule archive.
 * L'archive se fabrique dans le navigateur (une réponse du serveur ne peut pas dépasser quelques Mo).
 * Les liens passent par le code des fondateurs et ne sont pas imprimés : le PDF remis au courtier ne contient ni le lien
 * de suivi du vendeur (qui ouvre tout son tableau de bord), ni le code de pilotage. Les pièces partent dans l'archive.
 */
export default function Pieces({ code, dossier, nom, documents }: { code: string; dossier: string; nom: string; documents: { id: string; nom: string; taille: number }[] }) {
  const urlPiece = (id: string) => `/api/document?c=${encodeURIComponent(code)}&p=${encodeURIComponent(dossier)}&id=${encodeURIComponent(id)}`;
  const [etat, setEtat] = useState("");
  const [erreur, setErreur] = useState("");

  async function toutTelecharger() {
    setErreur("");
    const fichiers: { nom: string; octets: Uint8Array }[] = [];
    for (const [i, d] of documents.entries()) {
      setEtat(`Fetching ${i + 1} of ${documents.length}…`);
      const rep = await fetch(urlPiece(d.id)).catch(() => null);
      if (!rep?.ok) { setEtat(""); setErreur(`“${d.nom}” could not be fetched. Try again in a minute.`); return; }
      fichiers.push({ nom: d.nom, octets: new Uint8Array(await rep.arrayBuffer()) });
    }
    const zip = creerZip(fichiers);
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
    lien.download = `${nom.replace(/[\\/:*?"<>|]/g, "_")} - documents.zip`;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
    setEtat("");
  }

  const mo = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
  return (
    <div>
      <ul className="faits">
        {documents.map((d) => <li key={d.id}><a className="sans-impression" href={urlPiece(d.id)}>{d.nom}</a><span className="impression-seule">{d.nom}</span> <small>({mo(d.taille)})</small></li>)}
      </ul>
      <div className="actions sans-impression">
        <button type="button" className="bouton petit" disabled={etat !== ""} onClick={toutTelecharger}>{etat || `Download all ${documents.length} documents (.zip)`}</button>
      </div>
      {erreur && <p className="message alerte" role="alert">{erreur}</p>}
    </div>
  );
}
