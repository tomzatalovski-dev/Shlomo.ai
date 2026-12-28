import { paysDeCle } from "@/lib/pays/regles";
import { BaseIndisponible, lirePreparationPoste, proposerCourtier, changerStatut, changerStatutTransmission, transmettreCourtier, type StatutTransmission, lireFiche, fixerCourrielRepreneur, lireEnvois, lirePoste, noterEnvoi, marquerEssai, opposer, purgerContacts, validerQualite, lirePosteDossier, proposerReponse, rattacherInteret, recevoirReponse, traiterEchange, type StatutPresentation } from "@/lib/base";
import { iaActive } from "@/lib/ia";
import { verifier } from "@/lib/negociation/gardefous";
import { VERSION } from "@/lib/negociation/manuel";
import { repondre } from "@/lib/negociation/negociateur";
import { ETAPES, conversation, dossierPour } from "@/lib/negociation/poste";
import { adresseDe, tropDappels } from "@/lib/limite";
import { courrielActif, envoyer, prevenirVendeur } from "@/lib/courriel";
import { composerPremier, composerRelance, destination, habillerEssai, lienCourt } from "@/lib/envoi";
import { sujetPremier } from "@/lib/approche";
import { adresseDeReponse } from "@/lib/reponses";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** « Turner  Butler » et « turner butler » désignent le même cabinet ; une ponctuation ou une casse différente aussi. */
const memeCourtier = (a: string, b: string) => {
  const n = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return n(a) !== "" && n(a) === n(b);
};
const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });
const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Poste de négociation, réservé aux fondateurs (code de pilotage, vérifié par la base à chaque appel).
 * Le négociateur propose, une personne décide. Un premier message ou une relance peut partir d'ici, d'un clic :
 * vers l'équipe pour un dossier d'essai, vers le repreneur seulement si l'envoi réel est ouvert.
 */
