import { dateDeRetour, lignesDeChasse, type Chasse as DonneesChasse } from "@/lib/chasse";
import { nomLisible } from "@/lib/lieu";

/** Le journal de chasse : ce que Shlomo a fait ces sept derniers jours, chaque nombre recompté dans la base. */
export function Chasse({ c }: { c: DonneesChasse }) {
  return (
    <section className="chasse" aria-label="This week">
      <h2>Your last seven days with Shlomo</h2>
      <ul className="chasse-chiffres">{lignesDeChasse(c).map((l) => <li key={l}>{l}</li>)}</ul>
      {c.cercle && <p className="chasse-note">Searching now: {c.cercle}.</p>}
      {c.appris.length > 0 && (
        <div className="chasse-bloc">
          <h3>What the buyers who said no have taught us</h3>
          <ul>{c.appris.map((a) => <li key={a.raison}><span>{a.raison}</span><b>{a.nombre}</b></li>)}</ul>
          <p className="chasse-note">Shlomo adjusts the search to it: no more trades they say are not theirs, and the closest buyers first when distance is the issue.</p>
        </div>
      )}
      {c.retours.length > 0 && (
        <div className="chasse-bloc">
          <h3>Buyers Shlomo will go back to</h3>
          <ul>{c.retours.slice(0, 5).map((r) => <li key={r.nom}><span>{nomLisible(r.nom)}</span><b>{dateDeRetour(r.le)}</b></li>)}</ul>
        </div>
      )}
    </section>
  );
}
