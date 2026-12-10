import { afterEach, describe, expect, it, vi } from "vitest";
import { argumentsDuRegistre, composerArguments } from "@/lib/arguments";
import { societesQuiDirigent } from "@/lib/filiale";
import { direVille, nomLisible } from "@/lib/lieu";
import { acheteurAvere, acheteursEnSerie, approfondir, avecConcurrent, avecRachat, bienTropPetite, cerclesDeRecherche, classer, effectifMasque, examiner, masquer, noter, ordonnerALire, rapportDeTaille, retenable, reveler, situer, trouverRepreneurs } from "@/lib/repreneurs";
import { analyserSaisie } from "@/lib/saisie";
import { avecTaille, ecartNet, lireTaille, rangDe, sansDateContraire, trancheDe } from "@/lib/taille";
import { direBilanUK, environ } from "@/lib/uk/bilan";
import type { Societe } from "@/lib/types";

// Une menuiserie de Leeds, sur le modèle d'une fiche réelle du registre britannique : comptes de petite société, 24 salariés, bilan publié.
const vendeur: Societe = {
  siren: "05098701", nom: "VENDEUR JOINERY LIMITED", active: true, codeActivite: "43320", ville: "Leeds", codePostal: "LS11 9LS", departement: "LS", region: "YH",
  trancheEffectif: "2", effectif: "24 employees", anneeCreation: 2004, dirigeants: [], source: "test",
  finances: [{ annee: 2024, actifNet: 400_000, tresorerie: 150_000, effectif: 22 }, { annee: 2025, actifNet: 500_000, tresorerie: 180_000, effectif: 24 }],
};
const soc = (siren: string, plus: Partial<Societe> = {}): Societe => ({
  siren, nom: `COMPANY ${siren} LIMITED`, active: true, codeActivite: "43320", ville: "Leeds", codePostal: "LS1 4AP", departement: "LS", region: "YH",
  trancheEffectif: "3", effectif: "Up to 250 employees", anneeCreation: 1998, dirigeants: [], finances: [], source: "test", ...plus,
});

describe("saisie", () => {
  it("reconnaît un numéro de société britannique, complété à huit chiffres", () => {
    expect(analyserSaisie("05098701")).toEqual({ type: "siren", siren: "05098701" });
    expect(analyserSaisie(" 5098701 ")).toEqual({ type: "siren", siren: "05098701" });
    expect(analyserSaisie("sc123456")).toEqual({ type: "siren", siren: "SC123456" });
    expect(analyserSaisie("NI 654321")).toEqual({ type: "siren", siren: "NI654321" });
  });
  it("reconnaît un site, quelle que soit la façon de l'écrire", () => {
    expect(analyserSaisie("https://www.Example.co.uk/contact?x=1")).toEqual({ type: "site", domaine: "example.co.uk", url: "https://example.co.uk/" });
  });
  it("explique plutôt que de chercher un mauvais numéro", () => {
    expect(analyserSaisie("GB123456789")).toMatchObject({ type: "invalide", raison: expect.stringContaining("VAT") });
    expect(analyserSaisie("552 032 534")).toMatchObject({ type: "invalide", raison: expect.stringContaining("UK companies") });
    expect(analyserSaisie("12345").type).toBe("invalide");
    expect(analyserSaisie("hello")).toEqual({ type: "nom", nom: "hello" });
    expect(analyserSaisie("  Fleek   Commerce Ltd ")).toEqual({ type: "nom", nom: "Fleek Commerce Ltd" });
    expect(analyserSaisie("https://exemple/").type).toBe("invalide");
    expect(analyserSaisie("a").type).toBe("invalide");
    expect(analyserSaisie("   ").type).toBe("invalide");
  });
});

describe("taille", () => {
  it("range un nombre de personnes dans son rang", () => {
    expect([1, 10, 11, 50, 51, 250, 251].map(trancheDe)).toEqual(["1", "1", "2", "2", "3", "3", "4"]);
  });
  it("prend l'effectif publié avant la catégorie des comptes", () => {
    expect(rangDe(vendeur)).toBe(2);
    expect(rangDe(soc("1", { trancheEffectif: "1", finances: [{ annee: 2025, effectif: 60 }] }))).toBe(3);
    expect(rangDe(soc("1", { trancheEffectif: undefined }))).toBeUndefined();
  });
  it("ne retient qu'un écart net entre le site et les comptes", () => {
    expect(ecartNet(vendeur, 70)).toBe(true);
    expect(ecartNet(vendeur, 27)).toBe(false);
    expect(ecartNet(vendeur, undefined)).toBe(false);
    expect(ecartNet(soc("1", { trancheEffectif: "2" }), 40)).toBe(false);
    expect(ecartNet(soc("1", { trancheEffectif: "2" }), 80)).toBe(true);
    expect(ecartNet(soc("1", { trancheEffectif: undefined }), 8)).toBe(true);
  });
  it("cherche à partir de la taille déclarée, sans toucher au reste", () => {
    const s = avecTaille(vendeur, 70);
    expect(s.trancheEffectif).toBe("3");
    expect(s.effectif).toBe("about 70 people");
    expect(rangDe(s)).toBe(3);
    expect(s.finances.at(-1)?.actifNet).toBe(500_000);
    expect(avecTaille(vendeur)).toBe(vendeur);
    expect(lireTaille("70")).toBe(70);
    expect(lireTaille("70 people")).toBeUndefined();
  });
  it("retire le fait qui donne une autre année de création que le registre", () => {
    const faits = [{ texte: "The firm says it was founded in 1998 by two partners." }, { texte: "It fits staircases for housebuilders." }, { texte: "Established 2004 in Leeds." }];
    expect(sansDateContraire(faits, 2004).map((f) => f.texte)).toEqual([faits[1].texte, faits[2].texte]);
    expect(sansDateContraire(faits)).toHaveLength(3);
  });
});

