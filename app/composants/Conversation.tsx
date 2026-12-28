"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { montant } from "@/lib/argent";

/**
 * Questionnaire en conversation (demande d'Auriane, 9 déc. 2026) : une question à la fois, posée par Shlomo à gauche,
 * la réponse de la personne à droite. Une réponse déjà donnée se touche pour être changée. Rien n'est perdu : chaque
 * réponse part à l'appelant (onReponse) dès qu'elle est donnée, qui l'enregistre comme il veut.
 * Composant commun au questionnaire du vendeur (/suivi, dossier courtier) et à l'inscription des repreneurs (/buy).
 */

export type Valeur = string | number | string[] | undefined;
export type Reponses = Record<string, Valeur>;

export type Etape = {
  cle: string;
  /** La question, ou une fonction des réponses déjà données (pour reprendre un mot de la personne). */
  question: string | ((r: Reponses) => string);
  aide?: string;
  type: "choix" | "multiple" | "texte" | "long" | "nombre" | "montant" | "fichier" | "rien";
  options?: { valeur: string; libelle: string }[];
  facultatif?: boolean;
  /** Texte du bouton pour passer une question facultative. */
  passer?: string;
  /** L'étape n'est posée que si cette condition est vraie. */
  si?: (r: Reponses) => boolean;
  /** Rend un message d'erreur, ou null si la valeur convient. */
  valider?: (v: Valeur) => string | null;
  placeholder?: string;
};

const livres = (n: number) => montant(n);
const vide = (v: Valeur) => v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

/** Ce que la bulle de la personne affiche pour une réponse. */
export function direReponse(e: Etape, v: Valeur): string {
  if (vide(v)) return e.type === "rien" ? (e.passer ?? "OK") : e.type === "fichier" ? "Done" : e.facultatif && e.passer ? e.passer : "Skipped";
  const libelle = (x: string) => e.options?.find((o) => o.valeur === x)?.libelle ?? x;
  if (Array.isArray(v)) return v.map(libelle).join(", ");
  if (e.type === "montant" && typeof v === "number") return livres(v);
  if (e.type === "choix") return libelle(String(v));
  return String(v);
}

/** Les étapes posées, dans l'ordre, au vu des réponses. */
export function etapesActives(etapes: Etape[], r: Reponses): Etape[] {
  return etapes.filter((e) => !e.si || e.si(r));
}

function lireNombre(texte: string): number | undefined {
  const n = Number(texte.replace(/[£,\s]/g, ""));
  return texte.trim() !== "" && Number.isFinite(n) ? n : undefined;
}

