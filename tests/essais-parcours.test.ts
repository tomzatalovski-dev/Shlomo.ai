import { describe, expect, it } from "vitest";
import { decoderEntites, texteBrut } from "@/lib/site";
import { rangerParRessemblance, ressemblance } from "@/lib/identite";
import { messagePaysEtranger, paysDuDomaine } from "@/lib/exploitant";
import { tailleLisible } from "@/lib/approche";
import { nettoyerMetiers } from "@/lib/metiers";

describe("essais du parcours public, 4 déc. 2026", () => {
  it("décode les entités HTML du titre et du texte des sites", () => {
    expect(decoderEntites("Rowland&#x27;s Joinery, Kitchens &amp; Bathrooms")).toBe("Rowland's Joinery, Kitchens & Bathrooms");
    expect(decoderEntites("Smith&#39;s &pound;5 &rsquo;")).toBe("Smith's £5 ’");
    expect(texteBrut("<p>Rowland&#x27;s Joinery Ltd</p>")).toBe("Rowland's Joinery Ltd");
  });

  it("retrouve un nom mal tapé et écarte les homonymes sans rapport", () => {
    expect(ressemblance("whiton precison", "WHITTON PRECISION LIMITED")).toBeGreaterThan(0.8);
    expect(ressemblance("Pret", "PRET A MANGER (EUROPE) LIMITED")).toBeGreaterThanOrEqual(0.8);
    const rangees = rangerParRessemblance("whiton precison", [
      { nom: "WHITON LEASING LTD" },
      { nom: "PRECISION BIM TALENT LTD" },
      { nom: "WHITTON PRECISION LIMITED" },
    ]);
    expect(rangees.map((r) => r.nom)).toEqual(["WHITTON PRECISION LIMITED", "WHITON LEASING LTD"]);
  });

  it("dit le pays d'un site étranger", () => {
    expect(paysDuDomaine("doctolib.fr")).toBe("France");
    expect(paysDuDomaine("example.com.au")).toBe("Australia");
    expect(paysDuDomaine("brompton.com")).toBeUndefined();
    expect(paysDuDomaine("shop.co.uk")).toBeUndefined();
    expect(messagePaysEtranger("doctolib.fr", "France")).toContain("Companies House");
  });

  it("n'écrit jamais « 0 employees » dans le message au repreneur", () => {
    expect(tailleLisible("0 employees")).toBeNull();
    expect(tailleLisible("12 employees")).toBe("12 employees");
  });

  it("garde le libellé entier d'une activité", () => {
    const [m] = nettoyerMetiers([{ code: "47640", libelle: "Retail sale of sports goods, fishing gear, camping goods, boats and bicycles", lien: "meme" }]);
    expect(m.libelle).toBe("Retail sale of sports goods, fishing gear, camping goods, boats and bicycles");
  });
});

describe("description d'un site", () => {
  it("ne déborde jamais sur les balises suivantes", async () => {
    const { lireDescription } = await import("@/lib/site");
    const html = `<meta content="authenticity_token" name="csrf-param" /><meta name="csrf-token" content="abc" /><meta content="width=device-width" name="viewport" /><meta name="description" content="Liverpool's best &amp; finest">`;
    expect(lireDescription(html)).toBe("Liverpool's best & finest");
    expect(lireDescription(`<meta content="Made in Wales" name="description">`)).toBe("Made in Wales");
    expect(lireDescription(`<meta content="x" name="viewport"><meta name="csrf" content="y">`)).toBeUndefined();
  });
});
