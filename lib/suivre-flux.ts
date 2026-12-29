/**
 * Écoute, dans le navigateur, un flux du serveur (lib/flux.ts). Si la connexion tombe avant le premier événement (réseau du téléphone
 * qui bascule, serveur qui se réveille), on réessaie deux fois sans rien dire. Après, l'écran a déjà raconté une partie du travail :
 * le rejouer en double serait pire, on le dit. Rend la fonction qui arrête l'écoute.
 */
export const REPRISES = [800, 2_500];

export function suivreFlux<E>(url: string, dernier: (e: E) => boolean, jouer: (e: E) => void, coupure: () => void, Source: typeof EventSource = EventSource): () => void {
  let flux: EventSource;
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let recu = false;
  let essais = 0;
  const ouvrir = () => {
    flux = new Source(url);
    let termine = false;
    flux.onmessage = (m) => {
      recu = true;
      const e = JSON.parse(m.data) as E;
      if (dernier(e)) {
        termine = true;
        flux.close();
      }
      jouer(e);
    };
    flux.onerror = () => {
      flux.close();
      if (termine) return;
      const attente = recu ? undefined : REPRISES[essais++];
      if (attente === undefined) coupure();
      else minuterie = setTimeout(ouvrir, attente);
    };
  };
  ouvrir();
  return () => {
    clearTimeout(minuterie);
    flux.close();
  };
}
