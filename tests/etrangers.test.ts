import { describe, expect, it } from "vitest";
import { ouvrirSceau, sceller } from "@/lib/etrangers";
import { direPays } from "@/lib/pays/regles";

const liste = [{ nom: "Northern Bakeries Inc.", pays: "US", genre: "groupe" as const, source: "https://example.com/news" }];
const jour = 86_400_000;

describe("acheteurs étrangers scellés jusqu'au mandat", () => {
  it("rend la liste au bon vendeur, sans que le nom se lise dans le sceau", () => {
    const s = sceller("05098701", liste, "secret", 0)!;
    expect(Buffer.from(s, "base64url").toString("latin1")).not.toContain("Northern");
    expect(ouvrirSceau("05098701", s, "secret", 29 * jour)).toEqual(liste);
  });
  it("refuse un autre vendeur, une autre clé, un sceau modifié, périmé ou absent", () => {
    const s = sceller("05098701", liste, "secret", 0)!;
    expect(ouvrirSceau("05098702", s, "secret", 0)).toEqual([]);
    expect(ouvrirSceau("05098701", s, "autre", 0)).toEqual([]);
    expect(ouvrirSceau("05098701", `${s.slice(0, 60)}${s[60] === "A" ? "B" : "A"}${s.slice(61)}`, "secret", 0)).toEqual([]);
    expect(ouvrirSceau("05098701", s, "secret", 31 * jour)).toEqual([]);
    expect(ouvrirSceau("05098701", undefined, "secret")).toEqual([]);
  });
  it("ne scelle rien sans clé ni liste", () => {
    expect(sceller("05098701", liste, "")).toBeUndefined();
    expect(sceller("05098701", [], "secret")).toBeUndefined();
  });
  it("dit le pays en toutes lettres", () => {
    expect(direPays("US")).toBe("United States");
    expect(direPays("JP")).toBe("Japan");
  });
});
