import { lirePoste } from "@/lib/base";
import { chercherParActiviteUK, chercherSocieteUK, lireEvenementsUK, numeroUK, registreUKActif } from "@/lib/uk/registre";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Essai du registre britannique, réservé aux fondateurs (code de pilotage).
 * `?n=05098701` rend la fiche d'une société ; `?sic=43320&lieu=Leeds` rend les sociétés d'un métier dans une ville.
 */
export async function GET(requete: Request) {
  const p = new URL(requete.url).searchParams;
  if ((await lirePoste(p.get("c") ?? "")) === null) return Response.json({ erreur: "Accès réservé." }, { status: 403 });
  if (!registreUKActif()) return Response.json({ branche: false, erreur: "La clé du registre britannique (COMPANIES_HOUSE_API_KEY) n'est pas réglée." }, { status: 503 });
  try {
    const numero = p.get("n") ? numeroUK(p.get("n")!) : null;
    if (numero) {
      const [societe, evenements] = await Promise.all([chercherSocieteUK(numero), lireEvenementsUK(numero)]);
      return Response.json({ branche: true, societe, evenements: evenements.slice(0, 15) });
    }
    if (p.get("sic")) {
      const r = await chercherParActiviteUK({ sic: p.get("sic")!, lieu: p.get("lieu") ?? undefined, maximum: 25 });
      return Response.json({ branche: true, total: r?.total, societes: r?.societes.map((s) => ({ numero: s.siren, nom: s.nom, ville: s.ville, zone: s.departement, region: s.region, creation: s.anneeCreation })) });
    }
    return Response.json({ branche: true });
  } catch (e) {
    return Response.json({ branche: true, erreur: e instanceof Error ? e.message : "Le registre n'a pas répondu." }, { status: 502 });
  }
}
