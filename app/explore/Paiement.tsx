"use client";

import { useEffect, useRef, useState } from "react";

/**
 * La fenêtre du mandat. Elle s'ouvre seule à la fin du travail et suit, dans l'ordre, ce que pense le dirigeant :
 * 1. « Qu'est-ce que j'y gagne ? » : le travail déjà fait (quatre coches, une seule étape restante) et ses vrais repreneurs, floutés.
 * 2. « Qu'est-ce que je risque ? » : trois réponses à ses trois peurs (payer pour rien, être découvert, perdre la main).
 * 3. « Qu'est-ce qu'on me demande ? » : deux champs, une case, un bouton à la première personne.
 * Aucune fausse urgence : tout ce qui est écrit est vrai au moment où il le lit. Le contrôle au registre (lib/securite)
 * est présenté comme une protection pour lui, ce qu'il est.
 */

type StripeCarte = { mount: (el: HTMLElement) => void; destroy: () => void; on: (e: string, f: (x: { complete?: boolean; error?: { message?: string } }) => void) => void };
type StripeJs = {
  elements: (o?: object) => { create: (type: "card", o?: object) => StripeCarte };
  confirmCardSetup: (secret: string, o: object) => Promise<{ setupIntent?: { id: string; status: string }; error?: { message?: string } }>;
};
declare global {
  interface Window { Stripe?: (cle: string) => StripeJs }
}

const CLE = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
/** Nombre de nouveaux vendeurs que l'équipe peut réellement suivre par mois. Rien ne s'affiche s'il n'est pas réglé. */
const PLACES = Number(process.env.NEXT_PUBLIC_PLACES_PAR_MOIS ?? "") || 0;

const ARTICLES = [
  ["Purpose", "You appoint Shlomo to find buyers for your company."],
  ["Fee", "Nothing to pay today. 5% of the sale price, minimum £5,000, only if the sale completes with a buyer introduced by Shlomo."],
  ["Term", "Twelve months from signature."],
  ["Protection period", "The fee remains due for 24 months after each dated, recorded introduction."],
  ["Confidentiality", "Buyers are approached without your name or town. You can strike off anyone before any contact."],
];

function chargerStripe(): Promise<StripeJs | null> {
  if (!CLE) return Promise.resolve(null);
  if (window.Stripe) return Promise.resolve(window.Stripe(CLE));
  return new Promise((ok) => {
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3/";
    s.onload = () => ok(window.Stripe ? window.Stripe(CLE) : null);
    s.onerror = () => ok(null);
    document.head.appendChild(s);
  });
}

type Apercu = { rang: number; titre: string; detail?: string; score: number; decideur?: string };

const COURRIEL_OK = /^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/;

