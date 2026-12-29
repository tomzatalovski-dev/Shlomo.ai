"use client";

import { VendeurUS, type SocieteUS } from "../composants/VendeurUS";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { CandidatMasque, Evenement, EvenementRepreneurs, Metier, Proposition, RepreneurMasque, ResumeIA, Societe } from "@/lib/types";
import { direPays } from "@/lib/pays/regles";
import { ecartNet } from "@/lib/taille";
import { societesQuiDirigent } from "@/lib/filiale";
import { direVille } from "@/lib/lieu";
import { Compteur, attendre, euros, useFile } from "@/app/composants/scene";
import { Paiement } from "./Paiement";
import { Garder } from "@/app/composants/Garder";
import { BoutonRapport, Rapport, imprimerRapport } from "./Rapport";
import { optionEquipe } from "@/lib/equipe";
import { MULTIPLE_BAS, MULTIPLE_HAUT, estimer, estimerAvecBenefice, lireMontant, valeurComptable } from "@/lib/estimation";
import { Logo } from "@/app/composants/Logo";

/**
 * Le parcours, sur le modèle d'Explee : une seule page, six étapes qui s'enchaînent sans un clic,
 * le moteur visible en permanence (bandeau qui bat, temps écoulé, nombres réels, journal des six étapes),
 * les résultats qui s'empilent et restent ouverts, puis la fenêtre du mandat qui s'ouvre d'elle-même.
 * Tout ce qui s'affiche vient du registre, du web ou de l'IA, au moment où le serveur l'envoie. Rien n'est inventé.
 */

const TITRES = ["Research your company", "Explore your market", "Define buyer profiles", "Find potential buyers", "Find decision makers", "Write the approach"];

/** Pourquoi un repreneur de ce profil achèterait : la raison type de chaque profil, pas une affirmation sur une société précise. */
const POURQUOI: Record<string, { usage: string; douleur: string; criteres: string[] }> = {
  departement: { usage: "Win market share on their own doorstep", douleur: "Growing locally means taking customers from competitors", criteres: ["Active in your area", "Your size or larger", "Filed accounts at Companies House"] },
  region: { usage: "Expand into your area with a team already in place", douleur: "Opening a new site from scratch takes years", criteres: ["Active in your region", "Your size or larger", "Filed accounts at Companies House"] },
  national: { usage: "Open a new territory without starting from zero", douleur: "Entering a new region means hiring, premises and customers at once", criteres: ["Elsewhere in the UK", "Your size or larger", "Filed accounts at Companies House"] },
};

const INDICE: Record<"rachat" | "croissance" | "alerte", string> = {
  rachat: "Has already bought a company",
  croissance: "Growing: opening, investment or rising activity announced",
  alerte: "Unfavourable news published: checked with you after the mandate",
};

const nombre = (n: number) => (n >= 10_000 ? "10,000+" : n.toLocaleString("en-GB"));

type Ligne = { texte: string; fait: boolean };
type Segment = { profil: string; libelle: string; vus: number; retenus: number };
type Bilan = Extract<EvenementRepreneurs, { type: "bilan" }>;


