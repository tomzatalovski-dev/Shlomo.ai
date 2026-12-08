import { BaseIndisponible, choisirCreneau, deposerOffre, jetonValide, signerAccord } from "@/lib/base";
import { creneauValide, direCreneau } from "@/lib/creneaux";
import { prevenirVendeur } from "@/lib/courriel";
import { adresseDe, tropDappels } from "@/lib/limite";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refus = (message: string, statut = 400) => Response.json({ erreur: message }, { status: statut });
const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Ce qu'un repreneur fait depuis sa page : signer l'accord, puis, une fois le nom communiqué, choisir un rendez-vous et déposer une offre.
 * La base refuse le rendez-vous et l'offre tant que l'accord n'est pas signé et que le cédant n'a pas donné son feu vert.
 */
export async function POST(requete: Request) {
  if (tropDappels(`accord:${adresseDe(requete)}`, 10)) return refus("Too many requests. Try again in a moment.", 429);
  const c = (await requete.json().catch(() => null)) as Record<string, unknown> | null;
  const jeton = texte(c?.jeton, 40);
  if (!jetonValide(jeton)) return refus("This link is incomplete.");
  const origine = origineSure(requete);
  try {
    if (c?.action === "creneau") {
      if (!creneauValide(c.creneau)) return refus("Unknown time slot.");
      if (!(await choisirCreneau(jeton, c.creneau))) return refus("This slot is no longer available.", 409);
      const creneau = direCreneau(c.creneau);
      await prevenirVendeur(jeton, origine, (r) => `Meeting booked with ${r}`, (r) => `${r} has chosen to meet you on ${creneau}.`);
      return Response.json({ fait: true });
    }
    if (c?.action === "offre") {
      const prix = Math.round(Number(String(c.prix ?? "").replace(/[^\d]/g, "")));
      if (!Number.isFinite(prix) || prix < 1000) return refus("Enter the price you are offering, in pounds.");
      if (!(await deposerOffre(jeton, { prix, financement: texte(c.financement, 600), calendrier: texte(c.calendrier, 600), conditions: texte(c.conditions, 1200) }))) return refus("The offer could not be saved.", 409);
      await prevenirVendeur(jeton, origine, (r) => `An offer from ${r} is waiting for your answer`, (r) => `${r} has made an offer of £${prix.toLocaleString("en-GB")}. Only you can accept it, decline it or ask for more.`);
      return Response.json({ fait: true });
    }
    const signataire = texte(c?.signataire, 120);
    if (signataire.length < 3 || c?.accepte !== true) return refus("Enter your name and accept the agreement.");
    if (!(await signerAccord(jeton, signataire, texte(c?.qualite, 120)))) return refus("This agreement is already signed or no longer available.", 409);
    await prevenirVendeur(jeton, origine, (r) => `${r} has signed the NDA`, (r) => `${r} has signed the NDA. They learn your name only if you decide so, from your dashboard.`);
    return Response.json({ signe: true });
  } catch (e) {
    return refus("Saving failed. Try again in a moment.", e instanceof BaseIndisponible ? 503 : 500);
  }
}