describe("repreneurs", () => {
  it("écarte le vendeur, les sociétés cessées, dormantes ou qui ne se rachètent pas ainsi", () => {
    expect(retenable(vendeur, soc(vendeur.siren))).toBe(false);
    expect(retenable(vendeur, soc("2", { active: false }))).toBe(false);
    expect(retenable(vendeur, soc("2", { trancheEffectif: "0" }))).toBe(false);
    expect(retenable(vendeur, soc("2", { horsParcours: "A charity cannot be sold." }))).toBe(false);
    expect(retenable(vendeur, soc("2"))).toBe(true);
  });
  it("situe un candidat par sa zone postale, puis sa région", () => {
    expect(situer(vendeur, soc("2"))).toBe("departement");
    expect(situer(vendeur, soc("2", { departement: "S", region: "YH" }))).toBe("region");
    expect(situer(vendeur, soc("2", { departement: "B", region: "WM" }))).toBe("national");
  });
  it("compare les tailles par l'effectif publié, sinon par la catégorie des comptes", () => {
    expect(rapportDeTaille(vendeur, soc("2", { finances: [{ annee: 2025, effectif: 96 }] }))).toBe(4);
    expect(rapportDeTaille(vendeur, soc("2"))).toBe(5);
    expect(rapportDeTaille(vendeur, soc("2", { trancheEffectif: undefined }))).toBeUndefined();
  });
  it("note mieux un voisin solide qu'un groupe lointain sans comptes, et le dit avec des faits", () => {
    const voisin = noter(vendeur, soc("2", { finances: [{ annee: 2024, actifNet: 1_000_000, tresorerie: 900_000, effectif: 90 }, { annee: 2025, actifNet: 1_300_000, tresorerie: 1_500_000, effectif: 96 }] }), "departement", undefined, 2026);
    const lointain = noter(vendeur, soc("3", { trancheEffectif: "4", departement: "B", region: "WM" }), "national", undefined, 2026);
    expect(voisin.score).toBeGreaterThan(lointain.score);
    expect(voisin.raisons).toEqual(expect.arrayContaining(["Growing: net assets up 30% since 2024", "Over £1m of cash in the bank", "About 4 times your headcount", "Net assets about 3 times yours", "Trading for 28 years"]));
    expect(voisin.raisons[0]).toBe("Growing: net assets up 30% since 2024");
    expect(voisin.reserves).toEqual([]);
    expect(lointain.criteres.find((c) => c.nom === "Accounts")?.niveau).toBeNull();
  });
  it("range ce qui joue contre un repreneur dans les réserves, jamais dans les raisons", () => {
    const fragile = noter(vendeur, soc("4", { finances: [{ annee: 2024, actifNet: 300_000 }, { annee: 2025, actifNet: -50_000, resultat: -120_000 }] }), "departement", undefined, 2026);
    const plate = noter(vendeur, soc("5"), "departement", undefined, 2026);
    expect(fragile.score).toBeLessThan(plate.score);
    expect(fragile.reserves).toEqual(["Negative net assets in its 2025 accounts", "Loss reported in 2025"]);
    expect(fragile.raisons.join(" ")).not.toMatch(/negative|loss/i);
  });
  it("ne compte pas des comptes de plus de trois ans", () => {
    const vieux = noter(vendeur, soc("6", { finances: [{ annee: 2019, actifNet: 5_000_000, tresorerie: 3_000_000 }] }), "departement", undefined, 2026);
    expect(vieux.raisons.join(" ")).not.toMatch(/cash|net assets/i);
  });
  it("ne dit que ce que la catégorie des comptes prouve quand l'effectif n'est pas publié", () => {
    expect(noter(vendeur, soc("7"), "region").raisons).toContain("Larger than you, by the size of accounts it files");
    expect(noter(vendeur, soc("8", { trancheEffectif: "2", effectif: "Up to 50 employees" }), "region").raisons).toContain("Similar in size to you, by the accounts it files");
  });
  it("note une activité voisine un peu moins bien, et nomme son métier sans en faire un titre", () => {
    const meme = noter(vendeur, soc("2"), "region", { code: "43320", libelle: "Joinery installation", lien: "meme" });
    const voisine = noter(vendeur, soc("3"), "region", { code: "43910", libelle: "Roofing activities", lien: "voisin" });
    expect(meme.score).toBeGreaterThan(voisine.score);
    expect(voisine.raisons.at(-1)).toBe("Its trade: roofing activities");
    expect(masquer([voisine])[0].profil).toBe("Related trade, your region");
  });
  it("dit pourquoi une société examinée est écartée", () => {
    expect(examiner(vendeur, soc("2", { trancheEffectif: "1", effectif: "Up to 10 employees" }), "departement").motif).toBe("Too small to take you over");
    expect(examiner(vendeur, soc("2", { trancheEffectif: "0" }), "departement").motif).toBe("Dormant company");
    expect(examiner(vendeur, soc("2", { trancheEffectif: undefined }), "departement").motif).toBe("No accounts filed yet");
    expect(examiner(vendeur, soc("2", { finances: [{ annee: 2025, effectif: 2000 }] }), "departement").motif).toBe("Too large to look at a company your size");
    expect(examiner(vendeur, soc("2"), "departement")).toMatchObject({ retenu: true });
  });
  it("classe sans doublon, limite à dix, et garde un concurrent direct même très grand", () => {
    const beaucoup = Array.from({ length: 14 }, (_, i) => soc(String(10000000 + i)));
    const liste = classer(vendeur, [{ profil: "departement", societes: beaucoup }, { profil: "region", societes: beaucoup }]);
    expect(liste).toHaveLength(10);
    expect(new Set(liste.map((r) => r.societe.siren)).size).toBe(10);
    expect(liste.every((r) => r.profil === "departement")).toBe(true);
    const geant = soc("99999999", { finances: [{ annee: 2025, effectif: 5000 }] });
    expect(classer(vendeur, [{ profil: "national", societes: [geant] }])).toHaveLength(0);
    const direct = classer(vendeur, [{ profil: "national", societes: [geant] }], 10, new Set(["99999999"]));
    expect(direct[0].raisons[0]).toMatch(/^Direct competitor/);
  });
  it("ne propose pas une filiale et sa maison mère comme deux repreneurs", () => {
    const mere = soc("30000001", { nom: "FRAMPTONS GROUP HOLDINGS LIMITED" });
    const fille = soc("30000002", { nom: "FRAMPTONS LIMITED", detenuePar: ["Framptons Group Holdings Limited"] });
    const autre = soc("30000003", { nom: "OTHER FOODS LIMITED" });
    const liste = classer(vendeur, [{ profil: "region", societes: [mere, fille, autre] }]);
    expect(liste.map((r) => r.societe.siren).filter((n) => n === "30000001" || n === "30000002")).toHaveLength(1);
    expect(liste.map((r) => r.societe.siren)).toContain("30000003");
  });
  it("ne laisse sortir ni nom, ni numéro, ni ville, ni chiffre exact avant le mandat", () => {
    const riche = soc("20000007", { nom: "HALIFAX STAIRCASES LIMITED", ville: "Halifax", effectif: "96 employees", detenuePar: ["HALIFAX GROUP HOLDINGS LIMITED"], finances: [{ annee: 2025, actifNet: 1_339_966, tresorerie: 1_507_650, effectif: 96 }] });
    const texte = JSON.stringify(masquer(classer(vendeur, [{ profil: "region", societes: [riche] }])));
    for (const interdit of ["HALIFAX", "Halifax", "20000007", "1,507", "1507650", "1339966", "96 employees", "HOLDINGS"]) expect(texte).not.toContain(interdit);
    expect(texte).toContain("Part of a group");
    expect(effectifMasque(riche)).toBe("Up to 250 employees");
  });
  it("donne le nom et le numéro au vendeur qui a signé", () => {
    const r = reveler(classer(vendeur, [{ profil: "departement", societes: [soc("20000007")] }]))[0];
    expect(r).toMatchObject({ rang: 1, nom: "COMPANY 20000007 LIMITED", siren: "20000007", profil: "Same trade, your area" });
  });
});

