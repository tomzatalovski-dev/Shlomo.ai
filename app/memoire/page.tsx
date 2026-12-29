import type { Metadata } from "next";
import { lireFicheMemoire, lireIssues, lireMemoirePilotage, type FicheMemoire, type LigneMemoire, type VueMemoire } from "@/lib/base";
import { nomCourt } from "@/lib/centre";
import { nomLisible as lisible } from "@/lib/lieu";
import { apprendre, LIBELLE_MOTIF, LIBELLE_SIGNAL, POSITIFS, SEUIL_APPRENTISSAGE, type Apprentissage, type Signal } from "@/lib/memoire";
import { RAISONS_REFUS, type RaisonRefus } from "@/lib/refus";
import { NoterLecon, Oublier } from "./Gestes";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mémoire — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

const nomLisible = (nom: string) => nomCourt(nom, lisible);
const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });

/** L'étape la plus avancée atteinte avec Shlomo, en clair. */
const ETAPE: Record<string, string> = {
  identifie: "Présenté à un vendeur", contacte: "Contacté", relance: "Relancé", a_repondu: "A répondu", interesse: "Intéressé",
  confidentialite_signee: "Confidentialité signée", rendez_vous: "Rendez-vous", offre: "A fait une offre", conclu: "A racheté", sans_suite: "Pas intéressé",
};
const VENDEUR: Record<string, string> = {
  analyse: "Analyse faite, pas de mandat", mandat_signe: "Mandat signé", repere: "Repéré", lettre_envoyee: "Lettre envoyée", a_repondu: "A répondu", interesse: "Intéressé", pas_vendeur: "Pas vendeur",
};

/** Ce qu'on retient d'un repreneur en une ligne : sa dernière leçon, sinon ce qu'il cherche. */
function lecon(r: LigneMemoire): string | null {
  if (r.oppose) return "A demandé à ne plus être contacté";
  if (r.lecon) {
    const morceaux = [r.lecon.motif ? `Non : ${LIBELLE_MOTIF[r.lecon.motif]}` : null, r.lecon.revenir_le ? `revenir après le ${jour(r.lecon.revenir_le)}` : null, r.lecon.resume ? `« ${r.lecon.resume} »` : null].filter(Boolean);
    if (morceaux.length) return morceaux.join(" · ");
  }
  if (r.raison) return [`Non : ${RAISONS_REFUS[r.raison as RaisonRefus] ?? r.raison}`, r.retour_le ? `revenir après le ${jour(r.retour_le)}` : null, r.cherche ? `cherche : ${r.cherche}` : null].filter(Boolean).join(" · ");
  return r.cherche ? `Cherche : ${r.cherche}` : null;
}

