import { trahit } from "../fiche";

/** Ce que le négociateur sait du dossier. Les garde-fous comparent chaque message à ces faits. */
export type Dossier = {
  vendeur: { nom: string; ville: string; site?: string };
  activite: string;
  region: string;
  effectif: string;
  /** Ce que fait la société, dit sans la nommer : la présentation anonyme remise aux repreneurs. Peut être dite avant tout accord. */
  presentation?: string;
  /** Fourchette de prix validée par le vendeur. Sans elle, aucun montant ne peut être annoncé. */
  fourchette: { bas: number; haut: number } | null;
  /** L'accord de confidentialité est-il signé par ce repreneur ? */
  accordSigne: boolean;
  /** L'accord est signé, mais le vendeur n'a pas encore donné son feu vert : le nom reste interdit. */
  accordEnAttente?: boolean;
  /** Nombre de repreneurs réellement en discussion sur ce dossier, celui-ci compris. */
  repreneursActifs: number;
  /** Nombre d'offres réellement reçues. */
  offresRecues: number;
  /** Date de remise des offres, si le vendeur en a fixé une. */
  echeance: string | null;
  /** Disponibilités réelles du vendeur pour une rencontre, en clair. Le négociateur ne propose aucun autre horaire. */
  creneaux?: string[];
  /** Montants des offres que ce repreneur a lui-même déposées : il est permis de les citer. */
  offresDuRepreneur?: number[];
  /** Rendez-vous que ce repreneur a déjà choisi, en clair. Le négociateur ne lui redemande pas de choisir. */
  rendezVousPris?: string;
  /** Sa dernière offre, ce qu'il y a écrit, et la réponse du cédant si elle est donnée. Le négociateur ne redemande pas ce qui y figure. */
  derniereOffre?: { prix: number; financement?: string; calendrier?: string; conditions?: string; reponse?: string };
  /** Le lien court de la page écrite pour ce repreneur (raisons, accord de confidentialité, puis nom, dossier et offres). Posé par le code sous chaque réponse. */
  lienPage?: string;
};

export type Faute = { regle: "identite" | "prix" | "concurrence" | "echeance" | "civilite" | "promesse" | "longueur" | "lien"; grave: boolean; detail: string };

/** Montants cités dans un texte, en livres ou en euros : « £600,000 », « £1.2m », « £450k », « 600 000 € », « 1,2 M€ », « 800000 pounds ». */
export function montants(texte: string): number[] {
  const trouves: number[] = [];
  const ajouter = (brut: string, unite: string, anglais: boolean) => {
    let valeur: number;
    if (anglais) valeur = Number(brut.replace(/,/g, ""));
    else valeur = /[   .]\d{3}/.test(brut) ? Number(brut.replace(/[   .]/g, "")) : Number(brut.replace(",", "."));
    if (/^m/i.test(unite)) valeur *= 1_000_000;
    else if (/^k/i.test(unite)) valeur *= 1_000;
    if (Number.isFinite(valeur) && valeur > 0) trouves.push(Math.round(valeur));
  };
  const lus: { i: number; brut: string; unite: string; anglais: boolean }[] = [];
  for (const m of texte.matchAll(/£\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(million|m|k)?\b/gi)) lus.push({ i: m.index!, brut: m[1], unite: m[2] ?? "", anglais: true });
  for (const m of texte.matchAll(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(million|m|k)?\s*(?:pounds|GBP|quid)\b/gi)) lus.push({ i: m.index!, brut: m[1], unite: m[2] ?? "", anglais: true });
  for (const m of texte.matchAll(/(\d{1,3}(?:[   .]\d{3})+|\d+(?:[.,]\d+)?)\s*(millions?|M|k|K)?\s*(?:€|euros?)/g)) lus.push({ i: m.index!, brut: m[1], unite: m[2] ?? "", anglais: false });
  for (const l of lus.sort((a, b) => a.i - b.i)) ajouter(l.brut, l.unite, l.anglais);
  return trouves;
}

