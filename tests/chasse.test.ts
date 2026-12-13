import { describe, expect, it } from "vitest";
import { courrielDeChasse, journalDeChasse, lignesDeChasse } from "@/lib/chasse";
import type { Presentation } from "@/lib/base";

const maintenant = new Date("2026-12-14T07:30:00Z");
const ilYA = (j: number) => new Date(maintenant.getTime() - j * 86_400_000).toISOString();
const p = (nom: string, plus: Partial<Presentation> = {}): Presentation => ({ siren: nom, nom, rang: 1, raisons: [], statut: "contacte", exclu: false, presente_le: ilYA(30), ...plus });

const suivi = {
  presentations: [
    p("A LTD"),
    p("B LTD", { statut: "sans_suite", raison_refus: "pas_maintenant", retour_le: "2027-06-01" }),
    p("C LTD", { statut: "sans_suite", raison_refus: "trop_loin" }),
    p("D LTD", { statut: "sans_suite", raison_refus: "trop_loin" }),
    p("E LTD", { statut: "identifie", presente_le: ilYA(2), profil: "Same trade, elsewhere in the UK" }),
    p("F LTD", { statut: "identifie", presente_le: ilYA(2), profil: "Same trade, elsewhere in the UK" }),
    p("G LTD", { exclu: true }),
  ],
  evenements: [
    { texte: "Recherche continue : 2 nouveaux repreneurs ajoutés, il restait 1 pistes en cours, 312 sociétés examinées", cree_le: ilYA(2) },
    { texte: "Message envoyé à A LTD", cree_le: ilYA(3) },
    { texte: "Relance envoyée à A LTD", cree_le: ilYA(1) },
    { texte: "C LTD a répondu : pas intéressé", cree_le: ilYA(4) },
    { texte: "A LTD a répondu et se dit intéressé", cree_le: ilYA(1) },
    { texte: "Message envoyé à Z LTD", cree_le: ilYA(12) },
  ],
};

describe("journal de chasse", () => {
  it("compte la semaine à partir de la base, rien d'autre", () => {
    const c = journalDeChasse(suivi, maintenant);
    expect(c).toMatchObject({ examinees: 312, ajoutes: 2, messages: 1, relances: 1, reponses: 2, interesses: 1, vivantes: 3, cercle: "businesses in your trade, across the UK" });
    expect(c.appris).toEqual([{ raison: "Too far away", nombre: 2 }, { raison: "Not the right time yet", nombre: 1 }]);
    expect(c.retours).toEqual([{ nom: "B LTD", le: "2027-06-01" }]);
  });

  it("compte aussi la recherche du mandat signé cette semaine", () => {
    expect(journalDeChasse({ presentations: [], evenements: [], fiche: { examinees: 140 }, mandat: { signe_le: ilYA(3) } }, maintenant).examinees).toBe(140);
    expect(journalDeChasse({ presentations: [], evenements: [], fiche: { examinees: 140 }, mandat: { signe_le: ilYA(20) } }, maintenant).examinees).toBe(0);
  });

  it("ne dit pas ce qui vaut zéro, sauf les pistes en cours", () => {
    const vide = journalDeChasse({ presentations: [p("A LTD")], evenements: [] }, maintenant);
    expect(lignesDeChasse(vide)).toEqual(["1 buyer in play today"]);
    expect(courrielDeChasse("Acme", vide, "https://x/suivi?d=1")).toBeNull();
  });

  it("écrit le courriel du lundi", () => {
    const m = courrielDeChasse("Acme Ltd", journalDeChasse(suivi, maintenant), "https://x/suivi?d=1")!;
    expect(m.sujet).toBe("Your week with Shlomo: 3 buyers in play");
    expect(m.texte).toContain("- 312 companies examined at Companies House and on the web");
    expect(m.texte).toContain("- 2 replies received, 1 interested");
    expect(m.texte).toContain("- Too far away: 2");
    expect(m.texte).toContain("- B LTD, on 1 June 2027");
    expect(m.texte).toContain("https://x/suivi?d=1");
  });
});
