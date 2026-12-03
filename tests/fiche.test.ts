import { describe, expect, it } from "vitest";
import { anciennete, lignesFiche, ventesArrondies } from "@/lib/fiche";

describe("présentation anonyme", () => {
  it("arrondit le chiffre d'affaires à un chiffre", () => {
    expect(ventesArrondies(1_870_000)).toBe("About £2m");
    expect(ventesArrondies(640_000)).toBe("About £600k");
  });
  it("donne l'ancienneté en tranche, jamais l'année", () => {
    expect(anciennete(2001, 2026)).toBe("20 to 40 years");
    expect(anciennete(2023, 2026)).toBe("Under 5 years");
  });
  it("n'affiche que ce qui est connu, et rien qui nomme la société", () => {
    const lignes = lignesFiche({ activite: "Menuiserie", region: "YH", effectif: "Up to 50 employees", anneeCreation: 2001, chiffreAffaires: 1_870_000, resultatPositif: true }, 2026);
    expect(lignes.map((l) => l.libelle)).toEqual(["Trade", "Region", "Team", "Trading for", "Turnover", "Profit"]);
    expect(lignes[1].valeur).toBe("Yorkshire and the Humber");
    expect(JSON.stringify(lignes)).not.toContain("2001");
    expect(lignesFiche({}).map((l) => l.libelle)).toEqual(["Trade"]);
  });
});

import { motsDuNom, trahit } from "@/lib/fiche";

describe("anonymat de la présentation rédigée", () => {
  const societe = { nom: "MOREL JOINERY LIMITED", ville: "LEEDS", site: "www.morel-joinery.co.uk" };
  it("retient les mots du nom qui trahiraient la société", () => {
    expect(motsDuNom(societe.nom)).toEqual(["morel", "joinery"]);
    expect(motsDuNom(societe.nom, "Joinery installation")).toEqual(["morel"]);
  });
  it("refuse un texte qui cite le nom, la ville ou le domaine", () => {
    expect(trahit("Morel makes bespoke fitted interiors.", societe)).toBe(true);
    expect(trahit("Based near Leeds, the company works for hotels.", societe)).toBe(true);
    expect(trahit("The company designs and fits bespoke interiors for hotels.", societe)).toBe(false);
  });
});
