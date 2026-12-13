import { describe, expect, it } from "vitest";
import { lireComptes, nombreIxbrl, tailleSelonComptes } from "@/lib/uk/comptes";
import { regionUK, zonePostale } from "@/lib/uk/lieux";
import { natureUK } from "@/lib/uk/nature";
import { controleUK, dirigeantsUK, lireEvenement, nomOfficier, numeroUK, partDeclaree, rachatDeclare, sansTitre, versSociete } from "@/lib/uk/registre";

// Construit sur le modèle d'un dépôt réel lu le 26 novembre 2026 (comptes abrégés d'une menuiserie de Leeds).
const ctx = (id: string, corps: string) => `<xbrli:context id="${id}"><xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">05098701</xbrli:identifier>${corps.includes("segment") ? "<xbrli:segment><x/></xbrli:segment>" : ""}</xbrli:entity><xbrli:period>${corps.replace("segment", "")}</xbrli:period></xbrli:context>`;
const nf = (nom: string, c: string, v: string, plus = "") => `<ix:nonFraction name="ns5:${nom}" contextRef="${c}" unitRef="GBP" decimals="0" scale="0" format="ixt2:numdotdecimal" ${plus}>${v}</ix:nonFraction>`;
const depot = [
  ctx("cfwd_2025", "<xbrli:instant>2025-12-31</xbrli:instant>"), ctx("cfwd_2024", "<xbrli:instant>2024-12-31</xbrli:instant>"),
  ctx("FY_2025", "<xbrli:startDate>2025-01-01</xbrli:startDate><xbrli:endDate>2025-12-31</xbrli:endDate>"), ctx("FY_2024", "<xbrli:startDate>2024-01-01</xbrli:startDate><xbrli:endDate>2024-12-31</xbrli:endDate>"),
  ctx("detail_2025", "segment<xbrli:instant>2025-12-31</xbrli:instant>"),
  nf("CashBankOnHand", "cfwd_2025", "1,507,650"), nf("CashBankOnHand", "cfwd_2024", "1,562,341"),
  nf("NetAssetsLiabilities", "cfwd_2025", "1,339,966"), nf("NetAssetsLiabilities", "cfwd_2024", "1,031,357"),
  nf("NetAssetsLiabilities", "detail_2025", "300"), nf("NetAssetsLiabilities", "cfwd_2025", "999"),
  nf("AverageNumberEmployeesDuringPeriod", "FY_2025", "24"), nf("AverageNumberEmployeesDuringPeriod", "FY_2024", "22"),
  nf("ProfitLoss", "FY_2025", "(12,300)"), nf("Creditors", "cfwd_2025", "1,328,945"),
].join("\n");