/** Le journal du moteur : les six étapes toujours visibles, cochées au fur et à mesure, avec ce que Shlomo fait en ce moment sous l'étape en cours. */
function Journal({ actif, fige, lignes, resumes }: { actif: number; fige: boolean; lignes: Record<number, Ligne[]>; resumes: (string | undefined)[] }) {
  return (
    <ol className="journal">
      {TITRES.map((titre, i) => {
        const n = i + 1;
        const etat = n < actif ? "fait" : n === actif ? (fige ? "arrete" : "encours") : "attente";
        const l = n === actif ? (fige ? (lignes[n] ?? []).filter((x) => x.fait) : lignes[n] ?? []).slice(-5) : [];
        return (
          <li key={n} className={`journal-etape ${etat}`}>
            <span className="journal-marque" aria-hidden="true">
              {etat === "fait" ? <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg> : etat === "encours" ? <i /> : <em>{n}</em>}
            </span>
            <div>
              <b>{titre}</b>
              {etat === "fait" && resumes[i] && <small>{resumes[i]}</small>}
              {l.length > 0 && (
                <ul className="journal-lignes" aria-live="polite">
                  {l.map((x, j) => <li key={x.texte + j} className={x.fait ? "fait" : "courant"}>{x.texte}{x.fait ? "" : "…"}</li>)}
                </ul>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Le temps de travail de Shlomo : le chrono s'arrête quand le travail s'arrête, et ne compte pas l'attente d'une réponse du dirigeant. */
function useChrono(arrete: boolean) {
  const ecoule = useRef<number>(0);
  const [secondes, setSecondes] = useState(0);
  useEffect(() => {
    if (arrete) return;
    const reprise = Date.now() - ecoule.current;
    const t = setInterval(() => {
      ecoule.current = Date.now() - reprise;
      setSecondes(Math.floor(ecoule.current / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, [arrete]);
  return secondes;
}
const duree = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`);

/** Une section de résultats : elle reste ouverte une fois arrivée, pour que le dirigeant voie tout ce qui a été trouvé. */
function Section({ titre, children, cible }: { titre: string; children: React.ReactNode; cible?: React.Ref<HTMLElement> }) {
  return (
    <section className="resultat-x apparait" ref={cible}>
      <span className="etiquette">{titre}</span>
      {children}
    </section>
  );
}

type Etrangers = Extract<EvenementRepreneurs, { type: "etrangers" }>;

function Explore() {
  const parametres = useSearchParams();
  const q = parametres.get("q") ?? "";
  const siteDonne = parametres.get("site") ?? "";
  const siteAGarder = siteDonne || (/\./.test(q) && !/\s/.test(q) ? q : "");

  const [actif, setActif] = useState(1);
  const [lignes, setLignes] = useState<Record<number, Ligne[]>>({});
  const etapeRef = useRef(1);

  // Étape 1
  const [societe, setSociete] = useState<Societe | null>(null);
  const [site, setSite] = useState<{ domaine: string; titre?: string; description?: string } | null>(null);
  const [resume, setResume] = useState<ResumeIA | null>(null);
  const [description, setDescription] = useState("");
  // Le bénéfice que le dirigeant tape quand ses comptes ne le publient pas : reste dans la page, rien n'est envoyé.
  const [beneficeTape, setBeneficeTape] = useState("");
  const [points, setPoints] = useState(0);
  const [tuiles, setTuiles] = useState(0);
  // Étape 2
  const [metier, setMetier] = useState<{ libelle?: string; liste: (Metier & { total?: number })[] } | null>(null);
  const [activites, setActivites] = useState(0);
  // Étape 3
  const [segments, setSegments] = useState<Segment[]>([]);
  const [totalMetier, setTotalMetier] = useState<number | null>(null);
  // Étape 4
  const [liste, setListe] = useState<RepreneurMasque[] | null>(null);
  const [visibles, setVisibles] = useState(0);
  const [etrangers, setEtrangers] = useState<Etrangers | null>(null);
  const [examinees, setExaminees] = useState(0);
  const [indices, setIndices] = useState<Record<number, ("rachat" | "croissance" | "alerte")[]>>({});
  const [interets, setInterets] = useState<Record<number, string>>({});
  const [bilans, setBilans] = useState<Record<number, Bilan>>({});
  // Étape 5
  const [decideurs, setDecideurs] = useState<Record<number, string>>({});
  // Étape 6
  const [apercu, setApercu] = useState("");
  const [apercuTexte, setApercuTexte] = useState("");
  const [apercuSujet, setApercuSujet] = useState("");

  const [phase, setPhase] = useState<"analyse" | "decision" | "repreneurs" | "fini">("analyse");
  const [decide, setDecide] = useState<"moi" | "groupe" | null>(null);
  const [besoinSiren, setBesoinSiren] = useState<string | null>(null);
  const [propositions, setPropositions] = useState<Proposition[]>([]);
  const [hors, setHors] = useState<string | null>(null);
  const [vendeurUS, setVendeurUS] = useState<SocieteUS | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [paiement, setPaiement] = useState(false);

  /** Passe à l'étape suivante. Les résultats des étapes finies restent à l'écran. */
  const aller = (n: number) => {
    if (n <= etapeRef.current) return;
    etapeRef.current = n;
    setActif(n);
  };
  const travail = (texte: string) =>
    setLignes((l) => {
      const n = etapeRef.current;
      const avant = (l[n] ?? []).map((x) => ({ ...x, fait: true }));
      return { ...l, [n]: [...avant, { texte, fait: false }] };
    });
  const fait = (texte: string) =>
    setLignes((l) => {
      const n = etapeRef.current;
      const avant = (l[n] ?? []).filter((x) => x.fait);
      return { ...l, [n]: [...avant, { texte, fait: true }] };
    });

  // Taille retenue et description, transmises à la recherche de repreneurs comme le faisait l'ancienne fiche.
  const annonce = societe && resume?.effectifAnnonce && ecartNet(societe, resume.effectifAnnonce) ? resume.effectifAnnonce : undefined;
  const tenuePar = societe ? societesQuiDirigent(societe) : [];

  // —— Phase 1 : la fiche (étapes 1 et 2) ——
  const jouerAnalyse = useFile<Evenement>(async (e) => {
    if (e.type === "encours") {
      travail(e.texte);
      await attendre(700);
    } else if (e.type === "journal") {
      fait(e.texte);
      await attendre(450);
    } else if (e.type === "site") {
      setSite(e);
      if (e.description) setDescription((d) => d || e.description!);
    } else if (e.type === "societe") {
      setSociete(e.societe);
      if (e.societe.horsParcours) return;
      for (let i = 1; i <= 4; i++) {
        await attendre(450);
        setTuiles(i);
      }
    } else if (e.type === "resume") {
      setResume(e.resume);
      const t = e.resume.description;
      for (let i = 0; i < t.length; i += 3) {
        setDescription(t.slice(0, i + 3));
        await attendre(14);
      }
      setDescription(t);
      for (let i = 1; i <= e.resume.pointsForts.length; i++) {
        await attendre(380);
        setPoints(i);
      }
    } else if (e.type === "metiers") {
      setMetier(e);
    } else if (e.type === "vendeur_us") {
      setVendeurUS(e.societe);
    } else if (e.type === "hors_parcours") {
      setHors(e.message);
    } else if (e.type === "besoin_siren") {
      setPropositions(e.propositions ?? []);
      setBesoinSiren(e.message);
    } else if (e.type === "erreur") {
      setErreur(e.message);
    } else if (e.type === "fin") {
      await attendre(600);
      setPhase("decision");
    }
  });

  useEffect(() => {
    travail("Reading your entry");
    const flux = new EventSource(`/api/analyse?q=${encodeURIComponent(q)}${siteDonne ? `&site=${encodeURIComponent(siteDonne)}` : ""}`);
    let termine = false;
    flux.onmessage = (m) => {
      const e = JSON.parse(m.data) as Evenement;
      if (e.type === "fin" || e.type === "erreur" || e.type === "besoin_siren" || e.type === "hors_parcours" || e.type === "vendeur_us") {
        termine = true;
        flux.close();
      }
      jouerAnalyse(e);
    };
    flux.onerror = () => {
      flux.close();
      if (!termine) jouerAnalyse({ type: "erreur", message: "The connection dropped. Reload the page to restart." });
    };
    return () => flux.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, siteDonne, jouerAnalyse]);

  // Étape 2 : le marché, joué trade par trade une fois la fiche finie.
  useEffect(() => {
    if (phase !== "decision" || !societe || societe.horsParcours) return;
    let vivant = true;
    (async () => {
      aller(2);
      travail("Matching your trade to Companies House SIC codes");
      await attendre(900);
      const l = metier?.liste ?? [];
      for (let i = 1; i <= l.length && vivant; i++) {
        const m = l[i - 1];
        travail(`Counting active UK companies: ${m.libelle || `SIC ${m.code}`}`);
        await attendre(800);
        setActivites(i);
      }
      if (!vivant) return;
      fait(l.length ? `${l.length} trade${l.length > 1 ? "s" : ""} where your buyers can be` : "Your SIC code will be searched");
      await attendre(700);
      if (tenuePar.length === 0) setDecide("moi");
    })();
    return () => { vivant = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, societe]);

  useEffect(() => {
    if (decide === "moi" && phase === "decision") setPhase("repreneurs");
  }, [decide, phase]);

  // —— Phase 2 : les repreneurs (étapes 3 à 6) ——
  const jouerRepreneurs = useFile<EvenementRepreneurs>(async (e) => {
    if (e.type === "encours") {
      if (/person who decides/.test(e.texte)) aller(5);
      if (/first approach/.test(e.texte)) aller(6);
      travail(e.texte);
      await attendre(650);
    } else if (e.type === "journal") {
      fait(e.texte);
      await attendre(380);
    } else if (e.type === "metier") {
      setTotalMetier(e.total);
    } else if (e.type === "passage") {
      if (e.echec || e.candidats.length === 0) return;
      const retenus = e.candidats.filter((c: CandidatMasque) => c.retenu).length;
      setSegments((s) => {
        const i = s.findIndex((x) => x.libelle === e.libelle);
        if (i < 0) return [...s, { profil: e.profil, libelle: e.libelle, vus: e.candidats.length, retenus }];
        const copie = s.slice();
        copie[i] = { ...copie[i], vus: copie[i].vus + e.candidats.length, retenus: copie[i].retenus + retenus };
        return copie;
      });
      await attendre(900);
    } else if (e.type === "repreneurs") {
      fait("Buyer profiles defined");
      await attendre(700);
      aller(4);
      travail("Ranking the companies with a reason to buy you");
      setExaminees(e.examinees);
      setListe(e.liste);
      try {
        const garde = sessionStorage.getItem(`etrangers:${societe?.siren}`);
        if (garde) setEtrangers(JSON.parse(garde) as Etrangers);
      } catch {}
      for (let i = 1; i <= e.liste.length; i++) {
        await attendre(260);
        setVisibles(i);
      }
    } else if (e.type === "etrangers") {
      setEtrangers(e);
      // La recherche est gardée trente jours en base sans eux : cet onglet les retient pour un rechargement.
      try { sessionStorage.setItem(`etrangers:${societe?.siren}`, JSON.stringify(e)); } catch {}
    } else if (e.type === "indices") {
      setIndices((x) => ({ ...x, [e.rang]: e.genres }));
      await attendre(400);
    } else if (e.type === "interet") {
      setInterets((x) => ({ ...x, [e.rang]: e.texte }));
      await attendre(300);
    } else if (e.type === "bilan") {
      setBilans((b) => ({ ...b, [e.rang]: e }));
      await attendre(400);
    } else if (e.type === "decideur") {
      aller(5);
      setDecideurs((d) => ({ ...d, [e.rang]: e.qualite }));
      await attendre(500);
    } else if (e.type === "apercu") {
      aller(6);
      setApercu(e.texte);
      if (e.sujet) setApercuSujet(e.sujet);
      for (let i = 0; i < e.texte.length; i += 3) {
        setApercuTexte(e.texte.slice(0, i + 3));
        await attendre(12);
      }
      setApercuTexte(e.texte);
    } else if (e.type === "erreur") {
      setErreur(e.message);
    } else if (e.type === "fin") {
      await attendre(400);
      setPhase("fini");
      aller(7);
      // Le moment Explee : la fenêtre s'ouvre seule, le travail fini sous les yeux.
      await attendre(1600);
      setPaiement(true);
    }
  });

  useEffect(() => {
    if (phase !== "repreneurs" || !societe) return;
    aller(3);
    const m = metier?.liste.map(({ code, libelle, lien }) => ({ code, libelle, lien }));
    const domaine = site?.domaine ?? "";
    const d = !domaine && description.trim().length >= 80 ? description.trim().slice(0, 500) : "";
    const url = `/api/repreneurs?apercu=1&siren=${societe.siren}${m?.length ? `&m=${encodeURIComponent(JSON.stringify(m))}` : ""}${domaine ? `&site=${encodeURIComponent(domaine)}` : ""}${annonce ? `&e=${annonce}` : ""}${d ? `&d=${encodeURIComponent(d)}` : ""}`;
    travail("Listing the trades and areas to search");
    const flux = new EventSource(url);
    let termine = false;
    flux.onmessage = (msg) => {
      const e = JSON.parse(msg.data) as EvenementRepreneurs;
      if (e.type === "fin" || e.type === "erreur") {
        termine = true;
        flux.close();
      }
      jouerRepreneurs(e);
    };
    flux.onerror = () => {
      flux.close();
      if (!termine) jouerRepreneurs({ type: "erreur", message: "The connection dropped. Reload the page to restart." });
    };
    return () => flux.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);


  const dernier = societe?.finances.at(-1);
  // Comme les concurrents (OffDeal, Baton), un ordre de grandeur dès la fiche : seulement quand les comptes publient un résultat.
  const valeurPubliee = societe && !societe.horsParcours ? estimer(societe.finances) : null;
  // Sans résultat publié (le cas de presque toutes les petites sociétés britanniques), le dirigeant peut donner le sien.
  const sansResultat = valeurPubliee?.possible === false && valeurPubliee.raison === "sans_comptes";
  const montantTape = lireMontant(beneficeTape);
  const valeur = sansResultat && montantTape ? estimerAvecBenefice(montantTape) : valeurPubliee;
  const comptable = societe ? valeurComptable(societe.finances) : undefined;
  const n = liste?.length ?? 0;
  const nbDecideurs = Object.keys(decideurs).length;
  const totalMarche = (metier?.liste ?? []).reduce((s, m) => s + (m.total ?? 0), 0);
  const vusTotal = segments.reduce((s, x) => s + x.vus, 0);
  const suite = siteAGarder ? `&site=${encodeURIComponent(siteAGarder)}` : "";

  const tuile = (i: number, libelle: string, contenu: React.ReactNode) =>
    i <= tuiles ? <div className="chiffre apparait"><span>{libelle}</span><b>{contenu}</b></div> : <div className="chiffre attente" aria-hidden="true"><span>{libelle}</span><b /></div>;

  // Le message s'affiche avec les noms du repreneur et de son dirigeant floutés : ils se lisent après le mandat.
  const flouter = (t: string) =>
    t.split(/(\[Buyer\]|\[Director\])/g).map((bout, i) =>
      bout === "[Buyer]" ? <span key={i} className="flou" title="Unlocked with the mandate">Buyer Company Ltd</span>
      : bout === "[Director]" ? <span key={i} className="flou" title="Unlocked with the mandate">Firstname Lastname</span>
      : <span key={i}>{bout}</span>);

  const arret = erreur || hors || besoinSiren || vendeurUS;

  // —— Ce que le bandeau du moteur dit, toujours à partir du travail réel ——
  const attendReponse = actif === 2 && tenuePar.length > 0 && decide !== "moi" && activites > 0 && !arret;
  const fini = phase === "fini";
  const secondes = useChrono(Boolean(arret) || fini || attendReponse);
  const enCours = (lignes[Math.min(actif, 6)] ?? []).filter((l) => !l.fait).at(-1) ?? (lignes[Math.min(actif, 6)] ?? []).at(-1);
  const examinesAffiches = examinees || vusTotal;
  const marcheAffiche = activites > 0 ? totalMarche : 0;
  const resumes = [
    societe ? `${societe.nom} · Company no. ${societe.siren}` : undefined,
    totalMarche ? `${nombre(totalMarche)} active companies in your trades` : metier?.liste.length ? `${metier.liste.length} trade${metier.liste.length > 1 ? "s" : ""} searched` : undefined,
    segments.length ? `${segments.length} buyer profile${segments.length > 1 ? "s" : ""}, ${nombre(vusTotal)} companies read in detail` : undefined,
    liste ? `${n} buyer${n > 1 ? "s" : ""} ranked out of ${nombre(examinees)} screened` : undefined,
    nbDecideurs ? `${nbDecideurs} decision maker${nbDecideurs > 1 ? "s" : ""} identified` : undefined,
    apercu ? "First approach written, waiting for your say-so" : undefined,
  ];
  // Le nom de la société est déjà dans l'en-tête : le bandeau parle au dirigeant.
  const statut = vendeurUS ? "Your website is read. Your figures come next"
    : arret ? "Stopped"
    : fini ? `Done in ${duree(secondes)} · ${n} buyer${n > 1 ? "s" : ""} found`
    : attendReponse ? "Shlomo needs one answer from you"
    : "Shlomo is working for you";

  // La page suit le travail : chaque nouveau résultat vient sous les yeux, sauf si la personne fait défiler elle-même.
  const sections = useRef<Record<number, HTMLElement | null>>({});
  const touche = useRef(0);
  useEffect(() => {
    const geste = () => { touche.current = Date.now(); };
    window.addEventListener("wheel", geste, { passive: true });
    window.addEventListener("touchmove", geste, { passive: true });
    window.addEventListener("keydown", geste);
    return () => {
      window.removeEventListener("wheel", geste);
      window.removeEventListener("touchmove", geste);
      window.removeEventListener("keydown", geste);
    };
  }, []);
  const derniere = apercu ? 6 : liste ? 4 : segments.length ? 3 : activites > 0 ? 2 : societe ? 1 : 0;
  useEffect(() => {
    if (derniere < 2 || Date.now() - touche.current < 6000) return;
    const el = sections.current[derniere];
    if (!el) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "start" });
  }, [derniere]);
  const cible = (k: number) => (el: HTMLElement | null) => { sections.current[k] = el; };

  return (
    <div className="page explore">
      <header className="haut">
        <a className="logo" href="/"><Logo /></a>
        {societe?.nom && <span className="repere">{societe.nom}</span>}
      </header>

      {/* Le bandeau du moteur : il bat tant que Shlomo travaille, avec le temps et les nombres réels. */}
      <div className={`direct-x${arret || fini ? " arrete" : ""}${attendReponse ? " attend" : ""}`} role="status">
        <div className="direct-x-tete">
          <span className="direct-x-point" aria-hidden="true" />
          <b>{statut}</b>
          {!fini && !arret && <span className="direct-x-temps">{duree(secondes)}</span>}
        </div>
        {!fini && !arret && enCours && <p className="direct-x-ligne"><span className="direct-x-etape">{Math.min(actif, 6)}/6</span> {enCours.texte}{enCours.fait ? "" : "…"}</p>}
        {!vendeurUS && <dl className="compteurs-x">
          <div className={marcheAffiche ? "plein" : ""}><dt>Companies in your market</dt><dd><Compteur valeur={marcheAffiche} format={nombre} /></dd></div>
          <div className={examinesAffiches ? "plein" : ""}><dt>Screened on the register</dt><dd><Compteur valeur={examinesAffiches} format={nombre} /></dd></div>
          <div className={visibles ? "plein" : ""}><dt>Buyers ranked</dt><dd>{visibles}</dd></div>
          <div className={nbDecideurs ? "plein" : ""}><dt>Decision makers found</dt><dd>{nbDecideurs}</dd></div>
        </dl>}
      </div>

      <div className={vendeurUS ? "explore-grille seule" : fini || arret ? "explore-grille" : "explore-grille travaille"}>
        {!vendeurUS && <aside className="moteur-x" aria-label="What Shlomo is doing">
          <Journal actif={actif} fige={Boolean(arret)} lignes={lignes} resumes={resumes} />
          {fini && <p className="moteur-x-fin">All of this was done in {duree(secondes)}, from the Companies House register, filed accounts and the companies&apos; own websites.</p>}
          {fini && societe && liste && n > 0 && <BoutonRapport nom={societe.nom} discret />}
        </aside>}

        <main className="explore-colonne">
          {/* 1. La société */}
          {!societe && !arret && (
            <section className="resultat-x">
              <span className="etiquette">Your company</span>
              <div className="carte-x squelette-x" aria-hidden="true">
                <i style={{ width: "46%" }} /><i style={{ width: "72%" }} />
                <div className="chiffres">{[0, 1, 2, 3].map((k) => <div key={k} className="chiffre attente"><span /><b /></div>)}</div>
              </div>
              <p className="gris-x">Shlomo is looking up {q || "your company"} on Companies House and reading its filings.</p>
            </section>
          )}
          {societe && !societe.horsParcours && (
            <Section titre="Your company" cible={cible(1)}>
              <div className="carte-x">
                <div className="carte-x-tete">
                  <div>
                    <b>{societe.nom}</b>
                    <small>{[societe.formeJuridique, direVille(societe.ville, societe.departement, societe.codePostal), societe.codeActivite && `SIC ${societe.codeActivite}`, `Company no. ${societe.siren}`].filter(Boolean).join(" · ")}</small>
                  </div>
                  <span className="pastille">{societe.active ? "Active · Companies House" : "Not active"}</span>
                </div>
                <div className="chiffres">
                  {tuile(1, "Incorporated", societe.anneeCreation ?? "Not published")}
                  {tuile(2, annonce ? "Team, from your website" : "Employees, from your accounts", annonce ? `About ${annonce}` : (societe.effectif ?? "Not published").replace(/\s*employees?$/, ""))}
                  {dernier?.chiffreAffaires !== undefined
                    ? tuile(3, `Turnover ${dernier.annee}`, <Compteur valeur={dernier.chiffreAffaires} format={euros} />)
                    : tuile(3, `Net assets${dernier ? ` ${dernier.annee}` : ""}`, dernier?.actifNet !== undefined ? <Compteur valeur={dernier.actifNet} format={euros} /> : "Not published")}
                  {dernier?.resultat !== undefined
                    ? tuile(4, `Profit ${dernier.annee}`, <Compteur valeur={dernier.resultat} format={euros} />)
                    : tuile(4, `Cash${dernier ? ` ${dernier.annee}` : ""}`, dernier?.tresorerie !== undefined ? <Compteur valeur={dernier.tresorerie} format={euros} /> : "Not published")}
                </div>
                {description && <p className="texte-x">{description}</p>}
                {resume && points > 0 && (
                  <div className="bloc-x"><span className="etiquette">What will interest a buyer</span>
                    <ul className="coches">{resume.pointsForts.slice(0, points).map((p) => <li key={p} className="apparait">{p}</li>)}</ul>
                  </div>
                )}
                {valeur?.possible && !valeur.saisi && tuiles >= 4 && (
                  <div className="bloc-x apparait"><span className="etiquette">What it could be worth</span>
                    <p className="gros-x"><b>{euros(valeur.bas)} to {euros(valeur.haut)}</b></p>
                    <p className="gris-x">Average profit of {euros(valeur.resultatMoyen)} in your filed accounts ({valeur.annees.join(", ")}), multiplied by {MULTIPLE_BAS} to {MULTIPLE_HAUT}. A starting point, not a valuation: cash, debt and what you pay yourself are not counted, and you set your own price.</p>
                  </div>
                )}
                {sansResultat && tuiles >= 4 && (
                  <div className="bloc-x apparait"><span className="etiquette">What it could be worth</span>
                    {comptable && <p className="texte-x">Book value in your {comptable.annee} accounts: <b>{euros(comptable.montant)}</b> of net assets. A profitable company usually sells for more than its book value.</p>}
                    <p className="gris-x">Your filed accounts don&apos;t show your profit, so Shlomo can&apos;t work out a value from the register alone. Type your yearly profit before tax to see an order of magnitude. It stays on this page: nothing is saved or sent.</p>
                    <form className="rappel" onSubmit={(e) => e.preventDefault()}>
                      <input inputMode="decimal" aria-label="Yearly profit before tax, in pounds" placeholder="Yearly profit before tax, e.g. 120,000" value={beneficeTape} onChange={(e) => setBeneficeTape(e.target.value)} />
                    </form>
                    {beneficeTape.trim() && !montantTape && <p className="gris-x">Type an amount in pounds, for example 120,000 or 120k.</p>}
                    {valeur?.possible && valeur.saisi && (
                      <>
                        <p className="gros-x"><b>{euros(valeur.bas)} to {euros(valeur.haut)}</b></p>
                        <p className="gris-x">From the profit you typed ({euros(valeur.resultatMoyen)}), not checked by Shlomo, multiplied by {MULTIPLE_BAS} to {MULTIPLE_HAUT}. A starting point, not a valuation: cash, debt and what you pay yourself are not counted, and you set your own price.</p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </Section>
          )}
          {vendeurUS && <VendeurUS societe={vendeurUS} />}
          {hors && <div className="carte-x"><p className="texte-x">{hors}</p><a className="lien" href="/">Try another company</a></div>}
          {besoinSiren && (
            <div className="carte-x">
              <p className="texte-x">{besoinSiren}</p>
              {propositions.map((p) => (
                <a key={p.siren} className="ligne-x choix" href={`/explore?q=${p.siren}${suite}`}>
                  <span><b>{p.nom}</b><small>{[p.codePostal, p.ville, `Company no. ${p.siren}`].filter(Boolean).join(" · ")}</small></span>
                  <span className="lien">That&apos;s it</span>
                </a>
              ))}
              <form className="rappel" action="/explore" method="get">
                <label className="cache" htmlFor="siren">Company name or number</label>
                <input id="siren" name="q" placeholder="Company name or number" autoComplete="organization" required />
                {siteAGarder && <input type="hidden" name="site" value={siteAGarder} />}
                <button className="bouton" type="submit">Continue</button>
              </form>
            </div>
          )}

          {/* 2. Le marché */}
          {metier && activites > 0 && (
            <Section titre="Your market" cible={cible(2)}>
              <div className="carte-x">
                {totalMarche > 0 && <p className="gros-x"><b><Compteur valeur={totalMarche} format={nombre} /></b> active UK companies in your market</p>}
                <ul className="liste-x">
                  {metier.liste.slice(0, activites).map((m) => (
                    <li key={m.code} className="apparait">
                      <span><b>{m.libelle || `SIC ${m.code}`}</b><small>{m.lien === "meme" ? "Your trade" : "Related trade"} · SIC {m.code}</small></span>
                      <span className="nombre-x">{m.total ? nombre(m.total) : "—"}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {tenuePar.length > 0 && decide !== "moi" && (
                <div className="carte-x question-x apparait">
                  <p className="texte-x"><b>Your company is controlled by {tenuePar.join(" and ")}.</b> {decide === "groupe" ? "The sale is then decided at group level: come back with their agreement, or start from the company that owns this one." : "Who decides to sell it? Shlomo waits for your answer before searching for buyers."}</p>
                  {decide === "groupe" && (
                    <div className="actions">
                      {tenuePar.map((nom) => <a key={nom} className="bouton petit" href={`/explore?q=${encodeURIComponent(nom)}${suite}`}>Start from {nom}</a>)}
                    </div>
                  )}
                  {decide === null && (
                    <div className="actions">
                      <button className="bouton petit" type="button" onClick={() => setDecide("moi")}>It&apos;s my own holding company, I decide</button>
                      <button className="lien" type="button" onClick={() => setDecide("groupe")}>A group decides</button>
                    </div>
                  )}
                </div>
              )}
            </Section>
          )}

          {/* 3. Les profils de repreneurs : une carte compacte, une ligne par profil. */}
          {segments.length > 0 && (
            <Section titre="Who would buy" cible={cible(3)}>
              <div className="carte-x profils-x">
                {segments.map((s) => {
                  const p = POURQUOI[s.profil] ?? POURQUOI.national;
                  const part = vusTotal ? Math.round((s.vus / vusTotal) * 100) : 0;
                  return (
                    <div key={s.libelle} className="profil-x apparait">
                      <div className="mesure-x">
                        <b className="titre-x">{s.libelle}</b>
                        <span><b>{s.vus}</b> read in detail · <b>{s.retenus}</b> compatible</span>
                      </div>
                      <div className="barre-x"><i style={{ width: `${Math.max(4, part)}%` }} /></div>
                      <p className="gris-x"><b>{p.usage}.</b> {p.douleur}.</p>
                    </div>
                  );
                })}
                {totalMetier !== null && <p className="note-x">Out of {nombre(totalMetier)} companies in your trade in the UK.</p>}
              </div>
            </Section>
          )}

          {/* 4. Les repreneurs : la liste reste ouverte, c'est ce que le dirigeant est venu chercher. */}
          {liste && (
            <Section titre={n ? `Your buyers, ranked · ${n} out of ${nombre(examinees)} screened` : "Your buyers"} cible={cible(4)}>
              {n === 0 && <div className="carte-x"><p className="texte-x">The register doesn&apos;t show an obvious buyer your size or larger yet.{site ? " Your trade and the related trades found from your website were both searched." : " Give your website address at the start: Shlomo will also search related trades."}</p>{!site && <a className="lien" href="/">Start again with my website</a>}</div>}
              {n > 0 && (
                <div className="carte-x liste-repreneurs">
                  {liste.slice(0, visibles).map((r) => (
                    <div key={r.rang} className="repreneur-x apparait">
                      <div className="repreneur-x-tete">
                        <span><span className="rang-x">{r.rang}</span><span className="flou">Buyer Company Ltd</span></span>
                        <span className="score-x">{r.score}<small>/100</small></span>
                      </div>
                      <p><b>{bilans[r.rang]?.titre ?? r.raison}</b></p>
                      {r.details.length > 0 && <p className="gris-x">{r.details.join(" · ")}</p>}
                      {bilans[r.rang]?.lignes.length ? <p className="gris-x">{bilans[r.rang].annee} balance sheet: {bilans[r.rang].lignes.join(" · ")}</p> : null}
                      {indices[r.rang]?.map((g) => <p key={g} className={`indice-x ${g}`}>{INDICE[g]}</p>)}
                      {interets[r.rang] && <p className="gris-x"><i>What it would gain:</i> {interets[r.rang]}</p>}
                      {decideurs[r.rang] && <p className="decideur-x apparait"><span>Person who decides</span> <span className="flou">Firstname Lastname</span> · {decideurs[r.rang]} · Companies House</p>}
                      <div className="puces-x">{[r.profil, r.effectif].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</div>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          )}

          {/* 4 bis. Les acheteurs d'autres pays : montrés à part, sans note, parce qu'aucun registre ne permet de les comparer. */}
          {etrangers && n > 0 && visibles >= n && (
            <Section titre={`Buyers outside the UK · ${etrangers.liste.length}`}>
              <div className="carte-x">
                <ul className="liste-x">
                  {etrangers.liste.map((x, i) => (
                    <li key={i} className="apparait">
                      <span><b className="flou">Buyer Company Inc</b><small>{x.genre === "fonds" ? "Investor that buys companies in your sector" : "Group that buys companies in your trade"}</small></span>
                      <span>{direPays(x.pays)}</span>
                    </li>
                  ))}
                </ul>
                <p className="gris-x">Shlomo found each one on a web page about its acquisitions. They have no UK accounts to compare, so they are not ranked with the others. You see their names and the page once you sign. Shlomo does not write to them yet.</p>
              </div>
            </Section>
          )}

          {/* 5. Les décideurs s'affichent dans la carte de chaque repreneur, là où le dirigeant les cherche. */}

          {/* 6. L'approche */}
          {apercu && (
            <Section titre="The first approach, written for buyer 1" cible={cible(6)}>
              <div className="mail-x">
                <div className="mail-x-ligne"><span>To</span><b>{decideurs[1] ? <><span className="flou">Firstname Lastname</span> · {decideurs[1]}</> : "The director of buyer 1"}</b></div>
                <div className="mail-x-ligne"><span>Subj</span><b>{apercuSujet || "A business in your trade"}</b></div>
                <div className="mail-x-corps">{flouter(apercuTexte)}</div>
                <button type="button" className="mail-x-envoi" onClick={() => setPaiement(true)}>Sign the mandate &amp; send</button>
              </div>
            </Section>
          )}

          {erreur && <div className="carte-x"><p className="texte-x">{erreur}</p><div className="actions"><button className="lien" type="button" onClick={() => window.location.reload()}>Try again</button><a className="lien" href="/">Back to the home page</a></div></div>}
          {liste && n > 0 && societe && fini && (() => {
            // Vendre à son équipe : une option que le dirigeant ouvre lui-même, Shlomo ne contacte jamais l'équipe.
            const equipe = optionEquipe(societe, annonce);
            return equipe && (
              <div className="carte-x apparait equipe-x">
                <b>{equipe.titre}</b>
                <p className="gris-x">{equipe.intro}</p>
                <dl>{equipe.voies.map((v) => <div key={v.nom}><dt>{v.nom}</dt><dd>{v.texte}</dd></div>)}</dl>
                <p className="gris-x">{equipe.role}</p>
              </div>
            );
          })()}
          {liste && n > 0 && societe && fini && (
            <div className="carte-x apparait rapport-offre">
              <div>
                <b>Keep this analysis</b>
                <p className="gris-x">A clean report of your company{valeur?.possible ? ", what it could be worth" : ""} and your ranked buyers, to keep or show your partner. Buyers&apos; names stay confidential.</p>
              </div>
              <BoutonRapport nom={societe.nom} />
            </div>
          )}
          {liste && n > 0 && societe && fini && (
            <div className="carte-x apparait">
              <Garder siren={societe.siren} invite="Not ready to sell yet? Leave your email: we keep your file, and nothing is sent to any buyer." />
            </div>
          )}
        </main>
      </div>

      {liste && n > 0 && (
        <div className="collant-x">
          <button type="button" className="bouton" onClick={() => setPaiement(true)}>Unlock my {n} buyer{n > 1 ? "s" : ""}<span className="collant-x-suite"> · free</span></button>
        </div>
      )}

      {paiement && societe && liste && n > 0 && (
        <Paiement
          societe={{ nom: societe.nom, siren: societe.siren }}
          acheteurs={n}
          decideurs={nbDecideurs}
          approche={Boolean(apercu)}
          rachats={Object.values(indices).filter((g) => g.includes("rachat") && !g.includes("alerte")).length}
          apercu={liste.slice(0, 3).map((r) => ({ rang: r.rang, titre: bilans[r.rang]?.titre ?? r.raison, detail: r.details[0], score: r.score, decideur: decideurs[r.rang] }))}
          mandat={{ metiers: JSON.stringify(metier?.liste.map(({ code, libelle, lien }) => ({ code, libelle, lien })) ?? []), site: site?.domaine ?? "", taille: annonce ? String(annonce) : "", etrangers: etrangers?.scelle }}
          fermer={() => setPaiement(false)}
          rapport={fini ? () => imprimerRapport(societe.nom) : undefined}
        />
      )}

      {fini && societe && !societe.horsParcours && liste && n > 0 && (
        <Rapport
          societe={societe}
          annonce={annonce}
          description={description}
          resume={resume}
          valeur={valeur}
          metiers={metier?.liste ?? []}
          totalMarche={totalMarche}
          segments={segments}
          totalMetier={totalMetier}
          liste={liste}
          examinees={examinees}
          bilans={bilans}
          indices={indices}
          interets={interets}
          decideurs={decideurs}
          secondes={secondes}
        />
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Explore />
    </Suspense>
  );
}
