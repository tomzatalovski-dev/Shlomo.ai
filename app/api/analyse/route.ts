import { analyserSaisie } from "@/lib/saisie";
import { clore, ouvrir } from "@/lib/compteur";
import { noterConsommation } from "@/lib/base";
import { relireFaits } from "@/lib/relecture";
import { tropGrande, sansDateContraire } from "@/lib/taille";
import { chercherParNom, chercherSociete, compterMetier, messageRegistre, RegistreIndisponible } from "@/lib/registre";
import { lireSite } from "@/lib/site";
import { argumentsDuRegistre, composerArguments } from "@/lib/arguments";
import { iaActive, lireNom, presenterSite, resumer } from "@/lib/ia";
import { paysOuvert } from "@/lib/pays/regles";
import { exploitantAmericain } from "@/lib/vendeur-us";
import { choisirSociete, nomsCandidats, rangerParRessemblance, ressemblance } from "@/lib/identite";
import { composerMetiers } from "@/lib/metiers";
import { mesurer } from "@/lib/base";
import { adresseDe, messagePlafond, plafondAtteint, tropDappels } from "@/lib/limite";
import { enqueter, siteConfirme } from "@/lib/enquete";
import { retrouverParLeWeb, retrouverParNom } from "@/lib/retrouver";
import { messageEtranger, messagePaysEtranger, paysDuDomaine } from "@/lib/exploitant";
import { normaliser } from "@/lib/identite";
import { lireEvenementsUK } from "@/lib/uk/registre";
import type { Evenement, LectureSite, Societe } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Au-delà, une activité voisine est un fourre-tout (« autres travaux de finition ») : elle noie les vrais repreneurs. */
const VOISIN_MAXIMUM = 40_000;

