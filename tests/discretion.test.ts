import { describe, expect, it } from "vitest";
import { messageModele, sujetPremier, type FaitsApproche } from "@/lib/approche";
import { societeAnonyme } from "@/lib/briefing";
import { faitsDiscrets, metierRare, secteurLarge, trancheEffectif } from "@/lib/discretion";

describe("vendeur au métier très rare", () => {
  it("reconnaît un métier rare, et se tait quand le registre ne répond pas", () => {
    expect(metierRare(29)).toBe(true);
    expect(metierRare(512)).toBe(false);
    expect(metierRare(undefined)).toBe(true);
  });

  it("remplace l'effectif exact par une tranche", () => {
    expect(trancheEffectif("54 employees")).toBe("50 to 99 employees");
    expect(trancheEffectif("1 employee")).toBe("1 to 9 employees");
    expect(trancheEffectif("1,204 employees")).toBe("250 or more employees");
    expect(trancheEffectif("Up to 50 employees")).toBe("Up to 50 employees");
    expect(trancheEffectif(undefined)).toBeUndefined();
  });

  it("écrit un objet et un message qui ne laissent deviner ni le métier, ni l'effectif, ni la zone", () => {
    const vague = { metierVendeur: secteurLarge("08930"), effectifVendeur: trancheEffectif("54 employees") };
    const faits: FaitsApproche = { repreneur: "Demo Ltd", profil: "Same trade, your region", raisons: ["Has already bought a company in your trade (2024)"], interet: "It would gain your hand-harvested sea salt.", interdits: [], ...vague };
    const texte = `${sujetPremier(vague)}\n${messageModele(faitsDiscrets(faits))}`;
    expect(texte).toContain("Confidential: Production business, 50 to 99 employees, open to a sale");
    expect(texte).toContain("a production business, in an activity next to yours, in the United Kingdom, with 50 to 99 employees");
    expect(texte).not.toMatch(/salt|extraction|\b54\b|same trade|in this trade|region/i);
  });

  it("garde la même discrétion sur la page du repreneur", () => {
    const lignes = societeAnonyme({ nom: "X", siren: "00000001", metier: "Production", effectif: "50 to 99 employees", anneeCreation: 2004, finances: [] }, 2026).join(" ");
    expect(lignes).toBe("Production 50 to 99 employees Trading for over 20 years");
  });
});
