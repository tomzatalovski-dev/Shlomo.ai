import { paysDeCle } from "@/lib/pays/regles";
import { parPlanificateur } from "@/lib/limite";
import { BaseIndisponible, cleServeurValide, coordonneesAChercher, lireDossierServeur, lireFiche, lireOrchestre, lirePoste, noterCoordonneesCherchees, noterEnvoi, proposerReponseServeur, purgerMemoire, type DossierOrchestre, type DossierPoste } from "@/lib/base";
import { iaActive } from "@/lib/ia";
import { VERSION } from "@/lib/negociation/manuel";
import { repondre } from "@/lib/negociation/negociateur";
import { conversation, dossierPour } from "@/lib/negociation/poste";
import { coordonneesActives, estUnePersonne } from "@/lib/coordonnees";
import { trouverAdresse } from "@/lib/trouver-adresse";
import { courrielActif, envoyer } from "@/lib/courriel";
import { composerRelance, destination, envoiReel, equipe, habillerEssai, lienCourt, relancesAuto } from "@/lib/envoi";
import { adresseDeReponse } from "@/lib/reponses";
import { aSuivreEnDetail, composerRefusCedant, composerRelanceConversation, decider, enrichir, estRelance, resumeDuJour, type AFaire } from "@/lib/orchestre";
import { SIGNATURE } from "@/lib/negociation/negociateur";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Le tour du chef d'orchestre. Appelé chaque matin par le planificateur de Vercel (en-tête `Authorization: Bearer CRON_SECRET`),
 * ou à la demande par un fondateur (`?c=` code de pilotage).
 * Il lit tous les dossiers avec la clé du serveur, envoie les relances là où c'est permis, et écrit à l'équipe ce qui attend quelqu'un.
 * Une relance ne part seule que sur un dossier d'essai (vers l'équipe), ou sur un dossier réel si `ENVOI_REEL` et `RELANCES_AUTO` valent « oui ».
 */
export async function GET(requete: Request) {
  const url = new URL(requete.url);
  const secret = process.env.CRON_SECRET;
  const planificateur = parPlanificateur(requete);
  const code = url.searchParams.get("c") ?? "";
  const cle = process.env.CLE_SERVEUR ?? "";
  try {
    if (!planificateur && !(code && (await lirePoste(code)) !== null)) return Response.json({ erreur: "Accès refusé." }, { status: 401 });
    if (!cle || !(await cleServeurValide(cle))) return Response.json({ erreur: "La clé du serveur manque ou n'est pas la bonne." }, { status: 503 });
    // D'abord, l'adresse des décideurs qui n'en ont pas : une seule tentative chacun, quelques-uns par tour.
    const adresses = await chercherAdressesManquantes(cle);
    // Durée de conservation de la mémoire : les leçons de plus de 24 mois s'effacent seules (UK GDPR).
    const memoire_effacee = await purgerMemoire(cle).catch(() => null);
    // Les dossiers où une conversation est engagée sont lus en entier : c'est là que se joue la vente, et un silence doit s'y voir.
    const complets = new Map<string, DossierPoste | null>();
    const dossiers: DossierOrchestre[] = await Promise.all(((await lireOrchestre(cle)) ?? []).map(async (d) => {
      if (!aSuivreEnDetail(d)) return d;
      const complet = await lireDossierServeur(cle, d.id).catch(() => null);
      complets.set(d.id, complet);
      return enrichir(d, complet);
    }));
    const aFaire = decider(dossiers);
    const faites: AFaire[] = [];
    const restantes: AFaire[] = [];
    const sec = url.searchParams.get("sec") === "1";

    for (const x of aFaire) {
      const d = dossiers.find((y) => y.id === x.dossier);
      const p = d?.presentations.find((y) => y.siren === x.siren);
      // Ce qui demande une réponse écrite est préparé dans le poste ; une personne la relit et l'envoie.
      if (d && p && !sec && (x.action === "relance_conversation" || x.action === "prevenir_refus_cedant" || x.action === "repondre_au_repreneur")) {
        await preparer(cle, x.action, d.id, p, complets.get(d.id) ?? null, lienCourt(origineSure(requete), p.code_court)).catch(() => false);
        restantes.push(x);
        continue;
      }
      const seule = estRelance(x.action) && d && p && courrielActif() && !sec && (d.essai || (envoiReel() && relancesAuto()));
      if (!seule || !d || !p) { restantes.push(x); continue; }
      const dest = destination(d.essai, p.courriel, paysDeCle(p.siren));
      if ("refus" in dest) { restantes.push(d.essai ? x : { ...x, action: "saisir_adresse" }); continue; }
      const m = composerRelance(x.action === "relance_1" ? 1 : 2, { decideur: p.decideur, premierLe: p.premier_le, lien: lienCourt(origineSure(requete), p.code_court) });
      const part = dest.essai ? habillerEssai(m, p.nom, p.courriel) : m;
      if ((await envoyer(dest.a, part.sujet, part.texte, adresseDeReponse(p.code_court))) && (await noterEnvoi(cle, d.id, p.siren, { genre: "relance", destinataire: dest.a, essai: dest.essai, texte: m.texte }))) faites.push(x);
      else restantes.push(x);
    }

    // Le courriel du matin ne part que par le planificateur : un tour lancé à la main se lit à l'écran.
    const resume = resumeDuJour(faites, restantes, `${origineSure(requete)}/poste`);
    const ecrit = planificateur && resume && equipe() ? await envoyer(equipe(), resume.sujet, resume.texte) : false;
    return Response.json({ dossiers: dossiers.length, faites, restantes, courriel_equipe: ecrit, adresses, memoire_effacee, reglages: { courriel: courrielActif(), equipe: Boolean(equipe()), envoi_reel: envoiReel(), relances_auto: relancesAuto(), planificateur: Boolean(secret) } });
  } catch (e) {
    return Response.json({ erreur: "Le tour a échoué." }, { status: e instanceof BaseIndisponible ? 503 : 500 });
  }
}