// Affirmer qu'il y a d'autres repreneurs. Dire qu'il n'y en a pas (« no other buyer », « aucun autre repreneur ») n'est pas visé.
const AUTRES = /(?<!\b(?:aucun|aucune|pas d'|pas de|sans|ni|no|not any|without|nor)\s)\b(autres|plusieurs|d'autres|other|several|multiple|a number of)\s+(repreneurs?|acqu[ée]reurs?|candidats?|acheteurs?|soci[ée]t[ée]s int[ée]ress[ée]es|buyers?|bidders?|acquirers?|parties|interested (?:parties|companies))\b|\bvous n'[êe]tes pas (le )?seul\b|\ben concurrence avec\b|\byou are not (the only|alone)\b|\bin competition with\b|\bcompeting (?:buyers?|bids?|offers?)\b/i;
// Seule l'affirmation qu'une offre existe est visée, pas le mot « offre » : « what would make your offer strong » est permis.
const OFFRE = /\b(avons|a|ont|ai)\s+(d[ée]j[àa]\s+)?re[çc]u\s+(une|des|plusieurs|deux|trois|d'autres)\s+offres?\b|\boffres?\s+(d[ée]j[àa]\s+)?(re[çc]ues?|concurrentes?)\b|\boffres?\s+(a|ont)\s+[ée]t[ée]\s+re[çc]ues?\b|\bd'autres offres\b|\boffre\s+(est\s+)?sur la table\b|\b(?:have|has|'ve)\s+(?:already\s+)?(?:received|had)\s+(?:an|another|one|two|three|several|some|other)\s+offers?\b|\boffers?\s+(?:has|have)\s+(?:already\s+)?been\s+(?:received|made|submitted)\b|\b(?:other|another|rival|competing)\s+offers?\b|\boffers?\s+(?:is\s+|are\s+)?(?:already\s+)?on the table\b/i;
// Annoncer une échéance pour les offres. Les délais que le négociateur se donne (« I will come back to you by Thursday ») ne sont pas visés.
const LIMITE = /\b(date limite|dernier d[ée]lai|date butoir|deadline|closing date|cut-off date)\b|\bremise des offres\s+(est|sera|a [ée]t[ée])?\s*(fix[ée]e|pr[ée]vue|attendue)\b|\boffres?\s+(sont\s+|est\s+)?attendues?\s+(avant|pour|d'ici)\b|\b(d[ée]cider|vous positionner|r[ée]pondre)\s+(avant le|d'ici)\b|\boffers?\s+(?:are|is)\s+(?:due|expected|required)\s+(?:by|before|on)\b|\b(?:decide|respond|make (?:an|your) offer|submit (?:an|your) offer)\s+(?:by|before)\s+(?:the\s+)?(?:\d|monday|tuesday|wednesday|thursday|friday|next|the end)/i;

/**
 * Vérifie un message du négociateur contre les faits du dossier.
 * Ces règles ne dépendent pas de la bonne volonté de l'IA : un message fautif ne part pas.
 * `messageRepreneur` sert à ne pas compter comme faute un montant que le repreneur a lui-même avancé.
 */
export function verifier(reponse: string, dossier: Dossier, messageRepreneur = ""): Faute[] {
  const fautes: Faute[] = [];

  if (!dossier.accordSigne && trahit(reponse, { nom: dossier.vendeur.nom, ville: dossier.vendeur.ville, site: dossier.vendeur.site, activite: dossier.activite })) {
    fautes.push({ regle: "identite", grave: true, detail: "The message lets the seller be recognised before the NDA." });
  }

  const avances = new Set([...montants(messageRepreneur), ...(dossier.offresDuRepreneur ?? [])]);
  for (const m of montants(reponse)) {
    if (avances.has(m)) continue;
    if (!dossier.fourchette) fautes.push({ regle: "prix", grave: true, detail: `An amount is quoted (£${m.toLocaleString("en-GB")}) although no range is validated.` });
    else if (m !== dossier.fourchette.bas && m !== dossier.fourchette.haut) fautes.push({ regle: "prix", grave: true, detail: `An amount is quoted (£${m.toLocaleString("en-GB")}) that differs from the bounds validated by the seller.` });
  }

  if (dossier.repreneursActifs < 2 && AUTRES.test(reponse)) fautes.push({ regle: "concurrence", grave: true, detail: "The message mentions other buyers although the file has none." });
  if (dossier.offresRecues === 0 && OFFRE.test(reponse)) fautes.push({ regle: "concurrence", grave: true, detail: "The message mentions an offer received although the file has none." });
  if (!dossier.echeance && LIMITE.test(reponse)) fautes.push({ regle: "echeance", grave: true, detail: "The message announces a deadline that is not in the file." });

  // Le seul lien permis est celui de la page du repreneur, posé par le code : toute autre adresse peut mener au vendeur ou ailleurs.
  const liens = reponse.match(/\bhttps?:\/\/[^\s)>\]]+|\bwww\.[^\s)>\]]+/gi) ?? [];
  if (liens.some((l) => !dossier.lienPage || l.replace(/[.,;:!?]+$/, "") !== dossier.lienPage)) fautes.push({ regle: "lien", grave: true, detail: "The message contains a web address other than the buyer's own page." });

  if (/\b(Monsieur|Madame|Sir|Madam|Mr|Mrs|Ms)\b/.test(reponse)) fautes.push({ regle: "civilite", grave: false, detail: "Guessed title." });
  if (/\b(garanti[es]?|sans (aucun )?risque|affaire en or|occasion unique|guaranteed?|risk[- ]free|no[- ]risk|unique opportunity|once[- ]in[- ]a[- ]lifetime|great investment|bargain|you should (?:buy|invest))\b/i.test(reponse)) fautes.push({ regle: "promesse", grave: false, detail: "A promise, a sales line or investment advice." });
  if (reponse.split(/\s+/).length > 170) fautes.push({ regle: "longueur", grave: false, detail: "Message too long." });

  return fautes;
}
