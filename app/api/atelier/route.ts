import { clore, ouvrir } from "@/lib/compteur";
import { BaseIndisponible, jetonValide, lireSuivi, noterConsommation } from "@/lib/base";
import { fluxEvenements } from "@/lib/flux";
import { etatDe, preparerDossier } from "@/lib/preparation";
import { messagePlafond, plafondAtteint, tropVite } from "@/lib/limite";
import type { EvenementAtelier } from "@/lib/types";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Préparation des approches, montrée en direct au vendeur après sa signature. Le travail est dans lib/preparation.ts.
 * Fermer la page n'arrête rien : la préparation va au bout, et la page rouverte retrouve ce qui est fait.
 */
export async function GET(requete: Request) {
  const jeton = new URL(requete.url).searchParams.get("d") ?? "";
  return fluxEvenements<EvenementAtelier>(async ({ dire }) => {
    const releve = ouvrir();
    let numero = "";
    try {
      if (!jetonValide(jeton)) return dire({ type: "erreur", message: "This link is not recognised." });
      if (tropVite("atelier", requete)) return dire({ type: "erreur", message: "Too many requests in a short time. Try again in a minute." });
      const plafond = await plafondAtteint("atelier", requete);
      if (plafond) return dire({ type: "erreur", message: messagePlafond(plafond) });

      const suivi = await lireSuivi(jeton);
      if (!suivi) return dire({ type: "erreur", message: "This link is not recognised." });
      if (!suivi.mandat?.autorisation_approche) return dire({ type: "erreur", message: "You have not authorised us to approach buyers: no message is prepared." });
      numero = suivi.societe.siren;

      dire({
        type: "plan",
        societe: suivi.societe.nom,
        lignes: suivi.presentations.map((p) => ({ siren: p.siren, nom: p.nom, rang: p.rang, ville: p.ville, effectif: p.effectif, etat: etatDe(p), decideur: p.decideur, qualite: p.qualite, message: p.message, site: p.site, signaux: p.signaux })),
      });
      // Temps écoulé avant la fin : on ferme sans « fin », et la page se reconnecte d'elle-même pour la suite.
      if (await preparerDossier({ jeton, suivi, origine: origineSure(requete), dire })) dire({ type: "fin" });
    } catch (e) {
      dire({ type: "erreur", message: e instanceof BaseIndisponible ? "Your file is temporarily unavailable. Reload the page in a few minutes." : "Something unexpected interrupted the preparation. Reload the page." });
    } finally {
      await noterConsommation("atelier", numero, clore(releve));
    }
  });
}
