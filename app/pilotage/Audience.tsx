import type { Audience as Donnees } from "@/lib/base";

const PAGES: Record<string, string> = {
  "/": "Accueil", "/explore": "Analyse d'une société", "/brokers": "Page courtiers", "/buy": "Page repreneurs", "/accountant": "Page comptables", "/a-propos": "À propos",
  "/conditions": "Conditions", "/confidentialite": "Confidentialité", "/mentions-legales": "Mentions légales", "/retrouver": "Retrouver son dossier",
  "/suivi": "Suivi d'un dossier", "/suivi/mandat": "Mandat signé", "/accord": "Accord courtier", "/fiche": "Présentation au repreneur",
};
const nomPays = (code: string) => {
  if (code === "?") return "Inconnu";
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};
const heure = (iso: string) => new Date(iso).toLocaleString("fr-BE", { timeZone: "Europe/Brussels", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const jourCourt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-BE", { day: "numeric", month: "short", timeZone: "UTC" });
const source = (s: string) => (s === "direct" ? "Direct ou courriel" : s);

function Liste({ titre, lignes }: { titre: string; lignes: [string, number][] }) {
  const max = Math.max(1, ...lignes.map(([, n]) => n));
  return (
    <div className="aud-liste">
      <p className="source">{titre}</p>
      {lignes.length === 0 ? <p className="aud-vide">Rien pour l'instant.</p> : (
        <ul>
          {lignes.slice(0, 8).map(([nom, n]) => (
            <li key={nom}><span className="aud-nom">{nom}</span><span className="aud-jauge"><i style={{ width: `${(n / max) * 100}%` }} /></span><b>{n}</b></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Audience du site public : qui vient, d'où, sur quelles pages. Les visites de l'équipe et les robots ne sont pas comptés. */
export function Audience({ a }: { a: Donnees }) {
  const max = Math.max(1, ...a.jours.map((j) => j.visiteurs));
  return (
    <>
      <div>
        <h1>Qui vient sur le site.</h1>
        <p className="sous">Trente derniers jours, heure de Bruxelles. Compté sans cookie : robots, aperçus de liens et appareils de l'équipe exclus (cet appareil n'est plus compté depuis que tu as ouvert cette page). Le comptage a commencé le 14 décembre 2026.</p>
      </div>
      <div className="aud-tuiles">
        <div className="chiffre"><span>Visiteurs aujourd'hui</span><b>{a.total.aujourdhui}</b></div>
        <div className="chiffre"><span>Visiteurs, 7 derniers jours</span><b>{a.total.sept}</b></div>
        <div className="chiffre"><span>Visiteurs, 30 jours</span><b>{a.total.visiteurs}</b></div>
        <div className="chiffre"><span>Pages vues, 30 jours</span><b>{a.total.pages}</b></div>
      </div>

      <div className="carte">
        <p className="source">Visiteurs par jour</p>
        <div className="aud-barres" role="img" aria-label="Visiteurs par jour sur trente jours">
          {a.jours.map((j) => (
            <div key={j.jour} className="aud-col" title={`${jourCourt(j.jour)} : ${j.visiteurs} visiteur${j.visiteurs > 1 ? "s" : ""}, ${j.pages} page${j.pages > 1 ? "s" : ""} vue${j.pages > 1 ? "s" : ""}`}>
              <i style={{ height: j.visiteurs ? `${Math.max(4, (j.visiteurs / max) * 100)}%` : 0 }} />
            </div>
          ))}
        </div>
        <div className="aud-axe"><span>{a.jours[0] && jourCourt(a.jours[0].jour)}</span><span>max {max}</span><span>aujourd'hui</span></div>
      </div>

      <div className="carte">
        <p className="source">Visites de la page courtiers (shlomo.uk/brokers)</p>
        {a.courtiers.length === 0 ? <p className="aud-vide">Personne n'a encore ouvert la page courtiers depuis le début du comptage.</p> : (
          <table className="aud-table">
            <thead><tr><th>Quand</th><th>D'où</th><th>Arrivé par</th><th>Appareil</th><th>Pages vues</th></tr></thead>
            <tbody>
              {a.courtiers.map((c, i) => (
                <tr key={i}><td>{heure(c.le)}</td><td>{[c.ville, c.pays && nomPays(c.pays)].filter(Boolean).join(", ") || "Inconnu"}</td><td>{c.source === "direct" ? "Direct ou courriel" : c.source}</td><td>{c.appareil}</td><td>{c.pages}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="aud-note">Une ligne par visiteur et par jour. Le site ne sait pas qui est la personne : la ville et l'heure, rapprochées de l'envoi d'un message, donnent un indice.</p>
      </div>

      <div className="aud-grille">
        <Liste titre="Pages les plus vues" lignes={a.pages.map((p) => [PAGES[p.chemin] ?? p.chemin, p.vues])} />
        <Liste titre="D'où viennent les visiteurs" lignes={a.sources.map((s) => [source(s.source), s.visiteurs])} />
        <Liste titre="Pays" lignes={a.pays.map((p) => [nomPays(p.pays), p.visiteurs])} />
        <Liste titre="Appareil" lignes={a.appareils.map((p) => [p.appareil, p.visiteurs])} />
      </div>
    </>
  );
}
