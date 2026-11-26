"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Offre } from "@/lib/base";
import { jourUK as jour, livres as euros } from "@/lib/creneaux";

const REPONSE = { acceptee: "You accepted this offer", refusee: "You declined this offer", a_ameliorer: "You asked for a better offer" } as const;

/** Les offres reçues, côte à côte. Le vendeur répond lui-même : personne n'accepte ni ne refuse un prix à sa place. */
export function Offres({ jeton, offres, fourchette }: { jeton: string; offres: { nom: string; offre: Offre }[]; fourchette: { bas: number; haut: number } | null }) {
  const routeur = useRouter();
  const [attente, setAttente] = useState(0);
  const [confirmer, setConfirmer] = useState(0);
  const [rate, setRate] = useState(false);

  async function repondre(offre: number, reponse: keyof typeof REPONSE) {
    setAttente(offre);
    setRate(false);
    const rep = await fetch("/api/suivi/offre", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, offre, reponse }) }).catch(() => null);
    setAttente(0);
    setConfirmer(0);
    if (rep?.ok) routeur.refresh();
    else setRate(true);
  }

  const enAttente = offres.filter((o) => !o.offre.reponse).length;

  return (
    <div className={enAttente ? "carte decider" : "carte"}>
      <p className="message">
        <b>{enAttente ? (enAttente > 1 ? `${enAttente} offers are waiting for your answer.` : "An offer is waiting for your answer.") : offres.length > 1 ? "Offers received." : "Offer received."}</b>
        {fourchette ? ` Your range: ${euros(fourchette.bas)} to ${euros(fourchette.haut)}.` : ""} Only you accept or decline a price.
      </p>
      <div className="offres">
        {offres.map(({ nom, offre: o }) => (
          <div key={o.id} className={o.reponse ? "offre repondue" : "offre"}>
            <small>{nom}, {jour(o.deposee_le)}</small>
            <b className="prix">{euros(o.prix)}</b>
            <dl>
              {o.financement && <div><dt>Funding</dt><dd>{o.financement}</dd></div>}
              {o.calendrier && <div><dt>Timetable</dt><dd>{o.calendrier}</dd></div>}
              {o.conditions && <div><dt>Conditions</dt><dd>{o.conditions}</dd></div>}
            </dl>
            {o.reponse ? (
              <p className={o.reponse === "acceptee" ? "etat fort" : "etat"}>{REPONSE[o.reponse]}</p>
            ) : confirmer === o.id ? (
              <span className="decision">
                <small>Accepting commits you to the next steps with this buyer. The Shlomo team then arranges heads of terms with your solicitor.</small>
                <button type="button" className="lien" disabled={attente !== 0} onClick={() => repondre(o.id, "acceptee")}>{attente === o.id ? "Saving…" : "I confirm"}</button>
                <button type="button" className="lien discret" disabled={attente !== 0} onClick={() => setConfirmer(0)}>Cancel</button>
              </span>
            ) : (
              <span className="decision">
                <button type="button" className="lien" disabled={attente !== 0} onClick={() => setConfirmer(o.id)}>Accept</button>
                <button type="button" className="lien" disabled={attente !== 0} onClick={() => repondre(o.id, "a_ameliorer")}>Ask for more</button>
                <button type="button" className="lien discret" disabled={attente !== 0} onClick={() => repondre(o.id, "refusee")}>Decline</button>
              </span>
            )}
          </div>
        ))}
      </div>
      {rate && <p className="message alerte" role="alert">Your answer could not be saved. Please try again.</p>}
    </div>
  );
}
