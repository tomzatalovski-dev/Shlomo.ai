import type { Metadata } from "next";
import { lireCentre } from "@/lib/base";
import {
  COLONNES, colonneRepreneur, colonneVendeur, direClassement, direEtape, dossiersDe, grouperParDossier, nomCourt, leadReel, priorites, prochaineAction,
  type Colonne, type Derniere, type LeadRepreneur, type LeadVendeur,
} from "@/lib/centre";
import { envoiReel } from "@/lib/envoi";
import { nomLisible as lisible } from "@/lib/lieu";
import { AjouterVendeur, ChoixDossier, EtapeVendeur, Ranger } from "./Gestes";
import "./centre.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Centre de commande — Shlomo.ai", robots: { index: false, follow: false }, referrer: "no-referrer" };

const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
const nomLisible = (nom: string) => nomCourt(nom, lisible);
const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

/** « il y a 3 j », « aujourd'hui » : l'âge de la dernière étape. */
function depuis(iso?: string | null): string {
  if (!iso) return "—";
  const j = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : j < 30 ? `il y a ${j} j` : jour(iso);
}

/** Une couleur par groupe, comme des onglets de classeur : on retrouve son dossier d'un coup d'œil. */
const TEINTES = ["#4f6bed", "#1fa67a", "#e8833a", "#9b5de5", "#d4475b", "#1b9fc6", "#b8932c"];

function Pastille({ col, texte }: { col: Colonne; texte?: string }) {
  return <span className={`cc-pastille cc-${col}`}>{texte ?? COLONNES.find((c) => c.cle === col)?.titre}</span>;
}

function Reponse({ d }: { d: Derniere }) {
  if (!d) return <span className="cc-vide">—</span>;
  return (
    <span className="cc-reponse">
      <b>{direClassement(d.classement)}</b> · {jour(d.le)}
      {d.resume && <em>« {d.resume} »</em>}
    </span>
  );
}

function LigneRepreneur({ l, code, envoiOuvert }: { l: LeadRepreneur; code: string; envoiOuvert: boolean }) {
  const col = colonneRepreneur(l);
  const geste = prochaineAction(l, envoiOuvert);
  // Une action bloquée (adresse, envoi fermé) s'affiche en gris : ce n'est pas à faire maintenant.
  const urgent = geste !== null && !geste.startsWith("Prêt") && !geste.startsWith("Trouver");
  return (
    <a className="cc-ligne" href={`/poste?c=${code}&d=${l.dossier}`}>
      <span className="cc-nom" data-titre="Repreneur">{nomLisible(l.nom)}</span>
      <span data-titre="Étape"><Pastille col={col} texte={direEtape(l)} /></span>
      <span data-titre="À faire" className={urgent ? "cc-geste" : "cc-attente"}>{geste ?? "—"}</span>
      <span data-titre="Dernière réponse"><Reponse d={l.derniere} /></span>
      <span data-titre="Depuis" className="cc-date">{depuis(l.statut_le)}</span>
    </a>
  );
}

function LigneVendeur({ v, code }: { v: LeadVendeur; code: string }) {
  return (
    <div className="cc-ligne">
      <span className="cc-nom" data-titre="Vendeur">
        {nomLisible(v.nom)}
        <small>{v.numero} · <a href={`/explore?q=${v.numero}`} target="_blank" rel="noreferrer">son rapport</a></small>
      </span>
      <span data-titre="Étape" className={`cc-choix cc-${colonneVendeur(v.statut)}`}><EtapeVendeur code={code} numero={v.numero} statut={v.statut} /></span>
      <span data-titre="À faire" className={v.statut === "a_repondu" ? "cc-geste" : "cc-attente"}>{v.statut === "a_repondu" ? "Lire sa réponse" : "—"}</span>
      <span data-titre="Dernière réponse"><Reponse d={v.derniere} /></span>
      <span data-titre="Depuis" className="cc-date">{depuis(v.statut_le)}</span>
    </div>
  );
}

function Entete({ qui }: { qui: string }) {
  return (
    <div className="cc-ligne cc-entete" aria-hidden>
      <span>{qui}</span><span>Étape</span><span>À faire</span><span>Dernière réponse</span><span>Depuis</span>
    </div>
  );
}