export async function POST(requete: Request) {
  if (tropDappels(`poste:${adresseDe(requete)}`, 30)) return refus("Trop d'appels en peu de temps.", 429);
  const c = (await requete.json().catch(() => null)) as Record<string, unknown> | null;
  const code = texte(c?.code, 40);
  const dossier = texte(c?.dossier, 40);
  const siren = texte(c?.siren, 9);
  const action = texte(c?.action, 20);

  try {
    if (action === "opposition") {
      return (await opposer(code, siren, c?.oppose !== false)) ? Response.json({ fait: true }) : refus("Accès refusé.", 403);
    }

    // Passage de main au courtier qui conclut : seulement avec la date de l'accord écrit du dirigeant.
    if (action === "transmettre") {
      const part = Number(c?.part);
      // Le dossier ne part qu'au courtier que le dirigeant a autorisé lui-même, nom tapé, sur sa page de suivi ; la date est celle de cet accord.
      const courtier = texte(c?.courtier, 160);
      const autorise = (await lirePreparationPoste(code, dossier))?.autorisations.find((a) => a.autorise_le && memeCourtier(a.courtier, courtier));
      if (!autorise?.autorise_le) return refus("Ce courtier n'a pas été autorisé par le dirigeant sur sa page de suivi. Proposez-le d'abord (« Proposer un courtier ») et attendez son accord.", 409);
      const id = await transmettreCourtier(code, dossier, {
        courtier: autorise.courtier, courriel: texte(c?.courriel, 250), part: c?.part === "" || c?.part == null || !Number.isFinite(part) ? null : part,
        accordVendeur: autorise.autorise_le.slice(0, 10), note: texte(c?.note, 1000),
      });
      return id ? Response.json({ fait: true, id }) : refus("Transmission refusée : nom du courtier et date de l'accord écrit du vendeur obligatoires.");
    }

    // Shlomo propose un courtier au dirigeant ; c'est lui qui l'autorise, nom tapé, sur sa page de suivi.
    if (action === "proposer_courtier") {
      const id = await proposerCourtier(code, dossier, texte(c?.courtier, 160));
      return id ? Response.json({ fait: true, id }) : refus("Proposition refusée : nom du courtier obligatoire, cinq propositions ouvertes au plus.");
    }

    if (action === "statut_transmission") {
      const statut = texte(c?.statut, 12) as StatutTransmission;
      if (!["transmis", "accepte", "refuse", "conclu", "abandonne"].includes(statut)) return refus("Statut inconnu.");
      if (!(await changerStatutTransmission(code, Number(c?.id), statut))) return refus("Accès refusé.", 403);
      // Vente conclue par le courtier : le repreneur dont le cédant a accepté l'offre passe à « Cession conclue », ce qui arrête la recherche et les relances.
      if (statut === "conclu" && dossier) {
        const d = await lirePosteDossier(code, dossier);
        const acheteurs = d?.presentations.filter((p) => !p.exclu && p.statut !== "conclu" && (p.offres ?? []).some((o) => o.reponse === "acceptee")) ?? [];
        for (const p of acheteurs) await changerStatut(code, dossier, p.siren, "conclu");
        return Response.json({ fait: true, conclus: acheteurs.map((p) => p.nom), rappel: acheteurs.length ? undefined : "Aucune offre acceptée dans ce dossier : notez vous-même « Cession conclue » sur le repreneur qui achète, pour arrêter la recherche." });
      }
      return Response.json({ fait: true });
    }

    if (action === "purge") {
      const n = await purgerContacts(code);
      return n === null ? refus("Accès refusé.", 403) : Response.json({ fait: true, nettoyes: n });
    }

    if (action === "qualite") {
      const etat = texte(c?.etat, 20);
      if (etat !== "validee" && etat !== "refusee" && etat !== "a_verifier") return refus("État inconnu.");
      return (await validerQualite(code, dossier, etat)) ? Response.json({ fait: true }) : refus("Accès refusé.", 403);
    }

    if (action === "essai") {
      return (await marquerEssai(code, dossier, c?.essai === true)) ? Response.json({ fait: true }) : refus("Accès refusé ou dossier introuvable.", 403);
    }

    if (action === "statut") {
      const statut = texte(c?.statut, 30) as StatutPresentation;
      if (!ETAPES.some(([s]) => s === statut)) return refus("Étape inconnue.");
      if (statut === "contacte" || statut === "relance") {
        const d = await lirePosteDossier(code, dossier);
        if (d && d.qualite !== "validee") return refus("Envoi verrouillé : validez d'abord la qualité du signataire du mandat, en haut du dossier.", 423);
      }
      return (await changerStatut(code, dossier, siren, statut)) ? Response.json({ fait: true }) : refus("Accès refusé ou repreneur introuvable.", 403);
    }

    if (action === "courriel") {
      return (await fixerCourrielRepreneur(code, dossier, siren, texte(c?.courriel, 250).toLowerCase())) ? Response.json({ fait: true }) : refus("Adresse refusée, ou accès refusé.", 403);
    }

    if (action === "envoyer" || action === "relancer") {
      const [d, envois, liste] = await Promise.all([lirePosteDossier(code, dossier), lireEnvois(code, dossier), lirePoste(code)]);
      const lui = d?.presentations.find((p) => p.siren === siren && !p.exclu);
      const e = envois?.[siren];
      if (!d || !lui || !e) return refus("Accès refusé ou repreneur introuvable.", 403);
      if (d.qualite !== "validee") return refus("Envoi verrouillé : validez d'abord la qualité du signataire du mandat, en haut du dossier.", 423);
      if (lui.canal !== "a_envoyer" || !lui.message) return refus("Aucun message n'est prêt pour ce repreneur.", 409);
      const dest = destination(liste?.find((x) => x.id === d.id)?.essai ?? false, e.courriel, paysDeCle(siren));
      if ("refus" in dest) return refus(dest.refus, 409);
      if (!courrielActif()) return refus("Le service d'envoi de courriels n'est pas réglé.", 503);
      const lien = lienCourt(origineSure(requete), e.code_court);
      let m: { sujet: string; texte: string };
      if (action === "envoyer") {
        if (lui.statut !== "identifie") return refus("Le premier message est déjà noté comme parti.", 409);
        m = composerPremier(lui.message, lien, sujetPremier({ effectifVendeur: d.fiche?.effectif, metierVendeur: d.fiche?.activite }));
      } else {
        if ((lui.statut !== "contacte" && lui.statut !== "relance") || e.relances >= 2) return refus("Pas de relance possible à cette étape.", 409);
        m = composerRelance(e.relances === 0 ? 1 : 2, { decideur: lui.decideur, premierLe: e.envois[0]?.le, lien });
      }
      const part = dest.essai ? habillerEssai(m, lui.nom, e.courriel) : m;
      if (!(await envoyer(dest.a, part.sujet, part.texte, adresseDeReponse(e.code_court)))) return refus("Le service d'envoi a refusé le message. Rien n'est noté.", 502);
      const note = await noterEnvoi(code, dossier, siren, { genre: action === "envoyer" ? "premier" : "relance", destinataire: dest.a, essai: dest.essai, texte: m.texte });
      return note ? Response.json({ fait: true, essai: dest.essai }) : refus("Le message est parti, mais n'a pas pu être noté : notez l'étape à la main.", 500);
    }

    if (action === "rattacher") {
      return (await rattacherInteret(code, dossier, Number(c?.interet), siren)) ? Response.json({ fait: true }) : refus("Accès refusé ou demande introuvable.", 403);
    }

    if (action === "ecarter") {
      return (await traiterEchange(code, Number(c?.echange), "ecarte")) ? Response.json({ fait: true }) : refus("Cette proposition n'est plus en attente.", 409);
    }

    // La réponse relue part du site, avec l'adresse de réponse propre au repreneur : sa réponse revient dans le poste, pas dans une boîte personnelle.
    if (action === "envoyer_reponse") {
      const envoye = texte(c?.texte, 6000);
      const [d, envois, liste] = await Promise.all([lirePosteDossier(code, dossier), lireEnvois(code, dossier), lirePoste(code)]);
      const lui = d?.presentations.find((p) => p.siren === siren && !p.exclu);
      const e = envois?.[siren];
      const faits = d && e && dossierPour(d, siren, d.jeton_fiche ? (await lireFiche(d.jeton_fiche).catch(() => null))?.presentation : null, lienCourt(origineSure(requete), e.code_court));
      if (!d || !lui || !e || !faits) return refus("Accès refusé ou repreneur introuvable.", 403);
      if (d.qualite !== "validee") return refus("Envoi verrouillé : validez d'abord la qualité du signataire du mandat, en haut du dossier.", 423);
      if (lui.canal === "refus_demarchage") return refus("Ce repreneur a demandé à ne plus être contacté.", 409);
      const recu = [...conversation(lui)].reverse().find((t) => t.de === "repreneur")?.texte ?? "";
      const graves = verifier(envoye, faits, recu).filter((f) => f.grave);
      if (graves.length) return Response.json({ erreur: "Ce texte ne peut pas partir.", fautes: graves }, { status: 422 });
      const dest = destination(liste?.find((x) => x.id === d.id)?.essai ?? false, e.courriel, paysDeCle(siren));
      if ("refus" in dest) return refus(dest.refus, 409);
      if (!courrielActif()) return refus("Le service d'envoi de courriels n'est pas réglé.", 503);
      const m = { sujet: `Re: ${sujetPremier({ effectifVendeur: d.fiche?.effectif, metierVendeur: d.fiche?.activite })}`, texte: envoye };
      const part = dest.essai ? habillerEssai(m, lui.nom, e.courriel) : m;
      if (!(await envoyer(dest.a, part.sujet, part.texte, adresseDeReponse(e.code_court)))) return refus("Le service d'envoi a refusé le message. Rien n'est noté.", 502);
      return (await traiterEchange(code, Number(c?.echange), "envoye", envoye)) ? Response.json({ fait: true, essai: dest.essai }) : refus("Le message est parti, mais n'a pas pu être noté : cliquez « Je l'ai envoyée ».", 500);
    }

    if (action === "envoye") {
      // Le texte a pu être retouché à la main : il repasse par les mêmes garde-fous que celui de l'IA.
      const envoye = texte(c?.texte, 6000);
      const [d, envois] = await Promise.all([lirePosteDossier(code, dossier), lireEnvois(code, dossier)]);
      const e = envois?.[siren];
      const faits = d && dossierPour(d, siren, d.jeton_fiche ? (await lireFiche(d.jeton_fiche).catch(() => null))?.presentation : null, e ? lienCourt(origineSure(requete), e.code_court) : null);
      if (!d || !faits) return refus("Accès refusé ou repreneur introuvable.", 403);
      if (d.qualite !== "validee") return refus("Envoi verrouillé : validez d'abord la qualité du signataire du mandat, en haut du dossier.", 423);
      const recu = [...conversation(d.presentations.find((p) => p.siren === siren)!)].reverse().find((t) => t.de === "repreneur")?.texte ?? "";
      const graves = verifier(envoye, faits, recu).filter((f) => f.grave);
      if (graves.length) return Response.json({ erreur: "Ce texte ne peut pas partir.", fautes: graves }, { status: 422 });
      return (await traiterEchange(code, Number(c?.echange), "envoye", envoye)) ? Response.json({ fait: true }) : refus("Cette proposition n'est plus en attente.", 409);
    }

    if (action === "reponse") {
      const recu = texte(c?.texte, 6000);
      if (recu.length < 2) return refus("Collez la réponse du repreneur.");
      if (!iaActive()) return refus("La clé d'IA n'est pas configurée.", 503);
      if ((await recevoirReponse(code, dossier, siren, recu)) === null) return refus("Accès refusé ou repreneur introuvable.", 403);
      // Relecture après l'enregistrement : les faits (étape, nombre de repreneurs en discussion) tiennent compte de cette réponse.
      const [d, envois] = await Promise.all([lirePosteDossier(code, dossier), lireEnvois(code, dossier)]);
      const lui = d?.presentations.find((p) => p.siren === siren);
      const e = envois?.[siren];
      const faits = d && dossierPour(d, siren, d.jeton_fiche ? (await lireFiche(d.jeton_fiche).catch(() => null))?.presentation : null, e ? lienCourt(origineSure(requete), e.code_court) : null);
      if (!d || !lui || !faits) return refus("Repreneur introuvable.", 404);
      // Le cédant apprend qu'une réponse est arrivée : c'est un fait réel, il le retrouve sur sa page.
      if (lui.jeton_accord) await prevenirVendeur(lui.jeton_accord, origineSure(requete), (n) => `${n} has replied`, (n) => `${n} has replied to our message. Shlomo is preparing the next step; the exchange is on your dashboard.`);
      const r = await repondre(faits, conversation(lui));
      const fautes = [...r.fautes.map((f) => ({ ...f, arretee: false })), ...r.arretees.map((f) => ({ ...f, arretee: true }))];
      const id = await proposerReponse(code, dossier, siren, { texte: r.texte, situation: r.situation, lecture: r.lecture, version: VERSION, fautes, repli: r.repli });
      return Response.json({ fait: id !== null });
    }

    return refus("Action inconnue.");
  } catch (e) {
    return refus("L'opération a échoué. Réessayez dans un instant.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