function Appris({ a }: { a: Apprentissage | null }) {
  const lignes = a ? (Object.entries(a.poids) as [Signal, { n: number; oui: number; points: number }][]).sort((x, y) => y[1].n - x[1].n) : [];
  return (
    <section className="mem-bloc">
      <h2>Ce que Shlomo a appris</h2>
      {!a ? (
        <p className="cc3-ligne">Lecture impossible pour l'instant.</p>
      ) : !a.actif ? (
        <p className="cc3-ligne">
          Pas encore assez de réponses réelles pour apprendre : <b>{a.issues} issue{a.issues > 1 ? "s" : ""} connue{a.issues > 1 ? "s" : ""} sur {SEUIL_APPRENTISSAGE}</b> nécessaires.
          Tant que ce seuil n'est pas atteint, le classement des repreneurs ne bouge pas. Les dossiers d'essai ne comptent jamais.
        </p>
      ) : (
        <p className="cc3-ligne">{a.issues} repreneurs contactés dont l'issue est connue, {a.oui} ont dit oui ({Math.round((100 * a.oui) / a.issues)} %). Chaque raison gagne ou perd au plus 6 points selon qu'elle a mené plus ou moins souvent à un oui.</p>
      )}
      {lignes.length > 0 && (
        <table className="mem-table">
          <thead><tr><th>Raison du classement</th><th>Contactés</th><th>Ont dit oui</th><th>Effet sur la note</th></tr></thead>
          <tbody>
            {lignes.map(([s, p]) => (
              <tr key={s}><td>{LIBELLE_SIGNAL[s]}</td><td>{p.n}</td><td>{p.oui} ({Math.round((100 * p.oui) / p.n)} %)</td><td>{p.points ? `${p.points > 0 ? "+" : ""}${p.points}` : "—"}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Fiche({ f, code, retour }: { f: FicheMemoire; code: string; retour: string }) {
  const nom = nomLisible(f.nom ?? f.siren);
  return (
    <>
      <div className="cc3-entete">
        <p className="cc3-ligne"><a href={retour}>← Toute la mémoire</a></p>
        <h1>{nom}</h1>
        <p className="cc3-ligne">
          N° {f.siren} · <a href={`https://find-and-update.company-information.service.gov.uk/company/${f.siren}`} target="_blank" rel="noreferrer">Companies House</a>
          {f.oppose && " · a demandé à ne plus être contacté"}
          {f.vendeur && ` · aussi vendeur chez Shlomo (${f.vendeur.mandat ? "mandat signé" : "analyse faite"})`}
        </p>
      </div>
      <section className="mem-bloc">
        <h2>Ce qu'il a dit</h2>
        {f.lecons.length === 0 && f.envies.length === 0 && <p className="cc3-ligne">Rien encore : aucune réponse lue, aucune note.</p>}
        <ul className="mem-fil">
          {f.envies.map((e, i) => <li key={`e${i}`}><small>{jour(e.le)}</small><span>Cherche à racheter : <b>{e.metiers}</b>{e.zones ? `, ${e.zones}` : ""}{e.taille ? `, ${e.taille}` : ""}</span></li>)}
          {f.lecons.map((l) => (
            <li key={l.id}>
              <small>{jour(l.le)}{l.source === "fondateur" ? " · noté à la main" : ""}{l.essai ? " · essai" : ""}</small>
              <span>
                {l.resume ? `« ${l.resume} »` : "Réponse"}
                {l.motif && <> · non : <b>{LIBELLE_MOTIF[l.motif]}</b></>}
                {l.revenir_le && <> · revenir après le <b>{jour(l.revenir_le)}</b></>}
                {l.cherche && <> · cherche : <b>{l.cherche}</b></>}
              </span>
            </li>
          ))}
        </ul>
        <NoterLecon code={code} siren={f.siren} />
      </section>
      <section className="mem-bloc">
        <h2>Ses passages dans les dossiers</h2>
        {f.passages.length === 0 && <p className="cc3-ligne">Jamais présenté comme repreneur.</p>}
        <ul className="mem-fil">
          {f.passages.map((p) => (
            <li key={p.dossier}>
              <small>{jour(p.presente_le)}{p.essai ? " · essai" : ""}</small>
              <span>
                <a href={`/poste?c=${code}&d=${p.dossier}`}>{nomLisible(p.dossier_nom)}</a> · rang {p.rang}{p.score ? `, note ${p.score}` : ""} · <b>{ETAPE[p.statut] ?? p.statut}</b>
                {p.exclu && " · rayé par le vendeur"}{p.envois ? ` · ${p.envois} message${p.envois > 1 ? "s" : ""}` : ""}
                {p.raison_refus && <> · non : <b>{RAISONS_REFUS[p.raison_refus as RaisonRefus] ?? p.raison_refus}</b></>}
                {p.retour_le && <> · revenir après le <b>{jour(p.retour_le)}</b></>}
                {p.envie && <> · cherche : <b>{p.envie}</b></>}
                {p.raison && <em> · {p.raison}</em>}
                {p.reponses.map((r, i) => <span key={i} className="mem-citation">Réponse du {jour(r.le)}{r.resume ? ` : « ${r.resume} »` : ""}</span>)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="mem-bloc">
        <h2>Données personnelles</h2>
        <p className="cc3-ligne">Chaque leçon s'efface seule au bout de 24 mois. Si le dirigeant demande l'effacement, c'est ici.</p>
        <Oublier code={code} siren={f.siren} nom={nom} />
      </section>
    </>
  );
}

function Liste({ vue, code, avecEssais, q }: { vue: VueMemoire; code: string; avecEssais: boolean; q: string }) {
  const cherche = q.trim().toLowerCase();
  const garde = <T extends { nom: string; siren: string; essai: boolean }>(x: T) => (avecEssais || !x.essai) && (!cherche || x.nom.toLowerCase().includes(cherche) || x.siren.toLowerCase().includes(cherche));
  const repreneurs = vue.repreneurs.filter(garde);
  // D'abord ceux qui ont dit oui ou qui ont une leçon, puis ceux vus sur plusieurs dossiers, puis le reste.
  const poids = (r: LigneMemoire) => (POSITIFS.has(r.meilleur) ? 3 : 0) + (r.lecon || r.cherche || r.raison || r.oppose ? 2 : 0) + (r.dossiers > 1 ? 1 : 0);
  const tries = [...repreneurs].sort((a, b) => poids(b) - poids(a) || b.dernier.localeCompare(a.dernier));
  const vendeurs = vue.vendeurs.filter(garde);
  const essaisCaches = vue.repreneurs.filter((r) => r.essai).length;
  const lien = (p: { tout?: boolean }) => `/memoire?c=${code}${p.tout ? "&tout=1" : ""}`;
  const plusieurs = repreneurs.filter((r) => r.dossiers > 1).length;
  const oui = repreneurs.filter((r) => POSITIFS.has(r.meilleur)).length;
  const lecons = repreneurs.filter((r) => r.lecon || r.cherche || r.raison).length;
  return (
    <>
      <section className="mem-chiffres">
        <div><b>{repreneurs.length}</b><span>repreneurs connus</span></div>
        <div><b>{plusieurs}</b><span>vus sur plusieurs dossiers</span></div>
        <div><b>{oui}</b><span>ont dit oui au moins une fois</span></div>
        <div><b>{lecons}</b><span>avec une leçon retenue</span></div>
        <div><b>{vendeurs.length}</b><span>vendeurs</span></div>
      </section>
      <form className="mem-recherche" action="/memoire">
        <input type="hidden" name="c" value={code} />
        {avecEssais && <input type="hidden" name="tout" value="1" />}
        <input name="q" defaultValue={q} placeholder="Nom ou numéro de société" className="petit-champ" aria-label="Chercher une société" />
        <button type="submit" className="lien">Chercher</button>
      </form>
      <section className="mem-bloc">
        <h2>Repreneurs</h2>
        {tries.length === 0 && <p className="cc3-ligne">{avecEssais || !essaisCaches ? "Aucune société ne correspond." : "Aucun repreneur réel pour l'instant : tous ceux en base viennent de dossiers d'essai."}</p>}
        <div className="mem-grille">
          {tries.slice(0, 60).map((r) => {
            const l = lecon(r);
            return (
              <a key={r.siren} className={POSITIFS.has(r.meilleur) ? "cc3-carte vive mem-carte" : "cc3-carte mem-carte"} href={`/memoire?c=${code}&s=${r.siren}${avecEssais ? "&tout=1" : ""}`}>
                <span className="cc3-titre">{nomLisible(r.nom)}</span>
                <span className="cc3-faits">{[r.ville ? lisible(r.ville) : null, `${r.dossiers} dossier${r.dossiers > 1 ? "s" : ""}`, ETAPE[r.meilleur] ?? r.meilleur].filter(Boolean).join(" · ")}{r.essai ? " · essai" : ""}</span>
                {l && <span className="cc3-citation">{l}</span>}
              </a>
            );
          })}
        </div>
        {tries.length > 60 && <p className="cc3-ligne">Et {tries.length - 60} autres : cherchez-les par leur nom.</p>}
      </section>
      <section className="mem-bloc">
        <h2>Vendeurs</h2>
        {vendeurs.length === 0 ? <p className="cc3-ligne">Aucun vendeur réel pour l'instant.</p> : (
          <ul className="mem-fil">
            {vendeurs.slice(0, 30).map((v, i) => <li key={`${v.siren}${i}`}><small>{jour(v.le)}{v.essai ? " · essai" : ""}</small><span><a href={`/memoire?c=${code}&s=${v.siren}${avecEssais ? "&tout=1" : ""}`}>{nomLisible(v.nom)}</a> · {VENDEUR[v.statut] ?? v.statut}</span></li>)}
          </ul>
        )}
      </section>
      <section className="mem-bloc">
        <h2>Courtiers</h2>
        {vue.courtiers.length === 0 ? <p className="cc3-ligne">Aucun courtier encore.</p> : (
          <ul className="mem-fil">
            {vue.courtiers.map((c, i) => <li key={i}><small>{jour(c.dernier)}</small><span><b>{c.nom}</b> · {c.transmis ? `${c.transmis} dossier${c.transmis > 1 ? "s" : ""} transmis, ${c.acceptes} accepté${c.acceptes > 1 ? "s" : ""}, ${c.conclus} conclu${c.conclus > 1 ? "s" : ""}` : "a demandé à recevoir des dossiers"}</span></li>)}
          </ul>
        )}
      </section>
      <p className="cc3-ligne">
        {avecEssais ? <a href={lien({})}>Masquer les essais</a> : essaisCaches > 0 && <a href={lien({ tout: true })}>Voir aussi les {essaisCaches} repreneurs des dossiers d'essai</a>}
      </p>
    </>
  );
}

/** La mémoire de Shlomo : tout ce qu'il sait des sociétés croisées, d'un dossier à l'autre. L'adresse contient le code de pilotage. */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; s?: string; tout?: string; q?: string }> }) {
  const { c: code = "", s, tout, q = "" } = await searchParams;
  const avecEssais = tout === "1";
  const cadre = (contenu: React.ReactNode) => (
    <div className="cc3">
      <header className="cc3-haut">
        <a className="cc3-logo" href="/"><Logo /></a>
        <nav className="cc3-nav"><a href={`/leads?c=${code}`}>Centre de commande</a><a href={`/poste?c=${code}`}>Poste de négociation</a></nav>
      </header>
      <main className="cc3-corps">{contenu}</main>
    </div>
  );
  if (s) {
    const fiche = await lireFicheMemoire(code, s.toUpperCase()).catch(() => null);
    if (!fiche) return cadre(<><h1>Accès refusé.</h1><p className="cc3-ligne">Cette page demande le code de pilotage.</p></>);
    return cadre(<Fiche f={fiche} code={code} retour={`/memoire?c=${code}${avecEssais ? "&tout=1" : ""}`} />);
  }
  const vue = await lireMemoirePilotage(code).catch(() => null);
  if (!vue) return cadre(<><h1>Accès refusé.</h1><p className="cc3-ligne">Cette page demande le code de pilotage.</p></>);
  const cle = process.env.CLE_SERVEUR ?? "";
  const issues = cle ? await lireIssues(cle).catch(() => null) : null;
  return cadre(
    <>
      <div className="cc3-entete">
        <h1>Mémoire de Shlomo</h1>
        <p className="cc3-ligne">Tout ce que Shlomo sait des sociétés croisées, d'un dossier à l'autre. Chaque recherche de repreneurs la lit avant de classer : ceux qui ont déjà dit non pour une raison qui vaut encore sont écartés, ceux qui ont dit oui ailleurs remontent en tête.</p>
      </div>
      <Appris a={issues ? apprendre(issues) : null} />
      <Liste vue={vue} code={code} avecEssais={avecEssais} q={q} />
    </>,
  );
}