/** Centre de commande des fondateurs : tous les leads sur un écran. L'adresse contient le code de pilotage : ne la partagez pas. */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; v?: string; d?: string; e?: string; tout?: string }> }) {
  const { c: code = "", v, d: dossier, e: etape, tout } = await searchParams;
  const vendeurs = v === "1";
  const avecEssais = tout === "1";
  const lien = (p: { v?: boolean; d?: string; e?: string; tout?: boolean }) =>
    `/leads?c=${code}${p.v ? "&v=1" : ""}${p.d ? `&d=${p.d}` : ""}${p.e ? `&e=${p.e}` : ""}${p.tout ? "&tout=1" : ""}`;

  const centre = await lireCentre(code).catch(() => null);
  if (!centre)
    return (
      <div className="cc">
        <header className="cc-haut"><a className="logo" href="/">Shlomo.ai</a></header>
        <main className="cc-corps"><h1>Accès refusé.</h1><p className="cc-sous">Cette page demande le code de pilotage.</p></main>
      </div>
    );

  const branche = Boolean(process.env.RECEPTION_DOMAINE && process.env.RESEND_WEBHOOK_SECRET);
  const envoiOuvert = envoiReel();
  // Par défaut : les vrais dossiers britanniques. Les essais et les anciens dossiers français se montrent sur demande.
  const visibles = avecEssais ? centre.repreneurs : centre.repreneurs.filter(leadReel);
  const caches = centre.repreneurs.length - visibles.length;
  const dossiers = dossiersDe(visibles);
  const choisi = dossiers.find((x) => x.id === dossier);
  const duDossier = choisi ? visibles.filter((l) => l.dossier === choisi.id) : visibles;
  const colonne = COLONNES.find((c) => c.cle === etape)?.cle;

  // Les compteurs du haut suivent l'onglet ouvert, et servent de filtre.
  const compter = (col: Colonne) =>
    vendeurs ? centre.vendeurs.filter((x) => colonneVendeur(x.statut) === col).length : duDossier.filter((l) => colonneRepreneur(l) === col).length;
  const liste = colonne ? duDossier.filter((l) => colonneRepreneur(l) === colonne) : duDossier;
  const listeVendeurs = colonne ? centre.vendeurs.filter((x) => colonneVendeur(x.statut) === colonne) : centre.vendeurs;
  const groupes = grouperParDossier(liste);
  const aFaireMaintenant = priorites(visibles, centre.vendeurs, centre.orphelines.length);
  const choix = centre.repreneurs
    .filter((l) => colonneRepreneur(l) !== "termine")
    .map((l) => ({ valeur: `${l.dossier}:${l.siren}`, nom: `${nomLisible(l.nom)} (pour ${nomLisible(l.dossier_nom)})` }));
  const s = centre.semaine;
  // Ce qui retient les repreneurs prêts, dit une fois ici plutôt que sur chaque ligne.
  const prets = visibles.filter((l) => colonneRepreneur(l) === "a_contacter");
  const sansAdresse = prets.filter((l) => l.a_courriel === false).length;
  const bloques = [
    sansAdresse ? ` ${pluriel(sansAdresse, "repreneur prêt attend", "repreneurs prêts attendent")} l'adresse de leur décideur.` : "",
    !envoiOuvert && prets.length > sansAdresse ? ` ${pluriel(prets.length - sansAdresse, "message prêt partira", "messages prêts partiront")} à l'ouverture de l'envoi réel.` : "",
  ].join("");

  return (
    <div className="cc">
      <header className="cc-haut">
        <a className="logo" href="/">Shlomo.ai</a>
        <nav className="cc-onglets" aria-label="Vue">
          <a className={vendeurs ? "" : "actif"} href={lien({ tout: avecEssais })}>Repreneurs <span>{visibles.length}</span></a>
          <a className={vendeurs ? "actif" : ""} href={lien({ v: true, tout: avecEssais })}>Vendeurs <span>{centre.vendeurs.length}</span></a>
        </nav>
        <a className="cc-poste" href={`/poste?c=${code}`}>Poste de négociation →</a>
      </header>

      <main className="cc-corps">
        <div className="cc-titre">
          <h1>Centre de commande</h1>
          <div className="cc-etats">
            <span className="cc-etat"><i className={s.positives > 0 ? "vert" : ""} />Cette semaine : {pluriel(s.recues, "réponse")}, {pluriel(s.positives, "positive")}{s.positives_essai > 0 ? ` (+${s.positives_essai} en essai)` : ""}</span>
            <span className="cc-etat"><i className={branche ? "vert" : "ambre"} />Lecture des réponses : {branche ? "automatique" : "à la main"}</span>
            <span className="cc-etat"><i className={envoiOuvert ? "vert" : "gris"} />Envoi réel : {envoiOuvert ? "ouvert" : "fermé"}</span>
          </div>
        </div>

        <div className="cc-compteurs">
          {COLONNES.map((c) => (
            <a key={c.cle} className={`cc-compteur cc-${c.cle}${colonne === c.cle ? " actif" : ""}${compter(c.cle) === 0 ? " zero" : ""}`} href={lien({ v: vendeurs, d: choisi?.id, e: colonne === c.cle ? undefined : c.cle, tout: avecEssais })}>
              <b>{compter(c.cle)}</b>
              <span>{c.titre}</span>
              <small>{c.aide}</small>
            </a>
          ))}
        </div>

        <section className={aFaireMaintenant.length ? "cc-afaire urgent" : "cc-afaire"}>
          {aFaireMaintenant.length ? (
            <>
              <h2>À faire maintenant</h2>
              <ul>{aFaireMaintenant.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          ) : (
            <p><b>Rien d'urgent.</b> Aucune réponse à lire, aucune relance due.{bloques}</p>
          )}
        </section>

        {centre.orphelines.length > 0 && (
          <section className="cc-orphelines">
            <h2>{pluriel(centre.orphelines.length, "réponse à ranger", "réponses à ranger")} <small>L'expéditeur n'a pas été reconnu : dites de qui il s'agit.</small></h2>
            {centre.orphelines.map((o) => (
              <div key={o.id} className="cc-orpheline">
                <span><b>{o.de}</b><small>{jour(o.le)} · {direClassement(o.classement)}{o.resume ? ` : « ${o.resume} »` : o.sujet ? ` · ${o.sujet}` : ""}</small></span>
                <Ranger code={code} reponse={o.id} choix={choix} />
              </div>
            ))}
          </section>
        )}

        {vendeurs ? (
          <>
            <AjouterVendeur code={code} />
            {centre.vendeurs.length === 0 ? (
              <p className="cc-rien">Aucun vendeur suivi. Collez un numéro de société ci-dessus pour en suivre un.</p>
            ) : (
              <section className="cc-groupe" style={{ "--teinte": TEINTES[0] } as React.CSSProperties}>
                <header><h2>Vendeurs suivis</h2><small>{pluriel(listeVendeurs.length, "vendeur")}</small></header>
                <div className="cc-table">
                  <Entete qui="Vendeur" />
                  {listeVendeurs.map((x) => <LigneVendeur key={x.numero} v={x} code={code} />)}
                  {listeVendeurs.length === 0 && <p className="cc-rien">Personne à cette étape.</p>}
                </div>
              </section>
            )}
          </>
        ) : (
          <>
            {dossiers.length > 6 && (
              <ChoixDossier
                choisi={choisi?.id ?? ""}
                tous={lien({ e: colonne, tout: avecEssais })}
                options={dossiers.map((x) => ({ lien: lien({ d: x.id, e: colonne, tout: avecEssais }), id: x.id, nom: `${nomLisible(x.nom)} (${x.n})` }))}
              />
            )}
            {dossiers.length > 1 && dossiers.length <= 6 && (
              <nav className="cc-filtres" aria-label="Dossier">
                <a className={choisi ? "" : "actif"} href={lien({ e: colonne, tout: avecEssais })}>Tous les dossiers</a>
                {dossiers.map((x) => (
                  <a key={x.id} className={choisi?.id === x.id ? "actif" : ""} href={lien({ d: x.id, e: colonne, tout: avecEssais })}>{nomLisible(x.nom)} <span>{x.n}</span></a>
                ))}
              </nav>
            )}
            {visibles.length === 0 && <p className="cc-rien">Aucun dossier britannique en cours. Les repreneurs apparaîtront ici dès qu'un vendeur aura signé son mandat.</p>}
            {visibles.length > 0 && groupes.length === 0 && <p className="cc-rien">Personne à cette étape. <a href={lien({ d: choisi?.id, tout: avecEssais })}>Tout afficher</a></p>}
            {groupes.map((g, i) => (
              <details key={g.dossier} className="cc-groupe" open={groupes.length <= 4 || i < 3} style={{ "--teinte": TEINTES[i % TEINTES.length] } as React.CSSProperties}>
                <summary>
                  <h2>{nomLisible(g.nom)}</h2>
                  <small>{pluriel(g.leads.length, "repreneur")}{g.essai ? " · essai" : ""}</small>
                  <a href={`/poste?c=${code}&d=${g.dossier}`}>Ouvrir le dossier →</a>
                </summary>
                <div className="cc-table">
                  <Entete qui="Repreneur" />
                  {g.leads.map((l) => <LigneRepreneur key={l.siren} l={l} code={code} envoiOuvert={envoiOuvert} />)}
                </div>
              </details>
            ))}
          </>
        )}

        {!vendeurs && (avecEssais || caches > 0) && (
          <p className="cc-pied">
            {avecEssais
              ? <a href={lien({ d: choisi?.id, e: colonne })}>Masquer les essais et les anciens dossiers français</a>
              : <a href={lien({ e: colonne, tout: true })}>Voir aussi les {caches} repreneurs d'essai ou de dossiers français</a>}
          </p>
        )}
      </main>
    </div>
  );
}
