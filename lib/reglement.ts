/**
 * Le Règlement de Shlomo, version 1 (14 déc. 2026) : ce que l'agent de réponse aux courtiers a le droit de faire.
 * Décision d'Auriane sur carte (14 déc. 2026, « Oui, sauf le 1er message ») : le premier message à chaque courtier garde sa carte ;
 * les messages suivants partent seuls 2 heures au moins après l'annonce, sauf si elle dit stop.
 * Tout ce qui sort de ce fichier (prix, conditions, plainte, destinataire inconnu) passe par une personne.
 */

export const VERSION_REGLEMENT = "2026-12-14.1";

/**
 * Les cabinets à qui le premier message est DÉJÀ parti, avec l'accord d'Auriane sur carte. Un courriel venu d'ailleurs n'est jamais traité seul.
 * Ajouter un domaine ici, après le départ de son premier message, autorise les suites automatiques avec ce cabinet.
 * Au 14 déc. 2026 : Eddisons (formulaire, 13 h 25 UTC), puis DealFlowAgent, Turner Butler et Abercorn (courriels de tom@shlomo.uk, vers 14 h 55 UTC).
 * 16 déc. 2026 : Ventura, Ideal Exit et Bizionary (courriels de tom@shlomo.uk, 11 h 30 UTC).
 * 17 déc. 2026 : Lansley Commercial et Beardsley Theobalds (courriels de tom@shlomo.uk, 14 h 03 UTC).
 * 4 janv. 2027 : 3e vague (Scottish Business Centre, City Business Brokers, Amos Estates, Hornblower, British Business Brokers), premier message programmé par le serveur (lib/relances.ts).
 * À ajouter à son tour : nationwidebusinesses.co.uk.
 */
export const COURTIERS_EN_COURS = ["eddisons.com", "dealflowagent.com", "turnerbutler.co.uk", "abercornbusinessbrokers.com", "venturabusinessbrokers.co.uk", "idealexit.com", "bizionary.co.uk", "lansleycommercial.co.uk", "beardsleytheobalds.co.uk", "scottishbusinesscentre.com", "citybusinessbrokers.co.uk", "amosestates.com", "hornblower-businesses.co.uk", "britishbusinessbrokers.co.uk", "iwoca.co.uk"];

/**
 * Les cabinets dont le premier message (16 et 17 déc. 2026, approuvé par Auriane sur carte) promet des conditions de « premier partenaire » :
 * la part reste la même tant que dure le travail commun. L'agent peut le redire à ceux-là, pas aux autres.
 */
export const PREMIERS_PARTENAIRES = ["venturabusinessbrokers.co.uk", "idealexit.com", "bizionary.co.uk", "lansleycommercial.co.uk", "beardsleytheobalds.co.uk", "scottishbusinesscentre.com", "citybusinessbrokers.co.uk", "amosestates.com", "hornblower-businesses.co.uk", "britishbusinessbrokers.co.uk"];
export const FAIT_PREMIER_PARTENAIRE = "- This broker was offered founding terms: as one of our first partners, that share (20%) stays fixed for as long as we work together.";

/** L'agent est arrêté par le réglage `AGENT_COURTIERS=non` (coupe-circuit), sans toucher au code. */
export const agentCourtiersActif = () => (process.env.AGENT_COURTIERS ?? "oui").trim().toLowerCase() !== "non";

export function domaineDe(adresse: string): string {
  return (adresse.match(/@([^>\s]+)/)?.[1] ?? "").toLowerCase().replace(/\.$/, "");
}

/** Le domaine est un cabinet en cours (le domaine exact ou un sous-domaine). */
export function courtierEnCours(adresse: string, liste = COURTIERS_EN_COURS): boolean {
  const d = domaineDe(adresse);
  return Boolean(d) && liste.some((c) => d === c || d.endsWith(`.${c}`));
}

/** Ce que l'agent peut dire d'office. Rien d'autre n'est un fait. */
export const FAITS = `- Shlomo AI finds owners of UK limited companies who are ready to sell, checks them at Companies House, prepares a file, and introduces them to a broker only after the owner has agreed in writing to be introduced to that named broker.
- The owner pays Shlomo no commission. The owner pays a one-off £49 when Shlomo starts approaching buyers, refunded if no buyer says in writing within 90 days that they want to know more. No payment is taken yet, during the trial phase.
- Shlomo is paid by the broker, on success only: 20% of the broker's fee on a completed sale, nothing upfront, payable 14 days after the broker is paid, for introductions made in the previous 18 months.
- A sample broker pack (anonymised, 3 pages) is at https://shlomo.uk/sample-broker-pack.pdf ; the page for brokers is https://shlomo.uk/brokers.
- A call is never needed: a broker can agree to the terms by email. Only if the broker asks for a call, say Tom is happy to have one (15 minutes) and ask for two times that suit them.
- Shlomo is at the very beginning of its story, and says so openly: no seller has been introduced to a broker yet. The first sellers will be introduced once a broker has agreed the terms in writing.
- A broker's written yes is a big milestone for us: it is what we need before we go on to raise funds. We intend to raise; no round is open and no investor is committed. It may be said once, plainly, without pressure.`;

