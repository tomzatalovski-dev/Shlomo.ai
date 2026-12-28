import { describe, expect, it } from "vitest";
import { enLivres, MULTIPLE_PETITES, MULTIPLE_TOUTES, QUESTIONS, reperes, SOURCE_MULTIPLES } from "@/lib/valeur-outil";
import sitemap from "@/app/sitemap";


describe("outil « What is my UK business worth? »", () => {
  it("applique les deux médianes publiées, arrondies", () => {
    expect(reperes("150k")).toEqual({ possible: true, ebitda: 150_000, petites: 560_000, toutes: 900_000 });
    expect(reperes("£1,200,000")).toEqual({ possible: true, ebitda: 1_200_000, petites: 4_400_000, toutes: 7_200_000 });
  });
  it("ne donne aucun chiffre pour une perte ou une saisie illisible", () => {
    expect(reperes("-50000")).toEqual({ possible: false, raison: "negatif" });
    expect(reperes("(50,000)")).toEqual({ possible: false, raison: "negatif" });
    expect(reperes("beaucoup")).toEqual({ possible: false, raison: "illisible" });
    expect(reperes("12")).toEqual({ possible: false, raison: "illisible" });
  });
  it("écrit les montants comme un Britannique les lit", () => {
    expect(enLivres(560_000)).toBe("£560k");
    expect(enLivres(1_300_000)).toBe("£1.3m");
    expect(enLivres(4_000_000)).toBe("£4m");
    expect(enLivres(72_000_000)).toBe("£72m");
  });
  it("cite une source datée et garde les médianes de la source", () => {
    expect(MULTIPLE_PETITES).toBe(3.7);
    expect(MULTIPLE_TOUTES).toBe(6.0);
    expect(SOURCE_MULTIPLES.url).toMatch(/^https:\/\/marktomarket\.io\//);
  });
  it("ne promet jamais un prix", () => {
    const texte = QUESTIONS.flat().join(" ");
    expect(texte).toMatch(/not a valuation|No\./);
    expect(texte).not.toMatch(/guarantee|we will sell|you will get/i);
  });
  it("est dans le plan du site", () => {
    expect(sitemap().map((p) => p.url)).toContain("https://shlomo.uk/what-is-my-business-worth");
  });
});
