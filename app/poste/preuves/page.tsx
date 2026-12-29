import type { Metadata } from "next";
import { lireActes, lireEnvois, lirePosteDossier, lireSuivi } from "@/lib/base";
import { chercherSociete } from "@/lib/registre";
import { construirePreuves } from "@/lib/preuves";
import Imprimer from "./Imprimer";
import { montant } from "@/lib/argent";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Deal file — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * Dossier de transmission, réservé aux fondateurs (code de pilotage) : il se remet tel quel au courtier qui conclut la vente.
 * En anglais, parce que c'est un courtier britannique qui le lit.
 */
const quand = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }) : "—");
const jour = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }) : "—");
const livres = (n: number) => montant(n);

const STATUTS: Record<string, string> = {
  identifie: "Identified", contacte: "Contacted", relance: "Followed up", a_repondu: "Replied", interesse: "Interested", confidentialite_signee: "NDA signed",
  rendez_vous: "Meeting booked", offre: "Offer made", conclu: "Completed", sans_suite: "No further action",
};
const ACTES: Record<string, string> = {
  mandat_signe: "Mandate signed", accord_signe: "NDA signed", nom_autorisee: "Seller allowed their name to be disclosed", nom_refusee: "Seller declined to disclose their name",
  fourchette_validee: "Seller confirmed the price range", rendez_vous_choisi: "Meeting slot chosen", offre_deposee: "Offer submitted", offre_acceptee: "Offer accepted by the seller",
  offre_refusee: "Offer declined by the seller", offre_a_ameliorer: "Seller asked for an improved offer", repreneur_raye: "Seller struck a buyer off the list", repreneur_retabli: "Seller restored a buyer",
  preparation_commencee: "Seller started the broker questionnaire", courtier_autorise: "Seller approved the broker in writing", courtier_refuse: "Seller declined the broker",
};
const VALIDATION = { a_verifier: "pending", validee: "confirmed", refusee: "refused" } as const;
const VERDICT_EN = { conforme: "Passed", a_verifier: "Passed with points to check", refuse: "Refused" } as const;

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <div className="page">
      <header className="haut"><a className="logo" href="/"><Logo /></a><span className="repere">Deal file</span></header>
      <div className="corps seul banc"><main className="resultat">{children}</main></div>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; d?: string }> }) {
  const { c: code = "", d: id = "" } = await searchParams;
  const d = await lirePosteDossier(code, id).catch(() => null);
  if (!d) return <Cadre><h1>Access denied.</h1><p className="sous">This page needs the founders' code and a file that authorises approaches.</p></Cadre>;
  const [suivi, envois, actes, registre] = await Promise.all([
    lireSuivi(d.jeton).catch(() => null),
    lireEnvois(code, id).catch(() => null),
    lireActes(code, id).catch(() => null),
    chercherSociete(d.siren).catch(() => null),
  ]);
  const p = construirePreuves({ dossier: d, suivi, envois: envois ?? {}, actes: actes ?? [], registre });
  const s = p.securite;

  return (
    <Cadre>
      <div>
        <h1>Deal file: {p.societe.nom}</h1>
        <p className="sous">
          Everything that shows this sale was originated by Shlomo AI, in one document: the signed mandate, the security check of the signatory,
          every buyer introduced and every exchange, each with the date recorded at the time it happened. Generated on {quand(p.genere_le)}.
        </p>
        <div className="actions sans-impression"><Imprimer /><a className="lien" href={`/poste?c=${code}&d=${id}`}>Back to the file</a></div>
      </div>

      <div className="carte">
        <p className="source">1 · The company</p>
        <ul className="faits">
          <li>{p.societe.nom}, company no. {p.societe.numero}{p.societe.adresse ? `, ${p.societe.adresse}` : ""}.</li>
          <li>Current directors at Companies House: {p.societe.dirigeants.join("; ") || "none listed"}.</li>
          <li>Persons with significant control: {p.societe.proprietaires.join("; ") || "none listed"}.</li>
        </ul>
        <p className="source">Read live from Companies House when this file was generated.</p>
      </div>

      <div className="carte">
        <p className="source">2 · The mandate</p>
        <ul className="faits">
          <li>Mandate{p.mandat.numero ? ` no. ${String(p.mandat.numero).padStart(4, "0")}` : ""}{p.mandat.version ? `, version ${p.mandat.version}` : ""}, signed electronically by {p.mandat.signataire ?? "—"} on {quand(p.mandat.signe_le)}{p.mandat.courriel ? ` (${p.mandat.courriel})` : ""}.</li>
          <li>Valid until {jour(p.mandat.echeance)}. Approach on the seller's behalf: {p.mandat.approche_autorisee ? "authorised" : "not authorised"}.</li>
          <li>Fee: no commission from the owner to Shlomo (mandates signed from 9 December 2026). Mandates signed from 29 December 2026 provide for a one-off £49 when approaches start, refundable; Shlomo is paid by the completing broker under its introducer agreement. Earlier test mandates carried a 5% fee.</li>
          <li className={p.mandat.validation_equipe === "validee" ? "" : "alerte"}>Signatory check by the Shlomo team: {VALIDATION[p.mandat.validation_equipe]}.</li>
        </ul>
      </div>

      <div className="carte">
        <p className="source">3 · Security check of the signatory, run automatically before the signature was accepted</p>
        {s ? (
          <>
            <p className="message"><b>{VERDICT_EN[s.verdict]}</b> on {quand(s.fait_le)}, against {s.source} (check version {s.version}).</p>
            <ul className="faits">{s.points.map((x) => <li key={x.code} className={x.niveau}>{x.en ?? x.texte}</li>)}</ul>
            <p className="source">The check matches the typed name to the register; it does not on its own prove the identity of the person who signed.</p>
          </>
        ) : <p className="message">This mandate was signed before the automatic check existed (7 December 2026).</p>}
      </div>

      <div className="carte">
        <p className="source">4 · Buyers introduced by Shlomo ({p.repreneurs.length})</p>
        {p.repreneurs.length === 0 && <p className="message">No buyer has been contacted yet.</p>}
        {p.repreneurs.map((r) => (
          <div key={r.numero} className="ligne" style={{ display: "block" }}>
            <span className="quoi">
              <b>{r.nom}</b> <small>company no. {r.numero}{r.ville ? `, ${r.ville}` : ""}{r.exclu ? " · struck off by the seller" : ""}</small>
            </span>
            <ul className="faits">
              <li>Listed to the seller on {quand(r.presente_le)}. First contact by Shlomo: {quand(r.premier_contact)}{r.relances ? `, ${r.relances} follow-up${r.relances > 1 ? "s" : ""}` : ""}.</li>
              <li>Stage: {STATUTS[r.statut] ?? r.statut}{r.statut_le ? ` since ${quand(r.statut_le)}` : ""}.</li>
              {r.accord && <li>NDA signed by {r.accord.signataire}{r.accord.qualite ? `, ${r.accord.qualite}` : ""}, on {quand(r.accord.signe_le)}.</li>}
              {r.rendez_vous && <li>Meeting: {quand(r.rendez_vous)}.</li>}
              {r.offres.map((o, i) => <li key={i}>Offer of {livres(o.prix)} on {quand(o.deposee_le)}{o.reponse ? `, ${o.reponse === "acceptee" ? "accepted" : o.reponse === "refusee" ? "declined" : "improvement requested"}` : ""}.</li>)}
            </ul>
            {r.echanges.length > 0 && (
              <details>
                <summary>{r.echanges.length} message{r.echanges.length > 1 ? "s" : ""} exchanged</summary>
                {r.echanges.map((x, i) => (
                  <p key={i} className="source" style={{ whiteSpace: "pre-wrap" }}><b>{x.de === "buyer" ? "Buyer" : "Shlomo"}, {quand(x.le)}:</b> {x.texte}</p>
                ))}
              </details>
            )}
          </div>
        ))}
      </div>

      <div className="carte">
        <p className="source">5 · Event log, written by the database at the moment of each act</p>
        {p.journal.length === 0 ? <p className="message">No act recorded yet.</p> : (
          <ul className="faits">{p.journal.map((a, i) => <li key={i}>{quand(a.le)} · {ACTES[a.acte] ?? a.acte}{a.repreneur ? ` · ${a.repreneur}` : ""}</li>)}</ul>
        )}
      </div>

    </Cadre>
  );
}
