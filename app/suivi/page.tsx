import { contact } from "@/lib/contact";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { BaseIndisponible, lirePreparation, lireSuivi, lireTravail, type Presentation, type StatutPresentation, type Travail } from "@/lib/base";
import { PISTE, direEtape, etapeDe, horsCourse, phraseEtat, prochaineEtape } from "@/lib/parcours";
import Direct from "./Direct";
import { Bandeau } from "./Bandeau";
import { direPays } from "@/lib/pays/regles";
import { direVille, nomLisible } from "@/lib/lieu";
import { Exclusion } from "./Exclusion";
import { Prix } from "./Prix";
import { Revelation } from "./Revelation";
import { Documents } from "./Documents";
import { Preparation } from "./Preparation";
import { AccordCourtier } from "./AccordCourtier";
import { manques } from "@/lib/dossier-courtier";
import { Creneaux } from "./Creneaux";
import { Offres } from "./Offres";
import { direCreneau } from "@/lib/creneaux";
import { chercherSociete } from "@/lib/registre";
import { estimer } from "@/lib/estimation";
import { prioriteDe } from "@/lib/priorite";
import { enAnglais } from "@/lib/journal";
import { journalDeChasse } from "@/lib/chasse";
import { Chasse } from "./Chasse";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
// L'adresse de cette page contient le jeton secret du dossier : ni indexation, ni fuite vers d'autres sites.
export const metadata: Metadata = { title: "Your buyers — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

const STATUT: Record<StatutPresentation, string> = {
  identifie: "To contact",
  contacte: "Contacted",
  relance: "Followed up",
  a_repondu: "Replied",
  interesse: "Interested",
  confidentialite_signee: "NDA signed",
  rendez_vous: "Meeting booked",
  offre: "Offer received",
  conclu: "Sale completed",
  sans_suite: "Closed",
};
const CONTACTES: StatutPresentation[] = ["contacte", "relance", "a_repondu", "interesse", "confidentialite_signee", "rendez_vous", "offre", "conclu", "sans_suite"];
const REPONSES: StatutPresentation[] = ["a_repondu", "interesse", "confidentialite_signee", "rendez_vous", "offre", "conclu", "sans_suite"];
const INTERESSES: StatutPresentation[] = ["interesse", "confidentialite_signee", "rendez_vous", "offre", "conclu"];

// La personne que le cédant peut joindre. Les coordonnées ne s'affichent que si elles sont réglées : aucune n'est inventée.
const CONTACT = contact();

const date = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
const compter = (liste: Presentation[], statuts: StatutPresentation[]) => liste.filter((p) => statuts.includes(p.statut)).length;

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <div className="page epure">
      <header className="haut">
        <a className="logo" href="/"><Logo /></a>
        <span className="repere">Your sale</span>
      </header>
      {children}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const jeton = (await searchParams).d ?? "";
  const entetes = await headers();
  const origine = `${entetes.get("x-forwarded-proto") ?? "https"}://${entetes.get("host") ?? "shlomo.uk"}`;
  let suivi = null;
  let panne = false;
  try {
    suivi = await lireSuivi(jeton);
  } catch (e) {
    if (!(e instanceof BaseIndisponible)) throw e;
    panne = true;
  }

  if (!suivi) {
    return (
      <Cadre>
        <div className="corps">
          <main className="resultat" style={{ margin: "0 auto" }}>
            <div><h1>{panne ? "This page is temporarily unavailable." : "This link is not recognised."}</h1></div>
            <div className="carte">
              <p className="message">{panne ? "Please reload in a few minutes." : "Check that the address is complete, or start again from the home page."}</p>
              <div className="actions"><a className="lien" href="/">Back to the home page</a></div>
            </div>
          </main>
        </div>
      </Cadre>
    );
  }

  const travail: Travail = await lireTravail(jeton).catch(() => ({}));
  // Dossier courtier : absent tant que la base ne le sert pas, la page reste alors telle qu'avant.
  const preparation = await lirePreparation(jeton).catch(() => null);
  const anneeCourante = new Date().getUTCFullYear();
  const actifs = suivi.presentations.filter((p) => !p.exclu);
  // Les plus avancés d'abord : c'est là que le cédant regarde.
  const enCourse = suivi.presentations.filter((p) => !horsCourse(p)).sort((a, b) => etapeDe(b) - etapeDe(a) || a.rang - b.rang);
  const sortis = suivi.presentations.filter(horsCourse);
  const autorise = suivi.mandat?.autorisation_approche === true;
  const aDecider = actifs.filter((p) => p.accord && !p.revelation);
  const offres = actifs.flatMap((p) => (p.offres ?? []).map((offre) => ({ nom: p.nom, offre }))).sort((x, y) => Number(Boolean(x.offre.reponse)) - Number(Boolean(y.offre.reponse)) || y.offre.prix - x.offre.prix);
  // Repère de prix tiré des comptes publiés, seulement tant que le vendeur n'a rien validé. Le registre peut être lent : on s'en passe alors.
  let repere: { bas: number; haut: number } | null = null;
  if (autorise && !suivi.fourchette) {
    const societe = await chercherSociete(suivi.societe.siren).catch(() => null);
    const estimation = societe ? estimer(societe.finances ?? []) : null;
    if (estimation?.possible) repere = { bas: estimation.bas, haut: estimation.haut };
  }

  const [phrase, ...suitePhrase] = (autorise ? phraseEtat(suivi) : "Your mandate is signed.").split(/(?<=\.)\s+/);
  const actif = autorise && suivi.qualite === "validee";
  const heure = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).replace(",", "");
  // Ce que les agents ont réellement produit pour ce dossier : chaque nombre se recompte dans la liste plus bas.
  const produit = [
    { n: enCourse.length, quoi: "Buyers tracked" },
    { n: enCourse.filter((p) => p.decideur).length, quoi: "Decision makers found" },
    { n: enCourse.reduce((t, p) => t + (p.signaux?.length ?? 0), 0), quoi: "Facts checked on the web" },
    { n: enCourse.filter((p) => p.message).length, quoi: "Messages written" },
  ];
  const aPreparer = enCourse.filter((p) => etapeDe(p) === 0).length;
  const etatBandeau = !autorise || suivi.qualite === "refusee" ? "arrete" : actif ? "actif" : "attend";
  const titreBandeau = !autorise ? "No approach authorised" : suivi.qualite === "refusee" ? "Sale stopped" : actif ? "Shlomo is working on your sale" : "Shlomo is checking that you are a director";
  const rdvPris = actifs.filter((p) => p.rendez_vous).map((p) => ({ creneau: p.rendez_vous!, nom: p.nom }));

  return (
    <div className="page epure">
      <header className="haut">
        <a className="logo" href="/"><Logo /></a>
        <span className="repere">{nomLisible(suivi.societe.nom)}</span>
      </header>

      <Bandeau etat={etatBandeau} titre={titreBandeau} derniere={suivi.evenements[0]?.cree_le} compteurs={autorise ? produit : []} />

      <div className="suivi-grille">
      <aside className="suivi-journal" aria-label="What Shlomo did">
        <h2>What Shlomo did for you</h2>
        <ol>
          {suivi.evenements.slice(0, 8).map((e, i) => <li key={i} className={i === 0 ? "dernier" : ""}><time>{heure(e.cree_le)}</time><span>{enAnglais(e.texte)}</span></li>)}
        </ol>
        {suivi.evenements.length > 8 && (
          <details className="pli">
            <summary>{suivi.evenements.length - 8} earlier line{suivi.evenements.length - 8 > 1 ? "s" : ""}</summary>
            <ol>{suivi.evenements.slice(8).map((e, i) => <li key={i}><time>{heure(e.cree_le)}</time><span>{enAnglais(e.texte)}</span></li>)}</ol>
          </details>
        )}
        {actif && <a className="bouton petit agents-lien" href={`/atelier?d=${jeton}`}>{aPreparer ? `Watch the agents prepare the last ${aPreparer > 1 ? `${aPreparer} messages` : "message"}` : "Watch the agents at work"}</a>}
      </aside>

      <main className="console">
        <section className="tete">
          <p className="fil-tete">{nomLisible(suivi.societe.nom)}{suivi.mandat?.numero ? ` · mandate ${String(suivi.mandat.numero).padStart(4, "0")}` : ""}</p>
          <h1>{phrase}{suitePhrase.length > 0 && <span> {suitePhrase.join(" ")}</span>}</h1>
          {autorise && <Direct faits={suivi.evenements.slice(0, 5).map((e) => ({ texte: enAnglais(e.texte), quand: heure(e.cree_le) }))} suite={prochaineEtape(suivi)} />}
        </section>

        {(aDecider.length > 0 || offres.length > 0) && (
          <section className="a-vous">
            <h2>Your decision</h2>
            {aDecider.length > 0 && (
              <div className="carte decider">
                <p className="message"><b>{aDecider.length > 1 ? "They have signed the NDA." : "They have signed the NDA."}</b> Your name is only shared if you decide so.</p>
                {aDecider.map((p) => (
                  <div key={p.siren} className="ligne">
                    <span className="quoi"><b>{nomLisible(p.nom)}</b><small>Signed by {p.accord!.signataire}{p.accord!.qualite ? `, ${p.accord!.qualite}` : ""}, {date(p.accord!.signe_le)}</small></span>
                    <span className="ou"><Revelation jeton={jeton} siren={p.siren} nom={p.nom} refusee={false} /></span>
                  </div>
                ))}
              </div>
            )}
            {offres.length > 0 && <Offres jeton={jeton} offres={offres} fourchette={suivi.fourchette ?? null} />}
          </section>
        )}

        {actif && <Chasse c={journalDeChasse(suivi)} />}

        {autorise && enCourse.length > 0 && (
          <section className="carte-etapes">
            <h2>Where each buyer stands</h2>
            <ol className="rail">
              {(() => {
                const loin = Math.max(0, ...enCourse.map((p) => etapeDe(p)));
                return PISTE.map((nom, i) => {
                  const ici = enCourse.filter((p) => etapeDe(p) === i + 1);
                  const cls = [ici.length ? "pleine" : "", i + 1 <= loin ? "atteinte" : "", i + 1 < loin ? "passee" : ""].filter(Boolean).join(" ");
                  return (
                    <li key={nom} className={cls}>
                      <span className="rail-noeud" aria-hidden="true">{ici.length || ""}</span>
                      <span className="rail-nom">{nom}</span>
                      {ici.length > 0 && (
                        <span className="rail-qui">
                          {ici.slice(0, 4).map((p) => <a key={p.siren} href={`#r-${p.siren}`}>{nomLisible(p.nom).replace(/\s+(Ltd|Limited|LTD|PLC|plc)\.?$/, "")}</a>)}
                          {ici.length > 4 && <small>and {ici.length - 4} more</small>}
                        </span>
                      )}
                    </li>
                  );
                });
              })()}
            </ol>
          </section>
        )}

        <section className="parcours">
          <h2>Buyers</h2>
          {enCourse.some((p) => p.statut === "identifie") && (
            <p className="choisir"><b>You choose who Shlomo writes to.</b> A neighbour, a competitor who knows you, a former partner: remove them in one click and they receive nothing. Until a message has gone out, you can change your mind.</p>
          )}
          {enCourse.map((p) => {
            const etape = etapeDe(p);
            const t = travail[p.siren];
            const b = t?.briefing;
            const attente = p.statut === "identifie" && p.canal === "a_envoyer" && prioriteDe(p.signaux) === "a_verifier";
            return (
              <details key={p.siren} id={`r-${p.siren}`} className="repreneur-piste" open={etape >= 3 && enCourse.filter((x) => etapeDe(x) >= 3).length === 1}>
                <summary>
                  <span className="rang">{String(p.rang).padStart(2, "0")}</span>
                  <span className="qui"><b>{nomLisible(p.nom)}</b><small>{[direVille(p.ville ?? undefined), p.effectif && !/^0 employees?$/.test(p.effectif) ? p.effectif : null].filter(Boolean).join(" · ")}</small></span>
                  <span className="piste" role="img" aria-label={etape ? `Step ${etape} of 6: ${PISTE[etape - 1]}` : "Message in preparation"}>
                    {PISTE.map((nom, i) => <i key={nom} className={i < etape - 1 ? "fait" : i === etape - 1 ? "ici" : ""} />)}
                  </span>
                  <span className="ou-piste">
                    {direEtape(p)}{attente ? " · to check" : ""}
                    {p.statut === "identifie" && <Exclusion jeton={jeton} siren={p.siren} exclu={false} />}
                  </span>
                </summary>
                <div className="dedans">
                  {(p.accord || p.rendez_vous) && (
                    <p className="source">
                      {[p.accord && (p.revelation === "autorisee" ? "They know your name" : p.revelation === "refusee" ? "You declined to share your name" : "They have signed the NDA"), p.rendez_vous && `Meeting on ${direCreneau(p.rendez_vous)}`].filter(Boolean).join(" · ")}
                      {p.accord && p.revelation === "refusee" && <> <Revelation jeton={jeton} siren={p.siren} nom={p.nom} refusee /></>}
                    </p>
                  )}

                  {(t?.echanges.length ?? 0) > 0 && (
                    <div className="echanges">
                      <h3>The conversation</h3>
                      {t!.echanges.map((e, i) => (
                        <div key={i} className={e.de === "repreneur" ? "echange recu" : "echange envoye"}>
                          <small>{e.de === "repreneur" ? nomLisible(p.nom) : "Shlomo, on your behalf"} · {date(e.le)}</small>
                          <p>{e.texte}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {b && b.pourquoiVous.length > 0 ? (
                    <div className="brief"><section><h3>Why they would want your business</h3><ul>{b.pourquoiVous.map((x) => <li key={x}>{x}</li>)}</ul></section></div>
                  ) : (
                    <p className="source">{p.raisons.join(" · ")}</p>
                  )}

                  {b && (
                    <details className="pli">
                      <summary>Full brief: who they are, what they will ask, how to prepare the meeting</summary>
                      <div className="brief">
                        {b.quiIlEst.length > 0 && <section><h3>Who they are, from their filed accounts</h3><ul className="serre">{b.quiIlEst.map((x) => <li key={x}>{x}</li>)}</ul></section>}
                        {(p.signaux?.length ?? 0) > 0 && (
                          <section><h3>What the web says about them</h3>
                            {p.signaux!.map((x) => <small key={x.source + x.texte} className={x.genre === "alerte" ? "signal alerte" : "signal"}>{x.genre === "alerte" ? "To check: " : ""}{x.texte} <a href={x.source} target="_blank" rel="noreferrer nofollow">source</a></small>)}
                          </section>
                        )}
                        {b.questions.length > 0 && <section><h3>What they will ask you</h3><ul>{b.questions.map((x) => <li key={x}>{x}</li>)}</ul></section>}
                        {b.aborder.length > 0 && <section><h3>Preparing the meeting</h3><ul>{b.aborder.map((x) => <li key={x}>{x}</li>)}</ul></section>}
                        {b.comparables && <section><h3>What comparable businesses sold for</h3><p className="mention">{b.comparables}</p></section>}
                        <p className="mention">Figures come from accounts filed at Companies House. The reasons, questions and advice are an analysis written by an artificial intelligence: check them with the buyer, do not take them as given.</p>
                      </div>
                    </details>
                  )}
                  {p.message && (
                    <details className="pli">
                      <summary>First message{p.decideur ? `, addressed to ${p.decideur}` : ""}</summary>
                      <p className="lettre">{p.message}</p>
                    </details>
                  )}
                  <p className="source">
                    <a href={`https://find-and-update.company-information.service.gov.uk/company/${p.siren}`} target="_blank" rel="noreferrer">Companies House record</a>
                    {p.score ? ` · Fit ${p.score} out of 100` : ""}
                  </p>
                </div>
              </details>
            );
          })}
          {sortis.length > 0 && (
            <ul className="sortis">
              {sortis.map((p) => (
                <li key={p.siren}>
                  <span>{nomLisible(p.nom)}</span>
                  <small>{p.exclu ? "removed at your request" : p.canal === "refus_demarchage" ? "asked not to be contacted" : "closed"}</small>
                  {p.exclu && p.statut === "identifie" && <Exclusion jeton={jeton} siren={p.siren} exclu />}
                </li>
              ))}
            </ul>
          )}
        </section>

        {(suivi.fiche?.etrangers?.length ?? 0) > 0 && (
          <section className="parcours">
            <h2>Buyers outside the UK</h2>
            <p className="choisir">Found on web pages about their acquisitions. They have no UK accounts to compare, so they are not ranked. Shlomo does not write to them yet.</p>
            <div className="carte"><ul className="liste-x">
              {suivi.fiche!.etrangers!.map((x) => (
                <li key={x.nom}>
                  <span><b>{x.nom}</b><small>{direPays(x.pays)} · {x.genre === "fonds" ? "investor" : "group"} · <a href={x.source} target="_blank" rel="noreferrer nofollow">source</a></small></span>
                </li>
              ))}
            </ul></div>
          </section>
        )}

        {autorise && (
          <section className="reglages">
            <h2>Your file</h2>
            <details className="reglage" open={!suivi.fourchette && enCourse.some((p) => etapeDe(p) >= 3)}>
              <summary><span>Price range</span><b className={suivi.fourchette ? "" : "manque"}>{suivi.fourchette ? "Set" : "To set"}</b></summary>
              <Prix jeton={jeton} validee={suivi.fourchette ?? null} repere={repere} />
            </details>
            {preparation && (() => {
              const reste = manques({ preparation: preparation.reponses, fourchette: suivi.fourchette, documents: (suivi.documents ?? []).length, autorisations: preparation.autorisations }).filter((m) => m.cle !== "autorisation" && m.cle !== "prix");
              return (
                <details className="reglage">
                  <summary><span>For the broker</span><b className={reste.length ? "manque" : ""}>{reste.length ? `${reste.length} to complete` : "Complete"}</b></summary>
                  <Preparation jeton={jeton} initial={preparation.reponses} annees={[anneeCourante - 1, anneeCourante - 2, anneeCourante - 3]} documents={suivi.documents ?? []} />
                </details>
              );
            })()}
            {preparation && (
              <details className="reglage" open={preparation.autorisations.some((a) => !a.autorise_le && !a.refuse_le)}>
                <summary><span>Your broker</span><b className={preparation.autorisations.some((a) => !a.autorise_le && !a.refuse_le) ? "manque" : ""}>{preparation.autorisations.find((a) => a.autorise_le)?.courtier ?? (preparation.autorisations.some((a) => !a.autorise_le && !a.refuse_le) ? "To approve" : "None yet")}</b></summary>
                <AccordCourtier jeton={jeton} autorisations={preparation.autorisations} />
              </details>
            )}
            <details className="reglage">
              <summary><span>Documents</span><b>{(suivi.documents ?? []).length || "None"}</b></summary>
              <Documents jeton={jeton} documents={suivi.documents ?? []} />
            </details>
            <details className="reglage">
              <summary><span>Availability</span><b>{(suivi.creneaux ?? []).length ? `${(suivi.creneaux ?? []).length} time${(suivi.creneaux ?? []).length > 1 ? "s" : ""}` : "None"}</b></summary>
              <Creneaux jeton={jeton} creneaux={suivi.creneaux ?? []} pris={rdvPris} />
            </details>
          </section>
        )}

        <section className="interlocuteur">
          <h2>Your contact</h2>
          <div className="personne">
            <p><b>{CONTACT.nom}</b><span>{CONTACT.role}</span></p>
            {(CONTACT.telephone || CONTACT.courriel) && (
              <p className="joindre">
                {CONTACT.telephone && <a href={`tel:${CONTACT.telephone.replace(/[^+\d]/g, "")}`}>{CONTACT.telephone}</a>}
                {CONTACT.courriel && <a href={`mailto:${CONTACT.courriel}`}>{CONTACT.courriel}</a>}
              </p>
            )}
          </div>
          <p className="mention">Shlomo is an artificial intelligence; a person reviews its work and answers for what it does.</p>
          <p className="mention"><b>No commission to Shlomo.</b> The broker you approve completes your sale on terms you agree with them, and pays Shlomo out of their own fee.</p>
          <p className="mention">
            <a href={`mailto:?subject=${encodeURIComponent("Selling my business with Shlomo AI")}&body=${encodeURIComponent(`Hello,\n\nI have asked Shlomo AI to find a buyer for my business. This page explains how they work, what they do and what remains with you:\n${origine}/accountant\n\nI would value your view.\n`)}`}>Tell my accountant</a>
            {" · "}<a href="/accountant" target="_blank" rel="noreferrer">See the page written for them</a>
          </p>
        </section>


        <footer className="pied-console">
          <p>
            {suivi.mandat ? `Trial mandate${suivi.mandat.numero ? ` no. ${String(suivi.mandat.numero).padStart(4, "0")}` : ""}, not legally binding, signed by ${suivi.mandat.signataire} on ${date(suivi.mandat.signe_le)}${suivi.mandat.echeance ? `, valid until ${new Date(suivi.mandat.echeance).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" })}` : ""}. ` : ""}
            {autorise ? "Every message is reviewed by the Shlomo team before it goes out. Only you decide to share your name and to answer an offer." : "To start the approach, you will need to sign a mandate that authorises it."}
          </p>
          <p>
            {suivi.mandat && <><a href={`/suivi/mandat?d=${encodeURIComponent(jeton)}`}>My signed mandate</a>{" · "}</>}
            {autorise && suivi.jeton_fiche && <><a href={`/fiche?f=${suivi.jeton_fiche}`} target="_blank" rel="noreferrer">Anonymous summary given to buyers</a>{" · "}</>}
            Keep the address of this page: it is your access.
          </p>
        </footer>
      </main>
      </div>
    </div>
  );
}
