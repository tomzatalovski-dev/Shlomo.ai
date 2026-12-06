import type { Metadata } from "next";
import { lireCentre } from "@/lib/base";
import { COLONNES, aFaire, colonneRepreneur, colonneVendeur, direClassement, direEtape, dossiersDe, grouperParDossier, leadReel, nomCourt, parColonne, prochaineAction, trier, type Colonne, type Derniere, type Groupe, type LeadRepreneur, type LeadVendeur } from "@/lib/centre";
import { envoiReel } from "@/lib/envoi";
import { nomLisible as lisible } from "@/lib/lieu";
import { AjouterVendeur, EtapeVendeur, Ranger } from "./Gestes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Centre de commande — Shlomo.ai", robots: { index: false, follow: false }, referrer: "no-referrer" };

const nomLisible = (nom: string) => nomCourt(nom, lisible);
const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

function Reponse({ d }: { d: Derniere }) {
  if (!d) return null;
  return <small className="lead-reponse">{direClassement(d.classement)} le {jour(d.le)}{d.resume ? ` : « ${d.resume} »` : ""}</small>;
}

function CarteRepreneur({ l, code, envoiOuvert }: { l: LeadRepreneur; code: string; envoiOuvert: boolean }) {
  const geste = prochaineAction(l, envoiOuvert);
  // L'étape n'est redite que si elle précise la colonne (« Relancé », « Rendez-vous »…).
  const titre = COLONNES.find((c) => c.cle === colonneRepreneur(l))?.titre;
  const etape = direEtape(l);
  return (
    <a className="lead" href={`/poste?c=${code}&d=${l.dossier}`}>
      <b>{nomLisible(l.nom)}</b>
      <small>pour {nomLisible(l.dossier_nom)}{l.essai ? " · essai" : ""}</small>
      {etape !== titre && <small>{etape}</small>}
      <Reponse d={l.derniere} />
      {geste && <span className="lead-geste">{geste}</span>}
    </a>
  );
}

/** « À contacter » se lit par dossier : une carte par vendeur avec ses repreneurs prêts, plutôt qu'un mur de cartes. */
function CarteGroupe({ g, code, envoiOuvert }: { g: Groupe; code: string; envoiOuvert: boolean }) {
  const n = g.leads.length;
  const montres = g.leads.slice(0, 3).map((l) => nomLisible(l.nom));
  const gestes = new Set(g.leads.map((l) => prochaineAction(l, envoiOuvert)));
  const geste = gestes.size === 1 ? [...gestes][0] : n > 1 ? "Envoyer les premiers messages" : "Envoyer le premier message";
  return (
    <a className="lead" href={`/poste?c=${code}&d=${g.dossier}`}>
      <b>{nomLisible(g.nom)}</b>
      <small>{n} repreneur{n > 1 ? "s" : ""} prêt{n > 1 ? "s" : ""}{g.essai ? " · essai" : ""}</small>
      <small>{montres.join(", ")}{n > 3 ? ` et ${n - 3} autre${n > 4 ? "s" : ""}` : ""}</small>
      {geste && <span className="lead-geste">{geste}</span>}
    </a>
  );
}

