import type { Metadata } from "next";
import { lireAccord, lireBriefingRepreneur } from "@/lib/base";
import { REGIONS } from "@/lib/fiche";
import { REGIONS_UK } from "@/lib/uk/lieux";
import Signer from "./Signer";
import PasCelleCi from "./PasCelleCi";
import { Creneau, DeposerOffre } from "./Suite";
import { dateHeureUK as date, direCreneau, livres, poids } from "@/lib/creneaux";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
// L'adresse contient le jeton propre à ce repreneur : ni indexation, ni fuite vers d'autres sites.
export const metadata: Metadata = { title: "A business to acquire — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

const ARTICLES = [
  { titre: "Purpose", texte: "Shlomo AI gives you information about a business for sale, starting with its name, so that you can consider acquiring it. The information is to be used for nothing else." },
  { titre: "Confidentiality", texte: "You tell no one that this business is for sale, and share none of the information you receive, except with your advisers, who are bound by the same duty. This undertaking lasts two years." },
  { titre: "No direct contact", texte: "You do not contact the seller, its employees, its customers or its suppliers about the sale other than through Shlomo AI." },
  { titre: "If you do not proceed", texte: "You destroy the documents you received and do not use the information against the business, in particular to approach its customers or recruit its employees." },
];


/** Accord de confidentialité d'un repreneur. Le nom du cédant ne s'affiche qu'après signature et feu vert du cédant. */
export default async function Page({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const jeton = (await searchParams).a ?? "";
  const a = await lireAccord(jeton).catch(() => null);
  // Le briefing écrit pour ce repreneur : anonyme, lisible avant toute signature.
  const b = a ? await lireBriefingRepreneur(jeton).catch(() => null) : null;
  const brief = b && (b.pourquoiVous?.length || b.societe?.length) ? b : null;
  const cession = a ? [a.cession.activite, REGIONS_UK[a.cession.region ?? ""] ?? REGIONS[a.cession.region ?? ""], a.cession.effectif].filter(Boolean).join(" · ") : "";

  return (
    <div className="page">
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          {!a ? (
            <><h1>This page is not available.</h1><p className="sous">The link is incomplete, or the business is no longer for sale.</p></>
          ) : (
            <>
              <div>
                <h1>{a.cedant ? "Here is the business for sale." : a.accord ? "NDA signed." : brief ? "A business to acquire, chosen for you." : "An NDA, then the name."}</h1>
                <p className="sous">
                  {a.cedant
                    ? "You have signed the confidentiality agreement and the seller has given the go-ahead."
                    : a.accord
                      ? a.revelation === "refusee"
                        ? "The seller has chosen not to share its name with you. The Shlomo team will be in touch."
                        : "The seller has been told. Its name will appear on this page as soon as it gives the go-ahead: keep this address."
                      : brief
                        ? brief.accroche || "Shlomo compared this business with the companies that could acquire it. Here is why yours is on the list."
                        : "One page, four clauses. The seller only names itself to buyers who commit to discretion."}
                </p>
              </div>

              {brief && !a.cedant && (
                <div className="carte brief apparait">
                  {brief.pourquoiVous.length > 0 && (
                    <section><h3>Why you</h3><ul>{brief.pourquoiVous.map((x) => <li key={x}>{x}</li>)}</ul></section>
                  )}
                  {brief.societe.length > 0 && (
                    <section><h3>The business, without its name</h3><ul className="serre">{brief.societe.map((x) => <li key={x}>{x}</li>)}</ul></section>
                  )}
                  {brief.rapprochement.length > 0 && (
                    <section><h3>What the acquisition would give you</h3><ul>{brief.rapprochement.map((x) => <li key={x}>{x}</li>)}</ul></section>
                  )}
                  {brief.comparables && <section><h3>What comparable businesses sold for</h3><p className="mention">{brief.comparables}</p></section>}
                  <p className="mention">
                    Shlomo AI acts for the seller. Figures come from accounts filed at Companies House and are rounded; the reasons are an analysis written by an artificial intelligence from public sources, not investment advice.
                    {a.accord ? "" : " The name of the business is shared with you once you have signed the agreement below and the seller has given the go-ahead."}
                  </p>
                </div>
              )}

              {a.cedant && (
                <div className="carte apparait">
                  <p className="source">Business for sale</p>
                  <p className="message"><b style={{ fontSize: 22 }}>{a.cedant.nom}</b></p>
                  <p className="message">{[a.cedant.ville, `Company number ${a.cedant.siren}`].filter(Boolean).join(" · ")}</p>
                  <div className="actions">
                    <a className="lien" href={`https://find-and-update.company-information.service.gov.uk/company/${a.cedant.siren}`} target="_blank" rel="noreferrer">Companies House record</a>
                    {a.cedant.site && <a className="lien" href={a.cedant.site.startsWith("http") ? a.cedant.site : `https://${a.cedant.site}`} target="_blank" rel="noreferrer">Website</a>}
                  </div>
                  <p className="source">This information is covered by the agreement you signed.</p>
                </div>
              )}

              {a.cedant && a.dossier && (
                <>
                  <div className="carte">
                    <p className="message"><b>The file.</b>{a.dossier.fourchette ? ` Price range given by the seller: ${livres(a.dossier.fourchette.bas)} to ${livres(a.dossier.fourchette.haut)}.` : " The seller has not given a price range yet."}</p>
                    {a.dossier.documents.length > 0 ? (
                      <div>
                        {a.dossier.documents.map((d) => (
                          <div key={d.id} className="ligne">
                            <span className="quoi"><b><a href={`/api/document?a=${jeton}&id=${d.id}`}>{d.nom}</a></b><small>{poids(d.taille)}</small></span>
                            <span className="ou"><a className="lien" href={`/api/document?a=${jeton}&id=${d.id}`}>Download</a></span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="source">The seller has not uploaded any documents yet. They will appear here.</p>
                    )}
                    <p className="source">The seller is told about every download. These documents are covered by the agreement you signed.</p>
                  </div>

                  <div className="carte">
                    {a.dossier.rendez_vous ? (
                      <p className="message"><b>Meeting with the seller: {direCreneau(a.dossier.rendez_vous)}.</b> The Shlomo team will confirm the place or the video link.</p>
                    ) : a.dossier.creneaux.length > 0 ? (
                      <>
                        <p className="message"><b>Meet the seller.</b> Pick one of the times it has offered.</p>
                        <Creneau jeton={jeton} creneaux={a.dossier.creneaux} />
                      </>
                    ) : (
                      <p className="message"><b>Meet the seller.</b> It has not given its availability yet: the Shlomo team will be in touch.</p>
                    )}
                  </div>

                  <div className="carte">
                    <p className="message"><b>Your offer.</b> {(a.dossier?.offres ?? []).some((o) => o.reponse === "acceptee") ? "The seller has accepted it. The Shlomo team will contact you to arrange the next steps." : (a.dossier?.offres ?? []).length ? "The seller answers on this page." : "When you are ready, submit a price and your terms."}</p>
                    {a.dossier.offres.map((o) => (
                      <div key={o.id} className="ligne">
                        <span className="quoi"><b>{livres(o.prix)}</b><small>{[o.financement, o.calendrier, o.conditions].filter(Boolean).join(" · ")}</small></span>
                        <span className="ou"><b className={o.reponse === "acceptee" ? "etat fort" : "etat"}>{o.reponse === "acceptee" ? "Accepted by the seller" : o.reponse === "refusee" ? "Declined by the seller" : o.reponse === "a_ameliorer" ? "The seller is looking for a better offer" : "Awaiting the seller's answer"}</b></span>
                      </div>
                    ))}
                    {!a.dossier.offres.some((o) => o.reponse === "acceptee") && <DeposerOffre jeton={jeton} deja={a.dossier.offres.length > 0} />}
                  </div>
                </>
              )}

              <article className="contrat">
                <header className="contrat-tete">
                  <div>
                    <p className="surtitre">Confidentiality agreement</p>
                    <p className="date">{a.accord ? `Signed on ${date(a.accord.signe_le)}` : cession}</p>
                  </div>
                  <span className="essai">Trial version, not legally binding</span>
                </header>
                <div className="parties">
                  <div><span>The buyer</span><b>{a.repreneur}</b><small>{a.accord ? [a.accord.signataire, a.accord.qualite].filter(Boolean).join(", ") : "Represented by the signatory"}</small></div>
                  <div><span>On behalf of the seller</span><b>Shlomo AI</b><small>{a.cedant ? a.cedant.nom : "Named once you have signed and the seller agrees"}</small></div>
                </div>
                <ol className="articles">
                  {ARTICLES.map((x, i) => (
                    <li key={x.titre}><span className="numero">Clause {i + 1}</span><div><b>{x.titre}</b><p>{x.texte}</p></div></li>
                  ))}
                </ol>
                {a.accord ? (
                  <div className="paraphe rempli"><span className="trace-signature">{a.accord.signataire}</span><small>Signed electronically by {a.accord.signataire}, on {date(a.accord.signe_le)}</small></div>
                ) : (
                  <Signer jeton={jeton} decideur={a.decideur ?? ""} />
                )}
              </article>
              {!a.accord && !a.cedant && <PasCelleCi jeton={jeton} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
