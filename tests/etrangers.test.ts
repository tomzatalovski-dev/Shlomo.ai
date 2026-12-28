import { afterEach, describe, expect, it, vi } from "vitest";
import { etrangersPertinents, nettoyerEtrangers } from "@/lib/acquereurs";
import type { Societe } from "@/lib/types";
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

describe("quand chercher hors du Royaume-Uni (essai du 28 déc.)", () => {
  afterEach(() => vi.unstubAllEnvs());
  const taille = (effectif: number) => ({ siren: "05098701", nom: "X LTD", trancheEffectif: effectif < 10 ? "1" : "2", finances: [{ annee: 2025, effectif }] }) as unknown as Societe;
  it("seulement pour un vendeur d'au moins dix personnes, et l'interrupteur allumé", () => {
    vi.stubEnv("REPRENEURS_MONDE", "oui");
    expect(etrangersPertinents(taille(84))).toBe(true);
    expect(etrangersPertinents(taille(4))).toBe(false);
    vi.stubEnv("REPRENEURS_MONDE", "");
    expect(etrangersPertinents(taille(84))).toBe(false);
  });
  it("garde de vrais acheteurs étrangers trouvés pour une boulangerie, écarte le britannique et la page non reçue", () => {
    const page = "https://www.foodengineeringmag.com/articles/102053-vandemoortele-acquires-a-majority-stake-in-banneton-bakery";
    const uk = "https://www.just-food.com/news/baker-baker-buys-lazy-day/";
    const lus = nettoyerEtrangers({ etrangers: [
      { nom: "Vandemoortele", pays: "BE", genre: "groupe", source: page },
      { nom: "Baker & Baker", pays: "GB", genre: "groupe", source: uk },
      { nom: "Europastry", pays: "ES", genre: "groupe", source: "https://example.com/jamais-recue" },
    ] }, [{ url: page }, { url: uk }]);
    expect(lus.map((e) => `${e.nom} ${e.pays}`)).toEqual(["Vandemoortele BE"]);
  });
});
