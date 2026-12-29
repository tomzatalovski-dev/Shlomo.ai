import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lire = (page: string) => readFileSync(`app/${page}/page.tsx`, "utf8").split("return (")[1];

describe("pages légales", () => {
  for (const page of ["mentions-legales", "conditions", "confidentialite"]) {
    it(`${page} : aucun passage resté entre crochets, contact lu dans lib/marque`, () => {
      expect(lire(page)).not.toMatch(/\[[^\]]+\]/);
      expect(lire(page)).toContain("{COURRIEL_CONTACT}");
      expect(lire(page)).not.toContain("tom@");
    });
  }
  it("les conditions ne réclament aucune commission au vendeur", () => {
    expect(lire("conditions")).toContain("No commission on the sale is due to Shlomo from the owner.");
    expect(lire("conditions")).not.toMatch(/5% of|£5,000/);
  });
});
