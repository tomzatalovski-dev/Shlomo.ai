import { describe, expect, it } from "vitest";
import { sansAveu } from "@/lib/ia";

describe("description de la société", () => {
  it("garde un nom à initiales entier", () => {
    const d = "M.R.B. Fabrications Limited is a metal machining business based in Bury. It has traded since 2002, according to public sources.";
    expect(sansAveu(d)).toMatch(/^M\.R\.B\. Fabrications Limited is a metal machining business/);
  });
  it("retire toujours la phrase qui avoue un manque", () => {
    const d = "Acme Tooling Limited makes press tools for the automotive trade in Leeds. Its turnover is not disclosed. It has traded for over thirty years.";
    expect(sansAveu(d)).toBe("Acme Tooling Limited makes press tools for the automotive trade in Leeds. It has traded for over thirty years.");
  });
});
