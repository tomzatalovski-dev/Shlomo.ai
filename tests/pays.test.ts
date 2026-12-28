import { afterEach, describe, expect, it, vi } from "vitest";
import { nettoyerEtrangers } from "@/lib/acquereurs";
import { montant, montantCourt, symbole } from "@/lib/argent";
import { destination } from "@/lib/envoi";
import { numeroFR, versSocieteFR } from "@/lib/fr/registre";
import { cleDe, lireCle, PAYS, paysOuverts, repreneursDuMonde } from "@/lib/pays/regles";
import { cleValide, registreDe } from "@/lib/pays/registres";
import { chercherParNom, chercherSociete } from "@/lib/registre";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const FR = {
  siren: "123456789", nom_complet: "ATELIER EXEMPLE", etat_administratif: "A", nature_juridique: "5710", date_creation: "1998-03-02", activite_principale: "10.71C",
  tranche_effectif_salarie: "12", siege: { libelle_commune: "LYON", code_postal: "69003", departement: "69" },
  dirigeants: [{ nom: "MARTIN", prenoms: "Claire", qualite: "Président de SAS", annee_de_naissance: "1961" }, { denomination: "AUDIT SA", qualite: "Commissaire aux comptes titulaire", type_dirigeant: "personne morale" }],
  finances: { "2025": { ca: 0, resultat_net: 40_000 }, "2024": { ca: 2_000_000, resultat_net: 35_000 } },
};
const repond = (corps: unknown) => vi.fn(async () => new Response(JSON.stringify(corps), { status: 200 }));

describe("Les pays", () => {
  it("n'ouvre que le Royaume-Uni sans réglage, et rien du monde", () => {
    vi.stubEnv("PAYS_OUVERTS", "");
    expect(paysOuverts()).toEqual(["GB"]);
    expect(repreneursDuMonde()).toBe(false);
    expect(registreDe("FR")).toBeUndefined();
    expect(paysOuverts("fr, ZZ")).toEqual(["GB", "FR"]);
  });

  it("garde les numéros britanniques nus et marque les autres pays", () => {
    expect(lireCle("05098701")).toEqual({ pays: "GB", numero: "05098701" });
    expect(lireCle("SC123456")).toEqual({ pays: "GB", numero: "SC123456" });
    expect(lireCle(cleDe("FR", "123456789"))).toEqual({ pays: "FR", numero: "123456789" });
    expect(cleDe("GB", "05098701")).toBe("05098701");
  });

  it("n'accepte en base que les clés d'un pays ouvert", () => {
    expect(["05098701", "SC123456"].every(cleValide)).toBe(true);
    expect(["5098701", "sc123456", "123456789", "FR:123456789", ""].some(cleValide)).toBe(false);
    vi.stubEnv("PAYS_OUVERTS", "GB,FR");
    expect(cleValide("FR:123456789")).toBe(true);
    expect(cleValide("FR:12345678")).toBe(false);
  });

  it("écrit les montants dans la monnaie du pays, en livres par défaut", () => {
    expect([montant(520_000), montantCourt(1_000_000), montantCourt(340_400)]).toEqual(["£520,000", "£1m", "£340k"]);
    expect([montant(520_000, "FR"), montantCourt(1_250_000, "US")]).toEqual(["€520,000", "$1.3m"]);
    for (const p of Object.keys(PAYS)) expect(symbole(p)).toBeTruthy();
    expect(() => symbole("ZZ")).toThrow();
  });
});

describe("Écrire à un repreneur étranger", () => {
  it("n'envoie que là où l'email à froid est permis", () => {
    vi.stubEnv("ENVOI_REEL", "oui");
    expect(destination(false, "a@b.co")).toEqual({ a: "a@b.co", essai: false });
    expect(destination(false, "a@b.co", "FR")).toEqual({ a: "a@b.co", essai: false });
    for (const p of ["DE", "NL", "ES", "DK", "BE", "IT", "ZZ"]) expect(destination(false, "a@b.co", p)).toHaveProperty("refus");
  });
});

describe("Le registre français", () => {
  it("lit une fiche sans rien inventer", () => {
    const s = versSocieteFR(FR);
    expect(s).toMatchObject({ siren: "FR:123456789", active: true, anneeCreation: 1998, trancheEffectif: "2", effectif: "20 to 49 employees", ville: "LYON" });
    expect(s.horsParcours).toBeUndefined();
    expect(s.dirigeants).toEqual([{ nom: "Claire MARTIN", qualite: "Président de SAS", anneeNaissance: 1961 }]);
    // Un chiffre d'affaires nul veut dire « confidentiel ».
    expect(s.finances).toEqual([{ annee: 2024, chiffreAffaires: 2_000_000, resultat: 35_000 }, { annee: 2025, chiffreAffaires: undefined, resultat: 40_000 }]);
    expect(versSocieteFR({ ...FR, nature_juridique: "9220" }).horsParcours).toBeTruthy();
    expect(versSocieteFR({ ...FR, tranche_effectif_salarie: "NN" }).trancheEffectif).toBeUndefined();
    expect([numeroFR("123 456 789"), numeroFR("12345678900012"), numeroFR("05098701")]).toEqual(["123456789", "123456789", null]);
  });

  it("n'est jamais appelé tant que la France est fermée, puis répond par la même porte", async () => {
    const appel = repond({ results: [FR], total_results: 1 });
    vi.stubGlobal("fetch", appel);
    expect(await chercherSociete("FR:123456789")).toBeNull();
    expect(await chercherParNom("Atelier Exemple", undefined, 4, "FR")).toEqual([]);
    expect(appel).not.toHaveBeenCalled();
    vi.stubEnv("PAYS_OUVERTS", "FR");
    expect((await chercherSociete("FR:123456789"))?.nom).toBe("ATELIER EXEMPLE");
    expect((await chercherParNom("Atelier Exemple", "69001", 4, "FR")).map((s) => s.siren)).toEqual(["FR:123456789"]);
  });
});

describe("Les acheteurs étrangers", () => {
  const pages = [{ url: "https://exemple.com/rachat" }];
  const un = (x: object) => ({ nom: "Groupe Exemple", pays: "FR", genre: "groupe", source: "https://exemple.com/rachat", ...x });
  it("garde le pays et la preuve, écarte le reste", () => {
    expect(nettoyerEtrangers({ etrangers: [un({}), un({}), un({ nom: "Autre", pays: "se" })] }, pages)).toEqual([un({}), un({ nom: "Autre", pays: "SE" })]);
    for (const x of [{ pays: "GB" }, { pays: "UK" }, { pays: "France" }, { pays: "QX" }, { source: "https://ailleurs.com/page" }]) expect(nettoyerEtrangers({ etrangers: [un(x)] }, pages)).toEqual([]);
    expect(nettoyerEtrangers({ acquereurs: [] }, pages)).toEqual([]);
  });
});
