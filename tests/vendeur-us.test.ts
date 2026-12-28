import { describe, expect, it } from "vitest";
import { lireExploitants } from "@/lib/exploitant";
import { ETATS_US, exploitantAmericain, lireDemandeUS, refusUS } from "@/lib/vendeur-us";

const demande = { domaine: "Acme.com", societe: "Acme Inc.", nom: "Jane Doe", courriel: "Jane@acme.com", etat: "Texas", enLigne: true, depuisUnAn: true, chiffreAffaires: "$400,000", benefice: "120k", note: "" };

describe("vendeur américain", () => {
  it("reconnaît une société américaine, jamais une société d'un autre pays", () => {
    expect(exploitantAmericain(lireExploitants("services of Fleek Commerce Inc. (“Fleek”), San Francisco, California"))?.nom).toBe("Fleek Commerce Inc.");
    expect(exploitantAmericain(lireExploitants("services of Acme LLC (“Acme”)"))?.nom).toBe("Acme LLC");
    expect(exploitantAmericain(lireExploitants("services of Acme Widgets GmbH (“Acme”)"))).toBeUndefined();
    expect(exploitantAmericain(lireExploitants("operated by Martin Joinery Ltd, a company"))).toBeUndefined();
  });
  it("lit les montants en dollars et refuse une demande incomplète", () => {
    expect(lireDemandeUS(demande)).toMatchObject({ domaine: "acme.com", courriel: "jane@acme.com", chiffreAffaires: 400_000, benefice: 120_000 });
    expect(lireDemandeUS(null)).toBeTypeOf("string");
    expect(lireDemandeUS({ ...demande, etat: "Ontario" })).toContain("state");
    expect(lireDemandeUS({ ...demande, benefice: "500k" })).toContain("higher than your revenue");
  });
  it("ne laisse pas une demande ajouter des lignes au courriel de l'équipe", () => {
    expect(lireDemandeUS({ ...demande, societe: "Acme\r\nCourriel : x@y.com" })).toMatchObject({ societe: "Acme Courriel : x@y.com" });
  });
  it("refuse la Floride, les commerces locaux, moins d'un an et trop peu de bénéfice", () => {
    const ok = { etat: "Texas", enLigne: true, depuisUnAn: true, benefice: 24_000 };
    expect(refusUS(ok)).toBeUndefined();
    expect(refusUS({ ...ok, etat: "Florida" })).toContain("license");
    expect(refusUS({ ...ok, enLigne: false })).toContain("online");
    expect(refusUS({ ...ok, depuisUnAn: false })).toContain("one year");
    expect(refusUS({ ...ok, benefice: 23_000 })).toContain("$2,000");
    expect(ETATS_US).toHaveLength(51);
  });
});
