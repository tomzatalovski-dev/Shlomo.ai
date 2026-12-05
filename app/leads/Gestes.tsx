"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ETAPE_VENDEUR, type StatutVendeur } from "@/lib/centre";

function useGeste(code: string) {
  const routeur = useRouter();
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const agir = async (corps: Record<string, unknown>) => {
    setOccupe(true);
    setErreur("");
    const rep = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, ...corps }) }).catch(() => null);
    const lu = (await rep?.json().catch(() => null)) as { erreur?: string } | null;
    setOccupe(false);
    if (rep?.ok) routeur.refresh();
    else setErreur(lu?.erreur ?? "Échec, réessayez.");
    return Boolean(rep?.ok);
  };
  return { occupe, erreur, agir };
}

/** Ajoute un vendeur à suivre par son numéro de société ; le nom vient du registre. */
export function AjouterVendeur({ code }: { code: string }) {
  const { occupe, erreur, agir } = useGeste(code);
  const [numero, setNumero] = useState("");
  return (
    <form className="poste-outils" onSubmit={async (e) => { e.preventDefault(); if (await agir({ action: "vendeur", numero })) setNumero(""); }}>
      <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Numéro de société, ex. 05098701" aria-label="Numéro de société" className="petit-champ" />
      <button type="submit" className="lien" disabled={occupe || numero.trim().length < 6}>{occupe ? "Ajout…" : "Suivre ce vendeur"}</button>
      {erreur && <small className="faute">{erreur}</small>}
    </form>
  );
}

export function EtapeVendeur({ code, numero, statut }: { code: string; numero: string; statut: StatutVendeur }) {
  const { occupe, erreur, agir } = useGeste(code);
  return (
    <>
      <select value={statut} disabled={occupe} onChange={(e) => agir({ action: "statut_vendeur", numero, statut: e.target.value })} aria-label="Étape">
        {(Object.entries(ETAPE_VENDEUR) as [StatutVendeur, string][]).map(([s, l]) => <option key={s} value={s}>{l}</option>)}
      </select>
      {erreur && <small className="faute">{erreur}</small>}
    </>
  );
}

/** Une réponse dont l'expéditeur n'a pas été reconnu : la rattacher à un repreneur, ou l'écarter. */
export function Ranger({ code, reponse, choix }: { code: string; reponse: number; choix: { valeur: string; nom: string }[] }) {
  const { occupe, erreur, agir } = useGeste(code);
  const [cible, setCible] = useState("");
  return (
    <span className="poste-outils">
      <select value={cible} onChange={(e) => setCible(e.target.value)} aria-label="De qui vient cette réponse ?">
        <option value="">De qui ?</option>
        {choix.map((c) => <option key={c.valeur} value={c.valeur}>{c.nom}</option>)}
      </select>
      <button type="button" className="lien" disabled={!cible || occupe} onClick={() => agir({ action: "trier", reponse, cible })}>Ranger</button>
      <button type="button" className="lien discret" disabled={occupe} onClick={() => agir({ action: "trier", reponse, cible: "" })}>Écarter</button>
      {erreur && <small className="faute">{erreur}</small>}
    </span>
  );
}

/** Beaucoup de dossiers : une liste de choix plutôt qu'un mur de boutons. */
export function ChoixDossier({ choisi, tous, options }: { choisi: string; tous: string; options: { id: string; lien: string; nom: string }[] }) {
  const routeur = useRouter();
  return (
    <label className="cc-choix-dossier">
      Dossier
      <select value={choisi} onChange={(e) => routeur.push(options.find((o) => o.id === e.target.value)?.lien ?? tous)}>
        <option value="">Tous les dossiers ({options.length})</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}
      </select>
    </label>
  );
}