function CarteVendeur({ v, code }: { v: LeadVendeur; code: string }) {
  return (
    <div className="lead">
      <b>{nomLisible(v.nom)}</b>
      <small>{v.numero} · <a href={`/explore?q=${v.numero}`} target="_blank" rel="noreferrer">son rapport</a></small>
      <EtapeVendeur code={code} numero={v.numero} statut={v.statut} />
      <Reponse d={v.derniere} />
      {/* La réponse complète est dans la boîte de l'équipe : on donne de quoi y répondre plutôt qu'un geste sans issue. */}
      {v.statut === "a_repondu" && (v.courriel
        ? <a className="lead-geste" href={`mailto:${v.courriel}`}>Lui répondre</a>
        : <span className="lead-geste">Lire sa réponse dans la boîte de l'équipe</span>)}
    </div>
  );
}

/** Une colonne longue montre ses premières cartes ; le reste se déplie. */
const MONTRES = 10;

function Tableau<T>({ colonnes, carte, remplace = {} }: { colonnes: Record<Colonne, T[]>; carte: (x: T) => React.ReactNode; remplace?: Partial<Record<Colonne, React.ReactNode[]>> }) {
  return (
    <div className="tablo">
      {COLONNES.map((c) => {
        const cartes = remplace[c.cle] ?? colonnes[c.cle].map(carte);
        return (
          <section key={c.cle} className="tablo-col">
            <h2>{c.titre} <span>{colonnes[c.cle].length}</span></h2>
            <p className="source">{c.aide}</p>
            {cartes.slice(0, MONTRES)}
            {cartes.length > MONTRES && (
              <details className="tablo-plus">
                <summary>Voir les {cartes.length - MONTRES} autres</summary>
                {cartes.slice(MONTRES)}
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** Centre de commande des fondateurs : tous les leads sur un écran. L'adresse contient le code de pilotage : ne la partagez pas. */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; v?: string; d?: string; tout?: string }> }) {
  const { c: code = "", v, d: dossier, tout } = await searchParams;
  const vendeurs = v === "1";
  const avecEssais = tout === "1";
  const lien = (p: { v?: boolean; d?: string; tout?: boolean }) => `/leads?c=${code}${p.v ? "&v=1" : ""}${p.d ? `&d=${p.d}` : ""}${p.tout ? "&tout=1" : ""}`;
  const centre = await lireCentre(code).catch(() => null);
  const cadre = (contenu: React.ReactNode) => (
    <div className="page">
      <header className="haut"><a className="logo" href="/">Shlomo.ai</a></header>
      <div className="corps seul banc commande"><main className="resultat">{contenu}</main></div>
    </div>
  );
  if (!centre) return cadre(<><h1>Accès refusé.</h1><p className="sous">Cette page demande le code de pilotage.</p></>);

  const branche = Boolean(process.env.RECEPTION_DOMAINE && process.env.RESEND_WEBHOOK_SECRET);
  const envoiOuvert = envoiReel();
  // Par défaut : les vrais dossiers britanniques. Les essais et les anciens dossiers français se montrent sur demande.
  const visibles = avecEssais ? centre.repreneurs : centre.repreneurs.filter(leadReel);
  const caches = centre.repreneurs.length - visibles.length;
  const dossiers = dossiersDe(visibles);
  const choisi = dossiers.find((x) => x.id === dossier);
  const repreneurs = parColonne(choisi ? visibles.filter((l) => l.dossier === choisi.id) : visibles, colonneRepreneur);
  for (const k of Object.keys(repreneurs) as (keyof typeof repreneurs)[]) repreneurs[k] = trier(repreneurs[k], (l) => aFaire(l) !== null);
  const parVendeur = parColonne(centre.vendeurs, (x) => colonneVendeur(x.statut));
  for (const k of Object.keys(parVendeur) as (keyof typeof parVendeur)[]) parVendeur[k] = trier(parVendeur[k], (x) => x.statut === "a_repondu");
  const groupes = grouperParDossier(repreneurs.a_contacter).map((g) => <CarteGroupe key={g.dossier} g={g} code={code} envoiOuvert={envoiOuvert} />);
  // Les vrais dossiers d'abord dans la liste « De qui ? ».
  const choix = [...centre.repreneurs].sort((x, y) => Number(leadReel(y)) - Number(leadReel(x))).filter((l) => colonneRepreneur(l) !== "termine").map((l) => ({ valeur: `${l.dossier}:${l.siren}`, nom: `${nomLisible(l.nom)} (pour ${nomLisible(l.dossier_nom)})` }));

  return cadre(
    <>
      <div>
        <h1>Centre de commande.</h1>
        <p className="sous">
          Cette semaine : {centre.semaine.recues} réponse{centre.semaine.recues > 1 ? "s" : ""} reçue{centre.semaine.recues > 1 ? "s" : ""}, dont <b>{centre.semaine.positives} positive{centre.semaine.positives > 1 ? "s" : ""}</b>
          {centre.semaine.positives_essai > 0 ? ` (et ${centre.semaine.positives_essai} en essai)` : ""}.
          {branche ? " Chaque réponse est lue et rangée seule." : " La lecture automatique des réponses n'est pas encore branchée : les étapes avancent quand vous collez une réponse dans le poste."}
          {!envoiOuvert && " L'envoi réel est fermé."}
        </p>
        <div className="actions">
          <a className={vendeurs ? "lien" : "lien actif"} href={lien({ tout: avecEssais })}>Repreneurs ({visibles.length})</a>
          <a className={vendeurs ? "lien actif" : "lien"} href={lien({ v: true, tout: avecEssais })}>Vendeurs ({centre.vendeurs.length})</a>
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
        <>
          {dossiers.length > 1 && dossiers.length <= 8 && (
            <div className="actions">
              <a className={choisi ? "lien discret" : "lien actif"} href={lien({ tout: avecEssais })}>Tous les dossiers</a>
              {dossiers.map((x) => <a key={x.id} className={choisi?.id === x.id ? "lien actif" : "lien discret"} href={lien({ d: x.id, tout: avecEssais })}>{nomLisible(x.nom)} ({x.n})</a>)}
            </div>
          )}
          <Tableau colonnes={repreneurs} remplace={{ a_contacter: groupes }} carte={(x: LeadRepreneur) => <CarteRepreneur key={`${x.dossier}-${x.siren}`} l={x} code={code} envoiOuvert={envoiOuvert} />} />
        </>
      )}
      {!vendeurs && (
        <p className="source">
          Cliquez sur une carte pour ouvrir la conversation.{" "}
          {avecEssais
            ? <a href={lien({})}>Masquer les essais et les anciens dossiers français</a>
            : caches > 0 && <a href={lien({ tout: true })}>Voir aussi les {caches} repreneurs d'essai ou de dossiers français</a>}
        </p>
      )}
    </>,
  );
}
