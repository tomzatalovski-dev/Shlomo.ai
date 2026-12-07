/**
 * Coordonnées professionnelles du décideur chez un repreneur, demandées à un service de coordonnées (FullEnrich).
 * Sans clé `FULLENRICH_API_KEY`, rien n'est demandé et les fondateurs saisissent l'adresse au poste, comme avant.
 * L'adresse trouvée n'est jamais montrée au cédant : elle sert à l'envoi, depuis le poste.
 * Un crédit par adresse trouvée ; le téléphone (dix crédits) n'est demandé que si `COORDONNEES_TELEPHONE=oui`.
 */
const BASE = "https://app.fullenrich.com/api/v1";

export const coordonneesActives = () => Boolean(process.env.FULLENRICH_API_KEY);
const avecTelephone = () => process.env.COORDONNEES_TELEPHONE === "oui";

export type Coordonnees = { courriel?: string; telephone?: string };

/** « John Andrew Smith » : le premier prénom et le nom de famille. Null si le nom ne se découpe pas. */
export function decouperNom(nom: string): { prenom: string; nom: string } | null {
  const mots = nom.replace(/\b(mr|mrs|ms|miss|dr|sir|dame|prof)\.?\s/gi, "").trim().split(/\s+/).filter(Boolean);
  if (mots.length < 2) return null;
  return { prenom: mots[0], nom: mots[mots.length - 1] };
}

/** Le nom de domaine d'un site, sans protocole ni « www ». */
export const domaineDe = (site?: string | null) => (site ?? "").replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0].toLowerCase() || undefined;

type Reponse = {
  status?: string;
  datas?: { contact?: { most_probable_email?: string; most_probable_email_status?: string; most_probable_phone?: string; emails?: { email?: string; status?: string }[]; phones?: { number?: string }[] } }[];
};

/**
 * Lit la réponse du service. Seule une adresse vérifiée (livrable ou très probable) est gardée :
 * une adresse « attrape-tout » ou invalide ferait rebondir le premier message.
 */
export function lireCoordonnees(reponse: Reponse): { fini: boolean; coordonnees: Coordonnees } {
  const fini = ["FINISHED", "CANCELED", "CREDITS_INSUFFICIENT"].includes(reponse.status ?? "");
  const contact = reponse.datas?.[0]?.contact;
  const sures = new Set(["DELIVERABLE", "HIGH_PROBABILITY"]);
  const adresse =
    (contact?.most_probable_email && sures.has(contact.most_probable_email_status ?? "") ? contact.most_probable_email : undefined) ??
    contact?.emails?.find((e) => e.email && sures.has(e.status ?? ""))?.email;
  const courriel = adresse && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(adresse) ? adresse.toLowerCase() : undefined;
  const telephone = (contact?.most_probable_phone || contact?.phones?.[0]?.number || "").replace(/[^\d+ ]/g, "").trim() || undefined;
  return { fini, coordonnees: { courriel, telephone } };
}

async function appeler<T>(chemin: string, init?: RequestInit): Promise<T | null> {
  const cle = process.env.FULLENRICH_API_KEY;
  if (!cle) return null;
  const rep = await fetch(`${BASE}${chemin}`, { ...init, headers: { authorization: `Bearer ${cle}`, "content-type": "application/json" }, signal: AbortSignal.timeout(12_000), cache: "no-store" });
  if (!rep.ok) throw new Error(`Service de coordonnées : réponse ${rep.status}`);
  return (await rep.json()) as T;
}

/**
 * Vérifie la clé sans rien chercher : le solde de crédits du compte. Ne dépense aucun crédit et ne rend jamais la clé.
 * « absente » sans clé, « refusée » si le service ne la reconnaît pas, sinon le nombre de crédits restants.
 */
export async function sonderCoordonnees(): Promise<"absente" | "refusée" | "injoignable" | { credits: number }> {
  if (!coordonneesActives()) return "absente";
  try {
    const lu = await appeler<{ balance?: number }>("/account/credits");
    return { credits: Number(lu?.balance ?? 0) };
  } catch (e) {
    return /\b(401|403)\b/.test(String(e)) ? "refusée" : "injoignable";
  }
}

/**
 * Cherche l'adresse professionnelle d'une personne dans une société. La recherche du service dure de quelques secondes à une minute :
 * on attend au plus `attente` millisecondes, puis on rend ce qu'on a. Renvoie null sans clé ou si le nom ne se découpe pas.
 */
export async function chercherCoordonnees(personne: string, societe: string, site?: string | null, attente = 45_000): Promise<Coordonnees | null> {
  const nom = decouperNom(personne);
  if (!coordonneesActives() || !nom) return null;
  const domaine = domaineDe(site);
  const lance = await appeler<{ enrichment_id?: string }>("/contact/enrich/bulk", {
    method: "POST",
    body: JSON.stringify({
      name: "Shlomo — decision maker",
      datas: [{ firstname: nom.prenom, lastname: nom.nom, company_name: societe, ...(domaine ? { domain: domaine } : {}), enrich_fields: avecTelephone() ? ["contact.emails", "contact.phones"] : ["contact.emails"] }],
    }),
  });
  if (!lance?.enrichment_id) return null;
  const limite = Date.now() + attente;
  while (Date.now() < limite) {
    await new Promise((r) => setTimeout(r, 5000));
    const lu = await appeler<Reponse>(`/contact/enrich/bulk/${lance.enrichment_id}`).catch(() => null);
    if (!lu) continue;
    const { fini, coordonnees } = lireCoordonnees(lu);
    if (fini || coordonnees.courriel) return coordonnees;
  }
  return {};
}

/** Une personne, pas une société : on ne cherche pas l'adresse d'une holding. */
export const estUnePersonne = (nom: string) => !/\b(limited|ltd|plc|llp|holdings?|group|company|compagny|sas|sarl|b\.?v\.?|gmbh|inc|trust|partners)\b/i.test(nom) && nom.trim().split(/\s+/).length >= 2;

