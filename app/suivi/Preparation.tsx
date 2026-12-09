"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CALENDRIERS, LOCAUX, OBJETS, PIECES, RAISONS, SANS_LUI, type Annee, type Preparation as Reponses } from "@/lib/dossier-courtier";

const lire = (v: string) => (v.trim() === "" ? undefined : Number(v.replace(/[^\d-]/g, "")));
const ecrire = (n?: number) => (n === undefined ? "" : String(n));

/**
 * Ce qu'un courtier demande en premier, posé une fois au dirigeant : raison, calendrier, chiffres sur trois ans, équipe, locaux, pièces.
 * Tout est facultatif et s'enregistre tel quel ; ce qui manque reste visible au lieu d'être deviné.
 */
export function Preparation({ jeton, initial, annees }: { jeton: string; initial: Reponses | null; annees: number[] }) {
  const routeur = useRouter();
  const depart: Reponses = initial ?? { annees: [], pieces: [] };
  const [r, setR] = useState<Reponses>(depart);
  const [lignes, setLignes] = useState<Annee[]>(annees.map((annee) => depart.annees.find((a) => a.annee === annee) ?? { annee }));
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait">("saisie");
  const [erreur, setErreur] = useState("");
  const maj = (x: Partial<Reponses>) => { setR({ ...r, ...x }); setEtat("saisie"); };
  const majAnnee = (i: number, x: Partial<Annee>) => { setLignes(lignes.map((l, k) => (k === i ? { ...l, ...x } : l))); setEtat("saisie"); };

  async function enregistrer() {
    setEtat("envoi");
    setErreur("");
    const rep = await fetch("/api/suivi/preparation", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, reponses: { ...r, annees: lignes } }) }).catch(() => null);
    if (rep?.ok) { setEtat("fait"); routeur.refresh(); }
    else { setEtat("saisie"); setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "It could not be saved. Please try again."); }
  }

  const liste = <T extends Record<string, string>>(id: string, libelle: string, options: T, valeur: keyof T | undefined, changer: (v: keyof T | undefined) => void) => (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      <select id={id} value={(valeur as string) ?? ""} onChange={(e) => changer((e.target.value || undefined) as keyof T | undefined)}>
        <option value="">Choose…</option>
        {Object.entries(options).map(([cle, texte]) => <option key={cle} value={cle}>{texte}</option>)}
      </select>
    </div>
  );

  return (
    <div className="carte">
      <p className="message"><b>What a broker asks first.</b> A few answers and your documents let an established broker take your file without starting from scratch. Leave blank what you prefer to discuss in person.</p>

      <div className="deux-champs">
        {liste("p-raison", "Why are you selling?", RAISONS, r.raison, (v) => maj({ raison: v }))}
        {liste("p-calendrier", "When would you like to have sold?", CALENDRIERS, r.calendrier, (v) => maj({ calendrier: v }))}
      </div>
      <div className="champ"><label htmlFor="p-raison-detail">In a sentence, if you wish</label><input id="p-raison-detail" maxLength={500} value={r.raisonDetail ?? ""} onChange={(e) => maj({ raisonDetail: e.target.value || undefined })} /></div>
      {liste("p-objet", "What are you selling?", OBJETS, r.objet, (v) => maj({ objet: v }))}

      <p className="source">Your last three financial years, from your accounts. Small companies do not publish their profit and loss at Companies House, so a broker needs these from you. “Adjustments” is what would not stay with a new owner: the part of your own pay above a manager's salary, a one-off cost.</p>
      {lignes.map((l, i) => (
        <div key={l.annee} className="deux-champs">
          <div className="champ"><label htmlFor={`p-ca-${l.annee}`}>{l.annee} turnover, £</label><input id={`p-ca-${l.annee}`} inputMode="numeric" value={ecrire(l.chiffreAffaires)} onChange={(e) => majAnnee(i, { chiffreAffaires: lire(e.target.value) })} /></div>
          <div className="champ"><label htmlFor={`p-be-${l.annee}`}>{l.annee} net profit before tax, £</label><input id={`p-be-${l.annee}`} inputMode="numeric" value={ecrire(l.benefice)} onChange={(e) => majAnnee(i, { benefice: lire(e.target.value) })} /></div>
          <div className="champ"><label htmlFor={`p-re-${l.annee}`}>{l.annee} adjustments, £</label><input id={`p-re-${l.annee}`} inputMode="numeric" value={ecrire(l.retraitements)} onChange={(e) => majAnnee(i, { retraitements: lire(e.target.value) })} /></div>
          <div className="champ"><label htmlFor={`p-rd-${l.annee}`}>What the adjustments are</label><input id={`p-rd-${l.annee}`} maxLength={300} value={l.detailRetraitements ?? ""} onChange={(e) => majAnnee(i, { detailRetraitements: e.target.value || undefined })} /></div>
        </div>
      ))}

      <div className="deux-champs">
        <div className="champ"><label htmlFor="p-salaries">Staff, full-time equivalent</label><input id="p-salaries" inputMode="numeric" value={ecrire(r.salaries)} onChange={(e) => maj({ salaries: lire(e.target.value) })} /></div>
        <div className="champ"><label htmlFor="p-jours">Days a week you work in the business</label><input id="p-jours" inputMode="numeric" value={ecrire(r.joursDirigeant)} onChange={(e) => maj({ joursDirigeant: lire(e.target.value) })} /></div>
      </div>
      <div className="deux-champs">
        {liste("p-sans", "Could it run for a month without you?", SANS_LUI, r.sansLui, (v) => maj({ sansLui: v }))}
        <div className="champ"><label htmlFor="p-client">Share of turnover from your largest customer, %</label><input id="p-client" inputMode="numeric" value={ecrire(r.plusGrosClient)} onChange={(e) => maj({ plusGrosClient: lire(e.target.value) })} /></div>
      </div>
      <div className="deux-champs">
        {liste("p-locaux", "Premises", LOCAUX, r.locaux, (v) => maj({ locaux: v }))}
        {r.locaux === "loue" && <div className="champ"><label htmlFor="p-bail">Year the lease ends</label><input id="p-bail" inputMode="numeric" value={ecrire(r.finBail)} onChange={(e) => maj({ finBail: lire(e.target.value) })} /></div>}
      </div>
      <div className="champ"><label htmlFor="p-forts">What a buyer will like most</label><textarea id="p-forts" rows={2} maxLength={1500} value={r.pointsForts ?? ""} onChange={(e) => maj({ pointsForts: e.target.value || undefined })} /></div>
      <div className="champ"><label htmlFor="p-risques">What a buyer will ask about (a contract ending, a key person…)</label><textarea id="p-risques" rows={2} maxLength={1500} value={r.risques ?? ""} onChange={(e) => maj({ risques: e.target.value || undefined })} /></div>

      <p className="source">Documents a broker will need. Tick each one once you have uploaded it under “Documents”.</p>
      <div>
        {(Object.entries(PIECES) as [keyof typeof PIECES, string][]).map(([cle, texte]) => (
          <label key={cle} className="ligne" style={{ cursor: "pointer" }}>
            <span className="quoi"><input type="checkbox" checked={r.pieces.includes(cle)} onChange={(e) => maj({ pieces: e.target.checked ? [...r.pieces, cle] : r.pieces.filter((p) => p !== cle) })} /> {texte}</span>
          </label>
        ))}
      </div>

      {erreur && <p className="message alerte" role="alert">{erreur}</p>}
      <div className="actions">
        <button type="button" className="bouton petit" disabled={etat === "envoi"} onClick={enregistrer}>{etat === "envoi" ? "Saving…" : etat === "fait" ? "Saved" : "Save my answers"}</button>
        <span className="source">You can come back and change them at any time.</span>
      </div>
    </div>
  );
}
