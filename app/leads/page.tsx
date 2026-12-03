import type { Metadata } from "next";
import { lireCentre } from "@/lib/base";
import { COLONNES, aFaire, colonneRepreneur, colonneVendeur, direClassement, direEtape, parColonne, trier, type Derniere, type LeadRepreneur, type LeadVendeur } from "@/lib/centre";
import { AjouterVendeur, EtapeVendeur, Ranger } from "./Gestes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Centre de commande — Shlomo.ai", robots: { index: false, follow: false }, referrer: "no-referrer" };

const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

function Reponse({ d }: { d: Derniere }) {
  if (!d) return null;
  return <small className="lead-reponse">{direClassement(d.classement)} le {jour(d.le)}{d.resume ? ` : « ${d.resume} »` : ""}</small>;
}

function CarteRepreneur({ l, code }: { l: LeadRepreneur; code: string }) {
  const geste = aFaire(l);
  // L'étape n'est redite que si elle précise la colonne (« Relancé », « Rendez-vous »…).
  const titre = COLONNES.find((c) => c.cle === colonneRepreneur(l))?.titre;
  const etape = direEtape(l);
  return (
    <a className="lead" href={`/poste?c=${code}&d=${l.dossier}`}>
      <b>{l.nom}</b>
      <small>pour {l.dossier_nom}{l.essai ? " · essai" : ""}</small>
      {etape !== titre && <small>{etape}</small>}
      <Reponse d={l.derniere} />
      {geste && <span className="lead-geste">{geste}</span>}
    </a>
  );
}

function CarteVendeur({ v, code }: { v: LeadVendeur; code: string }) {
  return (
    <div className="lead">
      <b>{v.nom}</b>
      <small>{v.numero} · <a href={`/explore?q=${v.numero}`} target="_blank" rel="noreferrer">son rapport</a></small>
      <EtapeVendeur code={code} numero={v.numero} statut={v.statut} />
      <Reponse d={v.derniere} />
      {v.statut === "a_repondu" && <span className="lead-geste">Lire sa réponse</span>}
    </div>
  );
}

function Tableau<T>({ colonnes, carte }: { colonnes: Record<string, T[]>; carte: (x: T) => React.ReactNode }) {
  return (
    <div className="tablo">
      {COLONNES.map((c) => (
        <section key={c.cle} className="tablo-col">
          <h2>{c.titre} <span>{colonnes[c.cle].length}</span></h2>
          <p className="source">{c.aide}</p>
          {colonnes[c.cle].map(carte)}
        </section>
      ))}
    </div>
  );
}

/** Centre de commande des fondateurs : tous les leads sur un écran. L'adresse contient le code de pilotage : ne la partagez pas. */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; v?: string }> }) {
  const { c: code = "", v } = await searchParams;
  const vendeurs = v === "1";
  const centre = await lireCentre(code).catch(() => null);
  const cadre = (contenu: React.ReactNode) => (
    <div className="page">
      <header className="haut"><a className="logo" href="/">Shlomo.ai</a></header>
      <div className="corps seul banc commande"><main className="resultat">{contenu}</main></div>
    </div>
  );
  if (!centre) return cadre(<><h1>Accès refusé.</h1><p className="sous">Cette page demande le code de pilotage.</p></>);

  const branche = Boolean(process.env.RECEPTION_DOMAINE && process.env.RESEND_WEBHOOK_SECRET);
  const repreneurs = parColonne(centre.repreneurs, colonneRepreneur);
  for (const k of Object.keys(repreneurs) as (keyof typeof repreneurs)[]) repreneurs[k] = trier(repreneurs[k], (l) => aFaire(l) !== null);
  const parVendeur = parColonne(centre.vendeurs, (x) => colonneVendeur(x.statut));
  for (const k of Object.keys(parVendeur) as (keyof typeof parVendeur)[]) parVendeur[k] = trier(parVendeur[k], (x) => x.statut === "a_repondu");
  const choix = centre.repreneurs.filter((l) => colonneRepreneur(l) !== "termine").map((l) => ({ valeur: `${l.dossier}:${l.siren}`, nom: `${l.nom} (pour ${l.dossier_nom})` }));

  return cadre(
    <>
      <div>
        <h1>Centre de commande.</h1>
        <p className="sous">
          Cette semaine : {centre.semaine.recues} réponse{centre.semaine.recues > 1 ? "s" : ""} reçue{centre.semaine.recues > 1 ? "s" : ""}, dont <b>{centre.semaine.positives} positive{centre.semaine.positives > 1 ? "s" : ""}</b>
          {centre.semaine.positives_essai > 0 ? ` (et ${centre.semaine.positives_essai} en essai)` : ""}.
          {branche ? " Chaque réponse est lue et rangée seule." : " La lecture automatique des réponses n'est pas encore branchée : les étapes avancent quand vous collez une réponse dans le poste."}
        </p>
        <div className="actions">
          <a className={vendeurs ? "lien" : "lien actif"} href={`/leads?c=${code}`}>Repreneurs ({centre.repreneurs.length})</a>
          <a className={vendeurs ? "lien actif" : "lien"} href={`/leads?c=${code}&v=1`}>Vendeurs ({centre.vendeurs.length})</a>
          <a className="lien discret" href={`/poste?c=${code}`}>Poste de négociation</a>
        </div>
      </div>

      {centre.orphelines.length > 0 && (
        <div className="carte decider">
          <p className="message"><b>{centre.orphelines.length} réponse{centre.orphelines.length > 1 ? "s" : ""} à ranger.</b> L'expéditeur n'a pas été reconnu : dites de qui il s'agit.</p>
          {centre.orphelines.map((o) => (
            <div key={o.id} className="orpheline">
              <span><b>{o.de}</b><small>{jour(o.le)} · {direClassement(o.classement)}{o.resume ? ` : « ${o.resume} »` : o.sujet ? ` · ${o.sujet}` : ""}</small></span>
              <span><Ranger code={code} reponse={o.id} choix={choix} /></span>
            </div>
          ))}
        </div>
      )}

      {vendeurs ? (
        <>
          <AjouterVendeur code={code} />
          <Tableau colonnes={parVendeur} carte={(x: LeadVendeur) => <CarteVendeur key={x.numero} v={x} code={code} />} />
        </>
      ) : (
        <Tableau colonnes={repreneurs} carte={(x: LeadRepreneur) => <CarteRepreneur key={`${x.dossier}-${x.siren}`} l={x} code={code} />} />
      )}
      {!vendeurs && <p className="source">Cliquez sur un repreneur pour ouvrir sa conversation.</p>}
    </>,
  );
}
