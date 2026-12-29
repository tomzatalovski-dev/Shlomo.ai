/**
 * Ce qui identifie Shlomo, écrit à un seul endroit : l'adresse du site, la boîte de contact, la personne qui répond.
 * Que des constantes, sans secret ni réglage : le navigateur comme le serveur peuvent lire ce fichier.
 * Pour changer de domaine ou de contact, c'est ici (et `lib/contact.ts` pour les réglages Vercel qui l'emportent).
 */
export const HOTE = "shlomo.uk";
export const SITE = `https://${HOTE}`;
export const MARQUE_NOM = "Shlomo AI";
export const DIRIGEANT = "Tom Zatalovski";
export const COURRIEL_CONTACT = `tom@${HOTE}`;
