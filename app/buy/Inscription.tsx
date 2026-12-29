"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { BUDGETS, CONSENTEMENT, FINANCEMENTS, GENRES_COURTS, MAJORITAIRE, SECTEURS, TOUTE_REGION, TOUT_SECTEUR, type BudgetInscrit, type GenreInscrit } from "@/lib/inscrits";
import { REGIONS_UK } from "@/lib/uk/lieux";

/**
 * Inscription d'un repreneur (refaite le 29 déc. 2026, demande d'Auriane : « plus intuitif ») : une phrase à compléter,
 * puis trois petits écrans, une question à la fois. Rien ne part avant le dernier clic.
 */
type Reponses = {
  secteurs: string[]; regions: string[]; budget: BudgetInscrit | "tait" | ""; financement: string[]; genre: GenreInscrit | "";
  nom: string; courriel: string; telephone: string; societe: string; experience: string; majoritaire: boolean; consentement: boolean;
};
const VIDE: Reponses = { secteurs: [""], regions: [TOUTE_REGION], budget: "", financement: [], genre: "", nom: "", courriel: "", telephone: "", societe: "", experience: "", majoritaire: false, consentement: false };
const ETAPES = 4;
const MAX = 4;

const direSecteurs = (r: Reponses) => (r.secteurs.includes(TOUT_SECTEUR) ? "Any sector" : r.secteurs.filter(Boolean).map((s) => SECTEURS[s].libelle).join(" or "));
const direRegions = (r: Reponses) => (r.regions.includes(TOUTE_REGION) ? "anywhere in the UK" : r.regions.filter(Boolean).map((x) => REGIONS_UK[x]).join(" or "));
const direPrix = (r: Reponses) => (r.budget && r.budget !== "tait" ? BUDGETS[r.budget].libelle : "price to be discussed");

