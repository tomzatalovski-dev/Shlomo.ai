import { describe, expect, it } from "vitest";
import { chiffres, enUnePhrase, manques, nettoyerPreparation, repereValeur, PIECES } from "@/lib/dossier-courtier";
import { enAnglais } from "@/lib/journal";

describe("dossier courtier", () => {
  it("garde les réponses valides et jette le reste, sans rien inventer", () => {
    const p = nettoyerPreparation({
      raison: "retraite", calendrier: "pas-un-choix", objet: "parts", salaries: "12", plusGrosClient: 140, pieces: ["comptes", "inconnue", "comptes"],
      annees: [{ annee: 2023, chiffreAffaires: "1,200,000", benefice: 90000 }, { annee: 2025, benefice: 120000, retraitements: 30000 }, { annee: 2025, benefice: 1 }, { annee: 1990, benefice: 5 }, { annee: 2024 }],
    });
    expect(p.raison).toBe("retraite");
    expect(p.calendrier).toBeUndefined();
    expect(p.salaries).toBe(12);
    expect(p.plusGrosClient).toBeUndefined();
    expect(p.pieces).toEqual(["comptes"]);
    expect(p.annees.map((a) => a.annee)).toEqual([2025, 2023]);
    expect(p.annees[1].chiffreAffaires).toBe(1200000);
  });

  it("dit tout ce qui manque, puis rien quand le dossier est complet", () => {
    expect(manques({ preparation: null, fourchette: null, documents: 0, autorisations: [], validationEquipe: "a_verifier" }).map((m) => m.cle))
      .toEqual(["questions", "chiffres", "prix", "societe", "pieces", "autorisation", "equipe"]);
    const complet = nettoyerPreparation({
      raison: "retraite", calendrier: "12m", objet: "parts", salaries: 8, locaux: "loue", sansLui: "partiel", pieces: Object.keys(PIECES),
      annees: [2025, 2024, 2023].map((annee) => ({ annee, chiffreAffaires: 900000, benefice: 100000 })),
    });
    expect(manques({ preparation: complet, fourchette: { bas: 400000, haut: 800000 }, documents: 5, autorisations: [{ id: 1, courtier: "X", propose_le: "2026-12-09", autorise_le: "2026-12-10" }], validationEquipe: "validee" })).toEqual([]);
  });

  it("préfère les chiffres du dirigeant à ceux du registre et calcule le bénéfice retraité", () => {
    const p = nettoyerPreparation({ annees: [{ annee: 2025, chiffreAffaires: 1000000, benefice: 100000, retraitements: 50000 }] });
    const l = chiffres(p, [{ annee: 2025, resultat: 1 }, { annee: 2024, resultat: 80000 }]);
    expect(l[0]).toMatchObject({ annee: 2025, benefice: 100000, retraite: 150000, source: "seller" });
    expect(l[1]).toMatchObject({ annee: 2024, source: "filed" });
    expect(repereValeur(p, [])).toEqual({ bas: 600000, haut: 1200000, base: "adjusted" });
    expect(repereValeur(null, [])).toBeNull();
  });

  it("présente la société en une phrase", () => {
    expect(enUnePhrase({ nom: "Acme Ltd", anneeCreation: 2001, ville: "Leeds", activite: "Electrical installation" }, nettoyerPreparation({ salaries: 9 }), new Date("2026-12-09")))
      .toBe("Acme Ltd: electrical installation, based in Leeds, trading since 2001 (25 years), 9 staff.");
  });

  it("traduit les nouvelles lignes du journal", () => {
    expect(enAnglais("Vous avez autorisé la remise de votre dossier à Turner Butler")).toBe("You approved sharing your file with Turner Butler");
    expect(enAnglais("Shlomo vous propose de confier la conclusion à Abercorn")).toBe("Shlomo proposes Abercorn to complete your sale");
  });
});

describe("mandat sans frais pour le vendeur", () => {
  it("montre à chacun le texte qu'il a signé", async () => {
    const { articlesDuMandat, ARTICLES_MANDAT, ARTICLES_MANDAT_SANS_FRAIS } = await import("@/lib/mandat");
    expect(articlesDuMandat("2026-12-08T10:00:00Z").find(([t]) => t === "Fee")?.[1]).toContain("5%");
    expect(articlesDuMandat("2026-12-10T10:00:00Z")).toBe(ARTICLES_MANDAT_SANS_FRAIS);
    expect(articlesDuMandat("2026-12-10T10:00:00+00:00").map(([, t]) => t).join(" ")).not.toContain("£49");
    expect(articlesDuMandat("2027-01-10T10:00:00.123+00:00")).toBe(ARTICLES_MANDAT);
    // La promesse est tenable : un remboursement, jamais une vente ni un prix garantis.
    expect(ARTICLES_MANDAT.find(([t]) => t === "Our promise")?.[1]).toMatch(/refund the £49.*not a promise of a sale/);
    expect(ARTICLES_MANDAT.map(([, t]) => t).join(" ")).not.toMatch(/5%|£5,000/);
  });
});

describe("questionnaire en conversation", () => {
  it("passe du dossier enregistré à la conversation et retour sans rien perdre", async () => {
    const { versConversation, depuisConversation } = await import("@/lib/dossier-courtier");
    const annees = [2025, 2024, 2023];
    const r = { raison: "retraite", calendrier: "12m", objet: "parts", ca2025: 900000, be2025: 100000, ca2024: 800000, be2024: -5000, retraitements: 30000, detailRetraitements: "salaire", salaries: 9, pieces: ["comptes", "bail"] };
    const p = depuisConversation(r, annees, ["raison", "calendrier"]);
    expect(p.annees).toEqual([
      { annee: 2025, chiffreAffaires: 900000, benefice: 100000, retraitements: 30000, detailRetraitements: "salaire" },
      { annee: 2024, chiffreAffaires: 800000, benefice: -5000, retraitements: 30000, detailRetraitements: "salaire" },
    ]);
    expect(p.vues).toEqual(["raison", "calendrier"]);
    const retour = versConversation(p, annees);
    expect(retour).toMatchObject({ raison: "retraite", ca2025: 900000, be2024: -5000, retraitements: 30000, salaries: 9, pieces: ["comptes", "bail"] });
    expect(retour.ca2023).toBeUndefined();
  });
});
