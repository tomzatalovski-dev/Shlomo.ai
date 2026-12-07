import type { Saisie } from "./types";
import { numeroUK } from "./uk/registre";

/** Clé de Luhn : vraie pour tout SIREN ou SIRET français valide. Gardée pour les outils internes. */
export function luhnValide(chiffres: string): boolean {
  let somme = 0;
  for (let i = 0; i < chiffres.length; i++) {
    let n = Number(chiffres[chiffres.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    somme += n;
  }
  return somme % 10 === 0;
}

const DOMAINE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

/**
 * Comprend la saisie unique de la page d'accueil : un numéro de société britannique (huit caractères, « 05098701 » ou « SC123456 »), un site, ou un nom de société.
 * Le numéro est rangé dans le champ `siren`, qui sert de clé à tout le parcours.
 */
export function analyserSaisie(brut: string): Saisie {
  const texte = brut.trim();
  if (!texte) return { type: "invalide", raison: "Enter your website or your company number." };

  const compact = texte.replace(/[\s. -]/g, "").toUpperCase();

  // Un numéro de TVA n'est pas au registre des sociétés : on le dit plutôt que de chercher un mauvais numéro.
  if (/^GB\d{9}(\d{3})?$/.test(compact)) {
    return { type: "invalide", raison: "That looks like a VAT number. Enter your company number instead: the 8 characters on your certificate of incorporation." };
  }
  if (/^\d{9}$|^\d{14}$|^FR[0-9A-Z]{2}\d{9}$/.test(compact)) {
    return { type: "invalide", raison: "Shlomo works with UK companies. A UK company number has 8 characters, for example 05098701." };
  }
  if (/^\d{6,8}$/.test(compact) || /^[A-Z]{2}\d{6}$/.test(compact)) {
    const numero = numeroUK(compact);
    if (numero) return { type: "siren", siren: numero };
  }
  if (/^[A-Z]{0,2}\d+$/.test(compact)) {
    return { type: "invalide", raison: "A UK company number has 8 characters, for example 05098701 or SC123456." };
  }

  const domaine = texte
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0];

  if (DOMAINE.test(domaine)) {
    return { type: "site", domaine, url: `https://${domaine}/` };
  }
  // Ni site ni numéro : un nom de société. Le registre se cherche aussi par nom, et le vendeur choisit la sienne.
  const nom = texte.replace(/\s+/g, " ");
  if (!/[@/\\<>]/.test(nom) && !/^https?:/i.test(nom) && (nom.match(/[a-z]/gi) ?? []).length >= 2 && nom.length <= 120) {
    return { type: "nom", nom };
  }
  return { type: "invalide", raison: "I couldn't read that as a website, a company number or a company name." };
}