export default function Inscription() {
  const [r, setR] = useState<Reponses>(VIDE);
  const [etape, setEtape] = useState(1);
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait">("saisie");
  const [erreur, setErreur] = useState("");
  const titre = useRef<HTMLHeadingElement>(null);
  const premier = useRef(true);

  // À chaque écran, le titre reçoit le focus : le clavier et les lecteurs d'écran suivent, et la question reste visible.
  useEffect(() => {
    if (premier.current) { premier.current = false; return; }
    titre.current?.focus({ preventScroll: true });
    titre.current?.closest(".achat")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [etape, etat]);

  const maj = (m: Partial<Reponses>) => { setR((avant) => ({ ...avant, ...m })); setErreur(""); };
  const aller = (n: number) => { setErreur(""); setEtape(n); };

  const phraseFinie = (e: FormEvent) => {
    e.preventDefault();
    if (!r.secteurs.some(Boolean)) return setErreur("Choose a sector, or \"any sector\".");
    if (!r.budget) return setErreur("Choose a price range, or \"a price to be discussed\".");
    aller(2);
  };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (!r.majoritaire || !r.consentement) return setErreur("Please tick both boxes so that we can register you.");
    setEtat("envoi");
    setErreur("");
    const corps = { ...r, secteurs: r.secteurs.filter(Boolean), regions: r.regions.filter(Boolean), budget: r.budget === "tait" ? null : r.budget, societe: r.genre === "particulier" ? "" : r.societe };
    const rep = await fetch("/api/acheteurs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
    if (rep?.ok) return setEtat("fait");
    setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "That didn't go through. Please try again in a moment.");
    setEtat("saisie");
  };

  /** Une liste dans la phrase. Une valeur « tout » efface les autres ; une même valeur n'est jamais proposée deux fois. */
  const listes = (cle: "secteurs" | "regions", nom: string, options: [string, string][], tout: string, libelleTout: string, vide?: string) =>
    r[cle].map((v, i) => (
      <span key={i} className="achat-choix">
        {i > 0 && " or "}
        <select aria-label={i ? `${nom} ${i + 1}` : nom} className={v ? "" : "a-choisir"} value={v} onChange={(e) => {
          const n = e.target.value;
          maj({ [cle]: n === tout ? [tout] : i > 0 && !n ? r[cle].filter((_, k) => k !== i) : r[cle].map((x, k) => (k === i ? n : x)) } as Partial<Reponses>);
        }}>
          {(vide || i > 0) && <option value="">{i > 0 ? (v ? "remove this one" : "choose") : vide}</option>}
          {i === 0 && <option value={tout}>{libelleTout}</option>}
          {options.filter(([c]) => c === v || !r[cle].includes(c)).map(([c, l]) => <option key={c} value={c}>{l}</option>)}
        </select>
      </span>
    ));
  const ajoutable = (cle: "secteurs" | "regions", tout: string) => r[cle].length < MAX && r[cle].every((v) => v && v !== tout);

  if (etat === "fait") return (
    <div className="achat">
      <h2 ref={titre} tabIndex={-1}>You're registered, {r.nom.trim().split(/\s+/)[0]}.</h2>
      <p>When a company that matches is for sale, a person at Shlomo will write to you at {r.courriel.trim()}. Until then you won't hear from us.</p>
      <p className="achat-note">Changed your mind? Write to us at any time and we delete your registration.</p>
    </div>
  );

  return (
    <div className="achat">
      <div className="achat-tete">
        {etape > 1 ? <button type="button" className="lien" onClick={() => aller(etape - 1)}>← Back</button> : <span />}
        <span>Step {etape} of {ETAPES}</span>
      </div>
      <div className="achat-progres" aria-hidden="true"><span style={{ width: `${(etape / ETAPES) * 100}%` }} /></div>

      {etape > 1 && (
        <p className="achat-resume">
          <span>{direSecteurs(r)}, {direRegions(r)}, {direPrix(r)}</span>
          <button type="button" className="lien" onClick={() => aller(1)}>Change</button>
        </p>
      )}

      {etape === 1 && (
        <form onSubmit={phraseFinie}>
          <h2 ref={titre} tabIndex={-1} className="achat-cache">What are you looking for?</h2>
          <p className="achat-phrase">
            <span className="achat-ligne">I want to buy a business in{" "}
            {listes("secteurs", "Sector", Object.entries(SECTEURS).map(([c, s]) => [c, s.libelle]), TOUT_SECTEUR, "any sector", "choose a sector")}
            </span>
            <span className="achat-ligne">based in{" "}
            {listes("regions", "Region", Object.entries(REGIONS_UK), TOUTE_REGION, "any part of the UK")}
            </span>
            <span className="achat-ligne">for{" "}
            <span className="achat-choix">
              <select aria-label="Price" className={r.budget ? "" : "a-choisir"} value={r.budget} onChange={(e) => maj({ budget: e.target.value as Reponses["budget"] })}>
                <option value="" disabled>choose a price</option>
                {Object.entries(BUDGETS).map(([c, b]) => <option key={c} value={c}>{b.libelle.charAt(0).toLowerCase() + b.libelle.slice(1)}</option>)}
                <option value="tait">a price to be discussed</option>
              </select>
            </span></span>
          </p>
          {(ajoutable("secteurs", TOUT_SECTEUR) || ajoutable("regions", TOUTE_REGION)) && (
            <p className="achat-ajouts">
              {ajoutable("secteurs", TOUT_SECTEUR) && <button type="button" className="lien" onClick={() => maj({ secteurs: [...r.secteurs, ""] })}>+ Another sector</button>}
              {ajoutable("regions", TOUTE_REGION) && <button type="button" className="lien" onClick={() => maj({ regions: [...r.regions, ""] })}>+ Another region</button>}
            </p>
          )}
          {erreur && <p className="achat-erreur" role="alert">{erreur}</p>}
          <button className="bouton achat-plein" type="submit">Continue</button>
        </form>
      )}

      {etape === 2 && (
        <div>
          <h2 ref={titre} tabIndex={-1}>How would you pay?</h2>
          <p>Pick all that apply. A rough idea is enough.</p>
          <div className="achat-options">
            {Object.entries(FINANCEMENTS).map(([c, f]) => {
              const pris = r.financement.includes(c);
              return (
                <button key={c} type="button" className={pris ? "option prise" : "option"} aria-pressed={pris} onClick={() => {
                  if (c === "a_voir") { maj({ financement: ["a_voir"] }); return aller(3); }
                  const sans = r.financement.filter((x) => x !== "a_voir");
                  maj({ financement: pris ? sans.filter((x) => x !== c) : [...sans, c] });
                }}>{f.libelle}</button>
              );
            })}
          </div>
          <button className="bouton achat-plein" type="button" disabled={r.financement.length === 0} onClick={() => aller(3)}>Continue</button>
        </div>
      )}

      {etape === 3 && (
        <div>
          <h2 ref={titre} tabIndex={-1}>Who is buying?</h2>
          <div className="achat-options">
            {Object.entries(GENRES_COURTS).map(([c, l]) => (
              <button key={c} type="button" className={r.genre === c ? "option prise" : "option"} aria-pressed={r.genre === c} onClick={() => { maj({ genre: c as GenreInscrit }); aller(4); }}>{l}</button>
            ))}
          </div>
        </div>
      )}

      {etape === 4 && (
        <form onSubmit={envoyer}>
          <h2 ref={titre} tabIndex={-1}>Where can we reach you?</h2>
          <div className="achat-champs">
            <div className="champ"><label htmlFor="a-nom">Your name</label><input id="a-nom" autoComplete="name" required minLength={2} maxLength={120} value={r.nom} onChange={(e) => maj({ nom: e.target.value })} /></div>
            <div className="champ"><label htmlFor="a-courriel">Email</label><input id="a-courriel" type="email" autoComplete="email" required maxLength={250} value={r.courriel} onChange={(e) => maj({ courriel: e.target.value })} /></div>
            {r.genre !== "particulier" && <div className="champ"><label htmlFor="a-societe">Company or fund (optional)</label><input id="a-societe" autoComplete="organization" maxLength={160} value={r.societe} onChange={(e) => maj({ societe: e.target.value })} /></div>}
            <div className="champ"><label htmlFor="a-telephone">Phone (optional)</label><input id="a-telephone" type="tel" autoComplete="tel" maxLength={40} value={r.telephone} onChange={(e) => maj({ telephone: e.target.value })} /></div>
            <div className="champ large"><label htmlFor="a-experience">Anything more precise? (optional)</label><input id="a-experience" maxLength={1000} placeholder="e.g. commercial plumbing" value={r.experience} onChange={(e) => maj({ experience: e.target.value })} /></div>
          </div>
          <label className="case"><input type="checkbox" checked={r.majoritaire} onChange={(e) => maj({ majoritaire: e.target.checked })} /><span>{MAJORITAIRE}</span></label>
          <label className="case"><input type="checkbox" checked={r.consentement} onChange={(e) => maj({ consentement: e.target.checked })} /><span>{CONSENTEMENT}</span></label>
          {erreur && <p className="achat-erreur" role="alert">{erreur}</p>}
          <button className="bouton achat-plein" type="submit" disabled={etat === "envoi"}>{etat === "envoi" ? "Registering…" : "Register me"}</button>
          <p className="achat-note">Your details are used only to tell you about matching companies. <a href="/confidentialite">Privacy notice</a></p>
        </form>
      )}
    </div>
  );
}
