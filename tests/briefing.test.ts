import { describe, expect, it } from "vitest";
import { arrondi, briefingRepreneurSur, chiffresConnus, interditsDe, nomme, quiIlEst, rapprochement, societeAnonyme } from "@/lib/briefing";
import type { Societe } from "@/lib/types";

const vendeur = { nom: "ZM AGENCEMENTS", ville: "VAULX-EN-VELIN", site: "zm-agencements.fr", siren: "05098701", metier: "Travaux de menuiserie bois et PVC", region: "YH", effectif: "10 à 19 salariés", anneeCreation: 2015, finances: [{ annee: 2024, chiffreAffaires: 1_840_000, resultat: 41_000 }] };
const repreneur = { siren: "887050391", nom: "ETABLISSEMENTS PIERRE GIRAUD", active: true, region: "YH", departement: "69", effectif: "50 à 99 salariés", etablissements: 2, anneeCreation: 1982, dirigeants: [], finances: [{ annee: 2024, chiffreAffaires: 9_300_000, resultat: 830_000 }] } as unknown as Societe;

describe("briefings", () => {
  it("décrit le cédant sans le nommer ni le situer", () => {
    const lignes = societeAnonyme(vendeur, 2026);
    expect(lignes).toEqual(["Travaux de menuiserie bois et PVC", "Based in Yorkshire and the Humber", "Team of 10 to 19 employees", "Trading for over 10 years", "Turnover of about £1.8m in 2024", "Profitable in 2024"]);
    expect(lignes.some((l) => nomme(l, interditsDe(vendeur)))).toBe(false);
  });
  it("chiffre le rapprochement en valeurs arrondies", () => {
    expect(arrondi(1_840_000)).toBe(1_800_000);
    expect(rapprochement(vendeur, repreneur)[0]).toBe("Your turnover would go from about £9.3m to about £11.1m");
    expect(rapprochement({ ...vendeur, finances: [] }, repreneur)).toEqual(["An established team of 10 to 19 would join yours", "One more site in your region, Yorkshire and the Humber"]);
  });
  it("dit qui est le repreneur d'après ses comptes", () => {
    expect(quiIlEst({ societe: repreneur, nom: repreneur.nom, raisons: [], signaux: [] }, 2026)).toEqual(["50 to 99 employees, 2 sites", "Turnover of £9.3m in 2024", "Net profit of £830k in 2024", "Incorporated in 1982"]);
  });
  it("refuse ce qui nomme le cédant ou avance un chiffre inconnu", () => {
    const interdits = interditsDe(vendeur);
    expect(nomme("Cette menuiserie de Vaulx-en-Velin compléterait votre offre", interdits)).toBe(true);
    expect(nomme("ZM Agencements vous apporterait un atelier", interdits)).toBe(true);
    expect(nomme("Company no. 0509 8701", interdits)).toBe(true);
    expect(nomme("Cette société vous apporterait un atelier en Yorkshire and the Humber", interdits)).toBe(false);
    expect(chiffresConnus("Une équipe de 10 à 19 salariés", "Équipe de 10 à 19 salariés")).toBe(true);
    expect(chiffresConnus("Marge de 12 %", "Équipe de 10 à 19 salariés")).toBe(false);
    expect(briefingRepreneurSur({ accroche: "Un atelier à Vaulx", pourquoiVous: [], societe: [], rapprochement: [] }, vendeur)).toBe(false);
  });
  it("ne prend pas le mot du métier pour le nom du cédant", () => {
    const boulangerie = { ...vendeur, nom: "BOULANGERIE DE CHAMPVERT", ville: "LYON", site: null, metier: "Boulangerie et boulangerie-pâtisserie" };
    expect(interditsDe(boulangerie)).toEqual(["champvert", "lyon", "05098701"]);
    expect(societeAnonyme(boulangerie, 2026).some((l) => nomme(l, interditsDe(boulangerie)))).toBe(false);
    expect(nomme("Cette boulangerie de Champvert", interditsDe(boulangerie))).toBe(true);
    expect(briefingRepreneurSur({ accroche: "Cette boulangerie compléterait vos points de vente", pourquoiVous: [], societe: societeAnonyme(boulangerie, 2026), rapprochement: [] }, boulangerie)).toBe(true);
  });
});