describe("trouverRepreneurs, registre simulé", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  const trouvee = (n: string, cp: string, annee = "1998-03-01") => ({ company_name: `CO ${n} LTD`, company_number: n, company_status: "active", company_type: "ltd", date_of_creation: annee, sic_codes: ["43320"], registered_office_address: { locality: "Leeds", postal_code: cp } });
  const profil = (n: string, cp: string, type: string) => ({ company_name: `CO ${n} LTD`, company_number: n, company_status: "active", type: "ltd", date_of_creation: "1998-03-01", sic_codes: ["43320"], registered_office_address: { locality: "Leeds", postal_code: cp }, accounts: { last_accounts: { type } } });
  const types: Record<string, [string, string]> = { "11111111": ["LS2 7EW", "medium"], "22222222": ["LS9 8AG", "micro-entity"], "33333333": ["B1 1AA", "small"], "44444444": ["S1 2BJ", "dormant"], "55555555": ["LS3 1AB", "small"] };

  it("cherche en ville puis dans tout le pays, lit les profils, écarte les trop petites et classe par proximité", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "cle-de-test");
    const appels: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (adresse: string | URL) => {
      const u = new URL(String(adresse));
      appels.push(u.pathname + u.search);
      const json = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json" } });
      if (u.pathname === "/advanced-search/companies") {
        if (u.searchParams.get("size") === "1") return json({ hits: 328 });
        return u.searchParams.get("location")
          ? json({ hits: 3, items: [trouvee("05098701", "LS11 9LS"), trouvee("11111111", "LS2 7EW"), trouvee("22222222", "LS9 8AG"), trouvee("55555555", "LS3 1AB", "2025-06-01")] })
          : json({ hits: 4, items: [trouvee("11111111", "LS2 7EW"), trouvee("33333333", "B1 1AA"), trouvee("44444444", "S1 2BJ")] });
      }
      const m = u.pathname.match(/^\/company\/(\d{8})(\/.*)?$/);
      if (m && !m[2]) return types[m[1]] ? json(profil(m[1], ...types[m[1]])) : json({}, 404);
      if (m) return json({ items: [] });
      return json({}, 404);
    }));
    const passages: string[] = [];
    let total = 0;
    const { repreneurs, examinees } = await trouverRepreneurs(vendeur, (p) => passages.push(`${p.libelle}:${p.trouvees}`), (t) => (total = t), undefined, undefined, 2026);
    expect(total).toBe(328);
    // Le vendeur n'est jamais compté ; la société créée en 2025 est vue, mais trop récente pour qu'on lise son profil.
    expect(examinees).toBe(5);
    expect(appels.some((a) => a.startsWith("/company/55555555"))).toBe(false);
    expect(passages).toEqual(["Same trade, your area:2", "Same trade, your region:1", "Same trade, elsewhere in the UK:1"]);
    // Restent la moyenne de Leeds et la petite de Birmingham : la micro est trop petite, la dormante ne rachète pas.
    expect(repreneurs.map((r) => [r.societe.siren, r.profil])).toEqual([["11111111", "departement"], ["33333333", "national"]]);
    expect(appels.filter((a) => a.startsWith("/advanced-search")).some((a) => a.includes("location=Leeds") && a.includes("sic_codes=43320"))).toBe(true);
  });

  it("fait remonter le groupe qui a déjà racheté une société du métier, à la place de sa filiale", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "cle-de-test");
    vi.stubGlobal("fetch", vi.fn(async (adresse: string | URL) => {
      const u = new URL(String(adresse));
      const json = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json" } });
      if (u.pathname === "/advanced-search/companies") {
        if (u.searchParams.get("size") === "1") return json({ hits: 328 });
        return json({ hits: 2, items: [trouvee("11111111", "LS2 7EW"), trouvee("33333333", "B1 1AA")] });
      }
      if (u.pathname === "/company/11111111/persons-with-significant-control") {
        return json({ items: [{ kind: "corporate-entity-person-with-significant-control", name: "NORTHERN BUILD GROUP LIMITED", notified_on: "2021-05-04", natures_of_control: ["ownership-of-shares-75-to-100-percent"], identification: { registration_number: "06123456" } }] });
      }
      if (u.pathname === "/company/06123456") return json({ ...profil("06123456", "HG1 1AA", "full"), company_name: "NORTHERN BUILD GROUP LIMITED", date_of_creation: "1990-01-01", sic_codes: ["70100"] });
      const m = u.pathname.match(/^\/company\/(\d{8})(\/.*)?$/);
      if (m && !m[2]) return types[m[1]] ? json(profil(m[1], ...types[m[1]])) : json({}, 404);
      if (m) return json({ items: [] });
      return json({}, 404);
    }));
    const { repreneurs } = await trouverRepreneurs(vendeur, undefined, undefined, undefined, undefined, 2026);
    expect(repreneurs[0].societe.siren).toBe("06123456");
    expect(repreneurs[0].raisons[0]).toBe("Has already bought a company in your trade (2021)");
    expect(repreneurs.some((r) => r.societe.siren === "11111111")).toBe(false);
  });

  it("acheteurs en série : lit le registre des contrôles des petites sociétés du métier et fait passer devant le groupe qui en a racheté plusieurs", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "cle-de-test");
    const controles: string[] = [];
    const psc = (le: string) => ({ items: [{ kind: "corporate-entity-person-with-significant-control", name: "NORTHERN BUILD GROUP LIMITED", notified_on: le, natures_of_control: ["ownership-of-shares-75-to-100-percent"], identification: { registration_number: "06123456" } }] });
    vi.stubGlobal("fetch", vi.fn(async (adresse: string | URL) => {
      const u = new URL(String(adresse));
      const json = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json" } });
      if (u.pathname === "/advanced-search/companies") {
        if (u.searchParams.get("size") === "1") return json({ hits: 328 });
        return json({ hits: 3, items: [trouvee("11111111", "LS2 7EW"), trouvee("22222222", "LS9 8AG"), trouvee("33333333", "B1 1AA")] });
      }
      if (u.pathname.endsWith("/persons-with-significant-control")) controles.push(u.pathname.split("/")[2]);
      if (u.pathname === "/company/11111111/persons-with-significant-control") return json(psc("2021-05-04"));
      // La micro-entreprise, trop petite pour racheter, n'a qu'un profil lu : c'est le registre des contrôles qui dit qu'elle a été rachetée.
      if (u.pathname === "/company/22222222/persons-with-significant-control") return json(psc("2023-09-01"));
      if (u.pathname === "/company/06123456") return json({ ...profil("06123456", "HG1 1AA", "full"), company_name: "NORTHERN BUILD GROUP LIMITED", date_of_creation: "1990-01-01", sic_codes: ["70100"] });
      const m = u.pathname.match(/^\/company\/(\d{8})(\/.*)?$/);
      if (m && !m[2]) return types[m[1]] ? json(profil(m[1], ...types[m[1]])) : json({}, 404);
      if (m) return json({ items: [] });
      return json({}, 404);
    }));
    const { repreneurs } = await trouverRepreneurs(vendeur, undefined, undefined, undefined, undefined, 2026);
    expect(controles).toContain("22222222");
    expect(repreneurs[0].societe.siren).toBe("06123456");
    expect(repreneurs[0].raisons[0]).toBe("Has already bought a company in your trade (2023; 2 in all)");
    expect(repreneurs.some((r) => r.societe.siren === "11111111" || r.societe.siren === "22222222")).toBe(false);
  });

  it("range les groupes acheteurs : le plus actif, puis le plus récent ; jamais le vendeur ni un groupe déjà présenté", () => {
    const r = (numero: string, le: string) => ({ par: "G", numero, le });
    const series = acheteursEnSerie(new Map([
      ["A", r("G1", "2020-01-01")], ["B", r("G2", "2024-01-01")], ["C", r("G1", "2022-03-01")], ["D", r(vendeur.siren, "2023-01-01")], ["E", r("G3", "2025-01-01")],
    ]), vendeur, new Set(["G3"]));
    expect([...series]).toEqual([["G1", { filiales: ["C", "A"], derniere: "2022-03-01" }], ["G2", { filiales: ["B"], derniere: "2024-01-01" }]]);
  });

  it("recherche continue : ne propose jamais une société déjà présentée, ni son groupe", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "cle-de-test");
    const lus: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (adresse: string | URL) => {
      const u = new URL(String(adresse));
      const json = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json" } });
      if (u.pathname === "/advanced-search/companies") {
        if (u.searchParams.get("size") === "1") return json({ hits: 328 });
        return json({ hits: 2, items: [trouvee("11111111", "LS2 7EW"), trouvee("33333333", "B1 1AA")] });
      }
      if (u.pathname === "/company/33333333/persons-with-significant-control") {
        return json({ items: [{ kind: "corporate-entity-person-with-significant-control", name: "NORTHERN BUILD GROUP LIMITED", notified_on: "2021-05-04", natures_of_control: ["ownership-of-shares-75-to-100-percent"], identification: { registration_number: "06123456" } }] });
      }
      const m = u.pathname.match(/^\/company\/(\d{8})(\/.*)?$/);
      if (m && !m[2]) lus.push(m[1]);
      if (m && !m[2]) return types[m[1]] ? json(profil(m[1], ...types[m[1]])) : json({}, 404);
      if (m) return json({ items: [] });
      return json({}, 404);
    }));
    const { repreneurs } = await trouverRepreneurs(vendeur, undefined, undefined, undefined, undefined, 2026, new Set(["11111111", "06123456"]));
    expect(repreneurs.map((r) => r.societe.siren)).toEqual(["33333333"]);
    // Une société déjà présentée n'est même plus lue au registre.
    expect(lus).not.toContain("11111111");
    expect(lus).not.toContain("06123456");
  });

  it("cherche dans la ville, puis le comté, puis le pays, en ne gardant au loin que des sociétés établies", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "cle-de-test");
    const recherches: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (adresse: string | URL) => {
      const u = new URL(String(adresse));
      const json = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json" } });
      if (u.pathname === "/advanced-search/companies") {
        if (u.searchParams.get("size") === "1") return json({ hits: 328 });
        recherches.push(`${u.searchParams.get("location") ?? "pays"}|${u.searchParams.get("incorporated_to") ?? "-"}`);
        return json({ hits: 0, items: [] });
      }
      return json({}, 404);
    }));
    await trouverRepreneurs({ ...vendeur, comte: "West Yorkshire" }, undefined, undefined, undefined, undefined, 2026);
    // 24 salariés : au-delà de Leeds, seulement les sociétés de plus de quinze ans.
    expect(recherches).toEqual(["Leeds|-", "West Yorkshire|2010-12-31", "pays|2010-12-31"]);
  });

  it("lit une seconde vague de profils quand les fiches laissent moins de dix repreneurs", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "cle-de-test");
    // 45 sociétés en ville, dont la fiche révèle des dépôts en retard ; 20 plus loin, saines.
    const locales = Array.from({ length: 45 }, (_, i) => String(90000000 + i));
    const lointaines = Array.from({ length: 20 }, (_, i) => String(91000000 + i));
    const vues = new Map<string, number>();
    vi.stubGlobal("fetch", vi.fn(async (adresse: string | URL) => {
      const u = new URL(String(adresse));
      const json = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json" } });
      if (u.pathname === "/advanced-search/companies") {
        if (u.searchParams.get("size") === "1") return json({ hits: 328 });
        return u.searchParams.get("location") ? json({ hits: 45, items: locales.map((n) => trouvee(n, "LS2 7EW")) }) : json({ hits: 20, items: lointaines.map((n) => trouvee(n, "B1 1AA")) });
      }
      const m = u.pathname.match(/^\/company\/(\d{8})(\/.*)?$/);
      if (m && !m[2]) {
        const fois = (vues.get(m[1]) ?? 0) + 1;
        vues.set(m[1], fois);
        const corps = profil(m[1], m[1].startsWith("90") ? "LS2 7EW" : "B1 1AA", "medium");
        return json(m[1].startsWith("90") && fois > 1 ? { ...corps, accounts: { ...corps.accounts, overdue: true } } : corps);
      }
      if (m) return json({ items: [] });
      return json({}, 404);
    }));
    const { repreneurs } = await trouverRepreneurs(vendeur, undefined, undefined, undefined, undefined, 2026);
    expect(repreneurs).toHaveLength(10);
    expect(repreneurs.every((r) => r.profil === "national")).toBe(true);
  });

  it("le dit quand la clé du registre manque, au lieu de rendre une liste vide", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "");
    await expect(trouverRepreneurs(vendeur)).rejects.toBeDefined();
  });
});

