"use client";

import { useMemo, useRef } from "react";
import { Conversation, type Etape, type Reponses } from "@/app/composants/Conversation";
import { CALENDRIERS, LOCAUX, OBJETS, PIECES, RAISONS, SANS_LUI, depuisConversation, versConversation, type Preparation as Dossier } from "@/lib/dossier-courtier";
import type { DocumentDepose } from "@/lib/base";
import { Documents } from "./Documents";

const options = (o: Record<string, string>) => Object.entries(o).map(([valeur, libelle]) => ({ valeur, libelle }));
const entre = (min: number, max: number, message: string) => (v: unknown) => (typeof v === "number" && v >= min && v <= max ? null : message);
const montant = (v: unknown) => (typeof v === "number" && Math.abs(v) <= 1e10 ? null : "Enter an amount in pounds, for example 450000.");

/**
 * Ce qu'un courtier demande en premier, posé au dirigeant comme une conversation : une question à la fois, chaque réponse
 * enregistrée aussitôt, tout est modifiable. Les mêmes informations qu'avant (raison, calendrier, chiffres sur trois ans,
 * équipe, locaux, pièces), le dépôt des documents se fait dans la conversation.
 */
export function Preparation({ jeton, initial, annees, documents }: { jeton: string; initial: Dossier | null; annees: number[]; documents: DocumentDepose[] }) {
  const vues = useRef<string[]>(initial?.vues ?? []);
  const depart = useMemo(() => versConversation(initial, annees), [initial, annees]);

  const etapes: Etape[] = useMemo(() => [
    { cle: "raison", type: "choix", question: "First, what makes you want to sell? A broker always asks, and the answer shapes how buyers see the business.", options: options(RAISONS) },
    { cle: "raisonDetail", type: "texte", facultatif: true, question: "Would you like to say a word more about it? It stays between you, Shlomo and the broker.", placeholder: "In a sentence" },
    { cle: "calendrier", type: "choix", question: "When would you like to have sold?", options: options(CALENDRIERS) },
    { cle: "objet", type: "choix", question: "What would you sell: the shares of the company, or only the business and its assets?", aide: "Selling the shares means the buyer takes the company as it is. If you are not sure, say so: the broker will advise you.", options: options(OBJETS) },
    { cle: "intro_chiffres", type: "rien", question: `Now your figures for ${annees[annees.length - 1]} to ${annees[0]}. Small companies do not publish their profit at Companies House, so a broker needs them from you. Your accounts or your accountant will have them.`, passer: "OK, go ahead" },
    ...annees.flatMap((annee): Etape[] => [
      { cle: `ca${annee}`, type: "montant", facultatif: true, passer: "I'll give it later", question: `Turnover for ${annee}?`, valider: (v) => montant(v) ?? (typeof v === "number" && v < 0 ? "Turnover cannot be below zero." : null) },
      { cle: `be${annee}`, type: "montant", facultatif: true, passer: "I'll give it later", question: `And net profit before tax for ${annee}? A loss is fine: put a minus sign.`, valider: montant },
    ]),
    { cle: "retraitements", type: "montant", facultatif: true, passer: "Nothing to add back", question: "Is there anything a new owner would not pay, each year? For example the part of your own pay above a manager's salary, or a one-off cost.", aide: "Brokers price a business on this “adjusted” profit, so it usually works in your favour.", valider: montant },
    { cle: "detailRetraitements", type: "texte", facultatif: true, si: (r) => typeof r.retraitements === "number" && r.retraitements !== 0, question: "What is it, in a few words?", placeholder: "Owner's salary above market, one-off legal fees…" },
    { cle: "salaries", type: "nombre", question: "How many people work in the business, full-time equivalent, not counting you?", valider: entre(0, 100000, "Enter a number of people.") },
    { cle: "joursDirigeant", type: "nombre", question: "And how many days a week do you work in it yourself?", valider: entre(0, 7, "Between 0 and 7 days.") },
    { cle: "sansLui", type: "choix", question: "Could it run for a month without you?", aide: "Buyers pay more for a business that does not depend on its owner.", options: options(SANS_LUI) },
    { cle: "plusGrosClient", type: "nombre", facultatif: true, question: "Roughly what share of turnover comes from your largest customer, in %?", valider: entre(0, 100, "Between 0 and 100.") },
    { cle: "locaux", type: "choix", question: "And your premises?", options: options(LOCAUX) },
    { cle: "finBail", type: "nombre", facultatif: true, si: (r) => r.locaux === "loue", question: "Which year does the lease end?", valider: entre(2000, 2200, "Enter a year, for example 2031.") },
    { cle: "pointsForts", type: "long", facultatif: true, question: "What will a buyer like most about your business?", placeholder: "Loyal customers, a skilled team, a reputation…" },
    { cle: "risques", type: "long", facultatif: true, question: "And what will they ask about? Better that the broker hears it from you first.", placeholder: "A contract ending, a key person, a customer who matters a lot…" },
    { cle: "pieces", type: "multiple", facultatif: true, question: "Last step: the documents. Which of these can you provide?", aide: "Tick what you have. You upload them just after, and only you decide who sees them.", options: options(PIECES) },
    { cle: "documents", type: "fichier", question: "Upload them here when you are ready. You can also come back later.", si: (r) => Array.isArray(r.pieces) && r.pieces.length > 0 },
  ], [annees]);

  async function enregistrer(cle: string, _v: unknown, toutes: Reponses): Promise<string | void> {
    vues.current = [...new Set([...vues.current, cle])];
    const rep = await fetch("/api/suivi/preparation", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jeton, reponses: depuisConversation(toutes, annees, vues.current) }) }).catch(() => null);
    if (!rep?.ok) return ((await rep?.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "It could not be saved. Please try again.";
  }

  return (
    <div className="carte conv">
      <Conversation
        etapes={etapes}
        initial={depart}
        dejaFaites={initial?.vues}
        onReponse={enregistrer}
        rendreFichier={() => <Documents jeton={jeton} documents={documents} />}
        fin={<p className="conv-q"><b>Thank you, that's everything a broker asks first.</b> Your answers are saved; you can change any of them above. When your file is ready, Shlomo will propose a broker for you to approve.</p>}
      />
    </div>
  );
}
