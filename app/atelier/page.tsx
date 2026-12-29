"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { EvenementAtelier, LigneAtelier } from "@/lib/types";
import { Avance, Compteur, attendre, useFile } from "@/app/composants/scene";
import { ordonner, prioriteDe } from "@/lib/priorite";
import { AGENTS_ATELIER } from "@/lib/plafonds";
import { Logo } from "@/app/composants/Logo";

type Colonne = "nom" | "decideur" | "message" | "etat";
type Poste = { siren: string; colonne: Colonne };
type Direct = { agent: number; pour: string; texte: string };
type Trace = { genre: "requete" | "page" | "fait" | "info" | "relu" | "relu corrige"; texte: string; detail?: string; cle: number };
type Ecran = { cible?: string; etat: string; actif: boolean; traces: Trace[] };

/** Autant d'agents à l'écran que de travailleurs sur le serveur. */
const AGENTS = Array.from({ length: AGENTS_ATELIER }, (_, i) => i + 1);

const ETAT: Record<LigneAtelier["etat"], string> = {
  a_faire: "Waiting",
  pret: "Ready to send",
  refus: "Set aside",
  raye: "Struck off at your request",
  contacte: "Already contacted",
  echec: "To redo",
};

function Agent({ n }: { n: number }) {
  return <span className={`agent a${n}`}><i />Agent {n}</span>;
}