describe("fiche du vendeur", () => {
  it("tire ses arguments du bilan déposé", () => {
    const registre = argumentsDuRegistre(vendeur, 2026);
    expect(registre).toEqual(["22 years of trading, incorporated in 2004", "Net assets up from £400k to £500k between 2024 and 2025", "£180k of cash in the bank", "Team in place: 24 employees"]);
    expect(composerArguments(registre, ["Established since 2004", "Bespoke staircases for housebuilders"], false)).toEqual([...registre.slice(0, 3), "Bespoke staircases for housebuilders"]);
    expect(composerArguments(registre, ["A", "B", "C", "D"], true)).toEqual(["A", "B", "C", registre[0]]);
  });
  it("demande qui décide quand une société contrôle celle-ci, sauf si une personne la contrôle aussi", () => {
    expect(societesQuiDirigent({ ...vendeur, detenuePar: ["SIGMA (LEEDS) HOLDINGS LIMITED"], proprietaires: 0 })).toEqual(["SIGMA (LEEDS) HOLDINGS LIMITED"]);
    expect(societesQuiDirigent({ ...vendeur, detenuePar: ["SIGMA (LEEDS) HOLDINGS LIMITED"], proprietaires: 1 })).toEqual([]);
    expect(societesQuiDirigent(vendeur)).toEqual([]);
  });
  it("écrit les noms et les villes lisiblement", () => {
    expect(direVille("STOKE-ON-TRENT")).toBe("Stoke-on-Trent");
    expect(direVille("LEEDS")).toBe("Leeds");
    expect(direVille("  ")).toBeUndefined();
    expect(nomLisible("MARTIN JOINERY (LEEDS) LIMITED")).toBe("Martin Joinery (Leeds) Limited");
    expect(nomLisible("ABC STAIRCASES UK LTD")).toBe("Abc Staircases UK Ltd");
    expect(nomLisible("Circus Studio Ltd")).toBe("Circus Studio Ltd");
  });
  it("lit le bilan d'un repreneur en montants arrondis", () => {
    expect(environ(1_507_650)).toBe("about £1.5m");
    expect(environ(339_966)).toBe("about £340k");
    expect(environ(-12_300)).toBe("about -£12k");
    const lu = direBilanUK(soc("2", { finances: [{ annee: 2024, actifNet: 1_031_357, tresorerie: 1_562_341 }, { annee: 2025, actifNet: 1_339_966, tresorerie: 1_507_650 }] }), 2026);
    expect(lu).toEqual({ annee: 2025, titre: "Has the means to buy", lignes: ["Cash in the bank: about £1.5m", "Net assets: about £1.3m", "Net assets up 30% in a year"], reserves: [] });
    expect(direBilanUK(soc("2"), 2026)).toBeNull();
    expect(direBilanUK(soc("2", { finances: [{ annee: 2020, actifNet: 1 }] }), 2026)).toBeNull();
    expect(direBilanUK(soc("2", { finances: [{ annee: 2025, actifNet: -80_000, tresorerie: 12_000 }] }), 2026)?.reserves).toEqual(["Net assets are negative: about -£80k", "Little cash: it would need to borrow to buy"]);
  });
});

