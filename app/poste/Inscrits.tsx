"use client";

import { useState } from "react";
import { BUDGETS, FINANCEMENTS, GENRES_POSTE, SECTEURS, TOUTE_REGION, TOUT_SECTEUR, type InscritLu } from "@/lib/inscrits";
import { REGIONS_UK } from "@/lib/uk/lieux";

const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
const secteurs = (x: InscritLu) => (x.secteurs.includes(TOUT_SECTEUR) ? "tous secteurs" : x.secteurs.map((s) => SECTEURS[s]?.libelle ?? s).join(", "));
const regions = (x: InscritLu) => (x.regions.includes(TOUTE_REGION) ? "tout le Royaume-Uni" : x.regions.map((r) => REGIONS_UK[r] ?? r).join(", "));

/** Une ligne par repreneur inscrit depuis /buy, avec l'effacement à la demande (STOP). Rien n'est envoyé d'ici. */
export default function Inscrits({ code, inscrits, titre, raisons }: { code: string; inscrits: InscritLu[]; titre: string; raisons?: Record<number, string[]> }) {
  const [retires, setRetires] = useState<number[]>([]);
  const visibles = inscrits.filter((x) => !retires.includes(x.id));
  if (visibles.length === 0) return null;
  return (
    <div className="carte">
      <p className="source">{titre}</p>
      <div>
        {visibles.map((x) => (
          <div key={x.id} className="ligne">
            <span className="quoi">
              <b style={{ fontWeight: 500 }}>{x.nom}{x.societe ? ` (${x.societe})` : ""} : {GENRES_POSTE[x.genre] ?? x.genre}</b>
              <small>{(raisons?.[x.id] ?? [secteurs(x), regions(x), x.budget ? BUDGETS[x.budget]?.libelle : null]).filter(Boolean).join(" · ")}</small>
              <small>{[x.courriel, x.telephone, x.financement?.length ? `financement déclaré : ${x.financement.map((v) => FINANCEMENTS[v]?.poste ?? v).join(", ")}` : null, x.experience, `inscrit le ${jour(x.cree_le)}, consentement daté`].filter(Boolean).join(" · ")}</small>
            </span>
            <button className="lien" type="button" onClick={async () => {
              if (!window.confirm(`Effacer l'inscription de ${x.nom} ? (demande de retrait ou STOP)`)) return;
              const rep = await fetch("/api/acheteurs/retirer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, id: x.id }) }).catch(() => null);
              if (rep?.ok) setRetires([...retires, x.id]);
            }}>Effacer</button>
          </div>
        ))}
      </div>
    </div>
  );
}
