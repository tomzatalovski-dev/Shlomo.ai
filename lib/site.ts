import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { numeroUK } from "./uk/registre";
import { lireExploitants } from "./exploitant";
import type { LectureSite } from "./types";

const AGENT = "ShlomoBot/0.1 (lecture ponctuelle a la demande du dirigeant)";
const TAILLE_MAX = 600_000;
const PAGES_LEGALES = ["privacy-policy", "terms-and-conditions", "policies/privacy-policy", "policies/terms-of-service", "privacy", "terms", "legal", "about-us", "contact"];

/** Vrai pour une adresse privée, locale ou réservée : on ne s'y connecte jamais. */
export function adressePrivee(ip: string): boolean {
  if (ip.includes(":")) {
    const v6 = ip.toLowerCase();
    return v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80") || v6.startsWith("::ffff:");
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

async function hotePublic(hote: string): Promise<boolean> {
  if (isIP(hote) || !hote.includes(".")) return false;
  try {
    const adresses = await lookup(hote, { all: true });
    return adresses.length > 0 && adresses.every((a) => !adressePrivee(a.address));
  } catch {
    return false;
  }
}

/**
 * Lit une page publique. L'adresse vient d'un inconnu : on refuse tout ce qui
 * n'est pas http(s) vers un hôte public, et on revérifie à chaque redirection.
 */
export async function lirePage(adresse: string, delai = 7000): Promise<string | null> {
  let url = new URL(adresse);
  // Un seul délai pour toute la lecture, redirections comprises : quatre sauts ne font pas attendre quatre fois.
  const signal = AbortSignal.timeout(delai);
  for (let saut = 0; saut < 4; saut++) {
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!(await hotePublic(url.hostname))) return null;

    const rep = await fetch(url, {
      redirect: "manual",
      headers: { "user-agent": AGENT, accept: "text/html,text/plain" },
      signal,
      cache: "no-store",
    });
    if (rep.status >= 300 && rep.status < 400) {
      const suite = rep.headers.get("location");
      if (!suite) return null;
      url = new URL(suite, url);
      continue;
    }
    if (!rep.ok) return null;
    const type = rep.headers.get("content-type") ?? "";
    if (!type.includes("text/")) return null;
    return (await rep.text()).slice(0, TAILLE_MAX);
  }
  return null;
}

/** Vrai si le robots.txt du site interdit toute lecture à tous les robots. */
export function lectureInterdite(robots: string): boolean {
  let pourTous = false;
  for (const ligne of robots.split(/\r?\n/)) {
    const l = ligne.split("#")[0].trim().toLowerCase();
    if (l.startsWith("user-agent:")) pourTous = l.slice(11).trim() === "*";
    else if (pourTous && l.startsWith("disallow:") && l.slice(9).trim() === "/") return true;
  }
  return false;
}

const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", pound: "£", euro: "€", copy: "©", reg: "®", trade: "™" };

/** Rend lisibles les entités HTML (« Rowland&#x27;s », « Kitchens &amp; Bathrooms ») : sans cela, le nom lu sur le site ne correspond plus au registre. */
export function decoderEntites(texte: string): string {
  return texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : " ";
    }
    return ENTITES[e.toLowerCase()] ?? " ";
  });
}

