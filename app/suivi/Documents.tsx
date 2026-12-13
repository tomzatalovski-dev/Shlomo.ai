"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { DocumentDepose } from "@/lib/base";
import { poids } from "@/lib/creneaux";

const LIMITE = 3_000_000;
const jour = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });

function enBase64(fichier: File): Promise<string> {
  return new Promise((ok, non) => {
    const lecteur = new FileReader();
    lecteur.onload = () => ok(String(lecteur.result).split(",")[1] ?? "");
    lecteur.onerror = () => non(lecteur.error);
    lecteur.readAsDataURL(fichier);
  });
}

/** Le dossier du vendeur : il dépose ses pièces une fois, seuls les repreneurs qu'il a autorisés les consultent. */
export function Documents({ jeton, documents }: { jeton: string; documents: DocumentDepose[] }) {
  const routeur = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState("");
  const [erreur, setErreur] = useState("");

  async function deposer(fichiers: FileList | null) {
    if (!fichiers?.length) return;
    setErreur("");
    for (const f of Array.from(fichiers)) {
      if (f.size > LIMITE) {
        setErreur(`"${f.name}" is over 3 MB. Please reduce it or split it.`);
        continue;
      }
      setEtat(`Uploading ${f.name}…`);
      const rep = await fetch("/api/suivi/document", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, nom: f.name, type: f.type, contenu: await enBase64(f).catch(() => "") }) }).catch(() => null);
      if (!rep?.ok) setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? `"${f.name}" could not be uploaded.`);
    }
    setEtat("");
    if (champ.current) champ.current.value = "";
    routeur.refresh();
  }

  async function retirer(id: string) {
    setEtat("Removing…");
    await fetch("/api/suivi/document", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, retirer: id }) }).catch(() => null);
    setEtat("");
    routeur.refresh();
  }

  return (
    <div className="carte">
      <p className="message"><b>Your file.</b> Upload once your last three years of accounts, your lease and your main contracts. Only the broker you approve and the buyers you have shared your name with can download them, and you see who opened them. Never upload your passport or bank details here: you show them to the broker yourself.</p>
      {documents.length > 0 && (
        <div>
          {documents.map((d) => (
            <div key={d.id} className="ligne">
              <span className="quoi">
                <b><a href={`/api/document?d=${jeton}&id=${d.id}`}>{d.nom}</a></b>
                <small>{poids(d.taille)}{d.depose_le ? `, uploaded ${jour(d.depose_le)}` : ""}</small>
                <small>{d.consultations?.length ? `Opened by ${d.consultations.map((c) => `${c.nom} on ${jour(c.vu_le)}`).join(", ")}` : "Not opened yet"}</small>
              </span>
              <span className="ou"><button type="button" className="lien discret" disabled={etat !== ""} onClick={() => retirer(d.id)}>Remove</button></span>
            </div>
          ))}
        </div>
      )}
      <div className="actions">
        <label className="bouton petit depot">
          {etat || "Upload documents"}
          <input ref={champ} className="cache" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.xls,.xlsx,.doc,.docx,.csv,.txt" disabled={etat !== ""} onChange={(e) => deposer(e.target.files)} />
        </label>
        <span className="source">PDF, image, Excel or Word. 3 MB per file, twenty files at most.</span>
      </div>
      {erreur && <p className="message alerte" role="alert">{erreur}</p>}
    </div>
  );
}
