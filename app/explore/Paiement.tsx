"use client";

import { useEffect, useRef, useState } from "react";

/**
 * La fenêtre du mandat, sur le modèle de celle d'Explee : elle s'ouvre seule à la fin du travail,
 * rappelle ce qui est prêt, et demande la carte. Rien n'est prélevé : la carte confirme le sérieux du vendeur,
 * les honoraires ne sont dus qu'à la vente. La pression ne repose que sur des faits vrais (ce qui est prêt, la capacité réelle).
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

export function Paiement(p: {
  societe: { nom: string; siren: string };
  acheteurs: number;
  decideurs: number;
  approche: boolean;
  rachats: number;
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
  const pret = accord && carteOk && signataire.length > 2 && /^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/.test(adresse) && etat === "saisie";

  async function signer() {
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
      setErreur(json?.erreur ?? "Your signature could not be saved. Please try again.");
      setEtat("saisie");
    }
  }

  return (
    <div className="voile-x" role="dialog" aria-modal="true" aria-label="Sign the mandate">
      <div className="fenetre-x">
        {etat === "saisie" && <button type="button" className="fermer-x" aria-label="Close" onClick={p.fermer}>×</button>}

        <div className="fenetre-gauche">
          <div className="carte-x">
            <p className="surtitre-x">Free until the sale</p>
            <ul className="coches">
              <li>The names of your {p.acheteurs} buyers, unlocked now</li>
              <li>Shlomo writes the approach to each buyer; nothing leaves without your yes</li>
              <li>You only say yes or no, to each buyer and each offer</li>
            </ul>
            <span className="etiquette">Ready for you right now</span>
            <div className="pret-x">
              <div><span>Buyers ranked</span><b>{p.acheteurs}</b></div>
              <div><span>Decision makers</span><b>{p.decideurs || "—"}</b></div>
              <div><span>Approach written</span><b>{p.approche ? "1" : "—"}</b></div>
            </div>
            {p.rachats > 0 && <p className="texte-x"><b>{p.rachats === 1 ? "One of your top buyers has" : `${p.rachats} of your top buyers have`} already bought a company.</b></p>}
          </div>
          <div className="carte-x">
            <div className="duel">
              <div className="fort"><span>Shlomo</span><b>£0 today</b><small>5% only if your sale completes, minimum £5,000</small></div>
              <em>vs</em>
              <div><span>Many business brokers</span><b>Upfront fee</b><small>before a single buyer is found</small></div>
            </div>
          </div>
        </div>

        <div className="fenetre-droite">
          <div className="encadre-x">
            <b>Your buyers are waiting. Sign to see who they are.</b>
            {PLACES > 0 && <small>Shlomo takes on {PLACES} new sellers a month so that every file gets full attention.</small>}
          </div>

          <label className="champ-x"><span>Full name</span>
            <input type="text" autoComplete="name" placeholder="First name and surname" value={nom} onChange={(e) => setNom(e.target.value)} disabled={etat !== "saisie"} />
          </label>
          <label className="champ-x"><span>Email</span>
            <input type="email" autoComplete="email" placeholder="you@yourcompany.co.uk" value={courriel} onChange={(e) => setCourriel(e.target.value)} disabled={etat !== "saisie"} />
          </label>

          {CLE && (
            <>
              <div className="encadre-x">
                <b>You won't be charged</b>
                <small>Your card only confirms you are serious about selling. Shlomo's fee is due only if your sale completes.</small>
              </div>
              <div className="champ-x"><span>Card</span><div className="stripe-x" ref={zone} /></div>
            </>
          )}

          <label className="case">
            <input type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} disabled={etat !== "saisie"} />
            <span>I am a director of {p.societe.nom.replace(/\.+$/, "")}. I authorise Shlomo to approach buyers on its behalf, without naming it, and I accept the <button type="button" className="lien" onClick={() => setClauses((c) => !c)}>mandate</button>.</span>
          </label>
          {clauses && (
            <ol className="clauses-x">
              {ARTICLES.map(([t, x]) => <li key={t}><b>{t}.</b> {x}</li>)}
              <li className="gris-x">Trial version, with no legal effect. We check that you are a director within 24 hours; no message goes to a buyer before that.</li>
            </ol>
          )}

          {erreur && <p className="message alerte" role="alert">{erreur}</p>}

          <button type="button" className="bouton large" disabled={!pret} onClick={signer}>
            {etat === "envoi" ? "Signing…" : etat === "signe" ? "Mandate signed" : "Sign & unlock my buyers"}
          </button>
          {CLE && <p className="gris-x centre">Secured by Stripe</p>}
          {p.rapport && etat === "saisie" && <button type="button" className="lien centre-x" onClick={p.rapport}>Not ready yet? Download your report (PDF)</button>}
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
