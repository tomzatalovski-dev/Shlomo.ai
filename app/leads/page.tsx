import type { Metadata } from "next";
import { lireCentre } from "@/lib/base";
import { COLONNES, aFaire, colonneRepreneur, colonneVendeur, direClassement, direEtape, affaires, ETAPES_AFFAIRE, dossiersDe, grouperParDossier, leadReel, nomCourt, parColonne, prochaineAction, trier, type Affaire, type Colonne, type Derniere, type Groupe, type LeadRepreneur, type LeadVendeur } from "@/lib/centre";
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

/** Une affaire : un vendeur, et où elle en est. Le nom d'abord, puis les faits, puis le geste. */
function CarteAffaire({ a, code }: { a: Affaire; code: string }) {
  const lien = a.dossier ? (a.etape === "interesse" ? `/poste/preuves?c=${code}&d=${a.dossier}` : `/poste?c=${code}&d=${a.dossier}`) : `/explore?q=${a.numero}`;
  return (
    <div className={a.bloque ? "cc3-carte" : "cc3-carte vive"}>
      <a className="cc3-titre" href={lien} target={a.dossier ? undefined : "_blank"} rel="noreferrer">{nomLisible(a.nom)}</a>
      <p className="cc3-faits">{a.faits}{a.essai ? " · essai" : ""}</p>
      {a.reponse && <p className="cc3-citation">{direClassement(a.reponse.classement)} le {jour(a.reponse.le)}{a.reponse.resume ? ` : « ${a.reponse.resume} »` : ""}</p>}
      <div className="cc3-bas">
        {a.action && <p className={a.bloque ? "cc3-action bloque" : "cc3-action"}>{a.bloque ? a.action : `→ ${a.action}`}</p>}
        {/* L'étape d'un vendeur se change à la main (lettre partie, réponse reçue au courrier). */}
        {a.numero && a.statutVendeur && <div className="cc3-etape" title="Changer l'étape"><EtapeVendeur code={code} numero={a.numero} statut={a.statutVendeur} /></div>}
      </div>
    </div>
  );
}

