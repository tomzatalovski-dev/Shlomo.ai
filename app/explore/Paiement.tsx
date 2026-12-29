"use client";

import { useEffect, useRef, useState } from "react";
import { ARTICLES_MANDAT, JOURS_PROMESSE, PRIX_VENDEUR } from "@/lib/mandat";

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

const ARTICLES = ARTICLES_MANDAT;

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
  mandat: { metiers: string; site: string; taille: string; etrangers?: string; liste?: string };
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
  const alerte = useRef<HTMLParagraphElement>(null);
  // Sur téléphone, l'explication d'un refus tombait sous le bouton : on l'amène sous les yeux.
  useEffect(() => { if (erreur) alerte.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [erreur]);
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
      body: JSON.stringify({ siren: p.societe.siren, signataire, courriel: adresse, autorisation: true, metiers: p.mandat.metiers, site: p.mandat.site, taille: p.mandat.taille, etrangers: p.mandat.etrangers, liste: p.mandat.liste, carte: empreinte }),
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

  const etapes = 2 + (p.decideurs > 0 ? 1 : 0) + (p.approche ? 1 : 0);

  return (
    <div className="voile-x" role="dialog" aria-modal="true" aria-labelledby="mandat-titre">
      <div className="fenetre-m">
        {etat === "saisie" && <button type="button" className="fermer-m" aria-label="Close" onClick={p.fermer}>×</button>}

        {/* 1. Ce qui l'attend : le travail est fait, il ne manque que lui. */}
        <section className="mandat-gauche">
          <div>
            <p className="etape-m">{etapes} steps done · only your signature left</p>
            <h2 id="mandat-titre" className="titre-m">Your {n} buyer{n > 1 ? "s are" : " is"} ready.</h2>
            <p className="sous-m">Sign to see who {n > 1 ? "they are" : "it is"}.</p>
          </div>

          <ul className="apercu-m">
            {p.apercu.slice(0, 2).map((a) => (
              <li key={a.rang}>
                <span className="rang-m">{a.rang}</span>
                <span className="apercu-m-texte">
                  <b className="flou" aria-hidden="true">Buyer Company Ltd</b>
                  <small>{a.titre}</small>
                </span>
                <span className="score-m">{a.score}<small>/100</small></span>
              </li>
            ))}
            {n > 2 && <li className="reste-m">+ {n - 2} more buyer{n - 2 > 1 ? "s" : ""}</li>}
          </ul>
        </section>

        {/* 2. Ses trois peurs, en une ligne chacune, puis 3. ce qu'on lui demande. */}
        <section className="mandat-droite">
          <ul className="garanties-m">
            <li><b>£0 today.</b> {PRIX_VENDEUR} once, only when we start writing to your buyers. No interested buyer in {JOURS_PROMESSE} days: refunded.</li>
            <li><b>Your name stays hidden</b> from buyers.</li>
            <li><b>Nothing is sent</b> without your yes.</li>
          </ul>

          <label className={`champ-x${essai && manque.nom ? " manque" : ""}`}><span>Your full name</span>
            <input data-champ="name" type="text" autoComplete="name" placeholder="As listed at Companies House" value={nom} onChange={(e) => setNom(e.target.value)} disabled={etat !== "saisie"} aria-invalid={essai && manque.nom} />
            {essai && manque.nom && <em>Type your first name and surname.</em>}
          </label>
          <label className={`champ-x${essai && manque.courriel ? " manque" : ""}`}><span>Email</span>
            <input data-champ="email" type="email" autoComplete="email" placeholder="you@yourcompany.co.uk" value={courriel} onChange={(e) => setCourriel(e.target.value)} disabled={etat !== "saisie"} aria-invalid={essai && manque.courriel} />
            {essai && manque.courriel && <em>Enter an email address: your private link goes there.</em>}
          </label>

          {CLE && (
            <>
              <div className="encadre-x">
                <b>You won&apos;t be charged today</b>
                <small>Your card only confirms you are serious about selling. Shlomo takes no commission on your sale.</small>
              </div>
              <div className={`champ-x${essai && manque.carte ? " manque" : ""}`}><span>Card</span><div className="stripe-x" ref={zone} /></div>
            </>
          )}

          <label className={`case${essai && manque.accord ? " manque" : ""}`}>
            <input data-champ="accord" type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} disabled={etat !== "saisie"} />
            <span>I am a director or owner of {societe} and I accept the <button type="button" className="lien" onClick={() => setClauses((c) => !c)} aria-expanded={clauses}>mandate</button>.</span>
          </label>
          {clauses && (
            <ol className="clauses-x">
              {ARTICLES.map(([t, x]) => <li key={t}><b>{t}.</b> {x}</li>)}
              <li className="gris-x">Trial version, with no legal effect. Introductions already made stay covered if you withdraw your file.</li>
            </ol>
          )}

          {erreur && <p className="message alerte" role="alert" ref={alerte}>{erreur}</p>}

          <button type="button" className="bouton large signer-m" disabled={etat !== "saisie"} onClick={signer}>{libelle}</button>
          <p className="registre-m">
            <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>
            <span>Your name is checked at Companies House: only a director or a registered owner can sign.</span>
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
            <span>Your agents are getting to work. Your signed mandate is in your dashboard.</span>
          </div>
        </div>
      )}
    </div>
  );
}
