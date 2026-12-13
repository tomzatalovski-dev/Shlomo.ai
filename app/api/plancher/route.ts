import { ajouterRepreneurs, BaseIndisponible, cleServeurValide, lireACompleter, lireConcurrents, lireOrchestre, lirePoste, reveillerPistes } from "@/lib/base";
import { ajusterRecherche } from "@/lib/refus";
import { relireConcurrents } from "@/lib/concurrents";
import { lireMetiers, nettoyerMetiers } from "@/lib/metiers";
import { mandatEchu, vendu } from "@/lib/orchestre";
import { aCompleter, combienAjouter, dejaPresentes, direAjout, pistesVivantes, type DossierACompleter } from "@/lib/plancher";
import { chercherSociete, RegistreIndisponible } from "@/lib/registre";
import { reveler, trouverRepreneurs } from "@/lib/repreneurs";
import { avecTaille, lireTaille } from "@/lib/taille";
import { sourceMemoire } from "@/lib/memoire-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Une recherche dure une à deux minutes : un seul dossier par tour, le plus urgent. Les autres passent les jours suivants. */
const DOSSIERS_PAR_TOUR = 1;

/**
 * Méthode Shlomo, brique 1 : le plancher de pistes.
 * Appelé chaque matin par le planificateur de Vercel, avant le tour du chef d'orchestre (en-tête `Authorization: Bearer CRON_SECRET`),
 * ou à la demande par un fondateur (`?c=` code de pilotage ; `?d=` pour viser un dossier).
 * Pour le dossier le plus pauvre en pistes, relance la recherche de repreneurs en écartant tout ce qui a déjà été présenté,
 * et ajoute les meilleurs nouveaux à sa liste. Rien n'est envoyé : ils passent par la préparation et la relecture habituelles.
 */
export async function GET(requete: Request) {
  const url = new URL(requete.url);
  const secret = process.env.CRON_SECRET;
  const parPlanificateur = Boolean(secret) && requete.headers.get("authorization") === `Bearer ${secret}`;
  const code = url.searchParams.get("c") ?? "";
  const cle = process.env.CLE_SERVEUR ?? "";
  try {
    if (!parPlanificateur && !(code && (await lirePoste(code)) !== null)) return Response.json({ erreur: "Accès refusé." }, { status: 401 });
    if (!cle || !(await cleServeurValide(cle))) return Response.json({ erreur: "La clé du serveur manque ou n'est pas la bonne." }, { status: 503 });
    // D'abord, les repreneurs dont la date de retour est venue : ils repassent dans la liste « à préparer », et comptent de nouveau comme des pistes.
    const reveilles = await reveillerPistes(cle).catch(() => []);
    // La date de signature vient du tour du chef d'orchestre : elle borne la recherche à la durée du mandat.
    const signatures = new Map(((await lireOrchestre(cle).catch(() => null)) ?? []).map((d) => [d.id, d.signe_le]));
    const tous = ((await lireACompleter(cle)) ?? []).map((d) => ({ ...d, signe_le: signatures.get(d.id) ?? null }));
    const vise = url.searchParams.get("d");
    // Un dossier visé à la main est complété même au-dessus du plancher, mais jamais une société vendue ni un mandat échu.
    const liste = vise ? tous.filter((d) => d.id === vise && d.qualite === "validee" && !vendu(d) && !mandatEchu(d)) : aCompleter(tous);
    const resultats = [];
    for (const d of liste.slice(0, DOSSIERS_PAR_TOUR)) resultats.push(await completer(cle, d, vise ? 5 : combienAjouter(d)));
    return Response.json({ reveilles, dossiers: tous.length, sous_le_plancher: aCompleter(tous).length, completes: resultats });
  } catch (e) {
    return Response.json({ erreur: "Le tour du plancher a échoué." }, { status: e instanceof BaseIndisponible || e instanceof RegistreIndisponible ? 503 : 500 });
  }
}

async function completer(cle: string, d: DossierACompleter, combien: number) {
  const avant = pistesVivantes(d);
  const fiche = await chercherSociete(d.siren);
  if (!fiche) return { dossier: d.id, nom: d.nom, avant, ajoutes: 0, erreur: "Société introuvable au registre" };
  const taille = lireTaille(d.taille);
  const vendeur = avecTaille(fiche, taille);
  // Les activités gardées à la signature ; un dossier plus ancien repart du code du registre.
  const gardes = nettoyerMetiers(d.metiers);
  // Ce que les refus ont appris : deux « pas notre métier », on quitte les métiers voisins ; deux « trop loin », on garde les plus proches d'abord.
  const appris = ajusterRecherche(d.presentations.map((p) => p.raison));
  const tousMetiers = gardes.length ? [...gardes.filter((m) => m.lien === "meme"), ...gardes.filter((m) => m.lien === "voisin")] : lireMetiers(null, d.codeActivite ?? vendeur.codeActivite);
  const memes = tousMetiers.filter((m) => m.lien === "meme");
  const metiers = appris.sansVoisins && memes.length ? memes : tousMetiers;
  const exclus = dejaPresentes(d);
  const directs = lireConcurrents(vendeur.siren).then((liste) => relireConcurrents(liste.filter((c) => !exclus.has(c.siren)), vendeur));
  // La mémoire écarte ceux qui ont déjà dit non pour une raison qui vaut ici, et fait remonter ceux qui ont dit oui ailleurs.
  const { repreneurs, examinees, memoire } = await trouverRepreneurs(vendeur, undefined, undefined, metiers, directs, undefined, exclus, { memoire: sourceMemoire(d.essai), dossier: d.id });
  const proximite = { departement: 0, region: 1, national: 2 } as const;
  const candidats = repreneurs.filter((r) => !exclus.has(r.societe.siren));
  // Tri stable : à proximité égale, l'ordre du classement est gardé.
  const ranges = appris.procheDAbord ? [...candidats].sort((a, b) => proximite[a.profil] - proximite[b.profil]) : candidats;
  const nouveaux = reveler(ranges.slice(0, combien));
  const ajoutes = (await ajouterRepreneurs(cle, d.id, nouveaux, direAjout(nouveaux.length, avant, examinees))) ?? 0;
  return { dossier: d.id, nom: d.nom, essai: d.essai, avant, examinees, ajoutes, appris, memoire };
}
