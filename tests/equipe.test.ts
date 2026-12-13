import { describe, expect, it } from "vitest";
import { optionEquipe } from "@/lib/equipe";
import type { Societe } from "@/lib/types";

const societe = (x: Partial<Societe>): Societe => ({ siren: "01466709", nom: "Test Ltd", finances: [], dirigeants: [], ...x } as Societe);

describe("vendre à son équipe", () => {
  it("apparaît dès 5 personnes, d'après les comptes ou le site", () => {
    expect(optionEquipe(societe({ finances: [{ annee: 2024, effectif: 11 }] }))?.voies).toHaveLength(2);
    expect(optionEquipe(societe({ finances: [{ annee: 2024, effectif: 2 }] }), 8)).not.toBeNull();
  });
  it("n'apparaît pas pour une société de moins de 5 personnes", () => {
    expect(optionEquipe(societe({ finances: [{ annee: 2024, effectif: 4 }] }))).toBeNull();
  });
  it("sans effectif publié, suit la catégorie des comptes", () => {
    expect(optionEquipe(societe({ trancheEffectif: "2" }))).not.toBeNull();
    expect(optionEquipe(societe({ trancheEffectif: "1" }))).toBeNull();
    expect(optionEquipe(societe({}))).toBeNull();
  });
  it("ne promet aucune démarche auprès de l'équipe", () => {
    expect(optionEquipe(societe({ trancheEffectif: "3" }))?.role).toContain("never approaches your team");
  });
});
