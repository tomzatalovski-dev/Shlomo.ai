import type { DossierPoste, RepreneurPoste, StatutPresentation } from "../base";
import type { Dossier } from "./gardefous";
import type { Tour } from "./negociateur";
import { REGIONS } from "../fiche";
import { direCreneau } from "../creneaux";

/** Étapes d'un repreneur, dans l'ordre. C'est la ligne unique que lisent le poste, le suivi du vendeur et le négociateur. */
export const ETAPES: [StatutPresentation, string][] = [
  ["identifie", "À contacter"],
  ["contacte", "Contacté"],
  ["relance", "Relancé"],
  ["a_repondu", "A répondu"],
  ["interesse", "Intéressé"],
  ["confidentialite_signee", "Confidentialité signée"],
  ["rendez_vous", "Rendez-vous"],
  ["offre", "Offre remise"],
  ["conclu", "Cession conclue"],
  ["sans_suite", "Sans suite"],
];

const EN_DISCUSSION: StatutPresentation[] = ["a_repondu", "interesse", "confidentialite_signee", "rendez_vous", "offre"];

/**
 * Les faits que le négociateur et les garde-fous ont le droit d'utiliser pour ce repreneur.
 * Tout vient de la base : le nombre de repreneurs en discussion et d'offres est compté, jamais supposé.
 * La fourchette est celle que le vendeur a validée lui-même ; sans elle, aucun montant ne peut partir.
 * Le nom du vendeur n'est permis que si ce repreneur a signé l'accord et que le vendeur a donné son feu vert.
 * `lienPage` : le lien court de la page du repreneur (lib/envoi.ts, lienCourt), posé sous chaque réponse.
 */
export function dossierPour(d: DossierPoste, siren: string, presentation?: string | null, lienPage?: string | null): Dossier | null {
  const lui = d.presentations.find((p) => p.siren === siren && !p.exclu);
  if (!lui) return null;
  const autres = d.presentations.filter((p) => !p.exclu && p.siren !== siren);
  const derniere = derniereOffre(lui);
  return {
    vendeur: { nom: d.nom, ville: d.fiche?.ville ?? "", site: d.fiche?.site ?? undefined },
    activite: d.fiche?.activite ?? "",
    // Le registre donne un code de région : le négociateur reçoit le nom.
    region: REGIONS[d.fiche?.region ?? ""] ?? "",
    effectif: d.fiche?.effectif ?? "",
    ...(presentation ? { presentation: presentation.slice(0, 1800) } : {}),
    fourchette: d.fourchette && d.fourchette.bas > 0 && d.fourchette.haut >= d.fourchette.bas ? { bas: d.fourchette.bas, haut: d.fourchette.haut } : null,
    accordSigne: Boolean(lui.accord) && lui.revelation === "autorisee",
    accordEnAttente: Boolean(lui.accord) && lui.revelation !== "autorisee",
    repreneursActifs: 1 + autres.filter((p) => EN_DISCUSSION.includes(p.statut)).length,
    offresRecues: d.presentations.filter((p) => !p.exclu && (p.offres?.length ?? 0) > 0).length,
    echeance: null,
    // Seuls les créneaux encore libres sont proposés, et seulement quand le nom est déjà communiqué : avant, il n'y a pas de rencontre avec le cédant.
    creneaux: lui.accord && lui.revelation === "autorisee" ? (d.creneaux ?? []).filter((c) => !d.presentations.some((p) => p.siren !== siren && p.rendez_vous === c)).map(direCreneau) : [],
    offresDuRepreneur: (lui.offres ?? []).map((o) => o.prix),
    ...(lui.rendez_vous && lui.revelation === "autorisee" ? { rendezVousPris: direCreneau(lui.rendez_vous) } : {}),
    ...(derniere ? { derniereOffre: derniere } : {}),
    ...(lienPage ? { lienPage } : {}),
  };
}

/** La conversation telle qu'elle a réellement eu lieu : le premier message, puis ce qui a été reçu et envoyé. */
export function conversation(p: RepreneurPoste): Tour[] {
  const tours: Tour[] = [];
  if (p.message) tours.push({ de: "shlomo", texte: p.message });
  for (const e of p.echanges) if (e.etat === "recu" || e.etat === "envoye") tours.push({ de: e.de, texte: e.texte });
  return tours;
}

const REPONSES: Record<string, string> = { acceptee: "le cédant l'a acceptée", refusee: "le cédant l'a refusée", a_ameliorer: "le cédant demande une meilleure offre" };

/** La dernière offre du repreneur telle que la base la garde, avec la réponse du cédant dite en clair. */
export function derniereOffre(p: RepreneurPoste): Dossier["derniereOffre"] {
  const o = [...(p.offres ?? [])].sort((a, b) => a.deposee_le.localeCompare(b.deposee_le)).at(-1);
  if (!o) return undefined;
  return {
    prix: o.prix,
    ...(o.financement ? { financement: o.financement } : {}),
    ...(o.calendrier ? { calendrier: o.calendrier } : {}),
    ...(o.conditions ? { conditions: o.conditions } : {}),
    ...(o.reponse ? { reponse: REPONSES[o.reponse] } : {}),
  };
}
