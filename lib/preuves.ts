import type { Acte, DossierPoste, EnvoisRepreneur, StatutPresentation, Suivi } from "./base";
import type { ControleSecurite } from "./securite";
import type { Societe } from "./types";

/**
 * Dossier de transmission : tout ce qui prouve qu'une vente vient de Shlomo, rassemblé en un document que l'on remet tel quel
 * au courtier qui conclut. Chaque fait porte la date écrite par la base à l'instant où il s'est produit ; rien n'est ressaisi.
 */
export type LigneRepreneur = {
  rang: number;
  nom: string;
  numero: string;
  ville?: string | null;
  presente_le?: string | null;
  premier_contact?: string | null;
  relances: number;
  statut: StatutPresentation;
  statut_le?: string | null;
  accord?: { signataire: string; qualite?: string | null; signe_le: string } | null;
  rendez_vous?: string | null;
  offres: { prix: number; deposee_le: string; reponse?: string | null }[];
  echanges: { de: "buyer" | "shlomo"; le: string; texte: string }[];
  exclu: boolean;
};

export type DossierPreuves = {
  genere_le: string;
  societe: { nom: string; numero: string; adresse?: string; dirigeants: string[]; proprietaires: string[] };
  mandat: { numero?: number; version?: string; signe_le?: string; signataire?: string; courriel?: string | null; echeance?: string; approche_autorisee?: boolean; validation_equipe: "a_verifier" | "validee" | "refusee" };
  securite: ControleSecurite | null;
  repreneurs: LigneRepreneur[];
  journal: { le: string; acte: string; repreneur?: string | null; detail: Record<string, unknown> }[];
};

const STATUTS_AVANCES: StatutPresentation[] = ["a_repondu", "interesse", "confidentialite_signee", "rendez_vous", "offre", "conclu"];

export function construirePreuves(e: { dossier: DossierPoste; suivi: Suivi | null; envois: Record<string, EnvoisRepreneur>; actes: Acte[]; registre: Societe | null; maintenant?: Date }): DossierPreuves {
  const { dossier: d, suivi, envois, actes, registre } = e;
  const presentes = new Map((suivi?.presentations ?? []).map((p) => [p.siren, p.presente_le]));
  const PARTS: Record<number, string> = { 75: "75-100%", 50: "50-75%", 25: "25-50%", 0: "influence" };
  const repreneurs: LigneRepreneur[] = d.presentations
    // Un repreneur compte dès qu'il a été contacté ou qu'il a réagi : c'est là que naît le droit à la commission.
    .filter((p) => p.statut !== "identifie" || (envois[p.siren]?.envois.length ?? 0) > 0)
    .map((p) => {
      const ev = envois[p.siren];
      const reels = (ev?.envois ?? []).filter((x) => !x.essai);
      return {
        rang: p.rang,
        nom: p.nom,
        numero: p.siren,
        ville: p.ville,
        presente_le: presentes.get(p.siren) ?? null,
        premier_contact: reels.find((x) => x.genre === "premier")?.le ?? null,
        relances: reels.filter((x) => x.genre === "relance").length,
        statut: p.statut,
        statut_le: p.statut_le,
        accord: p.accord ?? null,
        rendez_vous: p.rendez_vous ?? null,
        offres: (p.offres ?? []).map((o) => ({ prix: o.prix, deposee_le: o.deposee_le, reponse: o.reponse ?? null })),
        echanges: p.echanges.filter((x) => x.etat === "recu" || x.etat === "envoye").map((x) => ({ de: x.de === "repreneur" ? "buyer" as const : "shlomo" as const, le: x.cree_le, texte: x.texte })),
        exclu: p.exclu,
      };
    })
    .sort((a, b) => STATUTS_AVANCES.indexOf(b.statut) - STATUTS_AVANCES.indexOf(a.statut) || a.rang - b.rang);
  return {
    genere_le: (e.maintenant ?? new Date()).toISOString(),
    societe: {
      nom: d.nom,
      numero: d.siren,
      adresse: registre?.adresse,
      dirigeants: (registre?.dirigeants ?? []).filter((x) => !x.societe).map((x) => `${x.nom}${x.qualite ? ` (${x.qualite}${x.identiteVerifiee ? `, identity verified ${x.identiteVerifiee}` : ""})` : ""}`),
      proprietaires: [...(registre?.actionnaires ?? []).map((a) => `${a.nom} (${PARTS[a.part]})`), ...(registre?.detenuePar ?? [])],
    },
    mandat: {
      numero: suivi?.mandat?.numero,
      version: suivi?.mandat?.version,
      signe_le: suivi?.mandat?.signe_le,
      signataire: suivi?.mandat?.signataire ?? d.signataire ?? undefined,
      courriel: d.fiche?.courriel_signature ?? d.courriel ?? null,
      echeance: suivi?.mandat?.echeance,
      approche_autorisee: suivi?.mandat?.autorisation_approche,
      validation_equipe: d.qualite ?? "a_verifier",
    },
    securite: d.fiche?.securite ?? null,
    repreneurs,
    journal: [...e.actes].sort((a, b) => a.cree_le.localeCompare(b.cree_le)).map((a) => ({ le: a.cree_le, acte: a.acte, repreneur: a.repreneur, detail: a.detail })),
  };
}
