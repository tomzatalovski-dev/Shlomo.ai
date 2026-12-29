"use client";

import { useEffect, useRef, useState } from "react";
import { BUDGETS, CONSENTEMENT, FINANCEMENTS, GENRES, MAJORITAIRE, SECTEURS, TOUTE_REGION, TOUT_SECTEUR, type BudgetInscrit, type GenreInscrit } from "@/lib/inscrits";
import { REGIONS_UK } from "@/lib/uk/lieux";

/**
 * Inscription d'un repreneur en conversation : une question à la fois, comme un échange (demande d'Auriane, 9 déc. 2026).
 * Les réponses forment la même inscription que le formulaire d'origine ; rien ne part avant le dernier clic.
 */
type Reponses = {
  nom: string; courriel: string; telephone: string; genre: GenreInscrit | ""; societe: string;
  secteurs: string[]; regions: string[]; budget: BudgetInscrit | ""; financement: string[]; experience: string; majoritaire: boolean; consentement: boolean;
};
type Cle = "secteurs" | "regions" | "budget" | "financement" | "majoritaire" | "genre" | "societe" | "experience" | "nom" | "courriel" | "telephone" | "consentement" | "recap";

const VIDE: Reponses = { nom: "", courriel: "", telephone: "", genre: "", societe: "", secteurs: [], regions: [], budget: "", financement: [], experience: "", majoritaire: false, consentement: false };
const COURRIEL = /^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/;
const prenom = (nom: string) => nom.trim().split(/\s+/)[0] ?? "";

/** L'ordre des questions : ce que la personne cherche d'abord, ses coordonnées à la fin ; le nom de la société n'est demandé qu'à une société, un fonds ou un search fund. */
function suivante(cle: Cle, r: Reponses): Cle {
  const ordre: Cle[] = ["secteurs", "regions", "budget", "financement", "majoritaire", "genre", "societe", "experience", "nom", "courriel", "telephone", "consentement", "recap"];
  const n = ordre[ordre.indexOf(cle) + 1] ?? "recap";
  return n === "societe" && r.genre === "particulier" ? "experience" : n;
}

function question(cle: Cle, r: Reponses): string {
  switch (cle) {
    case "nom": return "Good. Now, who should we ask for? Your name, please.";
    case "courriel": return `Thanks${r.nom ? `, ${prenom(r.nom)}` : ""}. What email should we use to reach you?`;
    case "telephone": return "And a phone number? This one is optional.";
    case "genre": return "Which of these describes you best?";
    case "societe": return "What is the name of your company or fund? Optional too.";
    case "secteurs": return "Hello, I'm Shlomo. Let's start with the business you want. Which sectors would you buy in? Pick as many as you like.";
    case "regions": return "Where in the UK?";
    case "budget": return "Roughly what price could you pay, including any finance?";
    case "financement": return "How would you pay for it? Pick all that apply. Owners ask this early, so it helps to know.";
    case "experience": return "In a few words, what's your background? It helps the owner trust you. You can skip it.";
    case "majoritaire": return "One important point: Shlomo only introduces buyers who take control. Do you want to buy at least 50% of a company?";
    case "consentement": return `Last thing. ${CONSENTEMENT} Do you agree?`;
    case "recap": return "Here's what I have. If it's right, I'll register you.";
  }
}

function reponse(cle: Cle, r: Reponses): string {
  switch (cle) {
    case "nom": return r.nom;
    case "courriel": return r.courriel;
    case "telephone": return r.telephone || "Skip";
    case "genre": return r.genre ? GENRES[r.genre] : "";
    case "societe": return r.societe || "Skip";
    case "secteurs": return r.secteurs.includes(TOUT_SECTEUR) ? "Any sector" : r.secteurs.map((s) => SECTEURS[s]?.libelle).join(", ");
    case "regions": return r.regions.includes(TOUTE_REGION) ? "Anywhere in the UK" : r.regions.map((x) => REGIONS_UK[x]).join(", ");
    case "budget": return r.budget ? BUDGETS[r.budget].libelle : "I'd rather not say";
    case "financement": return r.financement.map((x) => FINANCEMENTS[x]?.libelle).join(", ");
    case "experience": return r.experience || "Skip";
    case "majoritaire": return "Yes, at least 50% or control";
    case "consentement": return "I agree";
    case "recap": return "";
  }
}