export function texteBrut(html: string): string {
  return decoderEntites(
    html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Cherche le numéro de société qu'un site britannique doit afficher (« Company No. 05098701 », « Registered in England and Wales, number 5098701 »).
 * Un numéro de TVA ou de téléphone n'est jamais pris : il faut le mot « company », « registered » ou « registration » juste avant.
 */
export function extraireSiren(texte: string): string | undefined {
  const motif = /(?:compan(?:y|ies)(?:\s+house)?|registered|registration|reg\.?)\s*(?:in\s+(?:england(?:\s*(?:and|&)\s*wales)?|wales|scotland|northern\s+ireland)\s*)?[^0-9a-z]{0,6}(?:(?:company\s+)?(?:number|no|nr|num|#)\.?\s*[:.\-]?\s*)?((?:SC|NI|OC|SO|NC)\s?\d{6}|\d{6,8})(?!\d)/gi;
  for (const m of texte.matchAll(motif)) {
    // « VAT registration number » désigne la TVA, pas la société.
    if (/vat\s*$/i.test(texte.slice(Math.max(0, m.index - 6), m.index))) continue;
    const numero = numeroUK(m[1]);
    if (numero) return numero;
  }
  return undefined;
}

function balise(html: string, motif: RegExp): string | undefined {
  const m = html.match(motif);
  // Le dernier groupe capturé est la valeur : selon le guillemet employé, c'est l'un ou l'autre.
  const brut = m ? [...m].slice(1).reverse().find((x) => x !== undefined && !/^["']$/.test(x)) : undefined;
  const v = brut !== undefined ? decoderEntites(brut).replace(/\s+/g, " ").trim() : undefined;
  return v ? v.slice(0, 300) : undefined;
}

/** La description que le site donne de lui-même (balise meta), décodée. */
export function lireDescription(accueil: string): string | undefined {
  return (
      // Une valeur ne sort jamais de sa balise : entre guillemets doubles, pas de guillemet double ; entre simples, pas de simple.
      balise(accueil, /<meta[^>]+name=["']description["'][^>]+content=(?:"([^"]*)"|'([^']*)')/i) ??
      balise(accueil, /<meta\s+content=(?:"([^"]*)"|'([^']*)')[^>]*name=["']description["']/i) ??
      balise(accueil, /<meta[^>]+property=["']og:description["'][^>]+content=(?:"([^"]*)"|'([^']*)')/i)
  );
}

/** Texte d'une page publique, pour relire un fait à sa source. Mêmes garde-fous que la lecture d'un site. Null si illisible. */
export async function lireTextePage(adresse: string): Promise<string | null> {
  try {
    const page = await lirePage(adresse);
    return page ? texteBrut(page) : null;
  } catch {
    return null;
  }
}

/** Les pages où une société britannique écrit son nom légal et son numéro : celles que l'accueil cite, puis les adresses habituelles. */
export function pagesLegales(html: string, domaine: string): string[] {
  const trouvees: string[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    const libelle = m[2].replace(/<[^>]+>/g, " ").toLowerCase();
    if (!/privacy|terms|legal|polic|company (info|details)|about|contact|impressum|modern slavery|cookie/.test(`${libelle} ${m[1].toLowerCase()}`)) continue;
    try {
      const u = new URL(m[1], `https://${domaine}/`);
      if (u.hostname.replace(/^www\./, "") !== domaine.replace(/^www\./, "") || /\.(pdf|jpe?g|png|docx?)$/i.test(u.pathname)) continue;
      trouvees.push(u.pathname.replace(/^\//, ""));
    } catch {}
  }
  // Les pages légales d'abord : c'est là que le numéro est écrit ; « about » et « contact » ensuite.
  const rang = (c: string) => (/privacy|terms|legal|polic|company|cookie/.test(c.toLowerCase()) ? 0 : 1);
  const vues = new Set<string>();
  return [...trouvees.sort((x, y) => rang(x) - rang(y)), ...PAGES_LEGALES].filter((c) => c && (vues.has(c.toLowerCase()) ? false : (vues.add(c.toLowerCase()), true))).slice(0, 9);
}

/** Lit la page d'accueil et les pages légales d'un site. Renvoie null si rien n'est lisible. */
export async function lireSite(domaine: string): Promise<LectureSite | null> {
  let racine = `https://${domaine}/`;
  const racineWww = domaine.startsWith("www.") ? null : `https://www.${domaine}/`;

  // Le robots.txt, l'accueil et l'accueil sous « www. » (certains sites ne répondent que là) sont lus en même temps :
  // l'un après l'autre, un site muet faisait attendre le vendeur 21 secondes (kcp.co.uk, essais du 7 décembre 2026).
  const [robots, nu, www] = await Promise.all([
    lirePage(`${racine}robots.txt`, 4000).catch(() => null),
    lirePage(racine).catch(() => null),
    racineWww ? lirePage(racineWww).catch(() => null) : Promise.resolve(null),
  ]);
  if (robots && lectureInterdite(robots)) return null;

  let accueil = nu;
  if (!accueil && www) {
    racine = racineWww!;
    accueil = www;
  }
  if (!accueil) return null;

  const pagesLues = ["/"];
  let texte = texteBrut(accueil);
  // Le nom légal est cherché dans le texte entier de chaque page, avant toute coupe : il est souvent loin dans les conditions.
  let textesEntiers = texte;
  let sirenTrouve = extraireSiren(texte);

  if (!sirenTrouve) {
    // Toutes en même temps : neuf lectures l'une après l'autre feraient attendre le vendeur une minute.
    const chemins = pagesLegales(accueil, domaine);
    const lues = await Promise.all(chemins.map((c) => lirePage(racine + c).catch(() => null)));
    lues.forEach((page, i) => {
      if (!page) return;
      pagesLues.push(`/${chemins[i]}`);
      const t = texteBrut(page);
      sirenTrouve ??= extraireSiren(t);
      textesEntiers += " " + t;
      // Le texte de la fiche vient surtout de l'accueil : des pages légales, on ne garde que le début, où figurent le nom et l'adresse.
      texte += " " + t.slice(0, 6000);
    });
  }

  const exploitants = lireExploitants(textesEntiers);
  // L'IA qui lit le nom ne voit que le début du texte : le nom légal trouvé lui est donné en tête.
  if (exploitants.length) texte = `Legal entity named on the website: ${exploitants.map((e) => e.nom).join("; ")}. ${texte}`;

  return {
    domaine,
    exploitants,
    titre: balise(accueil, /<title[^>]*>([\s\S]*?)<\/title>/i),
    description: lireDescription(accueil),
    pagesLues,
    sirenTrouve,
    texte: texte.slice(0, 8000),
  };
}