function Atelier() {
  const jeton = useSearchParams().get("d") ?? "";
  const [societe, setSociete] = useState("");
  const [lignes, setLignes] = useState<LigneAtelier[] | null>(null);
  const [postes, setPostes] = useState<Record<number, Poste | null>>({});
  const [journal, setJournal] = useState<{ agent: number; texte: string; cle: number }[]>([]);
  const [direct, setDirect] = useState<Direct | null>(null);
  const [ecrans, setEcrans] = useState<Record<number, Ecran>>({});
  const [pagesLues, setPagesLues] = useState(0);
  const [relus, setRelus] = useState(0);
  const [corriges, setCorriges] = useState(0);
  const [presentation, setPresentation] = useState<{ etat: "debut" | "prete" | "sans"; texte: string } | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [fini, setFini] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const changer = (siren: string, avec: Partial<LigneAtelier>) => setLignes((l) => l?.map((x) => (x.siren === siren ? { ...x, ...avec } : x)) ?? l);
  const placer = (agent: number, poste: Poste | null) => setPostes((p) => ({ ...p, [agent]: poste }));
  const noter = (agent: number, texte: string) => setJournal((j) => [...j, { agent, texte, cle: Math.random() }].slice(-9));
  const regler = (agent: number, avec: Partial<Ecran>) => setEcrans((e) => ({ ...e, [agent]: { ...(e[agent] ?? { etat: "", actif: true, traces: [] }), ...avec } }));
  const tracer = (agent: number, trace: Omit<Trace, "cle">, cle = Math.random()) =>
    setEcrans((e) => {
      const ecran = e[agent] ?? { etat: "", actif: true, traces: [] };
      const sans = ecran.traces.filter((t) => t.cle !== cle);
      return { ...e, [agent]: { ...ecran, traces: [...sans, { ...trace, cle }].slice(-9) } };
    });
  const nomDe = (siren: string) => lignes?.find((l) => l.siren === siren)?.nom ?? "this buyer";

  // Chaque événement réel du serveur est joué à son tour, à un rythme lisible.
  const jouer = useFile<EvenementAtelier>(async (e) => {
    if (e.type === "plan") {
      setSociete(e.societe);
      setLignes(e.lignes);
      await attendre(900);
    } else if (e.type === "etape") {
      const colonne: Colonne = e.etape === "registre" ? "decideur" : e.etape === "veille" ? "nom" : e.etape === "redaction" ? "message" : "etat";
      placer(e.agent, { siren: e.siren, colonne });
      if (e.etape === "registre") {
        noter(e.agent, `opens ${nomDe(e.siren)}'s record at Companies House`);
        regler(e.agent, { cible: nomDe(e.siren), etat: "reading its Companies House record", actif: true, traces: [] });
      }
      if (e.etape === "veille") {
        noter(e.agent, `is searching the web for what ${nomDe(e.siren)} has announced`);
        regler(e.agent, { etat: "searching the web for what it has announced" });
      }
      if (e.etape === "redaction") regler(e.agent, { etat: "writing the message" });
      if (e.etape === "relecture") regler(e.agent, { etat: "having the message reviewed by a second agent" });
      if (e.etape === "enregistrement") regler(e.agent, { etat: "filing the approach on your dashboard" });
      if (e.etape === "briefing") regler(e.agent, { etat: "writing the two briefings: yours and the buyer's" });
      await attendre(e.etape === "registre" || e.etape === "veille" ? 650 : 350);
    } else if (e.type === "signaux") {
      // On rejoue ce que la recherche a réellement fait : ses requêtes, les pages reçues, les faits retenus.
      for (const requete of e.requetes ?? []) {
        const cle = Math.random();
        for (let i = 0; i < requete.length; i += 3) {
          tracer(e.agent, { genre: "requete", texte: requete.slice(0, i + 3) }, cle);
          await attendre(18);
        }
        tracer(e.agent, { genre: "requete", texte: requete }, cle);
        await attendre(250);
      }
      const pages = e.pages ?? [];
      for (const page of pages.slice(0, 5)) {
        tracer(e.agent, { genre: "page", texte: page.domaine, detail: page.titre });
        setPagesLues((n) => n + 1);
        await attendre(170);
      }
      if (pages.length > 5) {
        tracer(e.agent, { genre: "info", texte: `and ${pages.length - 5} more pages read` });
        setPagesLues((n) => n + pages.length - 5);
        await attendre(200);
      }
      for (const signal of e.signaux) {
        tracer(e.agent, { genre: "fait", texte: signal.genre === "alerte" ? `To check: ${signal.texte}` : signal.texte });
        await attendre(350);
      }
      if (e.ecartes) tracer(e.agent, { genre: "info", texte: `${e.ecartes} fact${e.ecartes > 1 ? "s" : ""} set aside: the source cited is not a page I read` });
      if (!e.signaux.length) tracer(e.agent, { genre: "info", texte: "Nothing certain to keep: I don't make things up." });
      changer(e.siren, { site: e.site, signaux: e.signaux });
      noter(e.agent, e.signaux.length ? `found ${e.signaux.length} public fact${e.signaux.length > 1 ? "s" : ""} about ${nomDe(e.siren)}` : `found nothing certain about ${nomDe(e.siren)}`);
      await attendre(500);
    } else if (e.type === "coordonnees") {
      tracer(e.agent, { genre: "info", texte: e.trouvees ? "Direct contact details found for the decision-maker" : "No verified direct address found: the team will complete it" });
      noter(e.agent, e.trouvees ? `found a direct line to the decision-maker at ${nomDe(e.siren)}` : `found no verified address at ${nomDe(e.siren)}`);
      await attendre(350);
    } else if (e.type === "decideur") {
      changer(e.siren, { decideur: e.nom ?? "", qualite: e.qualite });
      tracer(e.agent, { genre: "info", texte: e.nom ? `Decision-maker: ${e.nom}${e.qualite ? `, ${e.qualite}` : ""}` : "No director published on the register" });
      noter(e.agent, e.nom ? `found who decides at ${nomDe(e.siren)}: ${e.nom}` : `finds no published director at ${nomDe(e.siren)}`);
      await attendre(450);
    } else if (e.type === "refus") {
      changer(e.siren, { etat: "refus" });
      placer(e.agent, null);
      regler(e.agent, { etat: "setting it aside: it has asked not to be contacted", actif: false });
      noter(e.agent, `sets ${nomDe(e.siren)} aside: the company has asked not to be contacted`);
      await attendre(600);
    } else if (e.type === "relecture") {
      if (e.issue === "valide") {
        setRelus((n) => n + 1);
        tracer(e.agent, { genre: "relu", texte: "Review: message approved by the second agent" });
      } else if (e.issue === "corrige" || e.issue === "remplace") {
        setRelus((n) => n + 1);
        setCorriges((n) => n + 1);
        tracer(e.agent, { genre: "relu corrige", texte: `Review: ${e.issue === "corrige" ? "message corrected" : "message replaced by the safe template"}${e.problemes[0] ? ` (${e.problemes[0]})` : ""}` });
        noter(e.agent, `${e.issue === "corrige" ? "corrected" : "replaced"} the message for ${nomDe(e.siren)} after review`);
      } else {
        tracer(e.agent, { genre: "info", texte: "Review unavailable: message to be checked by the team" });
      }
      await attendre(450);
    } else if (e.type === "presentation") {
      if (e.etat === "prete" && e.texte) {
        for (let i = 0; i < e.texte.length; i += 5) {
          setPresentation({ etat: "debut", texte: e.texte.slice(0, i + 5) });
          await attendre(14);
        }
        setPresentation({ etat: "prete", texte: e.texte });
      } else {
        setPresentation({ etat: e.etat, texte: "" });
      }
      await attendre(300);
    } else if (e.type === "message") {
      const pour = nomDe(e.siren);
      noter(e.agent, `is writing to ${pour}`);
      for (let i = 0; i < e.texte.length; i += 7) {
        setDirect({ agent: e.agent, pour, texte: e.texte.slice(0, i + 7) });
        await attendre(14);
      }
      setDirect({ agent: e.agent, pour, texte: e.texte });
      changer(e.siren, { message: e.texte });
      await attendre(500);
    } else if (e.type === "pret" || e.type === "echec") {
      changer(e.siren, { etat: e.type });
      placer(e.agent, null);
      regler(e.agent, { etat: e.type === "pret" ? "approach ready" : "to redo", actif: false });
      if (e.type === "pret") noter(e.agent, `filed the approach to ${nomDe(e.siren)}, ready to send`);
      await attendre(300);
    } else if (e.type === "erreur") {
      setErreur(e.message);
    } else if (e.type === "fin") {
      setPostes({});
      setEcrans((tous) => Object.fromEntries(Object.entries(tous).map(([n, ecran]) => [n, { ...ecran, actif: false, etat: "finished" }])));
      await attendre(500);
      setFini(true);
    }
  });

  useEffect(() => {
    // La préparation peut dépasser la durée d'une connexion : on se reconnecte, le travail déjà fait est conservé.
    let flux: EventSource | null = null;
    let termine = false;
    let reprises = 0;
    const ouvrir = () => {
      flux = new EventSource(`/api/atelier?d=${encodeURIComponent(jeton)}`);
      flux.onmessage = (m) => {
        const e = JSON.parse(m.data) as EvenementAtelier;
        if (e.type === "fin" || e.type === "erreur") {
          termine = true;
          flux?.close();
        }
        jouer(e);
      };
      flux.onerror = () => {
        flux?.close();
        if (termine) return;
        if (reprises++ < 4) setTimeout(ouvrir, 1500);
        else jouer({ type: "erreur", message: "The connection dropped. Reload the page: the work already done is kept." });
      };
    };
    ouvrir();
    return () => {
      termine = true;
      flux?.close();
    };
  }, [jeton, jouer]);

  const utiles = lignes?.filter((l) => l.etat !== "raye" && l.etat !== "contacte") ?? [];
  const decideurs = utiles.filter((l) => l.decideur).length;
  const messages = utiles.filter((l) => l.message).length;
  const aVerifier = utiles.filter((l) => l.etat === "pret" && prioriteDe(l.signaux) === "a_verifier").length;
  const pretes = utiles.filter((l) => l.etat === "pret").length - aVerifier;
  // Le classement final n'arrive qu'à la fin : pendant le travail, les lignes ne bougent pas.
  const affichees = lignes ? (fini ? ordonner(lignes) : lignes) : [];
  const traites = utiles.filter((l) => l.etat !== "a_faire").length;
  const pct = fini ? 100 : utiles.length ? Math.max(6, Math.round((traites / utiles.length) * 92)) : 6;
  const agentSur = (siren: string, colonne: Colonne) => AGENTS.find((n) => postes[n]?.siren === siren && postes[n]?.colonne === colonne);

  const etatDeLigne = (l: LigneAtelier) => {
    // Un agent est sur cette ligne : on dit ce qu'il y fait, en direct.
    const n = AGENTS.find((a) => postes[a]?.siren === l.siren);
    if (n && ecrans[n]?.actif && ecrans[n]?.etat) return <span className="etat-net vivant">{ecrans[n].etat}</span>;
    if (l.etat === "pret" && prioriteDe(l.signaux) === "a_verifier") return <span className="etat-net alerte">To check before sending</span>;
    return <span className={l.etat === "pret" ? "etat-net fort" : "etat-net"}>{l.etat === "pret" && prioriteDe(l.signaux) === "prioritaire" ? "Ready, top priority" : ETAT[l.etat]}</span>;
  };
  const faits = utiles.reduce((n, l) => n + (l.signaux?.length ?? 0), 0);
  const lu = ouvert && lignes ? lignes.find((l) => l.siren === ouvert) : null;
  const montre = lu?.message ? { titre: `Message for ${lu.nom}`, vivant: false, texte: lu.message } : direct ? { titre: fini ? `Message for ${direct.pour}` : `Agent ${direct.agent} is writing to ${direct.pour}`, vivant: !fini, texte: direct.texte } : null;

  return (
    <div className="page epure">
      <header className="haut">
        <a className="logo" href="/"><Logo /></a>
        <span className="repere">{societe ? `${societe} · ` : ""}step 5 of 6</span>
      </header>

      <main className="colonne">
        <div className="entete">
          <h1>{erreur ? "The preparation stopped." : fini ? (pretes ? `${pretes} approach${pretes > 1 ? "es" : ""} ready to send.` : aVerifier ? `${aVerifier} approach${aVerifier > 1 ? "es" : ""} to check.` : "No approach to prepare.") : "Your agents are preparing each approach."}</h1>
          <p className="sous">{erreur ?? (fini ? `You didn't have to do a thing.${aVerifier && pretes ? ` ${aVerifier} approach${aVerifier > 1 ? "es remain" : " remains"} to check before sending.` : ""} Buyers who have already made an acquisition go first.` : "For each buyer: who decides, what it has announced publicly, and the message that will make them want to call you.")}</p>
          {lignes && (
            <p className="bilan" aria-live="polite">
              <b><Compteur valeur={decideurs} duree={400} /></b> decision-maker{decideurs > 1 ? "s" : ""} identified out of {utiles.length}
              {pagesLues > 0 && <>, <b><Compteur valeur={pagesLues} duree={300} /></b> page{pagesLues > 1 ? "s" : ""} read</>}
              {faits > 0 && <>, <b><Compteur valeur={faits} duree={400} /></b> public fact{faits > 1 ? "s" : ""}</>}
              , <b><Compteur valeur={messages} duree={400} /></b> message{messages > 1 ? "s" : ""} written
              {relus > 0 && <>, of which <Compteur valeur={relus} duree={400} /> reviewed by a second agent{corriges > 0 ? ` and ${corriges} corrected` : ""}</>}.
            </p>
          )}
        </div>

        {!erreur && <Avance pct={pct} texte={fini ? "Preparation complete" : `${traites} buyer${traites === 1 ? "" : "s"} done out of ${utiles.length}`} trace={journal.length ? `Agent ${journal[journal.length - 1].agent} ${journal[journal.length - 1].texte}` : undefined} />}

        {!fini && !erreur && Object.keys(ecrans).length > 0 && (
          <section className="agents-net" aria-label="Agents at work">
            {AGENTS.map((n) => {
              const ecran = ecrans[n];
              const trace = ecran?.traces.at(-1);
              return (
                <div key={n} className={ecran?.actif ? "agent-net actif" : "agent-net"}>
                  <span className="qui-net">Agent {n}</span>
                  <span className="quoi-net">
                    <b>{ecran?.cible ?? "Waiting"}</b>
                    <span className={ecran?.actif ? "fait-net vivant" : "fait-net"}>{ecran?.etat || "waiting for its first buyer"}</span>
                    {trace && <small>{trace.genre === "page" ? `${trace.texte} ${trace.detail ?? ""}` : trace.texte}</small>}
                  </span>
                </div>
              );
            })}
          </section>
        )}

        {montre && (
          <section className="lettre-net">
            <p className="intertitre">{montre.titre}</p>
            <p className="lettre">{montre.texte}{montre.vivant ? <span className="curseur" /> : null}</p>
          </section>
        )}

        {presentation && presentation.etat !== "sans" && presentation.texte && (
          <section className="lettre-net apparait">
            <p className="intertitre">{presentation.etat === "prete" ? "Anonymous profile of your company, given to buyers" : "An agent is writing the anonymous profile of your company"}</p>
            <p className="lettre" style={{ minHeight: 0 }}>{presentation.texte}{presentation.etat !== "prete" && <span className="curseur" />}</p>
          </section>
        )}

        {lignes && (
          <section>
            <p className="intertitre">{fini ? "Your buyers, in the order to approach them" : "Your buyers"}</p>
            <div className="flux">
              {affichees.map((l) => (
                <div key={l.siren} className={l.etat === "raye" || l.etat === "refus" ? "flux-ligne ecartee" : "flux-ligne"}>
                  <span className="quoi">
                    <b>{l.rang}. {l.nom}</b>
                    {l.signaux?.some((x) => x.genre === "rachat") && <span className="marque">Has bought before</span>}
                    {l.signaux?.some((x) => x.genre === "alerte") && <span className="marque alerte">To check</span>}
                    <small>{l.decideur ? `${l.decideur}${l.qualite ? `, ${l.qualite}` : ""}` : l.decideur === "" ? "Decision-maker not published" : [l.ville, l.effectif].filter(Boolean).join(" · ")}</small>
                    {l.signaux?.map((x) => (
                      <small key={x.source + x.texte} className="apparait">{x.genre === "alerte" ? "To check: " : ""}{x.texte} <a href={x.source} target="_blank" rel="noreferrer nofollow">source</a></small>
                    ))}
                  </span>
                  <span className="ou">{l.message ? <button className="lien" type="button" onClick={() => setOuvert(ouvert === l.siren ? null : l.siren)}>{ouvert === l.siren ? "Close" : "Read the message"}</button> : null}</span>
                  {etatDeLigne(l)}
                </div>
              ))}
            </div>
          </section>
        )}

        {(fini || erreur) && (
          <section className="appel apparait">
            <h2>{erreur ? "The work already done is kept." : "The rest happens on your dashboard."}</h2>
            <p>{erreur ? "Reload the page, or open your dashboard: nothing is lost." : "The Shlomo team reviews each message and sends it. Every message sent, every reply and every meeting is recorded there."}</p>
            <a className="bouton" href={`/suivi?d=${encodeURIComponent(jeton)}`}>Open my dashboard</a>
            <a className="lien" href={`/suivi/mandat?d=${encodeURIComponent(jeton)}`}>See my signed mandate</a>
          </section>
        )}

        {journal.length > 0 && (
          <details className="detail">
            <summary>See the agents' log</summary>
            <ul className="lignes">
              {journal.slice().reverse().map((j) => <li key={j.cle}>Agent {j.agent} {j.texte}</li>)}
            </ul>
          </details>
        )}
        <p className="promesse">No message mentions your name or your town. Nothing goes out without review.</p>
      </main>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Atelier />
    </Suspense>
  );
}