import { choisirSociete } from "@/lib/identite";
import { siteConfirme } from "@/lib/enquete";
import { raisonDeLuiEcrire, raisonsUtiles } from "@/lib/approche";
import { confirmeParLeSite, lireReponse } from "@/lib/retrouver";
import { memeGroupe } from "@/lib/repreneurs";
import { pagesLegales } from "@/lib/site";
import { tropGrande } from "@/lib/taille";
import { tailleSelonComptes } from "@/lib/uk/comptes";

describe("du site à la société", () => {
  const lecture = (texte: string, plus = {}) => ({ domaine: "bighams.co.uk", titre: "Charlie Bigham's | Delicious food", texte, pagesLues: ["/"], ...plus });
  it("trouve les pages légales que l'accueil cite, avant les adresses habituelles", () => {
    const html = `<a href="/pages/our-story">Our story</a><a href="/policies/privacy-policy"><span>Privacy Policy</span></a><a href="https://www.bighams.co.uk/legal/terms">Terms</a><a href="https://twitter.com/x">Contact us on X</a><a href="/files/terms.pdf">Terms (PDF)</a><a href="/recipes">Recipes</a>`;
    const pages = pagesLegales(html, "bighams.co.uk");
    expect(pages.slice(0, 2)).toEqual(["policies/privacy-policy", "legal/terms"]);
    expect(pages).not.toContain("files/terms.pdf");
    expect(pages).not.toContain("recipes");
    expect(pages.length).toBeLessThanOrEqual(9);
  });
  it("retient la seule société active qui porte le nom légal écrit sur le site", () => {
    const hiut = soc("08012345", { nom: "HIUT DENIM LTD", ville: "Cardigan", codePostal: "SA43 1EW" });
    expect(choisirSociete([{ candidat: "Hiut Denim Ltd", lu: true, societes: [hiut] }], "we make jeans").sure?.siren).toBe("08012345");
    // Un nom tiré du nom de domaine, sans forme juridique, ne suffit pas : il est proposé, pas imposé.
    const parDomaine = choisirSociete([{ candidat: "hiut denim", societes: [hiut] }], "we make jeans");
    expect(parDomaine.sure).toBeUndefined();
    expect(parDomaine.propositions.map((p) => p.siren)).toEqual(["08012345"]);
    // Deux homonymes actifs : on ne choisit pas à la place du vendeur.
    expect(choisirSociete([{ candidat: "Hiut Denim Ltd", lu: true, societes: [hiut, soc("09999999", { nom: "HIUT DENIM LIMITED" })] }], "").sure).toBeUndefined();
  });
  it("garde le site quand il affiche le numéro d'une autre société du groupe mais porte le nom et la ville", () => {
    const sigma = soc("05098701", { nom: "SIGMA (LEEDS) LIMITED", ville: "Leeds", codePostal: "LS12 4HX" });
    expect(siteConfirme(lecture("Sigma joinery, Leeds LS12 4HX. Sigma Holdings registered no. 12345678", { sirenTrouve: "12345678" }), sigma)).toBe("probable");
    expect(siteConfirme(lecture("Sigma joinery, Leeds. Registered no. 12345678", { sirenTrouve: "12345678" }), sigma)).toBe(false);
    expect(siteConfirme(lecture("Company No. 05098701", { sirenTrouve: "05098701" }), sigma)).toBe("sur");
    expect(siteConfirme(lecture("A bakery in Bristol"), sigma)).toBe(false);
  });
  it("lit la réponse du web sans rien croire d'invalide", () => {
    expect(lireReponse('Here: {"nom": "Bighams Limited", "numero": "3125492"}')).toEqual({ nom: "Bighams Limited", numero: "03125492" });
    expect(lireReponse('{"nom": "", "numero": "not known"}')).toEqual({ nom: undefined, numero: undefined });
    expect(lireReponse("no idea")).toEqual({});
  });
  it("ne tient la société du web pour sûre que si le site la confirme", () => {
    const bighams = soc("03125492", { nom: "BIGHAMS LIMITED", codePostal: "NW10 7XR" });
    expect(confirmeParLeSite(bighams, lecture("© 2026 Bighams Limited. All rights reserved."))).toBe(true);
    expect(confirmeParLeSite(bighams, lecture("Visit us: Coriander Avenue, London NW10 7XR"))).toBe(true);
    expect(confirmeParLeSite(bighams, lecture("Delicious pies for two"))).toBe(true); // le nom du registre commence comme le nom de domaine
    expect(confirmeParLeSite(bighams, { ...lecture("Delicious pies for two"), domaine: "charliebigham.com", titre: "Charlie Bigham's" })).toBe(true);
    expect(confirmeParLeSite(soc("01111111", { nom: "ACME FOODS LIMITED", codePostal: "M1 1AA" }), lecture("Delicious pies for two"))).toBe(false);
  });
});

