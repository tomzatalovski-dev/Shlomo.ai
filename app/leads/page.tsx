import type { Metadata } from "next";
import { lireCentre } from "@/lib/base";
import { affaires, colonneRepreneur, direClassement, ETAPES_AFFAIRE, leadReel, nomCourt, type Affaire } from "@/lib/centre";
import { envoiReel } from "@/lib/envoi";
import { nomLisible as lisible } from "@/lib/lieu";
import { AjouterVendeur, EtapeVendeur, Ranger } from "./Gestes";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Centre de commande — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

const nomLisible = (nom: string) => nomCourt(nom, lisible);
const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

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
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; tout?: string }> }) {
  const { c: code = "", tout } = await searchParams;
  const avecEssais = tout === "1";
  const lien = (p: { tout?: boolean }) => `/leads?c=${code}${p.tout ? "&tout=1" : ""}`;
  const centre = await lireCentre(code).catch(() => null);
  const cadre = (contenu: React.ReactNode, nav?: React.ReactNode) => (
    <div className="cc3">
      <header className="cc3-haut"><a className="cc3-logo" href="/"><Logo /></a>{nav}</header>
      <main className="cc3-corps">{contenu}</main>
    </div>
  );
  if (!centre) return cadre(<><h1>Accès refusé.</h1><p className="cc3-ligne">Cette page demande le code de pilotage.</p></>);

  const branche = Boolean(process.env.RECEPTION_DOMAINE && process.env.RESEND_WEBHOOK_SECRET);
  const envoiOuvert = envoiReel();
  const vue3 = affaires(centre, { avecEssais, envoiOuvert, nom: nomLisible });
  const choix = [...centre.repreneurs].sort((x, y) => Number(leadReel(y)) - Number(leadReel(x))).filter((l) => colonneRepreneur(l) !== "termine").map((l) => ({ valeur: `${l.dossier}:${l.siren}`, nom: `${nomLisible(l.nom)} (pour ${nomLisible(l.dossier_nom)})` }));
  const s = centre.semaine;
  const gestes = [...Map.groupBy(vue3.aujourdhui, (a) => a.action ?? "").entries()];
  const nbAffaires = Object.values(vue3.colonnes).reduce((n, x) => n + x.length, 0);

  const nav = (
    <nav className="cc3-nav">
      <a href={`/memoire?c=${code}`}>Mémoire</a>
      <a href={`/poste?c=${code}`}>Poste de négociation</a>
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
        {`${nbAffaires} affaire${nbAffaires > 1 ? "s" : ""} en cours`}
        {" · "}{s.recues} réponse{s.recues > 1 ? "s" : ""} cette semaine, dont {s.positives} positive{s.positives > 1 ? "s" : ""}
        {" · "}envoi réel {envoiOuvert ? "ouvert" : "fermé"}
        {!branche && " · réponses à coller dans le poste"}
      </p>
    </div>
  );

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
