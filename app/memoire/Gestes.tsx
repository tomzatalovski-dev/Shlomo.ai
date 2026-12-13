"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LIBELLE_MOTIF, MOTIFS } from "@/lib/memoire";

function useGeste(code: string, siren: string) {
  const routeur = useRouter();
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const agir = async (corps: Record<string, unknown>) => {
    setOccupe(true);
    setErreur("");
    const rep = await fetch("/api/memoire", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, siren, ...corps }) }).catch(() => null);
    const lu = (await rep?.json().catch(() => null)) as { erreur?: string; effaces?: number } | null;
    setOccupe(false);
    if (rep?.ok) routeur.refresh();
    else setErreur(lu?.erreur ?? "Échec, réessayez.");
    return rep?.ok ? (lu ?? {}) : null;
  };
  return { occupe, erreur, agir };
}

/** Ce qu'un repreneur a dit hors courriel (au téléphone, en rendez-vous) : la mémoire en tient compte comme d'une réponse écrite. */
export function NoterLecon({ code, siren }: { code: string; siren: string }) {
  const { occupe, erreur, agir } = useGeste(code, siren);
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState("");
  const [revenir, setRevenir] = useState("");
  const [cherche, setCherche] = useState("");
  const [resume, setResume] = useState("");
  if (!ouvert) return <button type="button" className="lien" onClick={() => setOuvert(true)}>Noter ce qu'il a dit</button>;
  return (
    <form className="mem-form" onSubmit={async (e) => { e.preventDefault(); if (await agir({ action: "lecon", motif: motif || null, revenir, cherche, resume })) { setOuvert(false); setMotif(""); setRevenir(""); setCherche(""); setResume(""); } }}>
      <label>Ce qu'il a dit<input value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Ex. : pas intéressé cette année, budget pris" maxLength={300} /></label>
      <label>S'il a dit non, pourquoi
        <select value={motif} onChange={(e) => setMotif(e.target.value)}>
          <option value="">Il n'a pas dit non</option>
          {MOTIFS.map((m) => <option key={m} value={m}>{LIBELLE_MOTIF[m]}</option>)}
        </select>
      </label>
      <label>Revenir vers lui après le<input type="date" value={revenir} onChange={(e) => setRevenir(e.target.value)} /></label>
      <label>Ce qu'il chercherait plutôt<input value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder="Ex. : imprimeries dans le Yorkshire, 20 à 50 personnes" maxLength={300} /></label>
      <div className="mem-boutons">
        <button type="submit" className="bouton petit" disabled={occupe}>{occupe ? "Enregistrement…" : "Garder en mémoire"}</button>
        <button type="button" className="lien" onClick={() => setOuvert(false)}>Annuler</button>
      </div>
      {erreur && <small className="faute">{erreur}</small>}
    </form>
  );
}

/** Droit à l'effacement : en deux temps, pour ne jamais effacer par erreur. */
export function Oublier({ code, siren, nom }: { code: string; siren: string; nom: string }) {
  const { occupe, erreur, agir } = useGeste(code, siren);
  const [etape, setEtape] = useState(0);
  const [opposer, setOpposer] = useState(true);
  const [fait, setFait] = useState<number | null>(null);
  if (fait !== null) return <p className="cc3-ligne">Effacé ({fait} élément{fait > 1 ? "s" : ""}).{opposer ? " La société reste sur la liste « ne plus écrire »." : ""}</p>;
  if (etape === 0) return <button type="button" className="lien mem-danger" onClick={() => setEtape(1)}>Effacer tout ce que Shlomo sait de cette société</button>;
  return (
    <div className="mem-effacer">
      <p>Effacer les leçons, les envies d'achat, les échanges, le nom et les coordonnées du décideur de <b>{nom}</b>. Ce qui est couvert par un accord de confidentialité signé reste dans le dossier du vendeur.</p>
      <label className="mem-case"><input type="checkbox" checked={opposer} onChange={(e) => setOpposer(e.target.checked)} /> Garder la société sur la liste « ne plus écrire » (recommandé si la personne demande à ne plus être contactée)</label>
      <div className="mem-boutons">
        <button type="button" className="bouton petit mem-danger-plein" disabled={occupe} onClick={async () => {
          const lu = await agir({ action: "oublier", opposer });
          if (lu) setFait(lu.effaces ?? 0);
        }}>{occupe ? "Effacement…" : "Oui, effacer"}</button>
        <button type="button" className="lien" onClick={() => setEtape(0)}>Annuler</button>
      </div>
      {erreur && <small className="faute">{erreur}</small>}
    </div>
  );
}
