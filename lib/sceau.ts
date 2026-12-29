import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Confier une donnée au navigateur sans qu'il puisse la lire, la changer, ni la rendre pour une autre société.
 * Chiffrée (AES-256-GCM) et liée au numéro du vendeur ; `usage` sépare les sceaux entre eux : l'un ne s'ouvre jamais à la place de l'autre.
 */
const cleDe = (usage: string, secret: string) => createHash("sha256").update(`${usage}:${secret}`).digest();

export function poserSceau(usage: string, vendeur: string, contenu: unknown, secret = process.env.CLE_SERVEUR ?? "", maintenant = Date.now()): string | undefined {
  if (!secret) return undefined;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cleDe(usage, secret), iv).setAAD(Buffer.from(vendeur));
  const corps = Buffer.concat([c.update(JSON.stringify({ le: maintenant, liste: contenu }), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corps]).toString("base64url");
}

/** Le contenu scellé, ou null si le sceau est absent, faux, trop long, périmé ou fait pour une autre société. */
export function leverSceau<T>(usage: string, vendeur: string, sceau: unknown, duree: number, secret = process.env.CLE_SERVEUR ?? "", maintenant = Date.now(), maximum = 20_000): T | null {
  if (!secret || typeof sceau !== "string" || sceau.length > maximum) return null;
  try {
    const b = Buffer.from(sceau, "base64url");
    const d = createDecipheriv("aes-256-gcm", cleDe(usage, secret), b.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(vendeur));
    d.setAuthTag(b.subarray(12, 28));
    const lu = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as { le: number; liste: T };
    return maintenant - lu.le <= duree ? lu.liste : null;
  } catch {
    return null;
  }
}