describe("ce que Shlomo ne traite pas", () => {
  it("ne prend pas des comptes complets pour une grande société", () => {
    expect(tailleSelonComptes("full")?.rang).toBe(3);
    // Des comptes de groupe ne font pas une grande société : un transporteur familial de 73 personnes en dépose (Bulman's, Penrith).
    expect(tailleSelonComptes("group")?.rang).toBe(3);
  });
  it("renvoie les sociétés cotées et les grands groupes vers une banque d'affaires", () => {
    expect(tropGrande({ ...vendeur, formeJuridique: "Public limited company" })).toMatch(/investment bank/);
    expect(tropGrande({ ...vendeur, typeComptes: "Group accounts" })).toBeUndefined();
    expect(tropGrande({ ...vendeur, typeComptes: "Group accounts", finances: [{ annee: 2025, effectif: 400 }] })).toMatch(/250 employees/);
    expect(tropGrande({ ...vendeur, finances: [{ annee: 2025, effectif: 900 }] })).toMatch(/250 employees/);
    expect(tropGrande(vendeur)).toBeUndefined();
  });
  it("ne propose pas au vendeur une société de son propre groupe", () => {
    const groupe = { ...vendeur, detenuePar: ["SIGMA (LEEDS) HOLDINGS LIMITED"] };
    expect(memeGroupe(groupe, soc("2", { detenuePar: ["Sigma (Leeds) Holdings Ltd"] }))).toBe(true);
    expect(memeGroupe(vendeur, soc("2", { detenuePar: ["VENDEUR JOINERY LTD"] }))).toBe(true);
    expect(memeGroupe(groupe, soc("2", { nom: "SIGMA (LEEDS) HOLDINGS LIMITED" }))).toBe(true);
    expect(memeGroupe(groupe, soc("2", { detenuePar: ["OTHER HOLDINGS LIMITED"] }))).toBe(false);
    expect(retenable(groupe, soc("2", { detenuePar: ["SIGMA (LEEDS) HOLDINGS LIMITED"] }))).toBe(false);
  });
  it("lit d'abord les noms de groupe, puis toutes les tranches d'âge, et plus seulement les plus anciennes", () => {
    const meme = { code: "43320", libelle: "", lien: "meme" as const };
    const t = (n: string, annee: number, nom = `CO ${n} LTD`, profil: "departement" | "national" = "departement") => ({ societe: soc(n, { nom, anneeCreation: annee }), profil, metier: meme });
    const lu = ordonnerALire([t("1", 1960), t("2", 1970), t("3", 2019), t("4", 2010), t("5", 1980, "SMITH GROUP LTD"), t("6", 1950, "CO 6 LTD", "national")], 2026);
    expect(lu.map((x) => x.societe.siren)).toEqual(["5", "3", "4", "1", "2", "6"]);
    // Vendeur de plus de cinquante personnes : les plus anciennes d'abord, les jeunes à la fin.
    const grand = ordonnerALire([t("1", 1960), t("2", 1970), t("3", 2019), t("4", 2010), t("5", 1980, "SMITH GROUP LTD"), t("6", 1950, "CO 6 LTD", "national")], 2026, true);
    expect(grand.map((x) => x.societe.siren)).toEqual(["5", "1", "2", "4", "3", "6"]);
  });
  it("tient pour acheteur avéré un groupe plus ancien que son rachat, pas une holding posée l'année même", () => {
    expect(acheteurAvere(soc("9", { anneeCreation: 1990 }), "2021-05-04")).toBe(true);
    expect(acheteurAvere(soc("9", { anneeCreation: 2021 }), "2021-05-04")).toBe(false);
    expect(acheteurAvere(soc("9", { nom: "ACME BIDCO LIMITED", anneeCreation: 2021 }), "2021-05-04")).toBe(true);
    const r = avecRachat(noter(vendeur, soc("9"), "region"), 2021);
    expect(r.raisons[0]).toBe("Has already bought a company in your trade (2021)");
  });
  it("ne récite pas au repreneur ses propres comptes dans un premier message", () => {
    expect(raisonsUtiles(["Trading for 99 years", "Growing: net assets up 30% since 2024", "Part of a group", "Similar in size to you, by the accounts it files", "Over £1m of cash in the bank"])).toEqual([]);
    expect(raisonsUtiles(["Over £1m of cash in the bank", "Has already bought a company in your trade (2021)"])).toEqual(["Has already bought a company in your trade (2021)"]);
    expect(raisonsUtiles(["Direct competitor: does the same work as you, according to the web", "Profit reported in 2025"])).toEqual(["Direct competitor: does the same work as you, according to the web"]);
    // Au même métier, « il fait le même travail » redirait la première phrase : on ne le dit qu'à un métier voisin. Un rachat passé se dit toujours, et d'abord.
    expect(raisonDeLuiEcrire({ raisons: ["Direct competitor: does the same work as you, according to the web"], profil: "Same trade, elsewhere in the UK" })).toBeNull();
    expect(raisonDeLuiEcrire({ raisons: ["Direct competitor: does the same work as you, according to the web"], profil: "Related trade, your region" })).toMatch(/same work/);
    expect(raisonDeLuiEcrire({ raisons: ["Direct competitor: does the same work as you, according to the web", "Has already bought a company in your trade (2022)"], profil: "Same trade, your area" })).toMatch(/already taken over/);
  });
});

