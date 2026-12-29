import type { Metadata } from "next";
import { lireActes, lireEnvois, lirePosteDossier, lirePreparationPoste, lireSuivi } from "@/lib/base";
import { chercherSociete } from "@/lib/registre";
import { construirePreuves } from "@/lib/preuves";
import { qualifier } from "@/lib/qualification";
import { CALENDRIERS, LOCAUX, OBJETS, PIECES, RAISONS, SANS_LUI, chiffres, enUnePhrase, manques, repereValeur } from "@/lib/dossier-courtier";
import Imprimer from "./Imprimer";
import Pieces from "./Pieces";
import { montant } from "@/lib/argent";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Broker pack — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * Dossier courtier, réservé aux fondateurs (code de pilotage) : ce que reçoit le courtier qui conclut, en un seul document imprimable.
 * Trois parties (doc du 9 déc. 2026) : la fiche d'une page, les pièces du vendeur, la preuve que le client vient de Shlomo.
 * En anglais. Un chiffre absent reste absent : la page dit ce qui manque au lieu de le deviner.
 */
const quand = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }) : "—");
const livres = (n?: number) => (n === undefined ? "—" : montant(n));
const STATUTS: Record<string, string> = {
  identifie: "Identified", contacte: "Contacted", relance: "Followed up", a_repondu: "Replied", interesse: "Interested", confidentialite_signee: "NDA signed",
  rendez_vous: "Meeting booked", offre: "Offer made", conclu: "Completed", sans_suite: "No further action",
};
const VERDICT_EN = { conforme: "passed", a_verifier: "passed with points to check", refuse: "refused" } as const;

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <div className="page">
      <header className="haut"><a className="logo" href="/"><Logo /></a><span className="repere">Broker pack · confidential</span></header>
      <div className="corps seul banc"><main className="resultat">{children}</main></div>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; d?: string }> }) {
  const { c: code = "", d: id = "" } = await searchParams;
  const d = await lirePosteDossier(code, id).catch(() => null);
  if (!d) return <Cadre><h1>Access denied.</h1><p className="sous">This page needs the founders' code and a file that authorises approaches.</p></Cadre>;
  const [suivi, envois, actes, registre, prep] = await Promise.all([
    lireSuivi(d.jeton).catch(() => null),
    lireEnvois(code, id).catch(() => null),
    lireActes(code, id).catch(() => null),
    chercherSociete(d.siren).catch(() => null),
    lirePreparationPoste(code, id).catch(() => null),
  ]);
  const preuves = construirePreuves({ dossier: d, suivi, envois: envois ?? {}, actes: actes ?? [], registre });
  const p = prep?.reponses ?? null;
  const autorisations = prep?.autorisations ?? [];
  const autorise = autorisations.find((a) => a.autorise_le);
  const documents = suivi?.documents ?? [];
  const reste = manques({ preparation: p, fourchette: d.fourchette, documents: documents.length, autorisations, validationEquipe: d.qualite ?? "a_verifier" });
  const lignes = chiffres(p, registre?.finances ?? []);
  const repere = repereValeur(p, registre?.finances ?? []);
  const repreneurs = d.presentations.filter((r) => !r.exclu).sort((a, b) => a.rang - b.rang);
  const avances = repreneurs.filter((r) => !["identifie", "contacte", "relance", "sans_suite"].includes(r.statut));
  // Fiche par repreneur engagé : les comptes du repreneur au registre (cinq au plus, le registre limite les appels).
  const fiches = await Promise.all(avances.slice(0, 5).map(async (r) => {
    const societe = await chercherSociete(r.siren).catch(() => null);
    return { r, q: qualifier({ accord: r.accord, offres: r.offres, signaux: r.signaux, societe, fourchette: d.fourchette }) };
  }));
  const phrase = enUnePhrase({ nom: d.nom, anneeCreation: registre?.anneeCreation, ville: d.fiche?.ville ?? registre?.ville, region: d.fiche?.region ?? registre?.region, activite: d.fiche?.activiteExacte ?? d.fiche?.activite }, p);

  return (
    <Cadre>
      <div>
        <h1>Broker pack: {d.nom}</h1>
        <p className="sous">{phrase}</p>
        <p className="source">
          Prepared by Shlomo AI on {quand(new Date().toISOString())}.
          {autorise ? ` Shared with ${autorise.courtier} with the owner's written approval of ${quand(autorise.autorise_le)}.` : " Not yet approved by the owner for any broker: do not send."}
        </p>
        <div className="actions sans-impression"><Imprimer /><a className="lien" href={`/poste?c=${code}&d=${id}`}>Back to the file</a><a className="lien" href={`/poste/preuves?c=${code}&d=${id}`}>Full evidence file</a></div>
      </div>

      {reste.length > 0 && (
        <div className="carte">
          <p className="source">Still to come</p>
          <ul className="faits">{reste.map((m) => <li key={m.cle} className="alerte">{m.texte}</li>)}</ul>
        </div>
      )}

      <div className="carte">
        <p className="source">1 · The business at a glance</p>
        <ul className="faits">
          <li>Company no. {d.siren}{registre?.adresse ? `, registered office ${registre.adresse}` : ""}.</li>
          <li>Reason for sale: {p?.raison ? RAISONS[p.raison] : "—"}{p?.raisonDetail ? ` (“${p.raisonDetail}”)` : ""}. Timing: {p?.calendrier ? CALENDRIERS[p.calendrier] : "—"}.</li>
          <li>For sale: {p?.objet ? OBJETS[p.objet] : "—"}.</li>
          <li>Owner's price range: {d.fourchette ? `${livres(d.fourchette.bas)} to ${livres(d.fourchette.haut)}` : "—"}.{repere ? ` Shlomo guide: ${livres(repere.bas)} to ${livres(repere.haut)}, 4 to 8 times average ${repere.base === "adjusted" ? "adjusted" : "filed"} profit; not a valuation.` : ""}</li>
          <li>Staff: {p?.salaries ?? "—"}. Owner works {p?.joursDirigeant ?? "—"} days a week; could run a month without the owner: {p?.sansLui ? SANS_LUI[p.sansLui] : "—"}.</li>
          <li>Largest customer: {p?.plusGrosClient !== undefined ? `${p.plusGrosClient}% of turnover` : "—"}. Premises: {p?.locaux ? LOCAUX[p.locaux] : "—"}{p?.locaux === "loue" && p.finBail ? `, lease ends ${p.finBail}` : ""}.</li>
        </ul>
        {p?.pointsForts && <><p className="source">Strengths, in the owner's words</p><p className="message" style={{ whiteSpace: "pre-wrap" }}>{p.pointsForts}</p></>}
        {p?.risques && <><p className="source">Points a buyer will ask about, in the owner's words</p><p className="message" style={{ whiteSpace: "pre-wrap" }}>{p.risques}</p></>}
      </div>

      <div className="carte">
        <p className="source">2 · Financials</p>
        {lignes.length === 0 ? <p className="message">No figures yet: the company files abridged accounts and the owner has not given them.</p> : (
          <table className="tableau">
            <thead><tr><th>Year</th><th>Turnover</th><th>Net profit</th><th>Adjusted profit</th><th>Source</th></tr></thead>
            <tbody>{lignes.map((l) => <tr key={l.annee}><td>{l.annee}</td><td>{livres(l.chiffreAffaires)}</td><td>{livres(l.benefice)}</td><td>{livres(l.retraite)}</td><td>{l.source === "seller" ? "Owner" : "Filed accounts"}</td></tr>)}</tbody>
          </table>
        )}
        {(p?.annees ?? []).filter((a) => a.detailRetraitements).map((a) => <p key={a.annee} className="source">Adjustments {a.annee}: {a.detailRetraitements}</p>)}
        <p className="source">Owner's figures are declared, not audited; the accounts themselves are listed below.</p>
      </div>

      <div className="carte">
        <p className="source">3 · Documents</p>
        <ul className="faits">{(Object.entries(PIECES) as [keyof typeof PIECES, string][]).map(([cle, texte]) => <li key={cle} className={p?.pieces.includes(cle) ? "" : "alerte"}>{p?.pieces.includes(cle) ? "Provided" : "To come"}: {texte}</li>)}</ul>
        {documents.length > 0 && (
          <>
            <p className="source">Files uploaded by the owner ({documents.length}), sent with this pack as a separate archive:</p>
            <Pieces code={code} dossier={id} nom={d.nom} documents={documents} />
          </>
        )}
      </div>

      <div className="carte">
        <p className="source">4 · Buyers already identified by Shlomo ({repreneurs.length}, {avances.length} engaged)</p>
        {repreneurs.length === 0 ? <p className="message">None yet.</p> : (
          <table className="tableau">
            <thead><tr><th>#</th><th>Buyer</th><th>Stage</th></tr></thead>
            <tbody>{repreneurs.slice(0, 15).map((r) => <tr key={r.siren}><td>{r.rang}</td><td>{r.nom}{r.ville ? `, ${r.ville}` : ""} <small>({r.siren})</small></td><td>{STATUTS[r.statut] ?? r.statut}</td></tr>)}</tbody>
          </table>
        )}
        {fiches.map(({ r, q }) => (
          <div key={r.siren} className="fiche-repreneur">
            <p className="source"><strong>{r.nom}</strong>{r.decideur ? `, ${r.decideur}${r.qualite ? ` (${r.qualite})` : ""}` : ""} · {STATUTS[r.statut] ?? r.statut} · {q.resume}</p>
            <ul className="faits">{q.points.map((pt) => <li key={pt.cle} className={pt.etat === "ok" ? "" : pt.etat}>{pt.texte}</li>)}</ul>
            {q.questions.length > 0 && <><p className="source">To ask this buyer</p><ul className="faits">{q.questions.map((t) => <li key={t} className="question">{t}</li>)}</ul></>}
          </div>
        ))}
        {avances.length > 5 && <p className="source">{avances.length - 5} more engaged buyers: see the full file.</p>}
        <p className="source">Buyers were approached without the seller's name. Ability to pay is read from the buyer's own filed accounts; funding and timing are the buyer's words. Shlomo keeps working the list after hand-over.</p>
      </div>

      <div className="carte">
        <p className="source">5 · Origin and consent</p>
        <ul className="faits">
          <li>Mandate{preuves.mandat.numero ? ` no. ${String(preuves.mandat.numero).padStart(4, "0")}` : ""} signed by {preuves.mandat.signataire ?? "—"} on {quand(preuves.mandat.signe_le)}.</li>
          <li>Signatory checked against Companies House: {preuves.securite ? `${VERDICT_EN[preuves.securite.verdict]} on ${quand(preuves.securite.fait_le)}` : "signed before the automatic check existed"}. Shlomo team check: {d.qualite === "validee" ? "confirmed" : "pending"}.</li>
          {autorisations.map((a) => <li key={a.id}>Broker {a.courtier}: proposed {quand(a.propose_le)}; {a.autorise_le ? `approved in writing by ${a.signataire} on ${quand(a.autorise_le)}` : a.refuse_le ? `declined on ${quand(a.refuse_le)}` : "awaiting the owner's answer"}.</li>)}
          <li>{preuves.journal.length} dated events and {preuves.repreneurs.length} buyer introductions are recorded in the full evidence file.</li>
        </ul>
        <p className="source">Confidential. Not to be passed to any buyer before they sign a confidentiality agreement.</p>
      </div>
    </Cadre>
  );
}
