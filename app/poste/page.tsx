import type { Metadata } from "next";
import { lirePreparationPoste, lireActes, lireCriteresAcheteurs, lireCourtiers, lireRepreneursInscrits, lireTransmissions, lireEnvois, lireOrchestre, lirePoste, lireProspects, lirePosteDossier, type Acte, type RepreneurPoste, type StatutPresentation } from "@/lib/base";
import { decider, direAFaire } from "@/lib/orchestre";
import { envoiReel, equipe } from "@/lib/envoi";
import Envoi from "./Envoi";
import { direCreneau, euros } from "@/lib/creneaux";
import { VERSION } from "@/lib/negociation/manuel";
import { ETAPES } from "@/lib/negociation/poste";
import Demande, { Essai, Purge, Qualite } from "./Demande";
import { chercherSociete } from "@/lib/registre";
import { indicesDeQualite } from "@/lib/qualite";
import { memeSignataireAilleurs, VERDICTS } from "@/lib/securite";
import Fil from "./Fil";
import Courtier from "./Courtier";
import { Logo } from "@/app/composants/Logo";
import Inscrits from "./Inscrits";
import { rapprocher } from "@/lib/inscrits";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Poste de négociation — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
const ORDRE = new Map<StatutPresentation, number>(ETAPES.map(([s], i) => [s, i]));

/** D'abord ce qui attend une action, puis les repreneurs les plus avancés, puis le classement. Les « sans suite » ferment la marche. */
function poids(p: RepreneurPoste): number {
  if (p.echanges.some((e) => e.etat === "propose")) return -100;
  if (p.statut === "sans_suite" || p.canal === "refus_demarchage") return 100;
  return -(ORDRE.get(p.statut) ?? 0);
}

const quand = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Paris" });

/** Un acte du journal, dit en clair. Le détail vient de la base, tel qu'elle l'a enregistré au moment de l'acte. */
function direActe(a: Acte): string {
  const d = a.detail as Record<string, string | number | boolean | null | undefined>;
  const qui = a.repreneur ?? "un repreneur";
  switch (a.acte) {
    case "mandat_signe": return `Mandat signé par ${d.signataire} (version ${d.version}${d.autorisation_approche ? ", approche autorisée" : ""})`;
    case "accord_signe": return `Accord de confidentialité signé par ${d.signataire}${d.qualite ? `, ${d.qualite}` : ""}, pour ${qui}`;
    case "nom_autorisee": return `Le vendeur a autorisé la communication de son nom à ${qui}`;
    case "nom_refusee": return `Le vendeur a refusé que son nom soit communiqué à ${qui}`;
    case "fourchette_validee": return `Le vendeur a validé sa fourchette : ${euros(Number(d.bas))} à ${euros(Number(d.haut))}`;
    case "rendez_vous_choisi": return d.creneau ? `${qui} a choisi le rendez-vous du ${direCreneau(String(d.creneau))}` : `Rendez-vous retiré pour ${qui}`;
    case "offre_deposee": return `${qui} a déposé une offre de ${euros(Number(d.prix))}`;
    case "offre_acceptee": return `Le vendeur a accepté l'offre de ${euros(Number(d.prix))} de ${qui}`;
    case "offre_refusee": return `Le vendeur a refusé l'offre de ${euros(Number(d.prix))} de ${qui}`;
    case "offre_a_ameliorer": return `Le vendeur a demandé à ${qui} d'améliorer son offre de ${euros(Number(d.prix))}`;
    case "repreneur_raye": return `Le vendeur a rayé ${qui} de la liste`;
    case "repreneur_retabli": return `Le vendeur a rétabli ${qui} dans la liste`;
    default: return a.acte;
  }
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <div className="page">
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul banc"><main className="resultat">{children}</main></div>
    </div>
  );
}

