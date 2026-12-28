import { analyserSaisie } from "@/lib/saisie";
import { clore, ouvrir } from "@/lib/compteur";
import { garderConcurrents, lireConcurrents, noterConsommation } from "@/lib/base";
import { chercherConcurrents, relireConcurrents } from "@/lib/concurrents";
import { chercherAcquereurs, MARQUE, type AcquereurEtranger } from "@/lib/acquereurs";
import { sceller } from "@/lib/etrangers";
import { chercherSociete, compterMetier, messageRegistre, RegistreIndisponible } from "@/lib/registre";
import { faitsDiscrets, metierRare, secteurLarge, trancheEffectif } from "@/lib/discretion";
import { libelleProfil, masquer, trouverRepreneurs } from "@/lib/repreneurs";
import { decideurDe, interditsDuVendeur, nomLisible, phraseAnonyme, redigerMessage, sujetPremier, type FaitsApproche } from "@/lib/approche";
import { interetsPour } from "@/lib/interet";
import { lireSite } from "@/lib/site";
import { mesurer } from "@/lib/base";
import { iaActive } from "@/lib/ia";
import { veiller } from "@/lib/veille";
import { sourceMemoire } from "@/lib/memoire-base";
import { avecTaille, lireTaille } from "@/lib/taille";
import { lireMetiers } from "@/lib/metiers";
import { direBilanUK } from "@/lib/uk/bilan";
import { adresseDe, messagePlafond, plafondAtteint, tropDappels } from "@/lib/limite";
import type { EvenementRepreneurs } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Les phrases d'intérêt des dix repreneurs arrivent après la liste : la requête peut durer, elle ne doit pas être coupée.
export const maxDuration = 300;

const PASSAGE = {
  departement: "in your area",
  region: "in your region",
  national: "elsewhere in the UK",
} as const;

