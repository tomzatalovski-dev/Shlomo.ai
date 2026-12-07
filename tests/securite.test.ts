import { describe, expect, it } from "vitest";
import { evaluer, memePersonne, memeSignataireAilleurs, sorteDAdresse, type Entree } from "@/lib/securite";
import { dirigeantsUK, identiteVerifiee } from "@/lib/uk/registre";

const maintenant = new Date("2026-12-07T12:00:00Z");
const societe: Entree["societe"] = {
  active: true,
  statutRegistre: "active",
  dirigeants: [
    { nom: "Mark Ian Cockerham", qualite: "Director", depuis: "2004-03-01", identiteVerifiee: "2026-02-10" },
    { nom: "Susan Cockerham", qualite: "Director", depuis: "2026-11-20" },
    { nom: "Acme Holdings Ltd", qualite: "Corporate director", societe: true },
  ],
  actionnaires: [{ nom: "Mark Ian Cockerham", part: 75 }, { nom: "Peter Wells", part: 25 }],
  detenuePar: [],
};
const entree = (e: Partial<Entree>): Entree => ({ signataire: "Mark Cockerham", courriel: "mark@cockerham.co.uk", site: "cockerham.co.uk", societe, ...e });
const codes = (r: ReturnType<typeof evaluer>) => r.points.map((p) => `${p.niveau}:${p.code}`);

describe("même personne", () => {
  it("reconnaît prénom + nom, dans les deux ordres, sans titre ni accents", () => {
    expect(memePersonne("Mark Cockerham", "Mark Ian Cockerham")).toBe(true);
    expect(memePersonne("COCKERHAM Mark Ian", "Mark Ian Cockerham")).toBe(true);
    expect(memePersonne("Mr Mark Cockerham", "Mark Ian Cockerham")).toBe(true);
    expect(memePersonne("Zoé Lefèvre", "Zoe Lefevre")).toBe(true);
  });
  it("refuse un nom seul, un prénom seul, un autre nom de famille ou un mot en trop", () => {
    expect(memePersonne("Cockerham", "Mark Ian Cockerham")).toBe(false);
    expect(memePersonne("Mark Ian", "Mark Ian Cockerham")).toBe(false);
    expect(memePersonne("Mark Smith", "Mark Ian Cockerham")).toBe(false);
    expect(memePersonne("Mark Cockerham Smith", "Mark Ian Cockerham")).toBe(false);
  });
});

describe("contrôle de sécurité du signataire", () => {
  it("accepte le dirigeant-propriétaire à l'identité vérifiée, avec une adresse de la société", () => {
    const r = evaluer(entree({}), maintenant);
    expect(r.verdict).toBe("conforme");
    expect(r.personne).toMatchObject({ nom: "Mark Ian Cockerham", role: "dirigeant_et_proprietaire", part: 75, identiteVerifiee: "2026-02-10" });
    expect(r.fait_le).toBe("2026-12-07T12:00:00.000Z");
  });
  it("refuse un nom absent du registre, sans dévoiler les noms du registre", () => {
    const r = evaluer(entree({ signataire: "John Smith" }), maintenant);
    expect(r.verdict).toBe("refuse");
    expect(codes(r)).toContain("bloquant:nom_inconnu");
    expect(r.motif).not.toMatch(/Cockerham|Wells/);
  });
  it("refuse une société dirigeante, une société dissoute, une adresse jetable", () => {
    expect(evaluer(entree({ signataire: "Acme Holdings" }), maintenant).verdict).toBe("refuse");
    const fermee = evaluer(entree({ societe: { ...societe, active: false, statutRegistre: "liquidation" } }), maintenant);
    expect(fermee.verdict).toBe("refuse");
    expect(fermee.points[0].texte).toMatch(/liquidation/);
    expect(evaluer(entree({ courriel: "x@mailinator.com" }), maintenant).verdict).toBe("refuse");
  });
  it("laisse signer mais signale : dirigeant nommé il y a 17 jours, sans identité vérifiée, qui ne détient rien", () => {
    const r = evaluer(entree({ signataire: "Susan Cockerham" }), maintenant);
    expect(r.verdict).toBe("a_verifier");
    expect(codes(r)).toEqual(expect.arrayContaining(["alerte:nomination_recente", "alerte:identite_non_verifiee", "alerte:pas_proprietaire"]));
    expect(r.points.find((p) => p.code === "pas_proprietaire")?.texte).toMatch(/Mark Ian Cockerham, Peter Wells/);
  });
  it("accepte un propriétaire déclaré qui n'est pas dirigeant", () => {
    const r = evaluer(entree({ signataire: "Peter Wells", courriel: "peter@cockerham.co.uk" }), maintenant);
    expect(r.verdict).toBe("conforme");
    expect(r.personne?.role).toBe("proprietaire");
  });
  it("signale une messagerie grand public, une procédure passée, un siège déplacé récemment", () => {
    const r = evaluer(entree({ courriel: "mark@gmail.com", societe: { ...societe, procedures: true }, changementsDeSiege: ["2026-11-01", "2019-01-01"] }), maintenant);
    expect(r.verdict).toBe("a_verifier");
    expect(codes(r)).toEqual(expect.arrayContaining(["alerte:adresse_webmail", "alerte:procedures", "alerte:siege_deplace"]));
  });
});

describe("adresse et signataire répété", () => {
  it("classe les adresses", () => {
    expect(sorteDAdresse("a@b.cockerham.co.uk", "https://www.cockerham.co.uk/x")).toBe("societe");
    expect(sorteDAdresse("a@outlook.com", "cockerham.co.uk")).toBe("webmail");
    expect(sorteDAdresse("a@yopmail.com", null)).toBe("jetable");
    expect(sorteDAdresse("a@autre.co.uk", "cockerham.co.uk")).toBe("autre");
  });
  it("repère le même nom sur d'autres sociétés", () => {
    const autres = [{ signataire: "Mark Cockerham", siren: "01234567", nom: "Other Ltd" }, { signataire: "Mark Cockerham", siren: "07654321", nom: "Same" }, { signataire: "Jane Doe", siren: "1", nom: "X" }];
    expect(memeSignataireAilleurs("Mark Cockerham", "07654321", autres)).toEqual(["Other Ltd"]);
  });
});

describe("vérification d'identité lue au registre", () => {
  it("lit les deux formes, et ignore une vérification révoquée", () => {
    expect(identiteVerifiee({ identity_verified_on: "2025-07-16" }, "2026-12-07")).toBe("2025-07-16");
    expect(identiteVerifiee({ appointment_verification_start_on: "2026-04-16" }, "2026-12-07")).toBe("2026-04-16");
    expect(identiteVerifiee({ identity_verified_on: "2025-07-16", appointment_verification_end_on: "2026-01-01" }, "2026-12-07")).toBeUndefined();
    expect(identiteVerifiee(undefined)).toBeUndefined();
  });
  it("la reporte sur le dirigeant", () => {
    const [d] = dirigeantsUK([{ name: "COCKERHAM, Mark Ian", officer_role: "director", identity_verification_details: { identity_verified_on: "2025-07-16" } }]);
    expect(d).toMatchObject({ nom: "Mark Ian Cockerham", identiteVerifiee: "2025-07-16" });
  });
});
