import { PAYS_PAR_DEFAUT, reglesDe, type CodePays } from "./pays/regles";

/**
 * Envoi des messages aux repreneurs.
 * Deux régimes, et rien entre les deux :
 *  - dossier d'essai : le message part vers l'adresse de l'équipe (`COURRIEL_EQUIPE`), jamais vers le repreneur ;
 *  - dossier réel : le message ne part vers le repreneur que si l'envoi réel est ouvert (`ENVOI_REEL=oui`), ce qui attend la validation de l'avocat.
 * Un dossier réel n'avance donc jamais sur un message que le repreneur n'a pas reçu.
 */
export const equipe = () => (process.env.COURRIEL_EQUIPE ?? "").trim().toLowerCase();
export const envoiReel = () => process.env.ENVOI_REEL === "oui";
export const relancesAuto = () => process.env.RELANCES_AUTO === "oui";

export type Destination = { a: string; essai: boolean } | { refus: string };

/** `pays` : celui du repreneur. On n'écrit à froid que là où la loi le permet sans accord préalable (lib/pays/regles.ts). */
export function destination(dossierEssai: boolean, courrielRepreneur?: string | null, pays: CodePays = PAYS_PAR_DEFAUT): Destination {
  if (dossierEssai) return equipe() ? { a: equipe(), essai: true } : { refus: "Aucune adresse d'équipe n'est réglée (COURRIEL_EQUIPE) : l'essai n'a nulle part où arriver." };
  if (!envoiReel()) return { refus: "L'envoi réel n'est pas ouvert. Envoyez ce message vous-même, puis notez-le « contacté » ; ou passez le dossier en essai pour tester." };
  const regles = reglesDe(pays);
  if (regles?.courrielFroid !== "permis") return { refus: `${regles?.nom ?? pays} : ${regles?.courrielFroid === "accord" ? "la loi exige l'accord du destinataire avant un email" : "la règle sur les emails n'est pas vérifiée"}. Écrivez-lui par courrier.` };
  if (!courrielRepreneur) return { refus: "Saisissez d'abord l'adresse du destinataire." };
  return { a: courrielRepreneur, essai: false };
}

/** « 3f9a1c0b77de » s'écrit « 3f9a-1c0b-77de » sur le papier. */
export const lienCourt = (origine: string, code: string) => `${origine}/r/${code.replace(/(.{4})(?=.)/g, "$1-")}`;
export const codeDe = (saisi: string) => saisi.toLowerCase().replace(/[^0-9a-f]/g, "");

const SIGNATURE = "The Shlomo team\nThis message was sent by an AI assistant.";
const RELU = "This message was prepared by an artificial intelligence and reviewed by the Shlomo team.";
const STOP = "To stop receiving messages from us, simply reply \"stop\".";

/**
 * Le premier message tel qu'il part : celui que les agents ont préparé et qu'une personne a relu, avec le lien vers la page écrite
 * pour ce repreneur à la place du lien vers la présentation commune. Sa signature et sa mention légale sont gardées telles quelles ;
 * on n'ajoute que ce qui manque : dire qu'une IA l'a préparé, et comment ne plus être contacté.
 */
export function composerPremier(message: string, lien: string, sujet = "A business for sale in your trade"): { sujet: string; texte: string } {
  const sans = message.replace(/\n?[^\n]*https?:\/\/\S+\/fiche\?f=\S+[^\n]*/g, "").trim();
  const page = `The page written for you, with no commitment: ${lien}`;
  const signature = sans.match(/\n(?:The Shlomo team|L'équipe Shlomo|L'assistant de Shlomo)[^\n]*/);
  let texte = signature?.index !== undefined ? `${sans.slice(0, signature.index).trimEnd()}\n\n${page}\n\n${sans.slice(signature.index).trim()}` : `${sans}\n\n${page}\n\nThe Shlomo team`;
  if (!/artificial intelligence|intelligence artificielle/i.test(texte) && !/\bAI (?:assistant|system|model)\b/.test(texte)) texte += `\n\n${RELU}`;
  if (!/\bstop\b/i.test(texte)) texte += `\n\n${STOP}`;
  return { sujet, texte: texte.replace(/\n{3,}/g, "\n\n") };
}

const jour = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });

/** Les deux relances. Écrites ici, sans IA : elles ne disent rien de plus que le premier message. */
export function composerRelance(numero: 1 | 2, r: { decideur?: string | null; premierLe?: string | null; lien: string }): { sujet: string; texte: string } {
  const bonjour = r.decideur ? `Dear ${r.decideur},` : "Hello,";
  const quand = r.premierLe ? ` on ${jour(r.premierLe)}` : "";
  const corps = numero === 1
    ? `I am following up on the business for sale I wrote to you about${quand}. The page written for you explains why we thought of your company: ${r.lien}\n\nA word from you is enough, including to tell me this is not for you.`
    : `This is my last message about the business for sale I wrote to you about${quand}. If it is of interest one day, the page stays open: ${r.lien}\n\nIf I do not hear from you, I will not write again.`;
  return { sujet: numero === 1 ? "Following up: a business for sale" : "Last message: a business for sale", texte: `${bonjour}\n\n${corps}\n\n${SIGNATURE}\n\n${STOP}` };
}

/** En essai, le message dit en tête à qui il serait parti. */
export function habillerEssai(m: { sujet: string; texte: string }, repreneur: string, destinataireReel?: string | null): { sujet: string; texte: string } {
  return { sujet: `[Test] ${m.sujet}`, texte: `Test message. Live, it would go to ${repreneur}${destinataireReel ? ` (${destinataireReel})` : ", whose address has not been entered yet"}.\n— — —\n\n${m.texte}` };
}