export async function GET(requete: Request) {
  const parametres = new URL(requete.url).searchParams;
  const saisie = analyserSaisie(parametres.get("siren") ?? "");

  const encodeur = new TextEncoder();

  const flux = new ReadableStream<Uint8Array>({
    async start(controleur) {
      const releve = ouvrir();
      const dire = (e: EvenementRepreneurs) => controleur.enqueue(encodeur.encode(`data: ${JSON.stringify(e)}\n\n`));
      try {
        if (tropDappels(`repreneurs:${adresseDe(requete)}`, 6)) {
          dire({ type: "erreur", message: "Too many searches in a short time. Try again in a minute." });
          return;
        }
        const plafond = await plafondAtteint("repreneurs", requete, 20, 300);
        if (plafond) {
          dire({ type: "erreur", message: messagePlafond(plafond) });
          return;
        }
        if (saisie.type !== "siren") {
          dire({ type: "erreur", message: "I need your company number to look for buyers." });
          return;
        }

        dire({ type: "encours", texte: "Re-reading your company at Companies House" });
        const fiche = await chercherSociete(saisie.siren);
        // La taille que le vendeur a retenue sur sa fiche (celle de son site quand elle dépasse nettement le registre).
        const taille = lireTaille(parametres.get("e"));
        const vendeur = fiche && avecTaille(fiche, taille);
        if (!vendeur) {
          dire({ type: "erreur", message: `Companies House has no company with the number ${saisie.siren}.` });
          return;
        }
        dire({ type: "vendeur", nom: vendeur.nom, siren: vendeur.siren });
        if (vendeur.horsParcours) {
          dire({ type: "erreur", message: vendeur.horsParcours });
          return;
        }

        const metiers = lireMetiers(parametres.get("m"), vendeur.codeActivite);
        if (metiers.length === 0) {
          dire({ type: "erreur", message: "The register shows no SIC code for your company. I cannot search for companies in the same trade." });
          return;
        }
        dire({ type: "metiers", liste: metiers });
        if (taille && fiche) dire({ type: "journal", texte: `Size used: about ${taille} people, from your website${fiche.effectif ? ` (your filed accounts say: ${fiche.effectif.toLowerCase()})` : ""}`, etat: "ok" });
        for (const m of metiers) {
          dire({ type: "journal", texte: `${m.lien === "meme" ? "Your trade" : "Related trade"}: ${m.libelle ? `${m.libelle} (SIC ${m.code})` : `SIC ${m.code}`}`, etat: "ok" });
        }

        dire({ type: "encours", texte: metiers.length > 1 ? "Searching companies in these trades, your size or larger" : "Searching companies in your trade, your size or larger" });
        // Le site du vendeur, lu une fois : il sert à trouver ses concurrents directs, puis à écrire ce que chacun y gagnerait.
        const siteSaisi = analyserSaisie(parametres.get("site") ?? "");
        const lecture = siteSaisi.type === "site" ? await lireSite(siteSaisi.domaine).catch(() => null) : null;
        // Sans site, la description que le vendeur a validée sur sa fiche tient lieu de présentation.
        const decrit = (parametres.get("d") ?? "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
        const texteSite = lecture ? [lecture.titre, lecture.description, lecture.texte].filter(Boolean).join(" ") : decrit.length >= 80 ? decrit : undefined;
        // Les concurrents directs, cherchés sur le web pendant que le registre est parcouru. Gardés trente jours :
        // un rechargement ne relance pas la recherche, et la liste signée au mandat est celle que le vendeur a vue.
        const gardesLus = lireConcurrents(vendeur.siren);
        const concurrentsWeb = (async () => {
          const gardes = (await gardesLus).filter((c) => !c.source.startsWith(MARQUE));
          if (gardes.length) return relireConcurrents(gardes, vendeur);
          if (!iaActive()) return [];
          const trouves = await chercherConcurrents(vendeur, texteSite, metiers.map((m) => m.libelle).filter(Boolean));
          if (!trouves) return [];
          await garderConcurrents(vendeur.siren, trouves.concurrents);
          dire({ type: "journal", texte: trouves.nommes ? `${trouves.nommes} direct competitor${trouves.nommes > 1 ? "s" : ""} spotted on the web, ${trouves.societes.length} matched on the register and able to buy you` : "No direct competitor spotted on the web", etat: trouves.societes.length ? "ok" : "alerte" });
          return trouves.societes;
        })();
        // Les acheteurs actifs du métier (groupes qui rachètent, fonds qui prennent la majorité), cherchés en même temps, gardés de même.
        let etrangers: AcquereurEtranger[] = [];
        const acquereursWeb = (async () => {
          const gardes = (await gardesLus).filter((c) => c.source.startsWith(MARQUE));
          if (gardes.length) return relireConcurrents(gardes, vendeur);
          if (!iaActive()) return [];
          const trouves = await chercherAcquereurs(vendeur, texteSite, metiers.map((m) => m.libelle).filter(Boolean));
          if (!trouves) return [];
          etrangers = trouves.etrangers;
          await garderConcurrents(vendeur.siren, trouves.garder);
          dire({ type: "journal", texte: trouves.nommes ? `${trouves.nommes} active buyer${trouves.nommes > 1 ? "s" : ""} of companies in your trade spotted on the web, ${trouves.societes.length} matched on the register` : "No active buyer of companies in your trade spotted on the web", etat: trouves.societes.length ? "ok" : "alerte" });
          return trouves.societes;
        })();
        const directs = Promise.all([concurrentsWeb.catch(() => []), acquereursWeb.catch(() => [])]).then(([a, b]) => [...a, ...b.filter((s) => !a.some((x) => x.siren === s.siren))]);
        const { repreneurs, examinees, memoire } = await trouverRepreneurs(vendeur, (p) => {
          dire({ type: "passage", profil: p.profil, libelle: p.libelle, candidats: p.candidats, echec: p.echec });
          dire(p.echec ? { type: "journal", texte: `The register did not answer ${PASSAGE[p.profil]}: carrying on without it`, etat: "alerte" } : {
            type: "journal",
            texte: `${p.trouvees} compan${p.trouvees > 1 ? "ies" : "y"} read in detail ${PASSAGE[p.profil]}${p.metier?.lien === "voisin" ? `, related trade${p.metier.libelle ? ` (${p.metier.libelle})` : ""}` : ""}`,
            etat: p.trouvees ? "ok" : "alerte",
          });
        }, (total) => dire({ type: "metier", total }), metiers, directs, undefined, undefined, { memoire: sourceMemoire() });
        // Ce que la mémoire de Shlomo a changé : des repreneurs déjà connus ajoutés, d'autres écartés parce qu'ils ont déjà dit non.
        if (memoire.chauds) dire({ type: "journal", texte: `${memoire.chauds} buyer${memoire.chauds > 1 ? "s" : ""} already in touch with Shlomo and looking for a business like yours`, etat: "ok" });
        if (memoire.ecartes) dire({ type: "journal", texte: `${memoire.ecartes} compan${memoire.ecartes > 1 ? "ies" : "y"} set aside: ${memoire.ecartes > 1 ? "they have" : "it has"} already told Shlomo this is not for ${memoire.ecartes > 1 ? "them" : "it"}`, etat: "ok" });

        // Seule la version masquée quitte le serveur ici : ni nom, ni SIREN, ni ville.
        // Les noms ne sont remis que par la page de suivi, après un mandat enregistré.
        dire({ type: "repreneurs", liste: masquer(repreneurs), examinees });
        dire({
          type: "journal",
          texte: repreneurs.length ? `${repreneurs.length} buyer${repreneurs.length > 1 ? "s" : ""} ranked` : "No buyer shortlisted at this stage",
          etat: repreneurs.length ? "ok" : "alerte",
        });

        // Les acheteurs d'autres pays, à part : sans comptes au registre britannique, ils ne se classent pas avec les autres.
        const scelle = sceller(vendeur.siren, etrangers);
        if (scelle) {
          dire({ type: "etrangers", liste: etrangers.map(({ pays, genre }) => ({ pays, genre })), scelle });
          dire({ type: "journal", texte: `${etrangers.length} buyer${etrangers.length > 1 ? "s" : ""} found outside the UK`, etat: "ok" });
        }

        // Avant le mandat, le vendeur apprend ce que ses trois premiers repreneurs ont annoncé, sans rien qui les nomme :
        // seuls le genre des faits et le nombre de pages lues quittent le serveur.
        // Ce que chaque repreneur gagnerait au rachat : la phrase sert aussi de cœur au premier message.
        const interets = new Map<number, string>();
        if (iaActive() && repreneurs.length > 0) {
          dire({ type: "encours", texte: "Reading what your top buyers have announced publicly" });
          const premiers = repreneurs.slice(0, 3);
          let pagesLues = 0;
          // Ce que le vendeur fait, pour écrire ce que chaque repreneur y gagnerait : ses métiers, et son site s'il en a donné un.
          const contexte = { metiers: metiers.filter((m) => m.lien === "meme" && m.libelle).map((m) => m.libelle), site: texteSite };
          // Pour chaque repreneur : ce qu'il a annoncé, puis une phrase d'analyse sans rien qui le nomme (rien si elle n'est pas
          // propre aux deux sociétés). Pour dire ce qu'il y gagnerait, il faut savoir ce qu'il fait : on lit son site quand la veille l'a trouvé.
          // Deux temps : lire ce que chacun a annoncé et son site, puis écrire les phrases dans l'ordre du classement,
          // chacune sachant ce qui a déjà été dit aux autres : pas deux fois la même phrase.
          const lire = async (r: (typeof repreneurs)[number], rang: number, avecIndices: boolean) => {
            // Deux recherches pour le podium, dont les faits pèsent sur la note ; une seule au-delà, qui suffit à trouver le site et l'actualité.
            const veille = await veiller({ nom: r.societe.nom, siren: r.societe.siren, ville: r.societe.ville }, avecIndices ? 2 : 1);
            if (veille) {
              pagesLues += veille.pages.length;
              // Seul le podium voit ses indices peser sur la note : au-delà, on n'écrit que la phrase.
              if (avecIndices) {
                const genres = [...new Set(veille.signaux.map((x) => x.genre).filter((g): g is "rachat" | "croissance" | "alerte" => Boolean(g)))];
                dire({ type: "indices", rang, genres, pages: veille.pages.length });
              }
            }
            const sonSite = veille?.site ? await lireSite(veille.site).catch(() => null) : null;
            return { r, rang, veille, sonSite };
          };
          const contexteDe = ({ r, veille, sonSite }: Awaited<ReturnType<typeof lire>>) => ({
            site: sonSite ? [sonSite.titre, sonSite.description, sonSite.texte].filter(Boolean).join(" ") : undefined,
            nom: r.societe.nom,
            ville: r.societe.ville,
            activite: r.metier?.libelle || undefined,
            lien: libelleProfil(r.profil, r.metier, r.societe.acquereurWeb),
            effectif: r.societe.effectif,
            raisons: r.raisons,
            annonces: (veille?.signaux ?? []).filter((x) => x.genre !== "alerte").map((x) => x.texte),
          });
          const ecrirePhrases = async (lus: Awaited<ReturnType<typeof lire>>[]) => {
            const phrases = await interetsPour(contexte, lus.map(contexteDe), [...interets.values()]);
            lus.forEach(({ rang }, i) => {
              // La phrase peut citer le dirigeant ou le village du vendeur (lus sur son site) : elle nourrit le message au repreneur, rien de tel n'y reste.
              const texte = phrases[i] ? phraseAnonyme(phrases[i]!, vendeur) : null;
              if (!texte) return;
              interets.set(rang, texte);
              dire({ type: "interet", rang, texte });
            });
          };
          const lusPremiers = await Promise.all(premiers.map((r, i) => lire(r, i + 1, true)));
          await ecrirePhrases(lusPremiers);
          dire({ type: "veille_faite" });
          // Les suivants ne sont étudiés que si le site du vendeur est connu : sans lui, aucune phrase ne peut être écrite.
          const suivants = contexte.site && contexte.site.trim().length >= 80 ? repreneurs.slice(3) : [];
          if (suivants.length) dire({ type: "encours", texte: "What each of the others would gain by buying you" });
          const lusSuivants = await Promise.all(suivants.map((r, i) => lire(r, 4 + i, false)));
          await ecrirePhrases(lusSuivants);
          if (pagesLues) dire({ type: "journal", texte: `${pagesLues} web pages read about your ${3 + suivants.length} top-ranked buyers`, etat: "ok" });
        }
        // Lecture du dernier bilan des trois premiers : a-t-il de quoi payer ? Montants arrondis, rien qui nomme la société.
        const bilans = repreneurs.slice(0, 3).map((r, i) => ({ rang: i + 1, lecture: direBilanUK(r.societe) })).filter((b) => b.lecture);
        if (repreneurs.length > 0) {
          dire({ type: "encours", texte: "Reading the latest balance sheet of your top buyers" });
          for (const b of bilans) dire({ type: "bilan", rang: b.rang, ...b.lecture! });
          dire({ type: "journal", texte: bilans.length ? `${bilans.length} balance sheet${bilans.length > 1 ? "s" : ""} read line by line` : "Their filed accounts cannot be read automatically: I keep what the register gives", etat: bilans.length ? "ok" : "alerte" });
        }
        // Parcours en six étapes : qui décide chez les premiers repreneurs, puis le premier message, écrit sans aucun nom.
        if (parametres.get("apercu") === "1" && repreneurs.length > 0) {
          dire({ type: "encours", texte: "Finding the person who decides at your top buyers" });
          const tete = repreneurs.slice(0, 5);
          let trouves = 0;
          tete.forEach((r, i) => {
            const d = decideurDe(r.societe);
            if (!d) return;
            trouves++;
            // Le vendeur voit pourquoi c'est cette personne (sa part du capital, sa fonction), jamais son nom avant le mandat.
            dire({ type: "decideur", rang: i + 1, qualite: d.societe ? "Board of its parent company" : d.pourquoi ?? (d.qualite ? nomLisible(d.qualite) : "Director") });
          });
          dire({ type: "journal", texte: trouves ? `${trouves} decision maker${trouves > 1 ? "s" : ""} identified at Companies House` : "The register names no director for them: found after the mandate", etat: trouves ? "ok" : "alerte" });

          dire({ type: "encours", texte: "Writing the first approach to your top buyer" });
          const premier = repreneurs[0];
          const decideur = decideurDe(premier.societe);
          // L'IA ne reçoit jamais le nom du repreneur ni celui de son dirigeant : seulement des repères à remplacer à l'écran.
          // Métier très rare : le repreneur ne lit qu'un secteur large et une tranche d'effectif (même règle qu'à la signature).
          const metier = metiers.find((m) => m.lien === "meme" && m.libelle);
          const rare = metier ? metierRare(await compterMetier(metier.code).catch(() => undefined)) : false;
          const metierDit = rare ? secteurLarge(metier!.code) : metier?.libelle;
          const effectifDit = rare ? trancheEffectif(vendeur.effectif) : vendeur.effectif;
          const faits: FaitsApproche = {
            repreneur: "[Buyer]",
            decideur: decideur && !decideur.societe ? "[Director]" : undefined,
            profil: libelleProfil(premier.profil, premier.metier, premier.societe.acquereurWeb),
            effectifVendeur: effectifDit,
            metierVendeur: metierDit,
            raisons: premier.raisons,
            interet: interets.get(1),
            interdits: interditsDuVendeur(vendeur.nom, vendeur.ville, vendeur.dirigeants),
          };
          let texte = await redigerMessage(rare ? faitsDiscrets(faits) : faits);
          if (rare) dire({ type: "journal", texte: "Your trade is a small one in the UK: buyers are told only a broad sector and a size band, so they cannot guess it is you", etat: "ok" });
          // Ceinture et bretelles : tout mot distinctif du nom réel qui aurait glissé est remplacé.
          const generiques = /^(ltd|limited|plc|llp|group|holdings?|services?|uk|the|and|company|co)$/i;
          const mots = [...premier.societe.nom.split(/[\s.,&()-]+/), ...(decideur?.nom ?? "").split(/[\s,]+/)].filter((m) => m.length >= 4 && !generiques.test(m));
          for (const m of mots) texte = texte.replace(new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), "[Buyer]");
          if (premier.societe.ville) texte = texte.replace(new RegExp(`\\b${premier.societe.ville.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), "your area");
          // L'objet est celui qui partira vraiment (même calcul qu'au poste), pour que l'aperçu ne mente pas.
          const sujet = sujetPremier({ effectifVendeur: effectifDit, metierVendeur: metierDit });
          dire({ type: "apercu", rang: 1, texte, sujet });
          dire({ type: "journal", texte: "First approach written, ready to send once you sign", etat: "ok" });
        }
        await mesurer("repreneurs_vus", vendeur.siren);
        dire({ type: "fin" });
      } catch (e) {
        dire({
          type: "erreur",
          message:
            e instanceof RegistreIndisponible
              ? messageRegistre(e)
              : "Something unexpected interrupted the search. Please try again.",
        });
      } finally {
        await noterConsommation("repreneurs", String(parametres.get("siren") ?? "").replace(/\s/g, "").slice(0, 40), clore(releve));
        controleur.close();
      }
    },
  });

  return new Response(flux, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
