"use client";

import { useEffect, useState } from "react";
import { Compteur } from "@/app/composants/scene";

/**
 * Le bandeau du moteur, le même que pendant l'analyse : il dit que Shlomo travaille, depuis quand il a agi pour la dernière fois,
 * quand il repasse (le tour du matin, chaque jour à 7 h UTC, voir vercel.json) et ce qu'il a produit. Chaque nombre se recompte plus bas.
 */
export function Bandeau({ etat, titre, derniere, compteurs }: { etat: "actif" | "attend" | "arrete"; titre: string; derniere?: string; compteurs: { n: number; quoi: string }[] }) {
  const [maintenant, setMaintenant] = useState<number | null>(null);
  useEffect(() => {
    setMaintenant(Date.now());
    const t = setInterval(() => setMaintenant(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);

  const depuis = (() => {
    if (!derniere || maintenant === null) return null;
    const min = Math.max(0, Math.round((maintenant - new Date(derniere).getTime()) / 60_000));
    if (min < 2) return "just now";
    if (min < 60) return `${min} min ago`;
    const h = Math.round(min / 60);
    if (h < 24) return `${h} h ago`;
    const j = Math.round(h / 24);
    return `${j} day${j > 1 ? "s" : ""} ago`;
  })();

  const tour = (() => {
    if (maintenant === null) return null;
    const d = new Date(maintenant);
    const prochain = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 7));
    if (prochain.getTime() <= maintenant) prochain.setUTCDate(prochain.getUTCDate() + 1);
    const heure = prochain.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
    const memeJour = prochain.toLocaleDateString("en-GB", { timeZone: "Europe/London" }) === d.toLocaleDateString("en-GB", { timeZone: "Europe/London" });
    return `${memeJour ? "today" : "tomorrow"} at ${heure}`;
  })();

  return (
    <div className={`direct-x bandeau-suivi${etat === "arrete" ? " arrete" : etat === "attend" ? " attend" : ""}`} role="status">
      <div className="bandeau-gauche">
        <div className="direct-x-tete">
          <span className="direct-x-point" aria-hidden="true" />
          <b>{titre}</b>
        </div>
        {(depuis || (etat === "actif" && tour)) && (
          <p className="bandeau-temps">
            {depuis && <>Last action {depuis}</>}
            {depuis && etat === "actif" && tour && " · "}
            {etat === "actif" && tour && <>Next check of every buyer {tour}</>}
          </p>
        )}
      </div>
      {compteurs.length > 0 && (
        <dl className="compteurs-x">
          {compteurs.map((c) => (
            <div key={c.quoi} className={c.n ? "plein" : ""}><dt>{c.quoi}</dt><dd><Compteur valeur={c.n} /></dd></div>
          ))}
        </dl>
      )}
    </div>
  );
}