/** Prépare dans le poste le message qu'appelle l'action : relance de conversation, refus du cédant, ou réponse du négociateur. */
async function preparer(cle: string, action: AFaire["action"], dossier: string, p: DossierOrchestre["presentations"][number], complet: DossierPoste | null, lien: string): Promise<boolean> {
  if (action === "relance_conversation" || action === "prevenir_refus_cedant") {
    const corps = action === "prevenir_refus_cedant" ? composerRefusCedant(p.decideur) : composerRelanceConversation(p.statut, (p.conversation?.nos_messages_sans_reponse ?? 1), p.decideur, lien);
    return (await proposerReponseServeur(cle, dossier, p.siren, { texte: `${corps}\n\n${SIGNATURE}`, situation: action === "prevenir_refus_cedant" ? "Owner declines" : "Silence after a reply", lecture: "", version: VERSION, fautes: [], repli: false })) !== null;
  }
  if (!iaActive() || !complet) return false;
  const lui = complet.presentations.find((x) => x.siren === p.siren);
  const faits = lui && dossierPour(complet, p.siren, complet.jeton_fiche ? (await lireFiche(complet.jeton_fiche).catch(() => null))?.presentation : null, lien);
  if (!lui || !faits) return false;
  const r = await repondre(faits, conversation(lui));
  const fautes = [...r.fautes.map((f) => ({ ...f, arretee: false })), ...r.arretees.map((f) => ({ ...f, arretee: true }))];
  return (await proposerReponseServeur(cle, dossier, p.siren, { texte: r.texte, situation: r.situation, lecture: r.lecture, version: VERSION, fautes, repli: r.repli })) !== null;
}

/** Cherche, en parallèle et dans le temps du tour, l'adresse des décideurs sans adresse. Rend le nombre de tentatives et de trouvailles. */
async function chercherAdressesManquantes(cle: string): Promise<{ cherchees: number; trouvees: number }> {
  if (!coordonneesActives()) return { cherchees: 0, trouvees: 0 };
  const liste = await coordonneesAChercher(cle, 6).catch(() => []);
  const resultats = await Promise.all(liste.map(async (x) => {
    const c = await trouverAdresse(estUnePersonne(x.decideur) ? x.decideur : null, x, x.site, 50_000).catch(() => undefined);
    // Une erreur du service n'est pas un « introuvable » : on retentera au prochain tour.
    if (c === undefined) return false;
    await noterCoordonneesCherchees(cle, x.dossier, x.siren, c).catch(() => false);
    return Boolean(c?.courriel);
  }));
  return { cherchees: resultats.length, trouvees: resultats.filter(Boolean).length };
}