/** Poste de négociation des fondateurs. L'adresse contient le code de pilotage : ne la partagez pas. */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; d?: string }> }) {
  const { c: code = "", d: choisi } = await searchParams;

  if (choisi) {
    const d = await lirePosteDossier(code, choisi).catch(() => null);
    if (!d) return <Cadre><h1>Dossier introuvable.</h1><p className="sous">Le code de pilotage est faux, ou ce dossier n'autorise pas l'approche.</p></Cadre>;
    const actifs = d.presentations.filter((p) => !p.exclu).sort((a, b) => poids(a) - poids(b) || a.rang - b.rang);
    const compte = (statuts: StatutPresentation[]) => actifs.filter((p) => statuts.includes(p.statut)).length;
    const libres = d.interets.filter((i) => !i.siren);
    const [actes, liste] = await Promise.all([lireActes(code, choisi).catch(() => null), lirePoste(code).catch(() => null)]);
    const essai = liste?.find((x) => x.id === d.id)?.essai ?? false;
    // Indices recalculés à chaque affichage à partir du registre : rien de ce que le signataire a pu écrire n'est cru sur parole.
    const registre = await chercherSociete(d.siren).catch(() => null);
    const indices = indicesDeQualite(d.signataire ?? "", d.courriel, d.fiche?.site, registre?.dirigeants ?? []);
    const qualite = d.qualite ?? "a_verifier";
    const controle = d.fiche?.securite ?? null;
    const ailleurs = memeSignataireAilleurs(d.signataire ?? "", d.siren, (liste ?? []).filter((x) => !x.essai));
    const envois = (await lireEnvois(code, choisi).catch(() => null)) ?? {};
    const transmissions = await lireTransmissions(code, d.id).catch(() => null);
    const autorisations = (await lirePreparationPoste(code, d.id).catch(() => null))?.autorisations ?? null;
    // Ce que le chef d'orchestre demande aujourd'hui pour ce dossier.
    const tous = process.env.CLE_SERVEUR ? await lireOrchestre(process.env.CLE_SERVEUR).catch(() => null) : null;
    const aFaire = decider((tous ?? []).filter((x) => x.id === d.id));
    // Repreneurs inscrits sur /buy dont le secteur et la région couvrent ce vendeur (le budget est signalé, il ne filtre pas).
    const correspondances = rapprocher({ codeActivite: d.fiche?.codeActivite, region: d.fiche?.region, fourchette: d.fourchette }, (await lireRepreneursInscrits(code).catch(() => null)) ?? []);
    return (
      <Cadre>
        <div>
          <p className="source"><a href={`/poste?c=${code}`}>← Tous les dossiers</a></p>
          <h1>{d.nom}</h1>
          <p className="sous">
            {[d.fiche?.activite, d.fiche?.ville, d.fiche?.effectif].filter(Boolean).join(" · ")}. Le négociateur propose, vous décidez : rien ne part sans votre clic.
            {d.fourchette ? ` Fourchette validée par le vendeur : £${d.fourchette.bas.toLocaleString("fr-FR")} à £${d.fourchette.haut.toLocaleString("fr-FR")}.` : " Aucun prix n'est validé par le vendeur, il n'en annoncera donc aucun."}
          </p>
          <div className="actions">
            <a className="lien" href={`/suivi?d=${d.jeton}`} target="_blank" rel="noreferrer">Suivi vu par le vendeur</a>
            <a className="lien" href={`/fiche?f=${d.jeton_fiche}`} target="_blank" rel="noreferrer">Présentation anonyme</a>
            <a className="lien" href={`/poste/dossier-courtier?c=${code}&d=${d.id}`} target="_blank" rel="noreferrer">Dossier courtier</a>
            <a className="lien" href={`/poste/preuves?c=${code}&d=${d.id}`} target="_blank" rel="noreferrer">Dossier de transmission (preuves)</a>
            <Essai code={code} dossier={d.id} essai={essai} />
          </div>
        </div>

        <Courtier code={code} dossier={d.id} transmissions={transmissions} autorisations={autorisations} />

        <Inscrits code={code} inscrits={correspondances.map((r) => r.inscrit)} raisons={Object.fromEntries(correspondances.map((r) => [r.inscrit.id, r.raisons]))}
          titre={`Repreneurs inscrits qui correspondent (${correspondances.length}) · inscrits sur /buy, consentement donné : à appeler ou écrire à la main`} />

        <div className={qualite === "validee" ? "carte" : "carte decider"}>
          <p className="message">
            <b>{qualite === "validee" ? "Signataire vérifié : les envois sont ouverts." : qualite === "refusee" ? "Signataire refusé : aucun envoi n'est possible." : "Signataire à vérifier : les envois sont verrouillés."}</b>{" "}
            Mandat signé par {d.signataire ?? "un signataire inconnu"}{d.courriel ? `, ${d.courriel}` : ", sans adresse"}.
          </p>
          {controle ? (
            <>
              <p className="source">Contrôle de sécurité du {quand(controle.fait_le)}, à la signature · verdict : {VERDICTS[controle.verdict]} · source {controle.source}</p>
              <ul className="faits">
                {controle.points.map((x) => <li key={x.code} className={x.niveau}>{x.texte}</li>)}
                {ailleurs.length > 0 && <li className="alerte">Le même nom a signé pour d'autres sociétés : {ailleurs.join(", ")}.</li>}
              </ul>
            </>
          ) : (
            <ul className="faits">
              <li>{indices.nom ? `Son nom correspond à ${indices.dirigeant}${indices.fonction ? `, ${indices.fonction}` : ""}, inscrit au registre.` : registre ? `Son nom ne correspond à aucun dirigeant inscrit : ${registre.dirigeants.filter((x) => !x.societe).map((x) => x.nom).join(", ") || "aucune personne physique au registre"}.` : "Le registre ne répond pas : indice indisponible."}</li>
              <li>{indices.adresse ? "Son adresse est au nom de domaine du site de la société." : d.fiche?.site ? `Son adresse n'est pas au nom de domaine du site (${d.fiche.site}).` : "Aucun site connu pour comparer son adresse."}</li>
              {ailleurs.length > 0 && <li className="alerte">Le même nom a signé pour d'autres sociétés : {ailleurs.join(", ")}.</li>}
            </ul>
          )}
          <p className="source">Le contrôle prouve que le nom tapé est celui d'un dirigeant ou d'un propriétaire au registre, pas que la personne derrière l'écran est bien elle : le nom d'un dirigeant est public. Avant de valider, appelez le numéro de la société, ou faites confirmer par courrier à l'adresse du siège.</p>
          <Qualite code={code} dossier={d.id} etat={qualite} />
        </div>

        <div className="entonnoir">
          <div className="chiffre"><span>Repreneurs</span><b>{actifs.length}</b></div>
          <div className="chiffre"><span>Contactés</span><b>{actifs.filter((p) => p.statut !== "identifie").length}</b></div>
          <div className="chiffre"><span>Ont répondu</span><b>{actifs.filter((p) => !["identifie", "contacte", "relance"].includes(p.statut)).length}</b></div>
          <div className="chiffre"><span>Intéressés</span><b>{compte(["interesse", "confidentialite_signee", "rendez_vous", "offre", "conclu"])}</b></div>
          <div className="chiffre cle"><span>Rendez-vous et offres</span><b>{compte(["rendez_vous", "offre", "conclu"])}</b></div>
        </div>

        {d.interets.length > 0 && (
          <div className="carte">
            <p className="source">Demandes venues de la présentation anonyme · ces coordonnées ne sont jamais montrées au vendeur</p>
            {d.interets.map((i) => (
              <div key={i.id} className="ligne">
                <span className="quoi"><b>{i.nom}{i.societe ? ` · ${i.societe}` : ""}</b><small>{i.contact} · {jour(i.cree_le)}</small></span>
                <span className="ou">
                  {i.siren ? `Relié à ${d.presentations.find((p) => p.siren === i.siren)?.nom ?? i.siren}` : <Demande code={code} dossier={d.id} interet={i.id} repreneurs={actifs.map((p) => ({ siren: p.siren, nom: p.nom }))} />}
                </span>
              </div>
            ))}
            {libres.length > 0 && <p className="source">Relier une demande au repreneur fait passer celui-ci à « Intéressé » dans le suivi du vendeur.</p>}
          </div>
        )}

        {aFaire.length > 0 && (
          <div className="carte decider">
            <p className="message"><b>À faire aujourd'hui.</b></p>
            <ul className="faits">{aFaire.map((x, i) => <li key={i}>{direAFaire(x)}</li>)}</ul>
          </div>
        )}

        <div className="carte">
          <p className="source">
            Envois · {essai ? (equipe() ? `dossier d'essai : tout part vers ${equipe()}, jamais vers le repreneur` : "dossier d'essai : aucune adresse d'équipe réglée, rien ne peut partir") : envoiReel() ? "envoi réel ouvert : les messages partent vers les repreneurs" : "envoi réel fermé : envoyez vous-même, puis notez l'étape"}
          </p>
          {actifs.filter((p) => p.canal === "a_envoyer" && p.message).map((p) => {
            const e = envois[p.siren];
            const peut = qualite !== "validee" ? null : p.statut === "identifie" ? "envoyer" : (p.statut === "contacte" || p.statut === "relance") && (e?.relances ?? 0) < 2 ? "relancer" : null;
            return (
              <div key={p.siren} className="ligne ligne-envoi">
                <span className="quoi">
                  <b>{p.nom}</b>
                  <small>
                    {p.decideur ?? "Destinataire non identifié"}
                    {e?.envois.length ? ` · ${e.envois.map((x) => `${x.genre === "premier" ? "premier message" : "relance"} le ${jour(x.le)}${x.essai ? " (essai)" : ""}`).join(", ")}` : " · rien n'est parti"}
                    {" · "}<a href={`/lettre?c=${code}&d=${d.id}&s=${p.siren}`} target="_blank" rel="noreferrer">Lettre papier</a>
                    {e && <>{" · "}<a href={`/r/${e.code_court}`} target="_blank" rel="noreferrer">Sa page</a></>}
                  </small>
                </span>
                <Envoi code={code} dossier={d.id} siren={p.siren} courriel={e?.courriel ?? ""} peut={peut} essai={essai} />
              </div>
            );
          })}
        </div>

        <div className="carte">
          <p className="source">Conversations · manuel v{VERSION}</p>
          {actifs.map((p, i) => <Fil key={p.siren} code={code} dossier={d.id} repreneur={p} etapes={ETAPES} ouvert={p.echanges.some((e) => e.etat === "propose") || (i === 0 && p.echanges.length > 0)} />)}
        </div>

        {actes && actes.length > 0 && (
          <div className="carte">
            <p className="source">Journal des actes · écrit par la base à l'instant de chaque acte, sans intervention du site ni de l'équipe</p>
            <div>
              {actes.map((x) => (
                <div key={x.id} className="ligne">
                  <span className="quoi"><b style={{ fontWeight: 500 }}>{direActe(x)}</b><small>{quand(x.cree_le)}</small></span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Cadre>
    );
  }

  const dossiers = await lirePoste(code).catch(() => null);
  const prospects = (await lireProspects(code).catch(() => null)) ?? [];
  const criteres = (await lireCriteresAcheteurs(code).catch(() => null)) ?? [];
  const courtiers = (await lireCourtiers(code).catch(() => null)) ?? [];
  const inscrits = (await lireRepreneursInscrits(code).catch(() => null)) ?? [];
  if (!dossiers) return <Cadre><h1>Accès refusé.</h1><p className="sous">Cette page demande le code de pilotage.</p></Cadre>;
  const aFaireTous = decider((process.env.CLE_SERVEUR ? await lireOrchestre(process.env.CLE_SERVEUR).catch(() => null) : null) ?? []);

  return (
    <Cadre>
      <div>
        <h1>Poste de négociation.</h1>
        <p className="sous">Un dossier par vendeur, une ligne par repreneur. Collez une réponse reçue : le négociateur la lit, la classe et propose la suite. Vous envoyez, puis vous le notez ; le suivi du vendeur se met à jour seul.</p>
        <div className="actions">
          <a className="lien" href={`/leads?c=${code}`}>Centre de commande</a>
          <a className="lien" href={`/banc?c=${code}`}>Banc d'essai du négociateur</a>
          <a className="lien" href={`/pilotage?c=${code}`}>Pilotage</a>
          <Purge code={code} />
        </div>
      </div>
      {aFaireTous.length > 0 && (
        <div className="carte decider">
          <p className="message"><b>À faire aujourd'hui, tous dossiers.</b> Le même tour passe seul chaque matin. <a href={`/api/orchestre?c=${code}`} target="_blank" rel="noreferrer">Le lancer maintenant</a></p>
          <ul className="faits">{aFaireTous.slice(0, 20).map((x, i) => <li key={i}><b style={{ fontWeight: 500 }}>{x.nomDossier}</b> : {direAFaire(x)}</li>)}</ul>
          {aFaireTous.length > 20 && <p className="source">Et {aFaireTous.length - 20} autres.</p>}
        </div>
      )}
      <div className="carte tableau-carte">
        <table className="tableau">
          <thead><tr><th>Dossier</th><th>Messages prêts</th><th>Contactés</th><th>Réponses</th><th>Intéressés</th><th>À traiter</th></tr></thead>
          <tbody>
            {dossiers.map((d) => (
              <tr key={d.id}>
                <td><a href={`/poste?c=${code}&d=${d.id}`}><b>{d.nom}</b></a>{d.essai && <span className="essai" style={{ marginLeft: 8 }}>Essai</span>}{d.qualite !== "validee" && <span className="essai" style={{ marginLeft: 8 }}>{d.qualite === "refusee" ? "Signataire refusé" : "Signataire à vérifier"}</span>}<br /><small>Signé par {d.signataire} le {jour(d.signe_le)}</small></td>
                <td>{d.prets}</td>
                <td>{d.contactes}</td>
                <td>{d.reponses}</td>
                <td>{d.interesses}</td>
                <td style={d.a_envoyer + d.demandes > 0 ? { color: "var(--ambre)", fontWeight: 600 } : undefined}>{d.a_envoyer + d.demandes > 0 ? `${d.a_envoyer} réponse${d.a_envoyer > 1 ? "s" : ""} · ${d.demandes} demande${d.demandes > 1 ? "s" : ""}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {dossiers.length === 0 && <p className="source">Aucun mandat n'autorise encore l'approche.</p>}
      </div>
      {prospects.length > 0 && (
        <div className="carte">
          <p className="source">Dirigeants qui ont laissé leur adresse après avoir vu leurs repreneurs · à relancer s'ils n'ont pas signé</p>
          <div>
            {prospects.map((x) => (
              <div key={x.siren + x.courriel} className="ligne">
                <span className="quoi"><b style={{ fontWeight: 500 }}>{x.courriel}</b><small>SIREN {x.siren} · {jour(x.cree_le)}</small></span>
                <span className="ou"><b className={x.signe ? "etat fort" : "etat"}>{x.signe ? "A signé" : "Pas encore signé"}</b></span>
              </div>
            ))}
          </div>
        </div>
      )}
      {criteres.length > 0 && (
        <div className="carte">
          <p className="source">Fichier d'acheteurs · repreneurs qui ont dit « pas celle-ci » et ce qu'ils rachèteraient</p>
          <div>
            {criteres.map((x) => (
              <div key={x.id} className="ligne">
                <span className="quoi"><b style={{ fontWeight: 500 }}>{x.nom ?? "Repreneur"} : {x.metiers}</b><small>{[x.zones, x.taille, x.note, jour(x.cree_le)].filter(Boolean).join(" · ")}</small></span>
              </div>
            ))}
          </div>
        </div>
      )}
      <Inscrits code={code} inscrits={inscrits} titre={`Repreneurs inscrits (${inscrits.length}) · depuis la page /buy, rachat de contrôle seulement, consentement daté`} />
      {courtiers.length > 0 && (
        <div className="carte">
          <p className="source">Courtiers partenaires · demandes reçues depuis la page /brokers (à rappeler à la main)</p>
          <div>
            {courtiers.map((x) => (
              <div key={x.id} className="ligne">
                <span className="quoi"><b style={{ fontWeight: 500 }}>{x.cabinet} : {x.nom}</b><small>{[x.courriel, x.telephone, x.zones, x.dossiers, x.note, jour(x.cree_le)].filter(Boolean).join(" · ")}</small></span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Cadre>
  );
}