/** Centre de commande des fondateurs : tous les leads sur un écran. L'adresse contient le code de pilotage : ne la partagez pas. */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; v?: string; d?: string; tout?: string; vue?: string }> }) {
  const { c: code = "", v, d: dossier, tout, vue } = await searchParams;
  const colonnesB = vue === "colonnes";
  const vendeurs = v === "1";
  const avecEssais = tout === "1";
  const lien = (p: { v?: boolean; d?: string; tout?: boolean }) =>
    `/leads?c=${code}${colonnesB ? "&vue=colonnes" : ""}${p.v ? "&v=1" : ""}${p.d ? `&d=${p.d}` : ""}${p.tout ? "&tout=1" : ""}`;
  const centre = await lireCentre(code).catch(() => null);
  const cadre = (contenu: React.ReactNode, nav?: React.ReactNode) => (
    <div className="cc3">
      <header className="cc3-haut"><a className="cc3-logo" href="/">Shlomo.ai</a>{nav}</header>
      <main className="cc3-corps">{contenu}</main>
    </div>
  );
  if (!centre) return cadre(<><h1>Accès refusé.</h1><p className="cc3-ligne">Cette page demande le code de pilotage.</p></>);

  const branche = Boolean(process.env.RECEPTION_DOMAINE && process.env.RESEND_WEBHOOK_SECRET);
  const envoiOuvert = envoiReel();
  const vue3 = affaires(centre, { avecEssais, envoiOuvert, nom: nomLisible });
  const visibles = avecEssais ? centre.repreneurs : centre.repreneurs.filter(leadReel);
  const caches = centre.repreneurs.length - visibles.length;
  const choix = [...centre.repreneurs].sort((x, y) => Number(leadReel(y)) - Number(leadReel(x))).filter((l) => colonneRepreneur(l) !== "termine").map((l) => ({ valeur: `${l.dossier}:${l.siren}`, nom: `${nomLisible(l.nom)} (pour ${nomLisible(l.dossier_nom)})` }));
  const s = centre.semaine;
  const gestes = [...Map.groupBy(vue3.aujourdhui, (a) => a.action ?? "").entries()];
  const nbAffaires = Object.values(vue3.colonnes).reduce((n, x) => n + x.length, 0);

  const nav = (
    <nav className="cc3-nav">
      <a href={`/poste?c=${code}`}>Poste de négociation</a>
      <a href={colonnesB ? `/leads?c=${code}` : `/leads?c=${code}&vue=colonnes`}>{colonnesB ? "Vue par affaire" : "Vue par repreneur"}</a>
    </nav>
  );

  // Ce qu'on cherche en ouvrant la page : quoi faire aujourd'hui. En premier, en phrases courtes, chaque ligne cliquable.
  const aujourdhui = (
    <section className="cc3-jour">
      <h2>Aujourd'hui</h2>
      {centre.orphelines.length > 0 && (
        <div className="cc3-orphelines">
          <p><b>{centre.orphelines.length} réponse{centre.orphelines.length > 1 ? "s" : ""} d'un expéditeur inconnu</b> : dites de qui il s'agit.</p>
          {centre.orphelines.map((o) => (
            <div key={o.id} className="cc3-orpheline">
              <span><b>{o.de}</b> · {jour(o.le)} · {direClassement(o.classement)}{o.resume ? ` : « ${o.resume} »` : ""}</span>
              <Ranger code={code} reponse={o.id} choix={choix} />
            </div>
          ))}
        </div>
      )}
      {gestes.length > 0 ? (
        <ol>
          {gestes.slice(0, 6).map(([action, liste]) => {
            const ou = (a: Affaire) => (a.dossier ? `/poste?c=${code}&d=${a.dossier}` : `/explore?q=${a.numero}`);
            // Un même geste pour plusieurs affaires tient sur une ligne : on nomme les affaires.
            return liste.length === 1 ? (
              <li key={action}><a href={ou(liste[0])}><span>{action}</span><small>{nomLisible(liste[0].nom)}{liste[0].essai ? " · essai" : ""}</small></a></li>
            ) : (
              <li key={action} className="groupe">
                <div><span>{action}</span><small>{liste.length} affaires : {liste.map((a, i) => <span key={a.cle}>{i ? ", " : ""}<a href={ou(a)}>{nomLisible(a.nom)}</a></span>)}</small></div>
              </li>
            );
          })}
        </ol>
      ) : centre.orphelines.length === 0 && <p className="cc3-ligne">Rien à faire de votre côté. Les cartes en gris attendent quelque chose qui ne dépend pas de vous.</p>}
      {gestes.length > 6 && <p className="cc3-ligne">Et {gestes.length - 6} autres gestes, dans les colonnes ci-dessous.</p>}
    </section>
  );

  const entete = (
    <div className="cc3-entete">
      <h1>Centre de commande</h1>
      <p className="cc3-ligne">
        {colonnesB ? `${visibles.length} repreneurs, ${centre.vendeurs.length} vendeurs suivis` : `${nbAffaires} affaire${nbAffaires > 1 ? "s" : ""} en cours`}
        {" · "}{s.recues} réponse{s.recues > 1 ? "s" : ""} cette semaine, dont {s.positives} positive{s.positives > 1 ? "s" : ""}
        {" · "}envoi réel {envoiOuvert ? "ouvert" : "fermé"}
        {!branche && " · réponses à coller dans le poste"}
      </p>
    </div>
  );

  if (!colonnesB) {
    return cadre(
      <>
        {entete}
        {aujourdhui}
        <div className="cc3-tableau">
          {ETAPES_AFFAIRE.map((e) => (
            <section key={e.cle} className={vue3.colonnes[e.cle].length ? "cc3-col" : "cc3-col cc3-vide"}>
              <h2>{e.titre} <span>{vue3.colonnes[e.cle].length}</span></h2>
              <p className="cc3-aide">{e.aide}</p>
              {vue3.colonnes[e.cle].slice(0, 10).map((a) => <CarteAffaire key={a.cle} a={a} code={code} />)}
              {vue3.colonnes[e.cle].length > 10 && (
                <details className="cc3-plus"><summary>Voir les {vue3.colonnes[e.cle].length - 10} autres</summary>
                  {vue3.colonnes[e.cle].slice(10).map((a) => <CarteAffaire key={a.cle} a={a} code={code} />)}
                </details>
              )}
            </section>
          ))}
        </div>
        <div className="cc3-pied">
          <AjouterVendeur code={code} />
          <p className="cc3-ligne">
            {vue3.ecartees > 0 && `${vue3.ecartees} affaire${vue3.ecartees > 1 ? "s" : ""} écartée${vue3.ecartees > 1 ? "s" : ""} (pas vendeur, ou aucun repreneur restant). `}
            {avecEssais
              ? <a href={lien({})}>Masquer les essais</a>
              : vue3.essaisCaches > 0 && <a href={lien({ tout: true })}>Voir aussi les dossiers d'essai</a>}
          </p>
        </div>
      </>,
      nav,
    );
  }

  // Vue B : les colonnes par repreneur, comme avant, avec la même tête de page.
  const dossiers = dossiersDe(visibles);
  const choisi = dossiers.find((x) => x.id === dossier);
  const repreneurs = parColonne(choisi ? visibles.filter((l) => l.dossier === choisi.id) : visibles, colonneRepreneur);
  for (const k of Object.keys(repreneurs) as (keyof typeof repreneurs)[]) repreneurs[k] = trier(repreneurs[k], (l) => aFaire(l) !== null);
  const parVendeur = parColonne(centre.vendeurs, (x) => colonneVendeur(x.statut));
  for (const k of Object.keys(parVendeur) as (keyof typeof parVendeur)[]) parVendeur[k] = trier(parVendeur[k], (x) => x.statut === "a_repondu");
  const groupes = grouperParDossier(repreneurs.a_contacter).map((g) => <CarteGroupe key={g.dossier} g={g} code={code} envoiOuvert={envoiOuvert} />);

  return cadre(
    <>
      {entete}
      {aujourdhui}
      <div className="cc3-onglets">
        <a className={vendeurs ? "" : "actif"} href={lien({ tout: avecEssais })}>Repreneurs <span>{visibles.length}</span></a>
        <a className={vendeurs ? "actif" : ""} href={lien({ v: true, tout: avecEssais })}>Vendeurs <span>{centre.vendeurs.length}</span></a>
        {!vendeurs && dossiers.length > 1 && dossiers.length <= 8 && (
          <span className="cc3-filtres">
            <a className={choisi ? "" : "actif"} href={lien({ tout: avecEssais })}>Tous</a>
            {dossiers.map((x) => <a key={x.id} className={choisi?.id === x.id ? "actif" : ""} href={lien({ d: x.id, tout: avecEssais })}>{nomLisible(x.nom)}</a>)}
          </span>
        )}
      </div>
      <div className="commande-b">
        {vendeurs ? (
          <Tableau colonnes={parVendeur} carte={(x: LeadVendeur) => <CarteVendeur key={x.numero} v={x} code={code} />} />
        ) : (
          <Tableau colonnes={repreneurs} remplace={{ a_contacter: groupes }} carte={(x: LeadRepreneur) => <CarteRepreneur key={`${x.dossier}-${x.siren}`} l={x} code={code} envoiOuvert={envoiOuvert} />} />
        )}
      </div>
      <div className="cc3-pied">
        {vendeurs && <AjouterVendeur code={code} />}
        {!vendeurs && (
          <p className="cc3-ligne">
            {avecEssais ? <a href={lien({})}>Masquer les essais</a> : caches > 0 && <a href={lien({ tout: true })}>Voir aussi les {caches} repreneurs d'essai</a>}
          </p>
        )}
      </div>
    </>,
    nav,
  );
}