export function Paiement(p: {
  societe: { nom: string; siren: string };
  acheteurs: number;
  decideurs: number;
  approche: boolean;
  rachats: number;
  /** Les trois premiers repreneurs, sans leur nom : ce que la signature dévoile. */
  apercu: Apercu[];
  mandat: { metiers: string; site: string; taille: string };
  fermer: () => void;
  /** À la fin de l'analyse : enregistrer le rapport à emporter, pour le dirigeant qui ne signe pas tout de suite. */
  rapport?: () => void;
}) {
  const [nom, setNom] = useState("");
  const [courriel, setCourriel] = useState("");
  const [accord, setAccord] = useState(false);
  const [clauses, setClauses] = useState(false);
  const [carteOk, setCarteOk] = useState(!CLE);
  const [etat, setEtat] = useState<"saisie" | "envoi" | "signe">("saisie");
  const [erreur, setErreur] = useState<string | null>(null);
  const [essai, setEssai] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  const stripe = useRef<StripeJs | null>(null);
  const carte = useRef<StripeCarte | null>(null);

  const siren = p.societe.siren;
  const fermer = p.fermer;
  useEffect(() => {
    fetch("/api/mesure", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ siren }), keepalive: true }).catch(() => {});
  }, [siren]);
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && etat === "saisie" && fermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [fermer, etat]);
  // La page derrière ne défile plus : sur téléphone, seul le contenu de la fenêtre bouge sous le doigt.
  useEffect(() => {
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = avant;
    };
  }, []);

  useEffect(() => {
    let vivant = true;
    chargerStripe().then((s) => {
      if (!vivant || !s || !zone.current) return;
      stripe.current = s;
      const c = s.elements({ locale: "en-GB" }).create("card", {
        hidePostalCode: false,
        style: { base: { fontFamily: "Inter, system-ui, sans-serif", fontSize: "16px", color: "#131c33", "::placeholder": { color: "#5b6275" } } },
      });
      c.mount(zone.current);
      c.on("change", (x) => {
        setCarteOk(Boolean(x.complete));
        setErreur(x.error?.message ?? null);
      });
      carte.current = c;
    });
    return () => {
      vivant = false;
      carte.current?.destroy();
    };
  }, []);

  const signataire = nom.trim();
  const adresse = courriel.trim();
  const manque = {
    nom: signataire.length <= 2,
    courriel: !COURRIEL_OK.test(adresse),
    accord: !accord,
    carte: !carteOk,
  };
  const pret = !manque.nom && !manque.courriel && !manque.accord && !manque.carte && etat === "saisie";
  const societe = p.societe.nom.replace(/\.+$/, "");
  const n = p.acheteurs;
  const reste = Math.max(0, n - p.apercu.length);

  async function signer() {
    // Le bouton reste actif : un bouton grisé sans raison fait renoncer. On dit plutôt ce qui manque, à l'endroit où ça manque.
    if (!pret) {
      setEssai(true);
      // On amène le dirigeant au premier champ qui manque, surtout sur téléphone où il peut être hors de l'écran.
      const premier = manque.nom ? "name" : manque.courriel ? "email" : manque.carte ? null : "accord";
      const champ = premier ? document.querySelector<HTMLElement>(`.mandat-droite [data-champ="${premier}"]`) : zone.current;
      champ?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (champ instanceof HTMLInputElement && premier !== "accord") champ.focus({ preventScroll: true });
      return;
    }
    setEtat("envoi");
    setErreur(null);
    let empreinte: string | undefined;
    if (CLE) {
      if (!stripe.current || !carte.current) {
        setErreur("The card form did not load. Reload the page and try again.");
        return setEtat("saisie");
      }
      const rep = await fetch("/api/carte", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ siren: p.societe.siren, courriel: adresse, nom: signataire, societe: p.societe.nom }) }).catch(() => null);
      const json = rep ? ((await rep.json().catch(() => null)) as { secret?: string; erreur?: string } | null) : null;
      if (!rep?.ok || !json?.secret) {
        setErreur(json?.erreur ?? "The card check could not start. Nothing has been charged.");
        return setEtat("saisie");
      }
      const r = await stripe.current.confirmCardSetup(json.secret, { payment_method: { card: carte.current, billing_details: { name: signataire, email: adresse } } });
      if (r.error || r.setupIntent?.status !== "succeeded") {
        setErreur(r.error?.message ?? "Your card could not be confirmed. Nothing has been charged.");
        return setEtat("saisie");
      }
      empreinte = r.setupIntent.id;
    }
    const rep = await fetch("/api/mandat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ siren: p.societe.siren, signataire, courriel: adresse, autorisation: true, metiers: p.mandat.metiers, site: p.mandat.site, taille: p.mandat.taille, carte: empreinte }),
    }).catch(() => null);
    const json = rep ? ((await rep.json().catch(() => null)) as { jeton?: string; erreur?: string } | null) : null;
    if (rep?.ok && json?.jeton) {
      setEtat("signe");
      setTimeout(() => window.location.assign(`/atelier?d=${json.jeton}`), 1400);
    } else {
      setErreur(json?.erreur ?? "Your signature could not be saved. Nothing has been signed: please try again.");
      setEtat("saisie");
    }
  }

  const libelle = etat === "envoi" ? "Checking and signing…" : etat === "signe" ? "Mandate signed" : `Sign & see my ${n} buyer${n > 1 ? "s" : ""}`;

  const fait = [
    "Your company analysed",
    `${n} buyer${n > 1 ? "s" : ""} found and ranked`,
    ...(p.decideurs > 0 ? [`${p.decideurs} decision maker${p.decideurs > 1 ? "s" : ""} identified`] : []),
    ...(p.approche ? ["First approach written"] : []),
  ];

  return (
    <div className="voile-x" role="dialog" aria-modal="true" aria-labelledby="mandat-titre">
      <div className="fenetre-m">
        {etat === "saisie" && <button type="button" className="fermer-m" aria-label="Close" onClick={p.fermer}>×</button>}

        {/* 1. Ce qui l'attend : le travail est fait, il ne manque que lui. */}
        <section className="mandat-gauche">
          <ol className="fait-m" aria-label="Progress">
            {fait.map((t) => <li key={t} className="ok">{t}</li>)}
            <li className="ici">Your signature</li>
          </ol>

          <div>
            <h2 id="mandat-titre" className="titre-m">Your {n} buyer{n > 1 ? "s are" : " is"} ready.</h2>
            <p className="sous-m">Sign once and see who {n > 1 ? "they are" : "it is"}, with the person who decides at each.</p>
          </div>

          <ul className="apercu-m">
            {p.apercu.map((a) => (
              <li key={a.rang}>
                <span className="rang-m">{a.rang}</span>
                <span className="apercu-m-texte">
                  <b className="flou" aria-hidden="true">Buyer Company Ltd</b>
                  <small><b className="net-m">{a.titre}</b>{a.detail ? ` · ${a.detail}` : ""}</small>
                  {a.decideur && <small>Decides: <span className="flou" aria-hidden="true">Firstname Lastname</span> · {a.decideur}</small>}
                </span>
                <span className="score-m">{a.score}<small>/100</small></span>
              </li>
            ))}
            {reste > 0 && <li className="reste-m reste-ordi">+ {reste} more buyer{reste > 1 ? "s" : ""} on your list</li>}
            {/* Sur téléphone, seuls les deux premiers s'affichent : le compte suit. */}
            {p.apercu.length === 3 && <li className="reste-m reste-tel">+ {n - 2} more buyer{n - 2 > 1 ? "s" : ""} on your list</li>}
            {p.rachats > 0 && <li className="reste-m">{p.rachats === 1 ? "One of your buyers has" : `${p.rachats} of your buyers have`} already bought a company</li>}
          </ul>
        </section>

        {/* 2. Ses trois peurs, puis 3. ce qu'on lui demande. */}
        <section className="mandat-droite">
          <ul className="garanties-m">
            <li>
              <b>£0 today. 5% only if you sell.</b>
              <small>Minimum £5,000, due only if the sale completes with a buyer Shlomo introduced. Many brokers charge a fee upfront.</small>
            </li>
            <li>
              <b>Your name stays hidden.</b>
              <small>Buyers see an anonymous profile, never your name or town, until you say yes to them.</small>
            </li>
            <li>
              <b>Nothing happens without your yes.</b>
              <small>You approve each buyer and each message. You can withdraw your file at any time.</small>
            </li>
          </ul>

          <label className={`champ-x${essai && manque.nom ? " manque" : ""}`}><span>Your full name</span>
            <input data-champ="name" type="text" autoComplete="name" placeholder="As listed at Companies House" value={nom} onChange={(e) => setNom(e.target.value)} disabled={etat !== "saisie"} aria-invalid={essai && manque.nom} />
            {essai && manque.nom && <em>Type your first name and surname.</em>}
          </label>
          <label className={`champ-x${essai && manque.courriel ? " manque" : ""}`}><span>Email</span>
            <input data-champ="email" type="email" autoComplete="email" placeholder="you@yourcompany.co.uk" value={courriel} onChange={(e) => setCourriel(e.target.value)} disabled={etat !== "saisie"} aria-invalid={essai && manque.courriel} />
            {essai && manque.courriel ? <em>Enter an email address: your private link goes there.</em> : <small>Your private dashboard link is sent here.</small>}
          </label>

          {CLE && (
            <>
              <div className="encadre-x">
                <b>You won&apos;t be charged</b>
                <small>Your card only confirms you are serious about selling. Shlomo&apos;s fee is due only if your sale completes.</small>
              </div>
              <div className={`champ-x${essai && manque.carte ? " manque" : ""}`}><span>Card</span><div className="stripe-x" ref={zone} /></div>
            </>
          )}

          <label className={`case${essai && manque.accord ? " manque" : ""}`}>
            <input data-champ="accord" type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} disabled={etat !== "saisie"} />
            <span>I am a director of {societe} and I accept the <button type="button" className="lien" onClick={() => setClauses((c) => !c)} aria-expanded={clauses}>mandate</button>: Shlomo approaches buyers for us, without naming the company.</span>
          </label>
          {clauses && (
            <ol className="clauses-x">
              {ARTICLES.map(([t, x]) => <li key={t}><b>{t}.</b> {x}</li>)}
              <li className="gris-x">Trial version, with no legal effect. Introductions already made stay covered if you withdraw your file.</li>
            </ol>
          )}

          {erreur && <p className="message alerte" role="alert">{erreur}</p>}

          <button type="button" className="bouton large signer-m" disabled={etat !== "saisie"} onClick={signer}>{libelle}</button>
          <p className="registre-m">
            <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>
            <span>Only a director listed at Companies House can sign for {societe}. Your name is checked against the register before anything starts.</span>
          </p>
          {PLACES > 0 && <p className="gris-x centre">Shlomo takes on {PLACES} new sellers a month so that every file gets full attention.</p>}
          {CLE && <p className="gris-x centre">Card secured by Stripe</p>}
          {p.rapport && etat === "saisie" && <button type="button" className="lien centre-x" onClick={p.rapport}>Not ready yet? Download your report (PDF)</button>}
        </section>

        {/* Sur téléphone, le bouton reste sous le pouce pendant toute la lecture. */}
        <div className="pied-m">
          <button type="button" className="bouton" disabled={etat !== "saisie"} onClick={signer}>{libelle}</button>
        </div>
      </div>

      {etat === "signe" && (
        <div className="voile" role="status">
          <div className="scelle">
            <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 15-17" /></svg>
            <b>Mandate signed</b>
            <span>Your agents are getting to work.</span>
          </div>
        </div>
      )}
    </div>
  );
}