import { decouperNom, domaineDe, lireCoordonnees } from "@/lib/coordonnees";

describe("coordonnées du décideur", () => {
  it("découpe le nom du registre en prénom et nom", () => {
    expect(decouperNom("John Andrew Smith")).toEqual({ prenom: "John", nom: "Smith" });
    expect(decouperNom("Dr Anne-Lise D'Ormesson")).toEqual({ prenom: "Anne-Lise", nom: "D'Ormesson" });
    expect(decouperNom("Smith")).toBeNull();
    expect(domaineDe("https://www.sigmaleeds.co.uk/about")).toBe("sigmaleeds.co.uk");
    expect(domaineDe(null)).toBeUndefined();
  });
  it("ne garde qu'une adresse vérifiée", () => {
    expect(lireCoordonnees({ status: "FINISHED", datas: [{ contact: { most_probable_email: "John.Smith@Sigma.co.uk", most_probable_email_status: "DELIVERABLE", most_probable_phone: "+44 113 245 6789" } }] })).toEqual({ fini: true, coordonnees: { courriel: "john.smith@sigma.co.uk", telephone: "+44 113 245 6789" } });
    expect(lireCoordonnees({ status: "FINISHED", datas: [{ contact: { most_probable_email: "info@sigma.co.uk", most_probable_email_status: "CATCH_ALL", emails: [{ email: "j.smith@sigma.co.uk", status: "HIGH_PROBABILITY" }] } }] }).coordonnees.courriel).toBe("j.smith@sigma.co.uk");
    expect(lireCoordonnees({ status: "FINISHED", datas: [{ contact: { most_probable_email: "x@sigma.co.uk", most_probable_email_status: "INVALID" } }] }).coordonnees.courriel).toBeUndefined();
    expect(lireCoordonnees({ status: "IN_PROGRESS" })).toEqual({ fini: false, coordonnees: { courriel: undefined, telephone: undefined } });
  });
});

describe("essais du 7 décembre 2026 sur trois secteurs", () => {
  it("ne dit pas « de votre taille » d'une société plus petite par ses comptes", () => {
    // Glentons (84 salariés) : un repreneur qui dépose des comptes de petite société était dit « Similar in size to you ».
    const petit = noter({ ...vendeur, finances: [{ annee: 2025, actifNet: 800_000, effectif: 84 }] }, soc("7", { trancheEffectif: "2", effectif: "Up to 50 employees" }), "departement", undefined, 2026);
    expect(petit.raisons.join(" ")).not.toMatch(/Similar in size/);
    expect(petit.reserves).toContain("Smaller than you, by the accounts it files");
  });
  it("écarte un repreneur dont les dépôts sont en retard au registre", () => {
    expect(retenable(vendeur, soc("10"))).toBe(true);
    expect(retenable(vendeur, soc("11", { depotsEnRetard: true }))).toBe(false);
  });
  it("ne calcule pas une croissance à partir d'une société dormante", () => {
    // Trotters : £99 d'actif net en 2024 (dormante), £290k en 2025, affiché « net assets up 292378% ».
    const reveil = noter(vendeur, soc("8", { finances: [{ annee: 2024, actifNet: 99 }, { annee: 2025, actifNet: 290_000, tresorerie: 180_000 }] }), "departement", undefined, 2026);
    expect(reveil.raisons.join(" ")).not.toMatch(/Growing/);
    const quintuple = noter(vendeur, soc("9", { finances: [{ annee: 2024, actifNet: 20_000 }, { annee: 2025, actifNet: 200_000 }] }), "departement", undefined, 2026);
    expect(quintuple.raisons.join(" ")).toMatch(/more than five times higher than in 2024/);
  });
});

