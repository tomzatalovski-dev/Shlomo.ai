import { analyserSaisie } from "@/lib/saisie";
import { avecTaille, lireTaille } from "@/lib/taille";
import { lireConcurrents } from "@/lib/base";
import { ouvrirSceau } from "@/lib/etrangers";
import { relireConcurrents } from "@/lib/concurrents";
import { chercherSociete, compterMetier, messageRegistre, RegistreIndisponible } from "@/lib/registre";
import { metierRare, secteurLarge, trancheEffectif } from "@/lib/discretion";
import { ouvrirListe } from "@/lib/liste-vue";
import { reveler, trouverRepreneurs } from "@/lib/repreneurs";
import { BaseIndisponible, fixerCourriel, mesurer, signerMandat } from "@/lib/base";
import { envoyer, prevenirEquipe } from "@/lib/courriel";
import { COURRIEL } from "@/lib/qualite";
import { lireMetiers } from "@/lib/metiers";
import { RAISONS } from "@/lib/fiche";
import { messagePlafond, plafondAtteint, tropVite } from "@/lib/limite";
import { lireCarte, stripeActif } from "@/lib/stripe";
import { evaluer, lireChangementsDeSiege } from "@/lib/securite";
import { origineSure } from "@/lib/origine";
import { sourceMemoire } from "@/lib/memoire-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });

/**
 * Signature du mandat.
 * La liste signée est celle que le vendeur a vue : elle revient scellée, le navigateur n'a pu ni la lire ni la changer (lib/liste-vue.ts).
 * Sans sceau valable (page ouverte depuis plus de deux jours, par exemple), le serveur refait lui-même la recherche.
 */
