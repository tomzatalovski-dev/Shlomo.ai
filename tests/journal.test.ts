import { describe, expect, it } from "vitest";
import { enAnglais } from "@/lib/journal";

describe("journal du dossier en anglais", () => {
  it("traduit les phrases écrites par la base", () => {
    expect(enAnglais("Mandat signé par Jane Doe, 8 repreneurs présentés")).toBe("Engagement signed by Jane Doe, 8 buyers presented");
    expect(enAnglais("Approche de FRAMPTONS LIMITED prête, adressée à Stefan Hamrin")).toBe("Approach to FRAMPTONS LIMITED ready, addressed to Stefan Hamrin");
    expect(enAnglais("Message envoyé à MALDON LTD (essai : reçu par l'équipe Shlomo, pas par le repreneur)")).toBe("Message sent to MALDON LTD (trial: received by the Shlomo team, not the buyer)");
    expect(enAnglais("ACME LTD a répondu et se dit intéressé")).toBe("ACME LTD replied and is interested");
    expect(enAnglais("Présentation anonyme de votre société rédigée")).toBe("Anonymous summary of your business written");
  });
  it("rend telle quelle une phrase inconnue", () => {
    expect(enAnglais("Something new")).toBe("Something new");
  });
});

describe("adresse des décideurs", () => {
  it("ne cherche l'adresse que d'une personne", async () => {
    const { estUnePersonne } = await import("@/lib/coordonnees");
    expect(estUnePersonne("Eva Louise Agnew")).toBe(true);
    expect(estUnePersonne("AB HOLDING COMPAGNY")).toBe(false);
    expect(estUnePersonne("SYOR HOLDING LTD (LONDON N° 13902103)")).toBe(false);
    expect(estUnePersonne("Madonna")).toBe(false);
  });
});
