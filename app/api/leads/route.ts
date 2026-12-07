import { BaseIndisponible, changerStatutVendeur, suivreVendeur, trierReponse } from "@/lib/base";
import { ETAPE_VENDEUR } from "@/lib/centre";
import { adresseDe, tropDappels } from "@/lib/limite";
import { chercherSociete } from "@/lib/registre";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });
const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Gestes du centre de commande, réservés aux fondateurs (code de pilotage vérifié par la base à chaque appel). */
export async function POST(requete: Request) {
  if (tropDappels(`leads:${adresseDe(requete)}`, 30)) return refus("Trop d'appels en peu de temps.", 429);
  const c = (await requete.json().catch(() => null)) as Record<string, unknown> | null;
  const code = texte(c?.code, 40);
  const action = texte(c?.action, 20);
  try {
    if (action === "vendeur") {
      const numero = texte(c?.numero, 12).toUpperCase().replace(/\s/g, "").padStart(8, "0");
      if (!/^(?:\d{8}|[A-Z]{2}\d{6})$/.test(numero)) return refus("Numéro de société invalide.");
      // Le nom vient du registre : on ne suit que des sociétés qui existent.
      const nom = texte(c?.nom, 200) || (await chercherSociete(numero).catch(() => null))?.nom || "";
      if (!nom) return refus("Société introuvable au registre.", 404);
      return (await suivreVendeur(code, { numero, nom, courriel: texte(c?.courriel, 250).toLowerCase() })) ? Response.json({ fait: true }) : refus("Accès refusé, ou adresse invalide.", 403);
    }
    if (action === "statut_vendeur") {
      const statut = texte(c?.statut, 20);
      if (!(statut in ETAPE_VENDEUR)) return refus("Étape inconnue.");
      return (await changerStatutVendeur(code, texte(c?.numero, 12), statut)) ? Response.json({ fait: true }) : refus("Accès refusé.", 403);
    }
    if (action === "trier") {
      const cible = texte(c?.cible, 60); // « dossier:siren », ou vide pour écarter
      const [dossier, siren] = cible ? cible.split(":") : [null, null];
      return (await trierReponse(code, Number(c?.reponse), dossier ?? null, siren ?? null)) ? Response.json({ fait: true }) : refus("Accès refusé, ou réponse déjà traitée.", 403);
    }
    return refus("Action inconnue.");
  } catch (e) {
    return refus("L'opération a échoué. Réessayez dans un instant.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
