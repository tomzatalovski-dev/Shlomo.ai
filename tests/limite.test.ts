import { describe, expect, it } from "vitest";
import { parPlanificateur, tropDappels } from "../lib/limite";

const avec = (autorisation?: string) => new Request("https://shlomo.uk/api/orchestre", autorisation ? { headers: { authorization: autorisation } } : {});

describe("planificateur", () => {
  it("reconnaît le bon secret", () => {
    expect(parPlanificateur(avec("Bearer s3cret"), "s3cret")).toBe(true);
  });
  it("refuse un secret faux, absent, ou un réglage vide", () => {
    expect(parPlanificateur(avec("Bearer autre"), "s3cret")).toBe(false);
    expect(parPlanificateur(avec(), "s3cret")).toBe(false);
    expect(parPlanificateur(avec("Bearer "), "")).toBe(false);
  });
});

describe("limite par adresse", () => {
  it("bloque au-delà du maximum dans la fenêtre", () => {
    const cle = `essai:${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(tropDappels(cle, 3)).toBe(false);
    expect(tropDappels(cle, 3)).toBe(true);
  });
});
