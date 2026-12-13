import { describe, expect, it } from "vitest";
import { aCompleter, combienAjouter, dejaPresentes, direAjout, pistesVivantes, vivante, type DossierACompleter, type PisteLue } from "@/lib/plancher";
import { enAnglais } from "@/lib/journal";

const maintenant = new Date("2026-12-08T06:30:00Z");
const p = (siren: string, plus: Partial<PisteLue> = {}): PisteLue => ({ siren, statut: "contacte", canal: null, exclu: false, ...plus });
const d = (presentations: PisteLue[], plus: Partial<DossierACompleter> = {}): DossierACompleter => ({ id: "d1", nom: "ZM", siren: "01234567", essai: false, qualite: "validee", presentations, ...plus });
const vivantes = (n: number) => Array.from({ length: n }, (_, i) => p(`1000000${i}`));

describe("plancher de pistes", () => {
  it("ne compte comme vivantes que les pistes qui peuvent encore mener à une vente", () => {
    expect(vivante(p("1"))).toBe(true);
    expect(vivante(p("1", { statut: "identifie" }))).toBe(true);
    expect(vivante(p("1", { statut: "sans_suite" }))).toBe(false);
    expect(vivante(p("1", { statut: "conclu" }))).toBe(false);
    expect(vivante(p("1", { exclu: true }))).toBe(false);
    expect(vivante(p("1", { canal: "refus_demarchage" }))).toBe(false);
  });

  it("complète jusqu'au plancher avec deux de marge, cinq au plus", () => {
    expect(combienAjouter(d(vivantes(5)))).toBe(0);
    expect(combienAjouter(d(vivantes(4)))).toBe(3);
    expect(combienAjouter(d(vivantes(2)))).toBe(5);
    expect(combienAjouter(d([]))).toBe(5);
  });

  it("vise d'abord le dossier le plus pauvre, et seulement les dossiers vérifiés", () => {
    const pauvre = d([p("1", { statut: "sans_suite" })], { id: "pauvre" });
    const moyen = d(vivantes(3), { id: "moyen" });
    const riche = d(vivantes(6), { id: "riche" });
    const nonVerifie = d([], { id: "non", qualite: "a_verifier" });
    expect(aCompleter([riche, moyen, nonVerifie, pauvre], maintenant).map((x) => x.id)).toEqual(["pauvre", "moyen"]);
  });

  it("ne relance pas un dossier complété il y a moins de 24 heures", () => {
    const hier = d([], { id: "hier", dernier_ajout: "2026-12-07T06:30:00Z" });
    const ilYADixHeures = d([], { id: "recent", dernier_ajout: "2026-12-07T20:30:00Z" });
    expect(aCompleter([hier, ilYADixHeures], maintenant).map((x) => x.id)).toEqual(["hier"]);
  });

  it("n'oublie aucune société déjà présentée, même rayée ou refusée", () => {
    const deja = dejaPresentes(d([p("A"), p("B", { exclu: true }), p("C", { canal: "refus_demarchage" }), p("D", { statut: "sans_suite" })]));
    expect([...deja].sort()).toEqual(["A", "B", "C", "D"]);
    expect(pistesVivantes(d([p("A"), p("B", { exclu: true })]))).toBe(1);
  });

  it("dit au vendeur ce qui a été fait, en anglais sur sa page", () => {
    expect(enAnglais(direAjout(3, 2))).toBe("Continuous search: 3 new buyers added (2 leads were still active)");
    expect(enAnglais(direAjout(1, 1))).toBe("Continuous search: 1 new buyer added (1 lead was still active)");
    expect(enAnglais(direAjout(0, 0))).toBe("Continuous search: no new buyer found today in the trades already covered");
  });
});

describe("plancher de pistes : fin de la recherche (répétition du 13 déc. 2026)", () => {
  it("ne cherche plus pour une société vendue ni après l'échéance du mandat", () => {
    expect(aCompleter([d([p("1"), p("2", { statut: "conclu" })])], maintenant)).toEqual([]);
    expect(aCompleter([d([p("1")], { signe_le: "2025-12-01T00:00:00Z" })], maintenant)).toEqual([]);
    expect(aCompleter([d([p("1")], { signe_le: "2026-06-01T00:00:00Z" })], maintenant).length).toBe(1);
  });
});