describe("registre britannique", () => {
  it("lit les chiffres d'un dépôt de comptes", () => {
    expect(nombreIxbrl("1,507,650", 'scale="0"')).toBe(1507650);
    expect(nombreIxbrl("(12,300)", "")).toBe(-12300);
    expect(nombreIxbrl("45", 'scale="3" sign="-"')).toBe(-45000);
    expect(nombreIxbrl("-", "")).toBeNull();
    expect(lireComptes(depot)).toEqual([
      { annee: 2024, tresorerie: 1562341, actifNet: 1031357, effectif: 22 },
      { annee: 2025, tresorerie: 1507650, actifNet: 1339966, effectif: 24, resultat: -12300 },
    ]);
    expect(lireComptes("<html>comptes scannés</html>")).toEqual([]);
  });
  it("range un code postal dans sa zone et sa région", () => {
    expect(zonePostale("LS11 9LS")).toBe("LS");
    expect(regionUK("LS11 9LS")).toBe("YH");
    expect(regionUK("ec1a 1bb")).toBe("LON");
    expect(regionUK("B1 1AA")).toBe("WM");
    expect(regionUK("BT1 1AA")).toBe("NI");
    expect(regionUK("")).toBeUndefined();
  });
  it("normalise un numéro de société", () => {
    expect(numeroUK("5098701")).toBe("05098701");
    expect(numeroUK("sc 123456")).toBe("SC123456");
    expect(numeroUK("793842634")).toBeNull();
    expect(numeroUK("")).toBeNull();
  });
  it("écarte ce qui ne se vend pas", () => {
    expect(natureUK("ltd", "active").horsParcours).toBeUndefined();
    expect(natureUK("private-limited-guarant-nsc", "active").horsParcours).toContain("no shares");
    expect(natureUK("ltd", "liquidation").horsParcours).toContain("liquidator");
    expect(tailleSelonComptes("micro-entity")).toEqual({ rang: 1, libelle: "Up to 10 employees" });
    expect(tailleSelonComptes("unaudited-abridged")?.rang).toBe(2);
    expect(tailleSelonComptes(undefined)).toBeNull();
  });
  it("lit dirigeants, contrôle et fiche", () => {
    expect(nomOfficier("COCKERHAM, Mark Ian")).toBe("Mark Ian Cockerham");
    expect(nomOfficier("O'NEILL-SMITH, Ann")).toBe("Ann O'Neill-Smith");
    const officiers = [
      { name: "COCKERHAM, Mark Ian", officer_role: "director", date_of_birth: { month: 10, year: 1963 } },
      { name: "HILL, Matthew Harry", officer_role: "director", date_of_birth: { month: 8, year: 1970 } },
      { name: "COCKERHAM, Mark Ian", officer_role: "secretary", resigned_on: "2020-01-01" },
      { name: "OLD, Jim", officer_role: "director", resigned_on: "2015-01-01" },
    ];
    expect(dirigeantsUK(officiers)).toEqual([{ nom: "Mark Ian Cockerham", qualite: "Director", anneeNaissance: 1963 }, { nom: "Matthew Harry Hill", qualite: "Director", anneeNaissance: 1970 }]);
    const controle = [{ kind: "corporate-entity-person-with-significant-control", name: "Sigma (Leeds) Holdings Limited", notified_on: "2026-07-10" }, { kind: "individual-person-with-significant-control", name: "Mr Mark Ian Cockerham", ceased_on: "2026-07-10" }];
    expect(controleUK(controle)).toEqual({ detenuePar: ["Sigma (Leeds) Holdings Limited"], proprietaires: 0, actionnaires: [] });
    const s = versSociete({ company_name: "SIGMA (LEEDS) LIMITED", company_number: "05098701", company_status: "active", type: "ltd", date_of_creation: "2004-04-08", sic_codes: ["43320"], registered_office_address: { locality: "Leeds", postal_code: "LS12 6AB", address_line_1: "Unit 1" }, accounts: { last_accounts: { type: "unaudited-abridged" } } }, { officiers, controle, finances: lireComptes(depot) });
    expect(s).toMatchObject({ siren: "05098701", active: true, anneeCreation: 2004, codeActivite: "43320", effectif: "24 employees", anneeEffectif: 2025, ville: "Leeds", departement: "LS", region: "YH", trancheEffectif: "2", typeComptes: "Small company accounts (abridged)", detenuePar: ["Sigma (Leeds) Holdings Limited"], source: "Companies House" });
    expect(s.horsParcours).toBeUndefined();
    // Une holding du même nom, posée au-dessus de la société par ses propriétaires, n'est pas un rachat.
    expect(s.rachetee).toBeUndefined();
    expect(versSociete({ company_name: "X", company_number: "1", accounts: { last_accounts: { type: "micro-entity" } } }).effectif).toBe("Up to 10 employees");
  });
  it("lit qui détient la société, et si elle a été rachetée", () => {
    expect(controleUK([
      { kind: "individual-person-with-significant-control", name: "Mrs Anna Brown", natures_of_control: ["ownership-of-shares-25-to-50-percent"] },
      { kind: "individual-person-with-significant-control", name: "Mr Mark Ian Cockerham", natures_of_control: ["ownership-of-shares-50-to-75-percent", "voting-rights-50-to-75-percent"] },
    ]).actionnaires).toEqual([{ nom: "Mark Ian Cockerham", part: 50 }, { nom: "Anna Brown", part: 25 }]);
    expect(sansTitre("Dr Mx Sam Lee")).toBe("Sam Lee");
    expect(partDeclaree(["significant-influence-or-control"])).toBe(0);
    const rachat = { kind: "corporate-entity-person-with-significant-control", name: "Northern Services Group Limited", notified_on: "2021-05-04", natures_of_control: ["ownership-of-shares-75-to-100-percent"], identification: { registration_number: "6123456" } };
    expect(rachatDeclare({ nom: "SIGMA (LEEDS) LIMITED", creation: "2004-04-08" }, [rachat])).toEqual({ par: "Northern Services Group Limited", numero: "06123456", le: "2021-05-04" });
    // Contrôle déclaré à l'ouverture du registre (2016) : il peut dater de bien avant, on ne le compte pas.
    expect(rachatDeclare({ nom: "SIGMA (LEEDS) LIMITED", creation: "2004-04-08" }, [{ ...rachat, notified_on: "2016-06-30" }])).toBeUndefined();
    // Société créée par le groupe lui-même, l'année du contrôle : ce n'est pas un rachat.
    expect(rachatDeclare({ nom: "SIGMA (LEEDS) LIMITED", creation: "2021-01-10" }, [rachat])).toBeUndefined();
    // Contrôle minoritaire ou terminé : pas un rachat.
    expect(rachatDeclare({ nom: "SIGMA (LEEDS) LIMITED", creation: "2004-04-08" }, [{ ...rachat, natures_of_control: ["ownership-of-shares-25-to-50-percent"] }])).toBeUndefined();
    expect(rachatDeclare({ nom: "SIGMA (LEEDS) LIMITED", creation: "2004-04-08" }, [{ ...rachat, ceased_on: "2024-01-01" }])).toBeUndefined();
  });
  it("lit les changements de contrôle dans l'historique", () => {
    expect(lireEvenement({ category: "persons-with-significant-control", type: "PSC02", date: "2026-07-28", description_values: { psc_name: "Sigma (Leeds) Holdings Limited" } })).toEqual({ date: "2026-07-28", genre: "controle", texte: "Sigma (Leeds) Holdings Limited took control" });
    expect(lireEvenement({ category: "persons-with-significant-control", type: "PSC07", date: "2026-07-28" })?.genre).toBe("controle");
    expect(lireEvenement({ category: "officers", type: "TM01", date: "2020-01-01" })?.texte).toBe("Director left");
    expect(lireEvenement({ category: "accounts", type: "AA", date: "2026-09-30" })).toBeNull();
    expect(lireEvenement({ category: "mortgage", type: "MR01", date: "2019-01-01" })?.genre).toBe("garantie");
  });
});

import { lire as lireRegistre } from "@/lib/uk/registre";
import { afterEach as apres, vi as vi429 } from "vitest";
describe("registre saturé (429)", () => {
  apres(() => { vi429.unstubAllGlobals(); vi429.unstubAllEnvs(); });
  it("patiente et relit au lieu d'abandonner, puis abandonne si le registre reste saturé", async () => {
    vi429.stubEnv("COMPANIES_HOUSE_API_KEY", "cle-de-test");
    let n = 0;
    vi429.stubGlobal("fetch", vi429.fn(async () => (++n < 3 ? new Response("", { status: 429 }) : new Response(JSON.stringify({ ok: 1 }), { status: 200 }))));
    const attentes: number[] = [];
    expect(await lireRegistre<{ ok: number }>("/company/01466709", 8000, async (ms) => void attentes.push(ms))).toEqual({ ok: 1 });
    expect(attentes).toEqual([1500, 4000]);
    n = -10;
    await expect(lireRegistre("/company/01466709", 8000, async () => {})).rejects.toThrow(/429/);
  });
});
