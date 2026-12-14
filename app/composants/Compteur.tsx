"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Pages internes : quand on les ouvre, l'appareil est marqué « équipe » et ses visites ne sont plus comptées. */
const INTERNES = /^\/(pilotage|leads|poste|memoire|banc|atelier|vendeurs|lettre|lettre-vendeur|crm)(\/|$)/;
const CLE = "shlomo-equipe";

/** Signale chaque page affichée, sans cookie. Les visites de l'équipe ne partent pas. */
export function Compteur() {
  const chemin = usePathname();
  useEffect(() => {
    try {
      if (INTERNES.test(chemin)) {
        if (new URLSearchParams(location.search).get("c")) localStorage.setItem(CLE, "1");
        return;
      }
      if (localStorage.getItem(CLE) === "1" || new URLSearchParams(location.search).has("equipe")) {
        localStorage.setItem(CLE, "1");
        return;
      }
    } catch {}
    const corps = JSON.stringify({ u: location.pathname + location.search, r: document.referrer });
    if (!navigator.sendBeacon?.("/api/visite", new Blob([corps], { type: "application/json" }))) {
      fetch("/api/visite", { method: "POST", body: corps, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }, [chemin]);
  return null;
}
