import { nomLisible } from "../lieu";
import type { Societe } from "../types";

/**
 * Le texte de la première lettre à un dirigeant repéré par le moteur. Son seul argument est le travail déjà fait :
 * le rapport qui l'attend. Elle ne parle ni d'âge ni de retraite, ne présume aucune intention de vendre,
 * ne crée aucune urgence (DMCC Act 2024) et ne promet rien qu'on ne puisse montrer.
 */
export function lettreVendeur(c: { societe: Societe; destinataire?: string; repreneurs?: number; lien: string; contact?: string }, annee = new Date().getFullYear()): string {
  const nom = nomLisible(c.societe.nom);
  const salut = c.destinataire ? `Dear ${c.destinataire},` : "Dear Director,";
  const age = c.societe.anneeCreation ? ` after ${annee - c.societe.anneeCreation} years of trading` : "";
  const trouve = c.repreneurs
    ? `It found ${c.repreneurs} UK companies that could have a real reason to buy a business like ${nom}${age}, and ranked them by trade, location and size.`
    : `It looked for UK companies that could have a real reason to buy a business like ${nom}${age}, and ranked them by trade, location and size.`;
  return [
    salut,
    `We ran Shlomo, our search for business buyers, on ${nom}. Nobody asked us to, and it costs you nothing.`,
    `${trouve} You can see the list, and why each one might be interested, at:\n${c.lien}`,
    "The buyers' names stay hidden, and nobody hears about your company, unless you decide to go further. You may never want to sell, and that is fine: the report is yours to keep either way.",
    "If one day you do, Shlomo writes to the buyers and follows up for you, in confidence. It costs £49, once, refunded if no buyer says within 90 days that they want to know more. There is no commission to pay Shlomo: an established broker you approve completes the sale and pays us out of their own fee.",
    `Yours sincerely,\n\n${c.contact ?? "The Shlomo team"}\nShlomo AI`,
  ].join("\n\n");
}
