import type { Metadata } from "next";
import { lireEntonnoir } from "@/lib/base";
import { direVille, nomLisible } from "@/lib/lieu";
import { registreUKActif } from "@/lib/uk/registre";
import { AGE_DE_TRANSMISSION, ANCIENNETE_MINIMALE, chercherVendeursUK, type ResultatVendeursUK } from "@/lib/uk/vendeurs";
import { Logo } from "@/app/composants/Logo";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
export const metadata: Metadata = { title: "Vendeurs probables — Shlomo AI", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Métiers proposés par défaut : des PME qui se revendent à un concurrent ou à un voisin de filière, là où le moteur trouve bien. */
const METIERS: [string, string][] = [
  ["25620", "Usinage, mécanique de précision"],
  ["33120", "Réparation de machines"],
  ["43210", "Installation électrique"],
  ["43220", "Plomberie, chauffage, climatisation"],
  ["10890", "Autres produits alimentaires"],
  ["46690", "Commerce de gros de machines"],
  ["71122", "Ingénierie, études techniques"],
  ["62020", "Conseil en informatique"],
  ["18129", "Imprimerie"],
  ["49410", "Transport routier de marchandises"],
];

/**
 * Outil des fondateurs : le moteur de Shlomo repère au registre les sociétés qui ont l'âge de passer la main.
 * Pour chacune, un lien vers le rapport que Shlomo écrit sur elle, et la lettre qui le lui présente. Rien n'est envoyé d'ici.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; sic?: string; lieu?: string; depuis?: string }> }) {
  const p = await searchParams;
  const code = p.c ?? "";
  if ((await lireEntonnoir(code).catch(() => null)) === null) {
    return (
      <div className="page"><header className="haut"><a className="logo" href="/"><Logo /></a></header>
        <div className="corps seul"><main className="resultat"><h1>Accès refusé.</h1><p className="sous">Cette page demande le code de pilotage.</p></main></div></div>
    );
  }
  const sic = /^\d{5}$/.test((p.sic ?? "").trim()) ? p.sic!.trim() : "";
  const lieu = (p.lieu ?? "").trim().slice(0, 60);
  const depuis = Math.max(0, Number(p.depuis) || 0);
  let resultat: ResultatVendeursUK | null = null;
  let panne = "";
  if (sic) {
    if (!registreUKActif()) panne = "La clé du registre n'est pas réglée.";
    else resultat = await chercherVendeursUK({ sic, lieu: lieu || undefined, depuis }).catch((e) => ((panne = e instanceof Error ? e.message : "registre"), null));
  }
  const suite = (n: number) => `/vendeurs?${new URLSearchParams({ c: code, sic, lieu, depuis: String(n) })}`;

  return (
    <div className="page">
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul">
        <main className="resultat">
          <div>
            <h1>Qui pourrait vendre.</h1>
            <p className="sous">Sociétés actives, créées il y a au moins {ANCIENNETE_MINIMALE} ans, dont tous les administrateurs ont {AGE_DE_TRANSMISSION} ans ou plus, aux dépôts à jour et à l'actif net positif. Filiales, sociétés dormantes et comptes de grande société écartés. C'est un indice, pas une intention : la lettre ne parle jamais d'âge. Rien n'est envoyé d'ici.</p>
          </div>
          <form className="actions" method="get" action="/vendeurs">
            <input type="hidden" name="c" value={code} />
            <select name="sic" defaultValue={sic}>
              <option value="">Métier (code SIC)</option>
              {METIERS.map(([c, l]) => <option key={c} value={c}>{c} · {l}</option>)}
              {sic && !METIERS.some(([c]) => c === sic) && <option value={sic}>{sic}</option>}
            </select>
            <input name="lieu" defaultValue={lieu} placeholder="Ville ou comté (facultatif)" />
            <button className="bouton petit" type="submit">Chercher</button>
          </form>
          {panne && <p className="sous">Le registre n'a pas pu être lu : {panne}</p>}
          {resultat && (
            <>
              <p className="sous">{resultat.total.toLocaleString("fr-FR")} sociétés de ce métier au registre. {resultat.lues} lues à partir de la {depuis + 1}e, {resultat.ageOk} avec tous leurs administrateurs à {AGE_DE_TRANSMISSION} ans ou plus, {resultat.vendeurs.length} retenues.
                {Object.keys(resultat.ecartees).length > 0 && <> Écartées : {Object.entries(resultat.ecartees).map(([r, n]) => `${r} (${n})`).join(", ")}.</>}</p>
              <div className="tableau-carte">
                <table className="tableau">
                  <thead><tr><th>Société</th><th>Pourquoi</th><th>Priorité</th><th></th></tr></thead>
                  <tbody>
                    {resultat.vendeurs.map((v) => (
                      <tr key={v.societe.siren}>
                        <td><b>{nomLisible(v.societe.nom)}</b><small>{v.societe.siren} · {direVille(v.societe.ville) ?? "?"} {v.societe.codePostal ?? ""}</small><small>{v.dirigeants.map((d) => d.nom).join(", ")}</small></td>
                        <td>{v.indices.map((i) => <small key={i}>{i}</small>)}</td>
                        <td>{v.priorite}</td>
                        <td><a className="lien" target="_blank" rel="noreferrer" href={`/explore?q=${v.societe.siren}`}>Son rapport</a><br /><a className="lien" target="_blank" rel="noreferrer" href={`/lettre-vendeur?c=${code}&s=${v.societe.siren}`}>Sa lettre</a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {resultat.total > depuis + resultat.lues && <div className="actions"><a className="lien" href={suite(depuis + resultat.lues)}>Lire les {resultat.lues} suivantes</a></div>}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