export default function Inscription() {
  const [r, setR] = useState<Reponses>(VIDE);
  const [faites, setFaites] = useState<Cle[]>([]);
  const [courante, setCourante] = useState<Cle>("secteurs");
  const [saisie, setSaisie] = useState("");
  const [choix, setChoix] = useState<string[]>([]);
  const [fin, setFin] = useState<"" | "minoritaire" | "refus">("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait" | "rate">("saisie");
  const [erreur, setErreur] = useState("");
  const bas = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const premier = useRef(true);

  useEffect(() => {
    if (premier.current) { premier.current = false; return; }
    bas.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    champ.current?.focus({ preventScroll: true });
  }, [courante, fin, etat]);

  const repondre = (maj: Partial<Reponses>) => {
    const nr = { ...r, ...maj };
    setR(nr);
    setFaites([...faites, courante]);
    setCourante(suivante(courante, nr));
    setSaisie("");
    setChoix([]);
    setErreur("");
  };

  const revenir = () => {
    const precedente = faites[faites.length - 1];
    if (!precedente) return;
    setFaites(faites.slice(0, -1));
    setCourante(precedente);
    setFin("");
    setErreur("");
    setSaisie(typeof r[precedente as keyof Reponses] === "string" ? (r[precedente as keyof Reponses] as string) : "");
    setChoix(precedente === "secteurs" ? r.secteurs : precedente === "regions" ? r.regions : precedente === "financement" ? r.financement : []);
  };

  const envoyer = async () => {
    setEtat("envoi");
    setErreur("");
    const corps = { ...r, budget: r.budget || null };
    const rep = await fetch("/api/acheteurs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
    if (rep?.ok) return setEtat("fait");
    setErreur(((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "That didn't go through. Please try again in a moment.");
    setEtat("rate");
  };

  const texteLibre = (options: { cle: "nom" | "courriel" | "telephone" | "societe" | "experience"; type?: string; facultatif?: boolean; long?: boolean; auto?: string; max: number }) => {
    const valider = () => {
      const v = saisie.trim();
      if (!v && !options.facultatif) return;
      if (options.cle === "nom" && v.length < 2) return setErreur("Please give your name.");
      if (options.cle === "courriel" && !COURRIEL.test(v)) return setErreur("That doesn't look like an email address. Could you check it?");
      repondre({ [options.cle]: options.cle === "courriel" ? v.toLowerCase() : v } as Partial<Reponses>);
    };
    return (
      <form className="conv-saisie" onSubmit={(e) => { e.preventDefault(); valider(); }}>
        {options.long ? (
          <textarea ref={champ} rows={2} maxLength={options.max} value={saisie} onChange={(e) => setSaisie(e.target.value)} aria-label="Your answer" placeholder="Type your answer"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); valider(); } }} />
        ) : (
          <input ref={champ} type={options.type ?? "text"} maxLength={options.max} autoComplete={options.auto} value={saisie} onChange={(e) => setSaisie(e.target.value)} aria-label="Your answer" placeholder="Type your answer" />
        )}
        {options.facultatif && !saisie.trim() ? (
          <button className="bouton" type="button" onClick={() => repondre({ [options.cle]: "" } as Partial<Reponses>)}>Skip</button>
        ) : (
          <button className="bouton" type="submit" disabled={!saisie.trim()}>Send</button>
        )}
      </form>
    );
  };

  const puces = (options: [string, string][], choisir: (cle: string) => void) => (
    <div className="conv-puces">
      {options.map(([cle, libelle]) => <button key={cle} type="button" className="puce" onClick={() => choisir(cle)}>{libelle}</button>)}
    </div>
  );

  const plusieurs = (options: [string, string][], tout: string, valider: (v: string[]) => void) => (
    <div>
      <div className="conv-puces">
        {options.map(([cle, libelle]) => {
          const pris = choix.includes(cle);
          return (
            <button key={cle} type="button" className={pris ? "puce prise" : "puce"} aria-pressed={pris} onClick={() => {
              if (cle === tout) return setChoix(pris ? [] : [tout]);
              const sans = choix.filter((v) => v !== tout);
              setChoix(sans.includes(cle) ? sans.filter((v) => v !== cle) : [...sans, cle]);
            }}>{libelle}</button>
          );
        })}
      </div>
      <div className="conv-saisie conv-fin"><button className="bouton" type="button" disabled={choix.length === 0} onClick={() => valider(choix)}>{choix.length === 0 ? "Pick at least one" : `Continue with ${choix.length}`}</button></div>
    </div>
  );

  const zone = () => {
    if (fin === "minoritaire") return (
      <div className="conv-puces"><button type="button" className="puce" onClick={() => setFin("")}>Actually, I want control</button></div>
    );
    if (fin === "refus") return (
      <div className="conv-puces"><button type="button" className="puce" onClick={() => setFin("")}>I've changed my mind</button></div>
    );
    switch (courante) {
      case "nom": return texteLibre({ cle: "nom", auto: "name", max: 120 });
      case "courriel": return texteLibre({ cle: "courriel", type: "email", auto: "email", max: 250 });
      case "telephone": return texteLibre({ cle: "telephone", type: "tel", auto: "tel", facultatif: true, max: 40 });
      case "genre": return puces(Object.entries(GENRES), (cle) => repondre({ genre: cle as GenreInscrit }));
      case "societe": return texteLibre({ cle: "societe", auto: "organization", facultatif: true, max: 160 });
      case "secteurs": return plusieurs([[TOUT_SECTEUR, "Any sector"], ...Object.entries(SECTEURS).map(([c, s]) => [c, s.libelle] as [string, string])], TOUT_SECTEUR, (v) => repondre({ secteurs: v }));
      case "regions": return plusieurs([[TOUTE_REGION, "Anywhere in the UK"], ...Object.entries(REGIONS_UK)], TOUTE_REGION, (v) => repondre({ regions: v }));
      case "budget": return puces([...Object.entries(BUDGETS).map(([c, b]) => [c, b.libelle] as [string, string]), ["", "I'd rather not say"]], (cle) => repondre({ budget: cle as BudgetInscrit | "" }));
      case "financement": return plusieurs(Object.entries(FINANCEMENTS).map(([c, f]) => [c, f.libelle] as [string, string]), "a_voir", (v) => repondre({ financement: v }));
      case "experience": return texteLibre({ cle: "experience", facultatif: true, long: true, max: 1000 });
      case "majoritaire": return puces([["oui", "Yes, at least 50% or control"], ["non", "No, a minority stake"]], (cle) => (cle === "oui" ? repondre({ majoritaire: true }) : setFin("minoritaire")));
      case "consentement": return puces([["oui", "I agree"], ["non", "No"]], (cle) => (cle === "oui" ? repondre({ consentement: true }) : setFin("refus")));
      case "recap": return etat === "fait" ? null : (
        <div className="conv-saisie conv-fin">
          <button className="bouton" type="button" disabled={etat === "envoi"} onClick={envoyer}>{etat === "envoi" ? "Registering…" : "Register me"}</button>
        </div>
      );
    }
  };

  return (
    <div className="carte conv" aria-live="polite">
      {faites.map((cle) => (
        <div key={cle} className="conv-echange">
          <p className="conv-q">{question(cle, r)}</p>
          <p className="conv-r">{reponse(cle, r)}</p>
        </div>
      ))}
      <div className="conv-echange">
        <p className="conv-q">{question(courante, r)}</p>
        {courante === "recap" && (
          <dl className="conv-recap">
            {(["secteurs", "regions", "budget", "financement", "genre", "societe", "nom", "courriel", "telephone"] as Cle[])
              .filter((c) => !(c === "societe" && r.genre === "particulier"))
              .map((c) => <div key={c}><dt>{({ nom: "Name", courriel: "Email", telephone: "Phone", genre: "You are", societe: "Company", secteurs: "Sectors", regions: "Regions", budget: "Price", financement: "Paid with" } as Record<string, string>)[c]}</dt><dd>{reponse(c, r).replace(/^Skip$/, "—")}</dd></div>)}
            <div><dt>Control</dt><dd>{MAJORITAIRE}</dd></div>
          </dl>
        )}
        {fin === "minoritaire" && <p className="conv-q">Thank you for being clear. Arranging minority investments is regulated in the UK and Shlomo is not authorised to do it, so I can't register you as an investor. If you later want to buy a company outright, you're welcome back.</p>}
        {fin === "refus" && <p className="conv-q">No problem. Without your agreement I can't contact you, so I won't keep anything you typed here.</p>}
        {etat === "fait" && <p className="conv-q"><b>You're registered{r.nom ? `, ${prenom(r.nom)}` : ""}.</b> When a company that matches is for sale, a person at Shlomo will contact you at {r.courriel}. Reply STOP at any time to be removed.</p>}
        {erreur && <p className="conv-q alerte">{erreur}</p>}
      </div>
      {zone()}
      <div className="conv-pied" ref={bas}>
        {faites.length > 0 && etat !== "fait" && <button className="lien" type="button" onClick={revenir}>← Change my last answer</button>}
        <span>Your details are used only to tell you about matching companies. <a href="/confidentialite">Privacy notice</a></span>
      </div>
    </div>
  );
}
