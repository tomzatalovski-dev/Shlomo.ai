import { COURRIEL_CONTACT, DIRIGEANT, HOTE, MARQUE_NOM } from "./marque";

/**
 * La personne que l'on peut joindre chez Shlomo, et la signature des courriels.
 * Les réglages Vercel (`CONTACT_*`) l'emportent ; sinon, la valeur choisie par Auriane (10 et 13 déc. 2026) :
 * « Tom Zatalovski, CEO, Shlomo AI », joignable à tom@shlomo.uk.
 */
export const contact = () => ({
  nom: process.env.CONTACT_NOM ?? DIRIGEANT,
  role: process.env.CONTACT_ROLE ?? "CEO of Shlomo AI, looks after your sale",
  telephone: process.env.CONTACT_TELEPHONE ?? "",
  courriel: process.env.CONTACT_COURRIEL ?? COURRIEL_CONTACT,
});

/** Pied des courriels envoyés par le site : qui écrit, et l'adresse du site (shlomo.ai n'est pas à nous). */
export const signatureCourriel = () => `${contact().nom}\nCEO, ${MARQUE_NOM}\n${HOTE}`;
