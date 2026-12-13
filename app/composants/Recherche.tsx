"use client";

import { useEffect, useState } from "react";
import { analyserSaisie } from "@/lib/saisie";

const EXEMPLES = ["yourcompany.co.uk", "05098701", "www.martin-joinery.co.uk"];

/** Ce que Shlomo comprend de la saisie, dit au fur et à mesure : rien n'est deviné, c'est la même lecture que celle du serveur. */
function lecture(valeur: string): { etat: "attente" | "compris" | "doute"; texte: string } {
  const v = valeur.trim();
  if (!v) return { etat: "attente", texte: "A website or a company number is enough. Nothing else to fill in." };
  const s = analyserSaisie(v);
  if (s.type === "siren") return { etat: "compris", texte: `Company number recognised: ${s.siren}` };
  if (s.type === "site") return { etat: "compris", texte: `Website recognised: ${s.domaine}` };
  // Un nom en cours de frappe ressemble à un site pas fini : on ne l'annonce pas, on dit seulement que ça marche aussi.
  if (s.type === "nom" && !v.includes(".")) return { etat: "attente", texte: "Your website, company number or company name: I'll look it up on the register." };
  const chiffres = v.replace(/[\s.-]/g, "");
  // On ne corrige pas quelqu'un qui est encore en train de taper.
  if (s.type === "invalide" && (/^\d{9,}$/.test(chiffres) || /^GB\d{9}/i.test(chiffres) || (v.includes(".") && v.length > 6 && !/^\d/.test(v)))) return { etat: "doute", texte: s.raison };
  return { etat: "attente", texte: /^\d+$/.test(chiffres) ? "A company number has 8 characters: keep going." : "Keep going: your website address, or your company number." };
}

/** Le champ unique de l'accueil. Sans JavaScript, c'est un formulaire ordinaire qui mène à la fiche. */
export function Recherche() {
  const [valeur, setValeur] = useState("");
  const [exemple, setExemple] = useState(EXEMPLES[0]);
  const [envoi, setEnvoi] = useState(false);
  const lu = lecture(valeur);

  // L'exemple s'écrit lettre à lettre tant que le champ est vide. Sans animation si la personne les a désactivées.
  useEffect(() => {
    if (valeur || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let mot = 0;
    let lettres = EXEMPLES[0].length;
    let sens: 1 | -1 = -1;
    let pause = 14;
    const horloge = setInterval(() => {
      if (pause > 0) return void pause--;
      lettres += sens;
      if (lettres <= 0) {
        mot = (mot + 1) % EXEMPLES.length;
        sens = 1;
      } else if (lettres >= EXEMPLES[mot].length) {
        sens = -1;
        pause = 22;
      }
      setExemple(EXEMPLES[mot].slice(0, Math.max(0, lettres)));
    }, 85);
    return () => clearInterval(horloge);
  }, [valeur]);

  // Les boutons « Find my buyers » plus bas mènent ici (#q) : le curseur se pose dans le champ, prêt à taper.
  useEffect(() => {
    const viser = (e: MouseEvent) => {
      const lien = (e.target as HTMLElement | null)?.closest?.('a[href="#q"]');
      if (!lien) return;
      e.preventDefault();
      const champ = document.getElementById("q") as HTMLInputElement | null;
      champ?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
      champ?.focus({ preventScroll: true });
    };
    document.addEventListener("click", viser);
    return () => document.removeEventListener("click", viser);
  }, []);

  return (
    <>
      <form className={envoi ? "invite envoi" : "invite"} action="/explore" method="get" onSubmit={() => setEnvoi(true)}>
        <div className="invite-corps">
          <label className="cache" htmlFor="q">Website or company number</label>
          <input id="q" name="q" type="text" inputMode="url" enterKeyHint="go" placeholder={exemple || " "} autoComplete="off" autoCapitalize="none" spellCheck={false} required value={valeur} onChange={(e) => setValeur(e.target.value)} />
          <button type="submit" aria-label="Find my buyers" disabled={envoi}>
            <span>Find my buyers</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
          </button>
        </div>
      </form>
      <p className={`invite-lecture ${lu.etat}`} aria-live="polite">{envoi ? "Shlomo is opening your file…" : lu.texte}</p>
    </>
  );
}
