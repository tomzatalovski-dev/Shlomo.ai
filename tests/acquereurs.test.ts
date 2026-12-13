import { describe, expect, it } from "vitest";
import { choisirAcquereur, fondsPertinents, genreGarde, MARQUE, nettoyerAcquereurs } from "@/lib/acquereurs";
import { classer, masquer, RAISON_ACQUEREUR } from "@/lib/repreneurs";
import type { Societe } from "@/lib/types";

const vendeur: Societe = {
  siren: "08929153", nom: "GLENTONS BAKERY LIMITED", active: true, codeActivite: "10710", ville: "Ashington", codePostal: "NE63 9UJ", departement: "NE", region: "NE",
  trancheEffectif: "3", effectif: "84 employees", anneeCreation: 2014, dirigeants: [], source: "test",
  finances: [{ annee: 2025, actifNet: 1_000_000, effectif: 84 }],
};
const soc = (siren: string, plus: Partial<Societe> = {}): Societe => ({
  siren, nom: `COMPANY ${siren} LIMITED`, active: true, codeActivite: "70100", ville: "London", codePostal: "EC1A 1BB", departement: "EC", region: "LON",
  trancheEffectif: "1", effectif: "Up to 10 employees", anneeCreation: 2005, dirigeants: [], finances: [], source: "test", ...plus,
});

describe("acheteurs actifs du métier, trouvés sur le web", () => {
  it("ne garde que les noms dont la page citée a été reçue, et lit le genre", () => {
    const pages = [{ url: "https://www.example.com/news/acquires-bakery" }, { url: "https://fund.example/portfolio" }];
    const brut = { acquereurs: [
      { nom: "Northern Bakeries Group", genre: "groupe", source: "https://www.example.com/news/acquires-bakery" },
      { nom: "Crumb Capital LLP", genre: "fonds", source: "https://fund.example/portfolio/" },
      { nom: "Invented Holdings", genre: "groupe", source: "https://nowhere.example/page" },
      { nom: "northern bakeries group", genre: "groupe", source: "https://www.example.com/news/acquires-bakery" },
    ] };
    expect(nettoyerAcquereurs(brut, pages)).toEqual([
      { nom: "Northern Bakeries Group", source: "https://www.example.com/news/acquires-bakery", genre: "groupe" },
      { nom: "Crumb Capital LLP", source: "https://fund.example/portfolio/", genre: "fonds" },
    ]);
    expect(nettoyerAcquereurs("rien", pages)).toEqual([]);
  });

  it("retrouve la société au registre sans plancher de taille, mais jamais dormante ni opposée au démarchage", () => {
    const petite = soc("11111111", { nom: "CRUMB CAPITAL LLP" });
    expect(choisirAcquereur("Crumb Capital LLP", [petite], vendeur)?.siren).toBe("11111111");
    expect(choisirAcquereur("Crumb Capital LLP", [{ ...petite, trancheEffectif: "0" }], vendeur)).toBeUndefined();
    expect(choisirAcquereur("Crumb Capital LLP", [{ ...petite, refuseProspection: true }], vendeur)).toBeUndefined();
    expect(choisirAcquereur("Other Name", [petite], vendeur)).toBeUndefined();
  });

  it("ne cherche des fonds que pour un vendeur de plus de dix personnes", () => {
    expect(fondsPertinents(vendeur)).toBe(true);
    expect(fondsPertinents({ ...vendeur, trancheEffectif: "1", finances: [{ annee: 2025, effectif: 4 }] })).toBe(false);
  });

  it("garde la marque en base et la relit", () => {
    expect(genreGarde(`${MARQUE}fonds https://fund.example/portfolio`)).toBe("fonds");
    expect(genreGarde(`${MARQUE}groupe https://x.example/a`)).toBe("groupe");
    expect(genreGarde("https://competitor.example")).toBeUndefined();
  });

  it("classe un acheteur actif même plus petit que le vendeur, en tête de ses raisons, et dit « investisseur » pour un fonds", () => {
    const groupe = soc("22222222", { nom: "NORTHERN BAKERIES GROUP LIMITED", codeActivite: "10710", trancheEffectif: "3", departement: "NE", region: "NE" });
    const fonds = soc("33333333", { nom: "CRUMB CAPITAL LLP" });
    const lots = [{ profil: "national" as const, metier: { code: "10710", libelle: "", lien: "meme" as const }, societes: [groupe, fonds] }];
    // Sans la marque, le fonds (petite société de gestion) est écarté comme trop petit.
    expect(classer(vendeur, lots).map((r) => r.societe.siren)).toEqual(["22222222"]);
    const liste = classer(vendeur, lots, 10, new Set(), new Map(), new Map([["22222222", "groupe"], ["33333333", "fonds"]]));
    expect(liste.map((r) => r.societe.siren)).toEqual(["22222222", "33333333"]);
    expect(liste[0].raisons[0]).toBe(RAISON_ACQUEREUR.groupe);
    expect(liste[1].raisons[0]).toBe(RAISON_ACQUEREUR.fonds);
    expect(liste[1].reserves.some((r) => /^Smaller/.test(r))).toBe(false);
    const masques = masquer(liste);
    expect(masques[1].profil).toBe("Investor in your sector, elsewhere in the UK");
    expect(masques[0].profil).toBe("Same trade, elsewhere in the UK");
    expect(JSON.stringify(masques)).not.toContain("CRUMB");
  });
});

