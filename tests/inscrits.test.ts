import { describe, expect, it } from "vitest";
import { lireInscription, rapprocher, regionDe, secteurDe, type InscritLu } from "@/lib/inscrits";

const base = { nom: "Jane Buyer", courriel: "Jane@Example.co.uk", genre: "particulier", secteurs: ["transport"], regions: ["EE"], majoritaire: true, consentement: true };

const inscrit = (id: number, x: Partial<InscritLu>): InscritLu => ({
  id, nom: `I${id}`, courriel: `i${id}@x.com`, telephone: null, genre: "particulier", societe: null, secteurs: ["transport"], regions: ["EE"],
  budget: null, financement: [], experience: null, consentement_le: "2026-12-09T10:00:00Z", cree_le: "2026-12-09T10:00:00Z", ...x,
});

describe("inscription d'un repreneur", () => {
  it("accepte un rachat de contrôle avec consentement, et nettoie les listes", () => {
    const r = lireInscription({ ...base, secteurs: ["transport", "transport", "inconnu"], budget: "250k_1m" });
    expect("inscription" in r && r.inscription).toMatchObject({ courriel: "jane@example.co.uk", secteurs: ["transport"], budget: "250k_1m" });
  });
  it("garde le financement déclaré et jette ce qui n'est pas proposé", () => {
    const r = lireInscription({ ...base, financement: ["propre", "banque", "or"] });
    expect("inscription" in r && r.inscription.financement).toEqual(["propre", "banque"]);
  });
  it("refuse un investisseur minoritaire", () => {
    expect(lireInscription({ ...base, majoritaire: false })).toEqual({ erreur: expect.stringContaining("50%") });
  });
  it("refuse sans consentement explicite (un texte « true » ne suffit pas)", () => {
    expect("erreur" in lireInscription({ ...base, consentement: "true" })).toBe(true);
  });
  it("refuse un genre, une adresse, un secteur ou une région manquants", () => {
    expect("erreur" in lireInscription({ ...base, genre: "angel" })).toBe(true);
    expect("erreur" in lireInscription({ ...base, courriel: "pas-une-adresse" })).toBe(true);
    expect("erreur" in lireInscription({ ...base, secteurs: [] })).toBe(true);
    expect("erreur" in lireInscription({ ...base, regions: ["Mars"] })).toBe(true);
  });
});

describe("rapprochement avec un vendeur", () => {
  const ives = { codeActivite: "49410", region: "EE", fourchette: { bas: 400_000, haut: 600_000 } };

  it("lit le secteur au code SIC et la région au code ou au code postal", () => {
    expect(secteurDe("49410 ; 52290")).toBe("transport");
    expect(secteurDe("62020")).toBe("informatique");
    expect(regionDe({ region: "East of England" })).toBe("EE");
    expect(regionDe({ codePostal: "CR0 2AB" })).toBe("LON");
  });

  it("garde secteur et région couverts, écarte les autres, signale le budget sans filtrer", () => {
    const r = rapprocher(ives, [
      inscrit(1, { budget: "plus_5m" }),
      inscrit(2, { budget: "250k_1m" }),
      inscrit(3, { secteurs: ["informatique"] }),
      inscrit(4, { regions: ["SCO"] }),
      inscrit(5, { secteurs: ["tous"], regions: ["UK"] }),
    ]);
    expect(r.map((x) => x.inscrit.id)).toEqual([2, 1, 5]);
    expect(r[0].budget).toBe("dans");
    expect(r[1].budget).toBe("hors");
    expect(r[1].raisons.join(" ")).toContain("hors fourchette");
  });

  it("ne bloque pas quand le vendeur n'a ni code ni région", () => {
    expect(rapprocher({}, [inscrit(1, {})])).toHaveLength(1);
  });
});
