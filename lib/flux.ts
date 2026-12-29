/**
 * Un flux d'événements vers le navigateur (analyse, repreneurs, préparation des approches), écrit une seule fois.
 * Le visiteur peut fermer l'onglet ou verrouiller son téléphone à tout moment : écrire dans un flux fermé lève une erreur,
 * qui arrêtait le travail en cours. Ici, on cesse simplement d'écrire ; c'est au travail de décider s'il continue (`parti()`).
 */
export type Flux<E> = { dire: (e: E) => void; parti: () => boolean };

export function fluxEvenements<E>(travail: (flux: Flux<E>) => Promise<void>): Response {
  const encodeur = new TextEncoder();
  let ouvert = true;
  const corps = new ReadableStream<Uint8Array>({
    async start(controleur) {
      const dire = (e: E) => {
        if (!ouvert) return;
        try {
          controleur.enqueue(encodeur.encode(`data: ${JSON.stringify(e)}\n\n`));
        } catch {
          ouvert = false;
        }
      };
      try {
        await travail({ dire, parti: () => !ouvert });
      } catch (e) {
        console.error("Flux interrompu :", e instanceof Error ? e.message : e);
      } finally {
        if (ouvert) {
          ouvert = false;
          try { controleur.close(); } catch {}
        }
      }
    },
    cancel() {
      ouvert = false;
    },
  });
  return new Response(corps, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