describe("acheteurs actifs plus petits que le vendeur (essai Barry Ives, 9 déc.)", () => {
  const ives: Societe = { ...vendeur, trancheEffectif: "2", effectif: "11 employees", finances: [{ annee: 2025, actifNet: 459_000, effectif: 11 }] };
  const lots = (s: Societe[]) => [{ profil: "national" as const, metier: { code: "49410", libelle: "", lien: "meme" as const }, societes: s }];
  const bonneTaille = soc("44444444", { trancheEffectif: "2", finances: [{ annee: 2025, actifNet: 900_000, effectif: 30 }] });
  it("un groupe plus petit et sans moyens ne passe pas devant un repreneur de la bonne taille", () => {
    const petit = soc("55555555", { finances: [{ annee: 2025, actifNet: 300_000, effectif: 6 }] });
    const liste = classer(ives, lots([petit, bonneTaille]), 10, new Set(), new Map(), new Map([["55555555", "groupe"]]));
    expect(liste.map((r) => r.societe.siren)).toEqual(["44444444", "55555555"]);
    expect(liste[1].reserves).toContain("Smaller team than yours");
  });
  it("une holding plus petite par l'effectif mais deux fois plus riche garde son rang, sans réserve d'effectif", () => {
    const holding = soc("66666666", { finances: [{ annee: 2025, actifNet: 2_300_000, effectif: 6 }] });
    const liste = classer(ives, lots([holding, bonneTaille]), 10, new Set(), new Map(), new Map([["66666666", "groupe"]]));
    expect(liste[0].societe.siren).toBe("66666666");
    expect(liste[0].reserves.some((x) => /^Smaller/.test(x))).toBe(false);
  });
  it("écarte un acheteur actif sans aucun compte déposé, et garde sa raison en titre", () => {
    const sansComptes = soc("77777777", { trancheEffectif: undefined, effectif: undefined });
    expect(classer(ives, lots([sansComptes]), 10, new Set(), new Map(), new Map([["77777777", "groupe"]]))).toHaveLength(0);
    const deux = classer(ives, lots([bonneTaille, soc("88888888", { trancheEffectif: "2", finances: [{ annee: 2025, actifNet: 800_000, effectif: 25 }] })]), 10, new Set(), new Map(), new Map([["44444444", "groupe"], ["88888888", "groupe"]]));
    expect(deux.every((r) => r.raisons[0] === RAISON_ACQUEREUR.groupe)).toBe(true);
  });
});
