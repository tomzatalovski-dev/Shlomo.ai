import { createHash } from "node:crypto";
import { chercherSociete } from "./registre";
import { enregistrerApproche, enregistrerBriefings, enregistrerPresentation, fixerCoordonneesTrouvees, lireSuivi, lireTravail, mesurer, sousLePlafond, type DossierOrchestre, type Presentation, type Suivi } from "./base";
import { briefingRepreneurSur, ecrireBriefings, type VendeurBriefing } from "./briefing";
import type { EvenementAtelier, LigneAtelier, Signal, Societe } from "./types";
import { presenter } from "./fiche";
import { lireSite } from "./site";
import { decideurDe, interditsDuVendeur, phraseAnonyme, redigerEtRelire, MENTION_PROSPECTION, type FaitsApproche } from "./approche";
import { faitsDiscrets } from "./discretion";
import { interetPour } from "./interet";
import { chercherCoordonnees, coordonneesActives } from "./coordonnees";
import { mandatEchu, vendu } from "./orchestre";
import { AGENTS_ATELIER } from "./plafonds";
import { veiller } from "./veille";
import { iaActive } from "./ia";
import { contexteDeRetour } from "./refus";

/** Un repreneur pris en main par une préparation ne l'est pas par une autre pendant ce temps (une préparation dure une minute environ). */
const PRISE_EN_MAIN_S = 120;
const PAUSE_RELECTURE_MS = 5_000;
const attendre = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function etatDe(p: Presentation): LigneAtelier["etat"] {
  if (p.exclu) return "raye";
  if (p.statut !== "identifie") return "contacte";
  if (p.canal === "refus_demarchage") return "refus";
  if (p.canal === "a_envoyer") return "pret";
  return "a_faire";
}

/**
 * Les dossiers réels où des repreneurs attendent encore leur préparation : page fermée trop tôt, coupure, ou repreneurs ajoutés par le plancher
 * alors que personne n'a rouvert la page. Le plus en retard d'abord. Un dossier d'essai ne dépense pas d'IA tout seul.
 */
export function aPreparer(dossiers: DossierOrchestre[], maintenant = new Date()): { id: string; nom: string; attente: number }[] {
  return dossiers
    .filter((d) => !d.essai && d.qualite !== "refusee" && !vendu(d) && !mandatEchu(d, maintenant))
    .map((d) => ({ id: d.id, nom: d.nom, attente: d.presentations.filter((p) => p.statut === "identifie" && !p.canal && !p.pret).length }))
    .filter((d) => d.attente > 0)
    .sort((a, b) => b.attente - a.attente);
}

/**
 * Préparation des approches d'un dossier, après la signature du mandat : fiche au registre, décideur, veille sur le web, message, briefings.
 * Rien n'est envoyé : tout est enregistré, prêt à partir. `dire` raconte le travail à l'écran quand quelqu'un regarde ;
 * rend faux si le temps a manqué : la suite se fera à la prochaine connexion ou au tour du matin. Le travail va au bout même si la page se ferme, et le tour du matin (/api/preparation) reprend ce qui serait resté en route.
 */