import { estimerAvecBenefice, lireMontant, valeurComptable } from "@/lib/estimation";
describe("valeur quand le bénéfice n'est pas publié", () => {
  it("lit un montant tapé à la main", () => {
    expect(lireMontant("120,000")).toBe(120_000);
    expect(lireMontant("£120k")).toBe(120_000);
    expect(lireMontant("1.2m")).toBe(1_200_000);
    expect(lireMontant("12")).toBeUndefined();
    expect(lireMontant("abc")).toBeUndefined();
  });
  it("calcule la fourchette à partir du bénéfice saisi, marquée comme saisie", () => {
    const v = estimerAvecBenefice(120_000);
    expect(v).toMatchObject({ possible: true, bas: 480_000, haut: 960_000, saisi: true });
  });
  it("donne la valeur comptable seulement quand l'actif net est positif", () => {
    expect(valeurComptable([{ annee: 2026, actifNet: 852_334 }])).toEqual({ montant: 852_334, annee: 2026 });
    expect(valeurComptable([{ annee: 2025, actifNet: -1 }])).toBeUndefined();
  });
});

describe("qualité des repreneurs (9 déc. 2026)", () => {
  it("un petit vendeur cherche au loin les sociétés de plus de huit ans, et pas de comté s'il n'est pas connu ou vaut la ville", () => {
    const petit: Societe = { ...vendeur, trancheEffectif: "1", effectif: "4 employees", finances: [{ annee: 2025, actifNet: 20_000, effectif: 4 }] };
    expect(cerclesDeRecherche(petit, 2026)).toEqual([{ lieu: "Leeds", maximum: 150, profil: "departement" }, { maximum: 300, creeeAvant: 2018, profil: "national" }]);
    expect(cerclesDeRecherche({ ...petit, comte: "leeds" }, 2026)).toHaveLength(2);
    expect(cerclesDeRecherche({ ...petit, comte: "Surrey" }, 2026)[1]).toEqual({ lieu: "Surrey", maximum: 150, creeeAvant: undefined, profil: "region" });
  });

  it("un concurrent direct plus petit reste cité mais ne passe pas devant un repreneur de la bonne taille", () => {
    const grand: Societe = { ...vendeur, trancheEffectif: "3", effectif: "73 employees", finances: [{ annee: 2025, actifNet: 2_000_000, effectif: 73 }] };
    const petitConcurrent = soc("70000001", { trancheEffectif: "2", effectif: "40 employees", finances: [{ annee: 2025, actifNet: 300_000, effectif: 40 }] });
    const bonneTaille = soc("70000002", { finances: [{ annee: 2025, actifNet: 3_000_000, effectif: 200 }] });
    const liste = classer(grand, [{ profil: "departement", societes: [petitConcurrent, bonneTaille] }], 10, new Set(["70000001"]));
    expect(liste.map((r) => r.societe.siren)).toEqual(["70000002", "70000001"]);
    expect(liste[1].raisons[0]).toMatch(/^Direct competitor/);
    expect(avecConcurrent(liste[0], true, true).score - liste[0].score).toBe(4);
  });

  it("écarte un concurrent direct beaucoup plus petit, sauf s'il a déjà racheté dans le métier", () => {
    const grand: Societe = { ...vendeur, trancheEffectif: "3", effectif: "73 employees", finances: [{ annee: 2025, actifNet: 2_000_000, effectif: 73 }] };
    const minuscule = soc("70000003", { trancheEffectif: "1", effectif: "6 employees", finances: [{ annee: 2025, actifNet: 90_000, effectif: 6 }] });
    expect(bienTropPetite(grand, minuscule)).toBe(true);
    expect(classer(grand, [{ profil: "departement", societes: [minuscule] }], 10, new Set(["70000003"]))).toHaveLength(0);
    expect(classer(grand, [{ profil: "departement", societes: [minuscule] }], 10, new Set(["70000003"]), new Map([["70000003", 2022]]))).toHaveLength(1);
    // Moins d'un tiers, mais effectif du candidat inconnu : on ne conclut pas sur une médiane de catégorie.
    expect(bienTropPetite(grand, soc("70000004", { trancheEffectif: "2" }))).toBe(false);
  });

  it("lit les fiches par tranches tant qu'il manque des repreneurs, et s'arrête à dix", async () => {
    // Trente candidats que leur profil dit « medium » ; leur fiche révèle que les vingt premiers n'ont que 5 salariés.
    const candidatsSoc = Array.from({ length: 30 }, (_, i) => soc(String(80000000 + i)));
    const lots = [{ profil: "departement" as const, metier: { code: "43320", libelle: "", lien: "meme" as const }, societes: candidatsSoc }];
    const candidats = classer(vendeur, lots, 28);
    const lues: string[] = [];
    const { lues: retenues, fiches } = await approfondir(vendeur, lots, candidats, new Set(), async (n) => {
      lues.push(n);
      const i = Number(n) - 80000000;
      return soc(n, { finances: [{ annee: 2025, actifNet: 900_000, effectif: i < 20 ? 5 : 120 }] });
    });
    // 12 d'emblée, puis 8 + 8 : à 28 fiches, huit candidats seulement sont de la bonne taille, et le plafond arrête la lecture.
    expect(lues).toHaveLength(28);
    expect(retenues).toHaveLength(28);
    expect(fiches.size).toBe(28);
    // Quand les fiches confirment la taille, douze suffisent.
    const peu: string[] = [];
    await approfondir(vendeur, lots, candidats, new Set(), async (n) => (peu.push(n), soc(n, { finances: [{ annee: 2025, actifNet: 900_000, effectif: 120 }] })));
    expect(peu).toHaveLength(12);
  });
});
