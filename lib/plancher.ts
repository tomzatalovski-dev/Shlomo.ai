/**
 * Le plancher de pistes : la première règle de la méthode Shlomo.
 * Tant que le mandat court, chaque dossier garde au moins PLANCHER repreneurs « vivants » : contactés ou à contacter,
 * qui n'ont ni refusé, ni été classés sans suite, ni été rayés par le vendeur.
 * Quand il en manque, la recherche est relancée pour ce dossier et les nouveaux repreneurs s'ajoutent à sa liste.
 * Rien n'est envoyé ici : les nouveaux repreneurs passent par la même préparation et la même relecture que les premiers.
 */
import { mandatEchu, vendu } from "./orchestre";

export const PLANCHER = 5;
/** Au plus, ce qu'un tour ajoute à un dossier : assez pour remonter au plancher avec de la marge, pas au point de noyer la relecture. */
export const AJOUT_MAXIMAL = 5;

export type PisteLue = { siren: string; statut: string; canal?: string | null; exclu: boolean; raison?: string | null };
export type DossierACompleter = {
  id: string;
  nom: string;
  siren: string;
  essai: boolean;
  qualite?: "a_verifier" | "validee" | "refusee";
  /** Activités où chercher, gardées à la signature ; à défaut, le code du registre. */
  metiers?: unknown;
  codeActivite?: string | null;
  /** Effectif retenu par le vendeur à la signature, s'il l'a donné. */
  taille?: number | null;
  /** Dernier ajout fait par la recherche continue, pour ne pas relancer le même dossier deux fois de suite. */
  dernier_ajout?: string | null;
  presentations: PisteLue[];
  /** Signature et échéance du mandat (lues à part) : au-delà de l'échéance, plus de recherche. */
  signe_le?: string | null;
  echeance?: string | null;
};

const FINS = new Set(["sans_suite", "conclu"]);

/** Une piste est vivante tant qu'elle peut encore mener à une vente. */
export const vivante = (p: PisteLue) => !p.exclu && p.canal !== "refus_demarchage" && !FINS.has(p.statut);

export const pistesVivantes = (d: DossierACompleter) => d.presentations.filter(vivante).length;

/** Combien de repreneurs ajouter à ce dossier : de quoi revenir au plancher, plus deux de marge, jamais plus de AJOUT_MAXIMAL. */
export function combienAjouter(d: DossierACompleter): number {
  const manque = PLANCHER - pistesVivantes(d);
  return manque <= 0 ? 0 : Math.min(AJOUT_MAXIMAL, manque + 2);
}

/** Tous les numéros déjà présentés à ce dossier, rayés et refusés compris : on ne les propose jamais une seconde fois. */
export const dejaPresentes = (d: DossierACompleter) => new Set(d.presentations.map((p) => p.siren));

const JOUR = 86_400_000;

/**
 * Les dossiers à compléter, du plus urgent au moins urgent : signataire vérifié, sous le plancher,
 * et pas déjà complétés dans les dernières 24 heures (une recherche qui vient de tourner ne trouvera rien de plus).
 */
export function aCompleter(dossiers: DossierACompleter[], maintenant = new Date()): DossierACompleter[] {
  return dossiers
    // Une société vendue, ou un mandat arrivé à échéance, ne fait plus chercher personne.
    .filter((d) => d.qualite === "validee" && !vendu(d) && !mandatEchu(d, maintenant) && combienAjouter(d) > 0)
    .filter((d) => !d.dernier_ajout || maintenant.getTime() - new Date(d.dernier_ajout).getTime() >= JOUR)
    .sort((a, b) => pistesVivantes(a) - pistesVivantes(b) || (a.dernier_ajout ?? "").localeCompare(b.dernier_ajout ?? ""));
}

/** La ligne du fil d'actualité du vendeur, en français dans la base ; la page de suivi la traduit (lib/journal.ts). */
export function direAjout(ajoutes: number, vivantesAvant: number, examinees?: number): string {
  const vues = examinees ? `, ${examinees} sociétés examinées` : "";
  if (ajoutes === 0) return `Recherche continue : aucun nouveau repreneur dans les métiers déjà explorés${vues}`;
  return `Recherche continue : ${ajoutes} nouveaux repreneurs ajoutés, il restait ${vivantesAvant} pistes en cours${vues}`;
}
