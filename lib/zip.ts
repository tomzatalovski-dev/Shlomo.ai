/**
 * Archive .zip minimale, sans compression (méthode « stored »), écrite à la main pour ne dépendre d'aucune bibliothèque.
 * Sert au dossier courtier : réunir dans le navigateur les pièces déposées par le vendeur en un seul fichier.
 * Les pièces sont déjà des PDF, images ou tableurs compressés : compresser encore ne gagnerait presque rien.
 */

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(octets: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < octets.length; i++) c = TABLE[(c ^ octets[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Des noms uniques et sans chemin : « a.pdf », puis « a (2).pdf ». */
export function nomsUniques(noms: string[]): string[] {
  const vus = new Map<string, number>();
  return noms.map((brut) => {
    const nom = brut.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || "document";
    const n = (vus.get(nom.toLowerCase()) ?? 0) + 1;
    vus.set(nom.toLowerCase(), n);
    if (n === 1) return nom;
    const point = nom.lastIndexOf(".");
    return point > 0 ? `${nom.slice(0, point)} (${n})${nom.slice(point)}` : `${nom} (${n})`;
  });
}

export function creerZip(fichiers: { nom: string; octets: Uint8Array }[], date = new Date()): Uint8Array {
  const encodeur = new TextEncoder();
  const noms = nomsUniques(fichiers.map((f) => f.nom));
  const heure = ((date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1)) & 0xffff;
  const jour = (((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()) & 0xffff;
  const locaux: Uint8Array[] = [];
  const centraux: Uint8Array[] = [];
  let decalage = 0;
  fichiers.forEach((f, i) => {
    const nom = encodeur.encode(noms[i]);
    const crc = crc32(f.octets);
    const taille = f.octets.length;
    const tete = new Uint8Array(30 + nom.length);
    const v = new DataView(tete.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint16(10, heure, true); v.setUint16(12, jour, true); v.setUint32(14, crc, true); v.setUint32(18, taille, true); v.setUint32(22, taille, true);
    v.setUint16(26, nom.length, true); v.setUint16(28, 0, true); tete.set(nom, 30);
    locaux.push(tete, f.octets);
    const c = new Uint8Array(46 + nom.length);
    const w = new DataView(c.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(10, 0, true);
    w.setUint16(12, heure, true); w.setUint16(14, jour, true); w.setUint32(16, crc, true); w.setUint32(20, taille, true); w.setUint32(24, taille, true);
    w.setUint16(28, nom.length, true); w.setUint32(42, decalage, true); c.set(nom, 46);
    centraux.push(c);
    decalage += tete.length + taille;
  });
  const tailleCentral = centraux.reduce((s, c) => s + c.length, 0);
  const fin = new Uint8Array(22);
  const z = new DataView(fin.buffer);
  z.setUint32(0, 0x06054b50, true); z.setUint16(8, fichiers.length, true); z.setUint16(10, fichiers.length, true);
  z.setUint32(12, tailleCentral, true); z.setUint32(16, decalage, true);
  const morceaux = [...locaux, ...centraux, fin];
  const tout = new Uint8Array(morceaux.reduce((s, m) => s + m.length, 0));
  let o = 0;
  for (const m of morceaux) { tout.set(m, o); o += m.length; }
  return tout;
}