export async function POST(requete: Request) {
  if (tropVite("mandat", requete)) return refus("Too many signatures in a short time. Try again in a minute.", 429);

  const corps = (await requete.json().catch(() => null)) as { siren?: unknown; courriel?: unknown; signataire?: unknown; autorisation?: unknown; metiers?: unknown; site?: unknown; raison?: unknown; taille?: unknown; carte?: unknown; etrangers?: unknown; liste?: unknown } | null;
  const saisie = analyserSaisie(typeof corps?.siren === "string" ? corps.siren : "");
  const signataire = typeof corps?.signataire === "string" ? corps.signataire.trim().slice(0, 120) : "";
  if (saisie.type !== "siren") return refus("Company number missing or invalid.");
  // Le site sert à rédiger la présentation anonyme ; la raison vient d'une liste fermée.
  const siteSaisi = analyserSaisie(typeof corps?.site === "string" ? corps.site : "");
  const site = siteSaisi.type === "site" ? siteSaisi.domaine : undefined;
  const raison = typeof corps?.raison === "string" && corps.raison in RAISONS ? corps.raison : undefined;
  if (signataire.length < 3) return refus("Enter your first name and surname.");
  const courriel = typeof corps?.courriel === "string" ? corps.courriel.trim().toLowerCase().slice(0, 250) : "";
  if (!COURRIEL.test(courriel)) return refus("Enter an email address: we send your dashboard link there.");

  try {
    // La signature peut relancer toute la recherche de repreneurs (registre, web, IA) : elle a son plafond en base, comme l'analyse,
    // pour qu'un robot qui connaît le nom public d'un dirigeant ne puisse pas la faire tourner en boucle.
    const plafond = await plafondAtteint("mandat", requete);
    if (plafond) return refus(messagePlafond(plafond), 429);
    // Avec Stripe branché, la signature passe par l'empreinte de carte, vérifiée ici auprès de Stripe. Rien n'est débité.
    const fiche = await chercherSociete(saisie.siren);
    if (!fiche) return refus("Companies House does not know this company.", 404);
    // Agent de sécurité : le nom tapé doit être celui d'un dirigeant ou d'un propriétaire au registre, sinon rien n'est signé.
    // Le contrôle daté est gardé dans le dossier ; ses alertes attendent un fondateur avant tout envoi.
    const securite = evaluer({ signataire, courriel, site, societe: fiche, changementsDeSiege: await lireChangementsDeSiege(fiche.siren) });
    if (securite.verdict === "refuse") {
      console.info(`Mandat refusé par le contrôle de sécurité : ${fiche.siren}, ${securite.points.filter((p) => p.niveau === "bloquant").map((p) => p.code).join(", ")}`);
      return refus(securite.motif!, 403);
    }
    let carte: { client: string; moyen: string } | null = null;
    if (stripeActif()) {
      carte = typeof corps?.carte === "string" ? await lireCarte(corps.carte, saisie.siren).catch(() => null) : null;
      if (!carte) return refus("Your card could not be confirmed. Nothing has been charged: please try again.", 402);
    }
    // Même taille que celle de la recherche montrée au vendeur : la liste signée est celle qu'il a vue.
    const vendeur = avecTaille(fiche, lireTaille(corps?.taille));

    const metiers = lireMetiers(typeof corps?.metiers === "string" ? corps.metiers : null, vendeur.codeActivite);
    const vue = ouvrirListe(vendeur.siren, corps?.liste);
    const chercher = async () => {
      // Les concurrents directs et la mémoire de la recherche montrée au vendeur : la liste refaite est aussi proche que possible de celle qu'il a vue.
      const directs = lireConcurrents(vendeur.siren).then((liste) => relireConcurrents(liste, vendeur));
      const r = await trouverRepreneurs(vendeur, undefined, undefined, metiers, directs, undefined, undefined, { memoire: sourceMemoire() });
      return { repreneurs: reveler(r.repreneurs), examinees: r.examinees };
    };
    const { repreneurs, examinees } = vue ?? (await chercher());
    if (repreneurs.length === 0) return refus("No buyer to present for now: the mandate cannot be signed.", 409);

    // Métier très rare : « activite » et « effectif », lus par les repreneurs sur toutes leurs pages, deviennent un secteur et une tranche.
    // Les valeurs exactes restent à côté, pour l'équipe et le courtier.
    const metier = metiers.find((m) => m.lien === "meme" && m.libelle);
    const rare = metier ? metierRare(await compterMetier(metier.code).catch(() => undefined)) : false;

    // Les acheteurs étrangers que la recherche lui a montrés masqués : la liste revient scellée, donc inchangée.
    const etrangers = ouvrirSceau(vendeur.siren, corps?.etrangers);

    const jeton = await signerMandat({
      siren: vendeur.siren,
      nom: vendeur.nom,
      fiche: {
        formeJuridique: vendeur.formeJuridique,
        ville: vendeur.ville,
        codeActivite: vendeur.codeActivite,
        effectif: rare ? trancheEffectif(vendeur.effectif) : vendeur.effectif,
        ...(rare ? { metierRare: true, activiteExacte: metier!.libelle, effectifExact: vendeur.effectif } : {}),
        // Ce qui suit alimente la présentation anonyme remise aux repreneurs.
        region: vendeur.region,
        anneeCreation: vendeur.anneeCreation,
        chiffreAffaires: vendeur.finances.at(-1)?.chiffreAffaires,
        resultatPositif: vendeur.finances.at(-1)?.resultat === undefined ? undefined : vendeur.finances.at(-1)!.resultat! > 0,
        activite: rare ? secteurLarge(metier!.code).replace(/^./, (l) => l.toUpperCase()) : metier?.libelle,
        // Gardés pour la recherche continue (plancher de pistes) : les mêmes activités et la même taille qu'à la signature.
        metiers,
        taille: vendeur.effectifRetenu,
        // Pour le journal de chasse du vendeur : combien de sociétés la recherche du mandat a examinées.
        examinees,
        site,
        raison,
        // Empreinte de carte Stripe, sans prélèvement.
        ...(carte ? { carte } : {}),
        // Contrôle de sécurité daté, tel qu'il a été fait à l'instant de la signature.
        securite,
        courriel_signature: courriel,
        ...(etrangers.length ? { etrangers } : {}),
      },
      signataire,
      autorisation: corps?.autorisation === true,
      repreneurs,
    });
    await mesurer("mandat_signe", vendeur.siren);
    // L'adresse et le courriel ne conditionnent pas la signature : en cas d'échec, le vendeur garde son lien à l'écran.
    await fixerCourriel(jeton, courriel).catch(() => false);
    const suivi = `${origineSure(requete)}/suivi?d=${jeton}`;
    const parti = await envoyer(courriel, `Your Shlomo mandate for ${vendeur.nom}`, `Dear ${signataire},\n\nYour mandate is signed. Here is the link to your dashboard. Keep it: it is personal and opens your file.\n${suivi}\n\nYour signed mandate, to read or save as a PDF:\n${suivi.replace("/suivi?", "/suivi/mandat?")}\n\nYour name was checked against Companies House when you signed. One of our team still confirms that you are a director or owner of the company: no message goes to a buyer before that check.`);
    // Un mandat signé est ce qui compte le plus : l'équipe l'apprend tout de suite, et sait si le vendeur n'a pas reçu son lien.
    await prevenirEquipe(`Mandat signé : ${vendeur.nom}`, `${signataire} a signé le mandat pour ${vendeur.nom} (${vendeur.siren}), avec ${repreneurs.length} repreneur${repreneurs.length > 1 ? "s" : ""}.\nCourriel : ${courriel}\n${parti ? "Son lien lui a été envoyé." : "ATTENTION : le courriel avec son lien n'est pas parti. Il ne l'a vu qu'à l'écran : à lui renvoyer."}\n\nÀ faire : vérifier le signataire au poste, ${origineSure(requete)}/poste`);
    return Response.json({ jeton });
  } catch (e) {
    if (e instanceof RegistreIndisponible) return refus(messageRegistre(e), 503);
    if (e instanceof BaseIndisponible) return refus("Your mandate could not be saved. Please try again in a few minutes.", 503);
    console.error("Signature interrompue :", e instanceof Error ? e.message : e);
    return refus("Something unexpected interrupted the signature. Please try again.", 500);
  }
}