/** Mention ajoutée à chaque réponse : la personne sait qu'une IA l'a préparée. */
export const MENTION_IA = "This reply was prepared with Shlomo's AI assistant and sent on Tom's behalf.";

/**
 * Seconde clé, partie fixe : des règles, pas un modèle (un modèle peut être trompé par le courriel qu'il lit).
 * Rend la liste des fautes ; une seule suffit pour que la réponse attende une personne. `courriel` : ce que le courtier a écrit.
 */
export function fautesFixes(texte: string, courriel = ""): string[] {
  const t = texte.toLowerCase();
  const fautes: string[] = [];
  // Auriane, 14 déc. 2026 : c'est le courtier qui demande un appel, l'agent n'en propose pas de lui-même.
  const APPEL = /\b(call|phone|telephone|ring|zoom|teams|meet(ing)?|speak|chat|talk)\b/i;
  if (APPEL.test(texte) && !APPEL.test(courriel)) fautes.push("Il propose un appel alors que le courtier n'en a pas demandé.");
  const pourcents = [...texte.matchAll(/(\d+(?:[.,]\d+)?)\s?%/g)].map((m) => Number(m[1].replace(",", ".")));
  if (pourcents.some((p) => p !== 20)) fautes.push("Un pourcentage autre que 20 % : c'est un engagement de prix.");
  if (/£\s?\d|\d\s?(?:k|000)\s?£|\bgbp\b|\bpounds?\b/i.test(texte)) fautes.push("Un montant en livres : c'est un engagement de prix.");
  const mois = [...t.matchAll(/(\d+)[-\s]months?/g)].map((m) => Number(m[1]));
  if (mois.some((m) => m !== 18)) fautes.push("Une durée autre que 18 mois : c'est un engagement de conditions.");
  if (/\b(guarantee|guaranteed|promise|exclusiv|retainer|upfront fee|discount|waive)/.test(t)) fautes.push("Une promesse, une exclusivité ou une remise : hors Règlement.");
  if (/\b(sign(ed|ing)?|signature|contract|agreement)\b/.test(t) && !/agreed in writing to be introduced/.test(t)) fautes.push("Il parle de signer un accord : c'est Auriane qui signe, une fois la société créée.");
  if (/\bltd\b|limited company number|registered in england/.test(t.replace(/uk limited companies/g, ""))) fautes.push("Il présente Shlomo comme une société enregistrée : elle n'existe pas encore.");
  if ((texte.match(/https?:\/\/[^\s)>\]]+/gi) ?? []).some((u) => !/^https:\/\/shlomo\.uk(\/|$)/i.test(u))) fautes.push("Un lien hors de shlomo.uk.");
  const mots = texte.trim().split(/\s+/).length;
  if (mots > 220) fautes.push("Plus de 220 mots : trop long pour une réponse.");
  if (mots < 15) fautes.push("Moins de 15 mots : réponse vide.");
  return fautes;
}

const fuseau = "Europe/Brussels";

/** Le décalage de Bruxelles avec l'heure universelle à un instant donné, en minutes (60 l'hiver, 120 l'été). */
function decalage(instant: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: fuseau, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(instant)).map((x) => [x.type, x.value]));
  const local = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return Math.round((local - Math.floor(instant / 60000) * 60000) / 60000);
}

/**
 * L'heure de départ d'une réponse : le premier créneau de 10 h 07 ou 17 h 07 (heure de Bruxelles), en semaine,
 * qui tombe au moins 2 heures après maintenant. Chaque créneau vient une heure après une relève de la boîte (9 h 07 et 16 h 07) :
 * Auriane a donc toujours vu l'annonce dans le chat, et elle a au moins 2 heures pour dire stop.
 */
export function prochainDepart(maintenant = Date.now()): Date {
  const auPlusTot = maintenant + 2 * 3600 * 1000;
  const jour0 = new Date(maintenant + decalage(maintenant) * 60000);
  for (let j = 0; j < 9; j++) {
    const y = jour0.getUTCFullYear(), m = jour0.getUTCMonth(), d = jour0.getUTCDate() + j;
    for (const [h, mn] of [[10, 7], [17, 7]]) {
      const naif = Date.UTC(y, m, d, h, mn);
      const instant = naif - decalage(naif - 60 * 60000) * 60000;
      const semaine = new Date(naif).getUTCDay();
      if (semaine === 0 || semaine === 6) continue;
      if (instant >= auPlusTot) return new Date(instant);
    }
  }
  return new Date(auPlusTot);
}
