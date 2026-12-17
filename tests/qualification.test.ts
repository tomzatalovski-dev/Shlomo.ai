import { describe, expect, it } from "vitest";
import { lireFinancement, offreRetenue, qualifier } from "@/lib/qualification";
import type { Offre } from "@/lib/base";

const offre = (o: Partial<Offre>): Offre => ({ id: 1, prix: 500_000, deposee_le: "2026-12-10T10:00:00Z", ...o });
const etat = (q: ReturnType<typeof qualifier>, cle: string) => q.points.find((p) => p.cle === cle)?.etat;

describe("lireFinancement", () => {
  it("reconnaît les sources courantes", () => {
    expect(lireFinancement("From our own funds")).toBe("fonds_propres");
    expect(lireFinancement("Bank loan with HSBC")).toBe("banque");
    expect(lireFinancement("Part deferred over 2 years")).toBe("vendeur");
    expect(lireFinancement("Our private equity backers")).toBe("investisseurs");
    expect(lireFinancement("Cash reserves plus a bank loan")).toBe("mixte");
    expect(lireFinancement("TBC")).toBe("inconnu");
    expect(lireFinancement(null)).toBe("inconnu");
  });
});

describe("offreRetenue", () => {
  it("prend la plus récente non refusée", () => {
    const a = offre({ id: 1, deposee_le: "2026-12-01T00:00:00Z" });
    const b = offre({ id: 2, deposee_le: "2026-12-05T00:00:00Z", reponse: "refusee" });
    expect(offreRetenue([a, b])?.id).toBe(1);
    expect(offreRetenue([b])?.id).toBe(2);
    expect(offreRetenue([])).toBeUndefined();
  });
});

describe("qualifier", () => {
  it("repreneur sans rien : tout manque, et les questions à poser sont là", () => {
    const q = qualifier({ annee: 2026 });
    expect(q.points.every((p) => p.etat === "manque")).toBe(true);
    expect(q.questions).toEqual(expect.arrayContaining(["What completion date are you aiming for?"]));
    expect(q.questions.some((t) => /fund the purchase/.test(t))).toBe(true);
    expect(q.questions.some((t) => /proof of funds/.test(t))).toBe(true);
  });

  it("repreneur solide avec offre : moyens, financement, calendrier, prix vérifiés", () => {
    const q = qualifier({
      annee: 2026,
      accord: { signataire: "Jane Smith", qualite: "Director", signe_le: "2026-12-02T10:00:00Z" },
      offres: [offre({ prix: 450_000, financement: "Own funds", calendrier: "Completion by March 2027" })],
      signaux: [{ texte: "Bought Acme Ltd in 2023", source: "Companies House", genre: "rachat" }],
      societe: { finances: [{ annee: 2025, tresorerie: 600_000, actifNet: 1_200_000 }] },
      fourchette: { bas: 400_000, haut: 550_000 },
    });
    expect(q.points.every((p) => p.etat === "ok")).toBe(true);
    expect(q.questions).toEqual([]);
    expect(q.points.find((p) => p.cle === "moyens")?.texte).toMatch(/Cash alone covers/);
    expect(q.points.find((p) => p.cle === "prix")?.texte).toMatch(/within the owner's range/);
    expect(q.resume).toBe("6 of 6 checked");
  });

  it("signale l'actif net négatif et l'offre sous la fourchette", () => {
    const q = qualifier({
      annee: 2026,
      offres: [offre({ prix: 300_000 })],
      societe: { finances: [{ annee: 2025, tresorerie: 20_000, actifNet: -50_000 }] },
      fourchette: { bas: 400_000, haut: 550_000 },
    });
    expect(etat(q, "moyens")).toBe("alerte");
    expect(etat(q, "prix")).toBe("alerte");
    expect(q.points.find((p) => p.cle === "prix")?.texte).toMatch(/25% below/);
    expect(q.resume).toMatch(/2 to watch/);
  });

  it("vise le milieu de la fourchette sans offre, et ignore des comptes trop vieux", () => {
    const sansOffre = qualifier({ annee: 2026, societe: { finances: [{ annee: 2025, tresorerie: 50_000 }] }, fourchette: { bas: 400_000, haut: 600_000 } });
    expect(etat(sansOffre, "moyens")).toBe("alerte");
    expect(sansOffre.points.find((p) => p.cle === "moyens")?.texte).toMatch(/about £500k/);
    const vieux = qualifier({ annee: 2026, societe: { finances: [{ annee: 2019, tresorerie: 9_000_000 }] } });
    expect(etat(vieux, "moyens")).toBe("manque");
  });

  it("un acheteur actif trouvé sur le web compte comme historique", () => {
    expect(etat(qualifier({ societe: { finances: [], acquereurWeb: "fonds" } }), "historique")).toBe("ok");
  });
});