export function Conversation({ etapes, initial = {}, dejaFaites, onReponse, fin, rendreFichier, auteur = "Shlomo" }: {
  etapes: Etape[];
  initial?: Reponses;
  /** Les étapes déjà répondues (une réponse vide compte : « passée »). Par défaut, celles qui ont une valeur initiale. */
  dejaFaites?: string[];
  onReponse?: (cle: string, valeur: Valeur, toutes: Reponses) => Promise<string | void> | string | void;
  fin?: React.ReactNode;
  rendreFichier?: (e: Etape) => React.ReactNode;
  auteur?: string;
}) {
  const [r, setR] = useState<Reponses>(initial);
  const [faites, setFaites] = useState<Set<string>>(() => new Set(dejaFaites ?? Object.keys(initial).filter((k) => !vide(initial[k]))));
  const [saisie, setSaisie] = useState("");
  const [choisis, setChoisis] = useState<string[]>([]);
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [frappe, setFrappe] = useState(false);
  const [toutVoir, setToutVoir] = useState(false);
  const bas = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const premier = useRef(true);

  const actives = useMemo(() => etapesActives(etapes, r), [etapes, r]);
  const courante = actives.find((e) => !faites.has(e.cle));
  const repondues = actives.filter((e) => faites.has(e.cle));

  // À chaque nouvelle question : un court temps de frappe, la saisie préremplie si une réponse existe, puis le défilement.
  useEffect(() => {
    if (!courante) return;
    const v = r[courante.cle];
    setSaisie(vide(v) || Array.isArray(v) ? "" : String(v));
    setChoisis(Array.isArray(v) ? v : []);
    setErreur("");
    if (premier.current) { premier.current = false; return; }
    setFrappe(true);
    const t = setTimeout(() => setFrappe(false), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courante?.cle]);
  useEffect(() => {
    if (!frappe && !premier.current) {
      bas.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      if (courante && ["texte", "long", "nombre", "montant"].includes(courante.type)) champ.current?.focus({ preventScroll: true });
    }
  }, [frappe, courante]);

  async function repondre(e: Etape, v: Valeur) {
    const probleme = !vide(v) && e.valider ? e.valider(v) : null;
    if (probleme) { setErreur(probleme); return; }
    if (vide(v) && !e.facultatif && e.type !== "rien" && e.type !== "fichier") { setErreur("Please answer, or pick the closest option."); return; }
    const toutes = { ...r, [e.cle]: v };
    setOccupe(true);
    setErreur("");
    const echec = await Promise.resolve(onReponse?.(e.cle, v, toutes)).catch(() => "It could not be saved. Please try again.");
    setOccupe(false);
    if (typeof echec === "string" && echec) { setErreur(echec); return; }
    setR(toutes);
    setFaites(new Set([...faites, e.cle]));
  }

  function rouvrir(cle: string) {
    const f = new Set(faites);
    f.delete(cle);
    setFaites(f);
  }

  const question = (e: Etape) => (typeof e.question === "function" ? e.question(r) : e.question);
  const envoyerSaisie = (e: Etape) => {
    const chiffre = e.type === "nombre" || e.type === "montant";
    // Un texte qui n'est pas un nombre ne vaut pas « passer » : on le dit, au lieu de l'effacer sans rien montrer.
    if (chiffre && saisie.trim() !== "" && lireNombre(saisie) === undefined) { setErreur(e.type === "montant" ? "Enter an amount in figures, for example 450000." : "Enter a number in figures, for example 12."); return; }
    return repondre(e, chiffre ? lireNombre(saisie) : saisie.trim() || undefined);
  };

  return (
    <div className="conv" aria-live="polite">
      <div className="conv-progres" aria-hidden="true"><span style={{ width: `${Math.round((repondues.length / Math.max(1, actives.length)) * 100)}%` }} /></div>

      {!toutVoir && repondues.length > 3 && (
        <div className="conv-saisie fin"><button type="button" className="lien conv-passer" onClick={() => setToutVoir(true)}>Show my {repondues.length - 3} earlier answers</button></div>
      )}
      {(toutVoir ? repondues : repondues.slice(-3)).map((e) => (
        <div key={e.cle} className="conv-echange">
          <p className="conv-q">{question(e)}</p>
          <button type="button" className="conv-r conv-r-bouton" onClick={() => rouvrir(e.cle)} title="Change this answer" disabled={occupe}>
            {direReponse(e, r[e.cle])}<span className="conv-changer">Change</span>
          </button>
        </div>
      ))}

      {courante && (
        <div className="conv-echange">
          {frappe ? (
            <p className="conv-q conv-frappe" aria-label={`${auteur} is typing`}><span /><span /><span /></p>
          ) : (
            <>
              <div className="conv-q">
                {question(courante)}
                {courante.aide && <small className="conv-aide">{courante.aide}</small>}
              </div>
              <div className="conv-reponse">
                {courante.type === "choix" && (
                  <div className="conv-puces">
                    {courante.options?.map((o) => (
                      <button key={o.valeur} type="button" className={r[courante.cle] === o.valeur ? "puce prise" : "puce"} disabled={occupe} onClick={() => repondre(courante, o.valeur)}>{o.libelle}</button>
                    ))}
                  </div>
                )}
                {courante.type === "multiple" && (
                  <>
                    <div className="conv-puces">
                      {courante.options?.map((o) => {
                        const pris = choisis.includes(o.valeur);
                        return <button key={o.valeur} type="button" aria-pressed={pris} className={pris ? "puce prise" : "puce"} disabled={occupe} onClick={() => setChoisis(pris ? choisis.filter((x) => x !== o.valeur) : [...choisis, o.valeur])}>{pris ? "✓ " : ""}{o.libelle}</button>;
                      })}
                    </div>
                    <div className="conv-saisie fin"><button type="button" className="bouton" disabled={occupe} onClick={() => repondre(courante, choisis)}>{choisis.length ? "Continue" : courante.facultatif ? "None of these" : "Continue"}</button></div>
                  </>
                )}
                {["texte", "long", "nombre", "montant"].includes(courante.type) && (
                  <form className="conv-saisie" onSubmit={(ev) => { ev.preventDefault(); envoyerSaisie(courante); }}>
                    {courante.type === "long" ? (
                      <textarea ref={champ} rows={3} value={saisie} placeholder={courante.placeholder ?? "Type your answer"} maxLength={1500} onChange={(ev) => setSaisie(ev.target.value)} aria-label={question(courante)} />
                    ) : (
                      <input ref={champ} value={saisie} inputMode={courante.type === "texte" ? "text" : "numeric"} placeholder={courante.placeholder ?? (courante.type === "montant" ? "£" : "Type your answer")} maxLength={500}
                        onChange={(ev) => setSaisie(ev.target.value)} aria-label={question(courante)} />
                    )}
                    <button type="submit" className="bouton" disabled={occupe}>{occupe ? "…" : "Send"}</button>
                  </form>
                )}
                {courante.type === "fichier" && (
                  <>
                    {rendreFichier?.(courante)}
                    <div className="conv-saisie fin"><button type="button" className="bouton" disabled={occupe} onClick={() => repondre(courante, undefined)}>Continue</button></div>
                  </>
                )}
                {courante.type === "rien" && <div className="conv-saisie fin"><button type="button" className="bouton" disabled={occupe} onClick={() => repondre(courante, undefined)}>{courante.passer ?? "Continue"}</button></div>}
                {courante.facultatif && !["multiple", "rien", "fichier"].includes(courante.type) && (
                  <button type="button" className="lien conv-passer" disabled={occupe} onClick={() => repondre(courante, undefined)}>{courante.passer ?? "Skip for now"}</button>
                )}
                {erreur && <p className="conv-q alerte" role="alert">{erreur}</p>}
              </div>
            </>
          )}
        </div>
      )}

      {!courante && fin}
      <div className="conv-pied" ref={bas}>
        <span>{repondues.length} of {actives.length} answered · saved as you go</span>
        {repondues.length > 0 && <button className="lien" type="button" disabled={occupe} onClick={() => rouvrir(repondues[repondues.length - 1].cle)}>← Change my last answer</button>}
      </div>
    </div>
  );
}