export async function preparerDossier({ jeton, suivi, origine, dire = () => undefined, dureeMaximale = 230_000 }: { jeton: string; suivi: Suivi; origine: string; dire?: (e: EvenementAtelier) => void; dureeMaximale?: number }): Promise<boolean> {
  // Chaque message se termine par le lien vers la présentation anonyme de la société.
  const lienFiche = suivi.jeton_fiche ? `${origine}/fiche?f=${suivi.jeton_fiche}` : null;
  const aFaire = suivi.presentations.filter((p) => etatDe(p) === "a_faire");
  // Les deux briefings de chaque rapprochement partent des mêmes faits : les comptes du cédant, lus une fois, et les prix de vente publiés pour son métier.
  const ficheVendeur = await chercherSociete(suivi.societe.siren).catch(() => null);
  // Ni le nom, ni la ville, ni le nom des dirigeants du cédant : chacun le ferait reconnaître.
  const dirigeantsVendeur = ficheVendeur?.dirigeants ?? [];
  const interdits = interditsDuVendeur(suivi.societe.nom, suivi.fiche?.ville, dirigeantsVendeur);
  // Le Royaume-Uni ne publie pas les prix de vente des petites sociétés : aucun prix comparable n'est avancé.
  const comparables = undefined;
  // Métier très rare : ni code d'activité, ni comptes, ni présentation tirée du site ne vont dans ce que lisent les repreneurs.
  const rare = suivi.fiche?.metierRare === true;
  const cedant: VendeurBriefing = {
    nom: suivi.societe.nom, siren: suivi.societe.siren, codeActivite: rare ? undefined : suivi.fiche?.codeActivite, ville: suivi.fiche?.ville, site: suivi.fiche?.site, metier: suivi.fiche?.activite,
    presentation: rare ? null : suivi.presentation, region: suivi.fiche?.region, effectif: suivi.fiche?.effectif, anneeCreation: suivi.fiche?.anneeCreation, finances: rare ? [] : ficheVendeur?.finances ?? [],
  };
  // La présentation anonyme s'écrit en parallèle ; les briefings l'attendent, car c'est elle qui dit ce que fait la société.
  let presentationPrete: Promise<string | null> = Promise.resolve(suivi.presentation ?? null);
  const briefer = async (agent: number, p: Presentation, fiche: Societe | null, signaux: Signal[]) => {
    if (!iaActive()) return;
    cedant.presentation = (await presentationPrete.catch(() => null)) ?? cedant.presentation;
    dire({ type: "etape", agent, siren: p.siren, etape: "briefing" });
    const b = await ecrireBriefings(cedant, { societe: fiche, nom: p.nom, raisons: rare ? [] : p.raisons ?? [], signaux, profil: p.profil }, comparables);
    // Dernier contrôle : la partie lue par le repreneur avant l'accord ne nomme pas le cédant. Dans le doute, elle est vidée.
    // Le briefing du cédant, lui, est gardé : seule la partie du repreneur est vidée.
    if (!briefingRepreneurSur(b.repreneur, cedant)) b.repreneur = { accroche: "", pourquoiVous: [], societe: [], rapprochement: [] };
    await enregistrerBriefings(jeton, p.siren, b).catch(() => false);
  };
  // Dossiers préparés avant l'arrivée des briefings : on les complète, sans refaire l'approche.
  const dejaEcrits = await lireTravail(jeton).catch(() => ({}) as Awaited<ReturnType<typeof lireTravail>>);
  const aCompleter = suivi.presentations.filter((p) => !p.exclu && p.canal !== "refus_demarchage" && etatDe(p) !== "a_faire" && !dejaEcrits[p.siren]?.briefing?.pourquoiVous?.length);

  const traiter = async (agent: number, p: Presentation) => {
    try {
      dire({ type: "etape", agent, siren: p.siren, etape: "registre" });
      const fiche = await chercherSociete(p.siren);
      if (fiche?.refuseProspection) {
        await enregistrerApproche(jeton, p.siren, { refus: true });
        dire({ type: "refus", agent, siren: p.siren });
        return;
      }
      // Qui décide : l'actionnaire majoritaire déclaré d'abord, puis la fonction, puis l'administrateur le plus ancien.
      let decideur = fiche ? decideurDe(fiche) : null;
      // Le dirigeant inscrit est une société : on remonte, sur deux niveaux au plus, à la personne qui la dirige.
      const chaine: string[] = [];
      for (let niveau = 0; niveau < 2 && decideur?.societe && decideur.siren; niveau++) {
        const holding = await chercherSociete(decideur.siren).catch(() => null);
        const suivant = holding ? decideurDe(holding) : null;
        if (!holding || !suivant) break;
        chaine.push(holding.nom);
        decideur = suivant.societe ? suivant : { nom: suivant.nom, qualite: `${suivant.qualite ?? "Director"} of ${chaine.at(-1)}, which runs the company` };
      }
      const qualite = decideur?.societe ? `${decideur.qualite ?? "Director"} (a company: person to be identified)` : decideur?.qualite;
      dire({ type: "decideur", agent, siren: p.siren, nom: decideur?.nom, qualite });

      // Veille : ce que le web dit de ce repreneur. Sans IA, ou si la recherche échoue, on continue sans.
      let veille: Awaited<ReturnType<typeof veiller>> = null;
      if (iaActive()) {
        dire({ type: "etape", agent, siren: p.siren, etape: "veille" });
        // La veille faite pendant l'analyse, quelques jours plus tôt, est relue : pas de seconde recherche payée pour les mêmes faits.
        veille = await veiller({ nom: p.nom, siren: p.siren, ville: p.ville }, 2, 1);
        dire({ type: "signaux", agent, siren: p.siren, site: veille?.site, signaux: veille?.signaux ?? [], requetes: veille?.requetes, pages: veille?.pages, ecartes: veille?.ecartes });
      }

      // Coordonnées directes du décideur : demandées pendant que le message s'écrit, jamais montrées au cédant.
      const coordonnees = coordonneesActives() && decideur && !decideur.societe
        ? chercherCoordonnees(decideur.nom, p.nom, veille?.site).then(async (c) => Boolean(c && (c.courriel || c.telephone) && (await fixerCoordonneesTrouvees(jeton, p.siren, c)))).catch(() => false)
        : null;

      dire({ type: "etape", agent, siren: p.siren, etape: "redaction" });
      const annonces = veille?.signaux.filter((x) => x.genre !== "alerte").map((x) => x.texte) ?? [];
      // Le cœur du message : ce que ce repreneur-là gagnerait à ce rachat, écrit à partir de la présentation du vendeur et du site du repreneur.
      // Sans phrase propre aux deux sociétés, le message prend une phrase de gain sûre, écrite sans IA.
      let interet: string | undefined;
      if (iaActive() && !rare) {
        const presentationVendeur = (await presentationPrete.catch(() => null)) ?? suivi.presentation ?? undefined;
        const sonSite = veille?.site ? await lireSite(veille.site).catch(() => null) : null;
        interet = (await interetPour(
          { metiers: [suivi.fiche?.activite].filter((x): x is string => Boolean(x)), site: presentationVendeur },
          { nom: p.nom, ville: p.ville ?? undefined, lien: p.profil ?? "Same trade", effectif: p.effectif ?? undefined, raisons: p.raisons ?? [], annonces, site: sonSite ? [sonSite.titre, sonSite.description, sonSite.texte].filter(Boolean).join(" ") : undefined },
        ).catch(() => null)) ?? undefined;
        if (interet) interet = phraseAnonyme(interet, { nom: suivi.societe.nom, adresse: ficheVendeur?.adresse, ville: suivi.fiche?.ville ?? undefined, dirigeants: dirigeantsVendeur }) ?? undefined;
      }
      const { texte: redige, issue, problemes } = await redigerEtRelire((rare ? faitsDiscrets : (f: FaitsApproche) => f)({ repreneur: p.nom, decideur: decideur?.societe ? undefined : decideur?.nom, profil: p.profil, effectifVendeur: suivi.fiche?.effectif, metierVendeur: suivi.fiche?.activite, raisons: p.raisons ?? [], interet, signaux: annonces, interdits, retour: contexteDeRetour(p) }));
      if (issue !== "modele") {
        dire({ type: "etape", agent, siren: p.siren, etape: "relecture" });
        dire({ type: "relecture", agent, siren: p.siren, issue, problemes });
      }
      const texte = `${lienFiche ? `${redige}\n\nAnonymous profile of the company, with no name and no town: ${lienFiche}` : redige}\n\n${MENTION_PROSPECTION}`;
      dire({ type: "message", agent, siren: p.siren, texte });

      dire({ type: "etape", agent, siren: p.siren, etape: "enregistrement" });
      const garde = await enregistrerApproche(jeton, p.siren, { decideur: decideur?.nom, qualite, message: texte, site: veille?.site, signaux: veille?.signaux });
      if (garde) await briefer(agent, p, fiche, veille?.signaux ?? []).catch(() => undefined);
      if (coordonnees) dire({ type: "coordonnees", agent, siren: p.siren, trouvees: await coordonnees });
      dire(garde ? { type: "pret", agent, siren: p.siren } : { type: "echec", agent, siren: p.siren });
    } catch {
      dire({ type: "echec", agent, siren: p.siren });
    }
  };

  /** Une page rechargée, ou le tour du matin, peut trouver un repreneur déjà pris en main ailleurs : une seule préparation à la fois, pas deux payées. */
  // Le jeton ouvre le dossier : seule son empreinte sert de repère dans la base.
  const repere = createHash("sha256").update(jeton).digest("hex").slice(0, 16);
  const prendre = (travail: string, siren: string) => sousLePlafond(`${travail}:${repere}:${siren}`, PRISE_EN_MAIN_S, 1);
  const ailleurs: Presentation[] = [];
  const debut = Date.now();
  const encoreTemps = () => Date.now() - debut < dureeMaximale;

  /** Repris ailleurs : on attend que l'autre préparation l'enregistre, et on montre ce qu'elle a écrit. S'il ne vient pas, on le prépare ici. */
  const suivreAilleurs = async (agent: number, p: Presentation) => {
    for (const fin = Date.now() + PRISE_EN_MAIN_S * 1000; Date.now() < fin && encoreTemps(); ) {
      await attendre(PAUSE_RELECTURE_MS);
      const lu = (await lireSuivi(jeton).catch(() => null))?.presentations.find((x) => x.siren === p.siren);
      if (!lu || etatDe(lu) === "a_faire") continue;
      if (lu.canal === "refus_demarchage") return dire({ type: "refus", agent, siren: p.siren });
      dire({ type: "decideur", agent, siren: p.siren, nom: lu.decideur ?? undefined, qualite: lu.qualite ?? undefined });
      if (lu.message) dire({ type: "message", agent, siren: p.siren, texte: lu.message });
      return dire({ type: "pret", agent, siren: p.siren });
    }
    if (encoreTemps()) await traiter(agent, p);
  };

  const travailler = async (agent: number) => {
    for (let p = aFaire.shift(); p && encoreTemps(); p = aFaire.shift()) {
      if (await prendre("preparer", p.siren)) await traiter(agent, p);
      else ailleurs.push(p);
    }
    for (let p = ailleurs.shift(); p && encoreTemps(); p = ailleurs.shift()) await suivreAilleurs(agent, p);
    for (let p = aCompleter.shift(); p && encoreTemps(); p = aCompleter.shift()) {
      if (!(await prendre("briefer", p.siren))) continue;
      const fiche = await chercherSociete(p.siren).catch(() => null);
      await briefer(agent, p, fiche, p.signaux ?? []).catch(() => undefined);
    }
  };
  // En parallèle des agents : la présentation anonyme de la société, écrite une fois à partir de son site.
  const presentation = async (): Promise<string | null> => {
    if (suivi.presentation) return suivi.presentation;
    if (rare || !suivi.fiche?.site || !iaActive()) return null;
    dire({ type: "presentation", etat: "debut" });
    const site = await lireSite(suivi.fiche.site).catch(() => null);
    const texte = site ? await presenter(site.texte, { nom: suivi.societe.nom, ville: suivi.fiche.ville, site: suivi.fiche.site, activite: suivi.fiche.activite }) : null;
    if (texte && (await enregistrerPresentation(jeton, texte).catch(() => false))) {
      dire({ type: "presentation", etat: "prete", texte });
      return texte;
    }
    dire({ type: "presentation", etat: "sans" });
    return null;
  };

  presentationPrete = presentation().catch(() => null);
  await Promise.all([presentationPrete, ...Array.from({ length: AGENTS_ATELIER }, (_, i) => travailler(i + 1))]);
  if (!encoreTemps()) return false;
  await mesurer("approches_pretes", suivi.societe.siren);
  return true;
}