export async function GET(requete: Request) {
  const parametres = new URL(requete.url).searchParams;
  const q = parametres.get("q") ?? "";
  const siteDonne = parametres.get("site") ?? "";
  const encodeur = new TextEncoder();

  const flux = new ReadableStream<Uint8Array>({
    async start(controleur) {
      const releve = ouvrir();
      const dire = (e: Evenement) => controleur.enqueue(encodeur.encode(`data: ${JSON.stringify(e)}\n\n`));
      try {
        if (tropDappels(`analyse:${adresseDe(requete)}`, 10)) {
          dire({ type: "erreur", message: "Too many searches in a short time. Try again in a minute." });
          return;
        }
        const plafond = await plafondAtteint("analyse", requete, 20, 400);
        if (plafond) {
          dire({ type: "erreur", message: messagePlafond(plafond) });
          return;
        }

        const saisie = analyserSaisie(q);
        if (saisie.type === "invalide") {
          dire({ type: "erreur", message: saisie.raison });
          return;
        }

        let siren = saisie.type === "siren" ? saisie.siren : undefined;
        let site: LectureSite | null = null;

        if (saisie.type === "nom") {
          // Le vendeur a tapé le nom de sa société : on la cherche au registre, et il choisit la sienne. Un seul nom exact suffit.
          dire({ type: "encours", texte: `Looking for “${saisie.nom}” on the register` });
          const trouvees = await chercherParNom(saisie.nom, undefined, 5);
          const exactes = trouvees.filter((s) => normaliser(s.nom) === normaliser(saisie.nom));
          if (exactes.length === 1) {
            siren = exactes[0].siren;
          } else {
            // Les homonymes au hasard (« PRECISION BIM TALENT » pour « whiton precison ») sont écartés ; les plus ressemblants passent devant.
            const ordre = rangerParRessemblance(saisie.nom, [...exactes, ...trouvees.filter((s) => !exactes.includes(s))]);
            // Rien d'approchant : faute de frappe ou nom commercial. Le web dit souvent quelle société le vendeur veut dire ; il la confirme.
            if (!exactes.length && (!ordre.length || ressemblance(saisie.nom, ordre[0].nom) < 0.8) && iaActive()) {
              dire({ type: "encours", texte: "Checking the spelling against the web" });
              const parLeWeb = await retrouverParNom(saisie.nom).catch(() => undefined);
              if (parLeWeb && !ordre.some((s) => s.siren === parLeWeb.siren)) ordre.unshift(parLeWeb);
            }
            dire({
              type: "besoin_siren",
              message: ordre.length
                ? "Which one is your company? If it isn't listed, type its exact name or its company number."
                : `I can't find an active UK company called “${saisie.nom}”. Check the spelling, or type your company number. Sole traders and partnerships aren't on the register: Shlomo works with limited companies.`,
              propositions: ordre.slice(0, 5).map((p) => ({ siren: p.siren, nom: p.nom, ville: p.ville, codePostal: p.codePostal })),
            });
            return;
          }
        }

        if (saisie.type === "site") {
          dire({ type: "encours", texte: `Reading ${saisie.domaine}` });
          site = await lireSite(saisie.domaine);
          if (!site) {
            dire({ type: "journal", texte: `${saisie.domaine} cannot be read`, etat: "alerte" });
            // Le site refuse les robots : le web sait souvent quelle société l'exploite. La réponse est relue au registre, et proposée au vendeur.
            let trouvee: Societe | undefined;
            if (iaActive()) {
              dire({ type: "encours", texte: "Finding which registered company runs this website" });
              const parLeWeb = await retrouverParLeWeb({ domaine: saisie.domaine, texte: "", pagesLues: [] }).catch(() => ({}) as Awaited<ReturnType<typeof retrouverParLeWeb>>);
              trouvee = parLeWeb.sure ?? parLeWeb.proposition;
            }
            dire({
              type: "besoin_siren",
              message: trouvee ? "I can't read this website. Is this your company? If not, type your company name or number." : "I can't read this website. Type your company name or number to carry on.",
              propositions: trouvee ? [{ siren: trouvee.siren, nom: trouvee.nom, ville: trouvee.ville, codePostal: trouvee.codePostal }] : [],
            });
            return;
          }
          dire({ type: "journal", texte: `${saisie.domaine} read, ${site.pagesLues.length} page${site.pagesLues.length > 1 ? "s" : ""}`, etat: "ok" });
          dire({ type: "site", domaine: site.domaine, titre: site.titre, description: site.description });
          siren = site.sirenTrouve;
          if (!siren) {
            // Pas de SIREN sur le site : on cherche la société au registre par son nom.
            dire({ type: "journal", texte: "No company number on the website", etat: "alerte" });
            dire({ type: "encours", texte: "Looking for your company on the register, by name" });
            const nomLu = iaActive() ? await lireNom(site.texte).catch(() => undefined) : undefined;
            const fiches: { candidat: string; societes: Societe[]; lu?: boolean }[] = [];
            // Le nom légal britannique écrit dans les pages légales (« Martin Joinery Ltd ») est cherché tel quel : c'est le plus sûr.
            const legauxUK = (site.exploitants ?? []).filter((e) => !e.etranger).map((e) => e.nom).filter((n) => normaliser(n) !== normaliser(nomLu?.nom ?? ""));
            for (const nom of legauxUK.slice(0, 2)) fiches.push({ candidat: nom, lu: true, societes: await chercherParNom(nom).catch(() => []) });
            // D'abord dans la zone postale lue sur le site, puis dans tout le pays.
            if (nomLu?.codePostal) fiches.push({ candidat: nomLu.nom, lu: true, societes: await chercherParNom(nomLu.nom, nomLu.codePostal).catch(() => []) });
            for (const candidat of nomsCandidats(site.domaine, site.titre, nomLu?.nom)) {
              fiches.push({ candidat, lu: candidat === nomLu?.nom, societes: await chercherParNom(candidat).catch(() => []) });
            }
            const texteAdresse = nomLu?.codePostal ? `${site.texte} ${nomLu.codePostal}` : site.texte;
            let { sure, propositions } = choisirSociete(fiches, texteAdresse);
            // Le site ne dit pas qui l'exploite : le web le sait souvent (la marque n'est pas le nom du registre). La réponse est relue au registre.
            if (!sure && iaActive()) {
              dire({ type: "encours", texte: "Finding which registered company runs this website" });
              const parLeWeb = await retrouverParLeWeb(site).catch(() => ({}) as Awaited<ReturnType<typeof retrouverParLeWeb>>);
              if (parLeWeb.sure) sure = parLeWeb.sure;
              else if (parLeWeb.proposition) propositions = [parLeWeb.proposition, ...propositions.filter((p) => p.siren !== parLeWeb.proposition!.siren)].slice(0, 3);
            }
            // Le site dit lui-même qu'il est exploité par une société étrangère, et aucune société britannique ne lui correspond : on le dit.
            const etranger = !sure && !propositions.length && !legauxUK.length ? (site.exploitants ?? []).find((e) => e.etranger) : undefined;
            // États-Unis ouverts (PAYS_OUVERTS) : pas de registre à lire, la fiche part du site et le vendeur donne ses chiffres.
            const americain = etranger && paysOuvert("US") ? exploitantAmericain(site.exploitants ?? []) : undefined;
            if (americain) {
              dire({ type: "journal", texte: `Run by ${americain.nom}, a US company`, etat: "ok" });
              dire({ type: "encours", texte: "Writing your company profile" });
              const fiche = await presenterSite(site.texte).catch(() => null);
              dire({ type: "vendeur_us", societe: { domaine: site.domaine, nom: americain.nom, description: fiche?.description ?? site.description, points: fiche?.points ?? [] } });
              return;
            }
            if (etranger) dire({ type: "journal", texte: `Run by ${etranger.nom}, not a UK company`, etat: "alerte" });
            // Ni nom légal ni société britannique, mais un domaine national étranger (« doctolib.fr ») : on le dit au lieu de demander un numéro.
            const paysSite = !sure && !propositions.length && !legauxUK.length && !etranger ? paysDuDomaine(site.domaine) : undefined;
            if (!sure) {
              dire({
                type: "besoin_siren",
                message: etranger
                  ? messageEtranger(site.domaine, etranger)
                  : paysSite
                  ? messagePaysEtranger(site.domaine, paysSite)
                  : propositions.length
                  ? "Your website doesn't show a company number. Is it one of these companies? If not, type your company name or number."
                  : "Your website doesn't show a company number and I couldn't match it to a company on the register. Type your company name or number: I'll look it up. Sole traders and partnerships aren't on the register: Shlomo works with limited companies.",
                propositions: propositions.map((p) => ({ siren: p.siren, nom: p.nom, ville: p.ville, codePostal: p.codePostal })),
              });
              return;
            }
            siren = sure.siren;
            dire({ type: "journal", texte: `Company matched on the register: ${sure.nom}${sure.ville ? `, ${sure.ville}` : ""}`, etat: "ok" });
          } else {
            dire({ type: "journal", texte: `Company number ${siren} found on the website`, etat: "ok" });
          }
        }

        // Le SIREN a été saisi après coup : on relit le site donné au départ pour rédiger la fiche.
        if (saisie.type !== "site" && siteDonne) {
          const rappel = analyserSaisie(siteDonne);
          if (rappel.type === "site") {
            dire({ type: "encours", texte: `Reading ${rappel.domaine}` });
            site = await lireSite(rappel.domaine);
            if (site) {
              dire({ type: "journal", texte: `${rappel.domaine} read, ${site.pagesLues.length} page${site.pagesLues.length > 1 ? "s" : ""}`, etat: "ok" });
              dire({ type: "site", domaine: site.domaine, titre: site.titre, description: site.description });
            } else {
              dire({ type: "journal", texte: `${rappel.domaine} cannot be read`, etat: "alerte" });
            }
          }
        }

        dire({ type: "encours", texte: "Querying Companies House" });
        const societe = await chercherSociete(siren!);
        if (!societe) {
          // Un chiffre de travers est vite arrivé : on redonne le champ, plutôt qu'une impasse avec « Try again ».
          dire({ type: "besoin_siren", message: `Companies House has no company with the number ${siren}. Check it on your certificate of incorporation, or type your company name instead.`, propositions: [] });
          return;
        }
        dire({ type: "journal", texte: `Company found: ${societe.nom}`, etat: "ok" });
        dire({ type: "societe", societe });
        // Mode de contrôle : s'arrêter dès que la société est reconnue. Sert à vérifier vite, en ligne, que « site → société » fonctionne.
        if (parametres.get("identite") === "1") {
          dire({ type: "fin" });
          return;
        }

        // Ce qui ne se vend pas est dit tout de suite : ni recherche web, ni liste de repreneurs.
        if (societe.horsParcours) {
          dire({ type: "journal", texte: societe.active ? `${societe.formeJuridique ?? "This organisation"}: cannot be sold through this service` : societe.horsParcours, etat: "alerte" });
          dire({ type: "hors_parcours", message: societe.horsParcours });
          return;
        }
        const grande = tropGrande(societe);
        if (grande) {
          dire({ type: "journal", texte: "This company is larger than the ones Shlomo works for", etat: "alerte" });
          dire({ type: "hors_parcours", message: grande });
          return;
        }
        if (!societe.active) dire({ type: "journal", texte: "The register shows this company is no longer active", etat: "alerte" });

        const annees = societe.finances.map((f) => f.annee);
        if (annees.length) dire({ type: "journal", texte: `Filed accounts read: ${annees.join(", ")}`, etat: "ok" });

        // L'historique des dépôts : ce que le registre a enregistré et qui pèse sur une cession (contrôle, dirigeants, capital, garanties, procédures).
        dire({ type: "encours", texte: "Reading your filing history at Companies House" });
        const depots = `https://find-and-update.company-information.service.gov.uk/company/${societe.siren}/filing-history`;
        const evenements = await lireEvenementsUK(societe.siren).catch(() => null);
        const comptes = societe.typeComptes ? "deposes" : "aucun_depot";
        if (!evenements) {
          dire({ type: "journal", texte: "The filing history is not answering", etat: "alerte" });
        } else {
          const recents = evenements.sort((x, y) => y.date.localeCompare(x.date));
          dire({
            type: "annonces",
            liste: recents.slice(0, 6).map((e) => ({ date: e.date, famille: e.genre, genre: e.genre === "procedure" ? "procedure" : "modification", detail: e.texte, url: depots })),
            total: recents.length,
            comptes,
          });
          dire({ type: "journal", texte: recents.length ? `${recents.length} filing${recents.length > 1 ? "s" : ""} that matter to a sale: control, directors, capital, charges` : "Nothing in your filing history that weighs on a sale", etat: "ok" });
          if (recents.some((e) => e.genre === "procedure")) dire({ type: "journal", texte: "An insolvency filing appears on the register: a buyer will see it too", etat: "alerte" });
        }
        if (!annees.length) {
          dire({
            type: "journal",
            texte: societe.typeComptes
              ? `${societe.typeComptes} filed, but their figures cannot be read automatically: you can provide them`
              : "No accounts filed at Companies House yet: only you can provide your figures",
            etat: "alerte",
          });
        } else if (!societe.finances.some((f) => f.chiffreAffaires !== undefined)) {
          dire({ type: "journal", texte: "Your filed accounts show the balance sheet, not turnover: a buyer will ask you for it", etat: "ok" });
        }

        // L'enquête : ce que le web public dit de la société. Elle tourne pendant que la fiche se rédige quand le site est connu ;
        // sans site, elle passe d'abord, car c'est elle qui peut le retrouver.
        let texteFiche = site?.texte;
        let origine = "your website";
        // Chaque fait est relu sur la page qu'il cite avant d'être montré : un détail ajouté par l'IA le fait retirer.
        const enquete = iaActive()
          ? enqueter(societe).then(async (e) => {
              if (!e) return e;
              const dates = sansDateContraire(e.faits, societe.anneeCreation);
              const relu = await relireFaits(dates).catch(() => ({ gardes: dates, retires: 0, nonRelus: dates.length }));
              return { ...e, faits: relu.gardes, ecartes: e.ecartes + (e.faits.length - dates.length) + relu.retires, relus: relu.gardes.length - relu.nonRelus };
            })
          : Promise.resolve(null);
        let enqueteDite = false;
        const direEnquete = (e: Awaited<typeof enquete>) => {
          enqueteDite = true;
          if (!e) return;
          dire({ type: "journal", texte: `${e.requetes.length} web search${e.requetes.length > 1 ? "es" : ""}, ${e.pages.length} page${e.pages.length > 1 ? "s" : ""} read`, etat: "ok" });
          if (e.relus) dire({ type: "journal", texte: `${e.relus} fact${e.relus > 1 ? "s" : ""} checked word for word against ${e.relus > 1 ? "their" : "its"} source page`, etat: "ok" });
          if (e.faits.length) dire({ type: "faits", faits: e.faits, requetes: e.requetes, pages: e.pages });
          dire(
            e.faits.length
              ? { type: "journal", texte: `${e.faits.length} public fact${e.faits.length > 1 ? "s" : ""} kept, each with its source${e.ecartes ? `; ${e.ecartes} set aside for lack of a checkable source` : ""}`, etat: "ok" }
              : { type: "journal", texte: "No checkable public fact found on the web", etat: "alerte" },
          );
        };

        if (!site && iaActive()) {
          dire({ type: "encours", texte: "Looking for your company on the web" });
          const e = await enquete;
          if (!e) dire({ type: "journal", texte: "The web search did not complete", etat: "alerte" });
          direEnquete(e);
          if (e?.site) {
            dire({ type: "encours", texte: `Reading ${e.site}` });
            const trouve = await lireSite(e.site).catch(() => null);
            const confirmation = trouve ? siteConfirme(trouve, societe) : false;
            if (trouve && confirmation) {
              site = trouve;
              texteFiche = trouve.texte;
              dire({ type: "journal", texte: confirmation === "sur" ? `Your website found: ${trouve.domaine}, it shows your company number` : `Likely website: ${trouve.domaine}, to be confirmed`, etat: "ok" });
              dire({ type: "site", domaine: trouve.domaine, titre: trouve.titre, description: trouve.description, confirmation });
            } else {
              dire({ type: "journal", texte: `${e.site} set aside: nothing on it proves it is your company`, etat: "alerte" });
            }
          }
          if (!texteFiche && e?.activite) {
            texteFiche = [e.activite, ...e.faits.map((f) => f.texte)].join("\n");
            origine = "public sources";
          }
          if (!texteFiche) {
            // Rien de public : la fiche part du registre seul, et le vendeur complète la description en une phrase.
            texteFiche = "No public page describes this company. Write the description from the register alone: what its SIC code covers, how long it has traded, the size of its team, its town. Add no detail that is not there. For \"pointsForts\", return an empty list.";
            origine = "the register";
            dire({ type: "journal", texte: "No website or reliable public page: profile written from the register, for you to complete in a sentence", etat: "alerte" });
          }
        }

        if (texteFiche && iaActive()) {
          dire({ type: "encours", texte: "Writing your company profile" });
          try {
            const resume = await resumer(societe, texteFiche, origine === "your website" ? "site" : "web");
            if (resume) {
              // Les arguments certains viennent du registre ; ceux de l'IA les complètent. Sans site, le registre passe d'abord.
              resume.pointsForts = composerArguments(argumentsDuRegistre(societe), resume.pointsForts, origine === "your website");
              dire({ type: "resume", resume });
              dire({ type: "journal", texte: `Profile written from ${origine}`, etat: "ok" });

              // Les codes proposés par l'IA ne servent que si le registre les connaît.
              const proposes = composerMetiers(societe.codeActivite, resume.codes ?? [], societe.codesActivite);
              const totaux = await Promise.all(proposes.map((m) => compterMetier(m.code).catch(() => undefined)));
              const liste = proposes.map((m, i) => ({ ...m, total: totaux[i] })).filter((m) => m.code === societe.codeActivite || ((m.total ?? 0) > 0 && (m.lien !== "voisin" || (m.total ?? 0) <= VOISIN_MAXIMUM)));
              if (liste.length) {
                dire({ type: "encours", texte: "Finding the trades where your buyers are" });
                dire({ type: "metiers", libelle: resume.metier, liste });
                dire({ type: "journal", texte: `${liste.length} trade${liste.length > 1 ? "s" : ""} to search for your buyers`, etat: "ok" });
              }
            } else {
              dire({ type: "journal", texte: "The sources are not enough to write a description", etat: "alerte" });
            }
          } catch (e) {
            const detail = e instanceof Error ? e.message : "inconnu";
            console.error("Rédaction de la fiche :", detail);
            dire({ type: "journal", texte: "Description unavailable for now", etat: "alerte", detail } as Evenement);
          }
        } else if (site) {
          dire({ type: "journal", texte: "AI writing is not switched on for this server", etat: "alerte" });
        }

        // Le site était connu dès le départ : l'enquête a tourné en parallèle, on montre maintenant ce qu'elle a trouvé.
        if (iaActive() && !enqueteDite) {
          dire({ type: "encours", texte: "Reading what the web says about you" });
          direEnquete(await enquete);
        }

        await mesurer("fiche_vue", societe.siren);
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
        await noterConsommation("fiche", String(q).replace(/\s/g, "").slice(0, 40), clore(releve));
        controleur.close();
      }
    },
  });

  return new Response(flux, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
