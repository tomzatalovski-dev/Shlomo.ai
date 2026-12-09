"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StatutTransmission, Transmission } from "@/lib/base";
import type { AutorisationCourtier } from "@/lib/dossier-courtier";

const STATUTS: Record<StatutTransmission, string> = { transmis: "Transmis", accepte: "Accepté par le courtier", refuse: "Refusé par le courtier", conclu: "Vente conclue", abandonne: "Abandonné" };
const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/**
 * Modèle apporteur d'affaires : Shlomo trouve et prépare, un courtier britannique conclut et reverse une part de sa commission.
 * On note ici à qui le dossier a été remis, quand, avec quel accord écrit du vendeur, et où en est le courtier.
 * Rien n'est envoyé d'ici : le dossier de transmission se remet à la main.
 */
export default function Courtier({ code, dossier, transmissions, autorisations }: { code: string; dossier: string; transmissions: Transmission[] | null; autorisations: AutorisationCourtier[] | null }) {
  const routeur = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const approuve = autorisations?.find((a) => a.autorise_le);
  const [f, setF] = useState({ courtier: approuve?.courtier ?? "", courriel: "", part: "", accordVendeur: approuve?.autorise_le?.slice(0, 10) ?? "", note: "" });
  const [propose, setPropose] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const appeler = async (corps: Record<string, unknown>) => {
    setOccupe(true);
    setErreur("");
    const rep = await fetch("/api/poste", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, dossier, ...corps }) }).catch(() => null);
    setOccupe(false);
    if (rep?.ok) return true;
    setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "Échec, réessayer.");
    return false;
  };
  const champ = (cle: keyof typeof f, libelle: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="champ"><label htmlFor={`t-${cle}`}>{libelle}</label><input id={`t-${cle}`} value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })} {...props} /></div>
  );

  return (
    <div className="carte">
      <p className="message"><b>Courtier qui conclut.</b> {transmissions === null ? "Le suivi des courtiers n'est pas encore branché dans la base." : transmissions.length ? "Ce dossier a été remis :" : "Ce dossier n'a encore été remis à aucun courtier."}</p>
      {transmissions && transmissions.length > 0 && (
        <div>
          {transmissions.map((t) => (
            <div key={t.id} className="ligne">
              <span className="quoi">
                <b>{t.courtier}</b>
                <small>{[t.courriel, `remis le ${jour(t.transmis_le)}`, `accord écrit du vendeur du ${jour(t.accord_vendeur_le)}`, t.part !== null ? `part reversée ${t.part} %` : null, t.note].filter(Boolean).join(" · ")}</small>
              </span>
              <span className="ou">
                <select aria-label="Où en est le courtier" value={t.statut} disabled={occupe} onChange={async (e) => { if (await appeler({ action: "statut_transmission", id: t.id, statut: e.target.value })) routeur.refresh(); }}>
                  {(Object.keys(STATUTS) as StatutTransmission[]).map((s) => <option key={s} value={s}>{STATUTS[s]}</option>)}
                </select>
              </span>
            </div>
          ))}
        </div>
      )}
      {autorisations !== null && (
        <div>
          <p className="source">Accord du vendeur, nom tapé sur sa page de suivi : rien ne se remet à un courtier sans lui.</p>
          {autorisations.map((a) => (
            <p key={a.id} className="source">{a.courtier} : proposé le {jour(a.propose_le)}, {a.autorise_le ? `autorisé par ${a.signataire} le ${jour(a.autorise_le)}` : a.refuse_le ? `refusé le ${jour(a.refuse_le)}` : "réponse du vendeur attendue"}.</p>
          ))}
          <form className="actions" onSubmit={async (e) => {
            e.preventDefault();
            if (await appeler({ action: "proposer_courtier", courtier: propose })) { setPropose(""); routeur.refresh(); }
          }}>
            <input aria-label="Courtier à proposer au vendeur" placeholder="Cabinet et personne" value={propose} minLength={2} maxLength={160} required onChange={(e) => setPropose(e.target.value)} />
            <button type="submit" className="lien" disabled={occupe}>Proposer ce courtier au vendeur</button>
          </form>
        </div>
      )}
      {transmissions !== null && !ouvert && <div className="actions"><button type="button" className="lien" onClick={() => setOuvert(true)}>Noter une remise à un courtier</button></div>}
      {ouvert && (
        <form onSubmit={async (e) => {
          e.preventDefault();
          if (await appeler({ action: "transmettre", ...f })) { setOuvert(false); setF({ courtier: "", courriel: "", part: "", accordVendeur: "", note: "" }); routeur.refresh(); }
        }}>
          {champ("courtier", "Courtier (cabinet et personne)", { required: true, minLength: 2, maxLength: 160 })}
          {champ("courriel", "Son adresse", { type: "email", maxLength: 250 })}
          {champ("part", "Part de sa commission reversée à Shlomo (%)", { type: "number", min: 0, max: 100, step: "0.5" })}
          {champ("accordVendeur", "Date de l'accord écrit du vendeur pour cette remise", { type: "date", required: true, max: new Date().toISOString().slice(0, 10) })}
          {champ("note", "Note", { maxLength: 1000 })}
          <p className="source">Sans l'accord écrit du vendeur, le dossier ne se remet pas : la date est obligatoire.</p>
          <div className="actions">
            <button className="bouton petit" type="submit" disabled={occupe}>{occupe ? "Enregistrement…" : "Enregistrer la remise"}</button>
            <button className="lien" type="button" onClick={() => setOuvert(false)}>Annuler</button>
          </div>
        </form>
      )}
      {erreur && <p className="message alerte">{erreur}</p>}
    </div>
  );
}
