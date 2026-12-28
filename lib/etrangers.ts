import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { AcquereurEtranger } from "./acquereurs";

/**
 * Les acheteurs hors du Royaume-Uni, de la recherche à la signature. Avant le mandat, le navigateur ne reçoit que leur pays et leur genre ;
 * la liste complète l'accompagne scellée (chiffrée et liée au numéro du vendeur), et revient telle quelle à la signature.
 * Le serveur l'ouvre et la range dans la fiche du dossier : ni table ni migration, et le navigateur ne peut ni la lire ni la changer.
 */
export type EtrangerMasque = { pays: string; genre: AcquereurEtranger["genre"] };

const DUREE = 30 * 86_400_000;
const cleDe = (secret: string) => createHash("sha256").update(`etrangers:${secret}`).digest();

/** Sans clé de serveur, pas de sceau : l'appelant ne montre alors rien, plutôt que de promettre des noms qu'il ne pourrait pas rendre. */
export function sceller(vendeur: string, liste: AcquereurEtranger[], secret = process.env.CLE_SERVEUR ?? "", maintenant = Date.now()): string | undefined {
  if (!secret || !liste.length) return undefined;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cleDe(secret), iv).setAAD(Buffer.from(vendeur));
  const corps = Buffer.concat([c.update(JSON.stringify({ le: maintenant, liste }), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corps]).toString("base64url");
}

/** Rend la liste scellée pour ce vendeur, ou une liste vide si le sceau est absent, faux, périmé ou fait pour une autre société. */
export function ouvrirSceau(vendeur: string, sceau: unknown, secret = process.env.CLE_SERVEUR ?? "", maintenant = Date.now()): AcquereurEtranger[] {
  if (!secret || typeof sceau !== "string" || sceau.length > 20_000) return [];
  try {
    const b = Buffer.from(sceau, "base64url");
    const d = createDecipheriv("aes-256-gcm", cleDe(secret), b.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(vendeur));
    d.setAuthTag(b.subarray(12, 28));
    const lu = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as { le: number; liste: AcquereurEtranger[] };
    return maintenant - lu.le <= DUREE ? lu.liste : [];
  } catch {
    return [];
  }
}
