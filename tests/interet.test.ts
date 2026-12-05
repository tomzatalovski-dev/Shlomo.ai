import { describe, expect, it } from "vitest";
import { interetAcceptable, type ContexteRepreneur } from "@/lib/interet";

const r: ContexteRepreneur = { nom: "MIKROS IMAGE (MIKROS)", ville: "LEVALLOIS-PERRET", lien: "Même activité, votre région", effectif: "500 à 999 salariés", raisons: ["Rentable : 8,3 % de marge nette en 2024"], annonces: [] };
const elements = JSON.stringify(r);

describe("intérêt du repreneur", () => {
  it("accepte une phrase propre aux deux sociétés", () => {
    expect(interetAcceptable("Elle ajouterait à son offre vos outils maison d'animation et vos références dans le luxe.", r, elements)).toBe(true);
  });

  it("refuse une phrase qui nomme ou situe le repreneur", () => {
    expect(interetAcceptable("Mikros élargirait son offre d'animation avec vos outils maison.", r, elements)).toBe(false);
    expect(interetAcceptable("Basée à Levallois-Perret, elle gagnerait vos références dans le luxe.", r, elements)).toBe(false);
  });

  it("refuse un chiffre absent des éléments fournis, accepte un chiffre présent", () => {
    expect(interetAcceptable("Elle gagnerait 30 % de capacité de production avec votre équipe.", r, elements)).toBe(false);
    expect(interetAcceptable("Avec 8,3 % de marge, elle a de quoi financer la reprise de votre équipe.", r, elements)).toBe(true);
  });

  it("refuse un nom propre qui vient du repreneur, accepte celui qui vient du vendeur", () => {
    const vendeur = "Studio VFX et animation, références Hermès et Cartier";
    expect(interetAcceptable("Votre savoir-faire en VFX renforcerait ses cinématiques de jeux narratifs comme Detroit.", r, elements, vendeur)).toBe(false);
    expect(interetAcceptable("Votre savoir-faire en VFX renforcerait ses cinématiques de jeux narratifs.", r, elements, vendeur)).toBe(true);
    expect(interetAcceptable("Elle ajouterait à son offre vos références dans le luxe, comme Hermès.", r, elements, vendeur)).toBe(true);
  });

  it("refuse le vide, RIEN et les débordements", () => {
    expect(interetAcceptable("RIEN", r, elements)).toBe(false);
    expect(interetAcceptable("Rien de précis ne ressort des éléments fournis ici.", r, elements)).toBe(false);
    expect(interetAcceptable("x".repeat(300), r, elements)).toBe(false);
    expect(interetAcceptable("Première phrase correcte ici.\nDeuxième ligne en trop.", r, elements)).toBe(false);
  });
});

import { afterEach, vi } from "vitest";
import { interetPour, interetsPour, tropProche } from "@/lib/interet";

describe("phrase de gain pour chaque repreneur", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  const vendeur = { metiers: ["Sea salt production"], site: "We hand-harvest sea salt in Cornwall and sell flakes, seasoning blends and gift sets to food service, retail and food manufacturing customers." };
  const repreneur: ContexteRepreneur = { nom: "SALTWORKS NORTH LIMITED", ville: "Whitby", activite: "Sea salt production", lien: "Same trade, elsewhere in the UK", raisons: [], annonces: [] };
  const repondre = (textes: string[]) => {
    const appels: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      appels.push(JSON.parse(String(init.body)).system);
      const texte = textes[appels.length - 1] ?? "NOTHING";
      return new Response(JSON.stringify({ content: [{ type: "text", text: texte }], stop_reason: "end_turn", usage: {} }), { status: 200, headers: { "content-type": "application/json" } });
    }));
    return appels;
  };

  it("fait une seconde tentative, plus sobre, quand la première ne donne rien", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    const appels = repondre(["NOTHING", "It would gain your seasoning blends and gift sets, adding ready-made lines for food service customers."]);
    expect(await interetPour(vendeur, repreneur)).toBe("It would gain your seasoning blends and gift sets, adding ready-made lines for food service customers.");
    expect(appels).toHaveLength(2);
    expect(appels[1]).toMatch(/what the public register shows/);
  });
  it("ne fait qu'un appel quand la première phrase est bonne", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    const appels = repondre(["It would gain your food manufacturing customers and seasoning blends, widening what it sells to kitchens."]);
    expect(await interetPour(vendeur, repreneur)).toMatch(/^It would gain your food manufacturing customers/);
    expect(appels).toHaveLength(1);
  });
  it("refuse aussi en seconde tentative une phrase qui trahirait le repreneur", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    repondre(["NOTHING", "It would give Saltworks your seasoning blends and gift sets for its Whitby shop."]);
    expect(await interetPour(vendeur, repreneur)).toBeNull();
  });
  it("n'écrit rien sans présentation du vendeur", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    const appels = repondre([]);
    expect(await interetPour({ metiers: ["Sea salt production"] }, repreneur)).toBeNull();
    expect(appels).toHaveLength(0);
  });
  it("écarte une phrase qui redit celle d'un autre repreneur, et demande une autre", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    const deja = "It would gain your seasoning blends and gift sets, adding ready-made lines for food service customers.";
    const corps: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      corps.push(JSON.parse(String(init.body)).messages[0].content);
      const texte = corps.length === 1 ? "It would gain your seasoning blends and gift sets, adding ready lines for food service customers." : "It would gain your food manufacturing accounts, a steady trade customer base beside its retail sales.";
      return new Response(JSON.stringify({ content: [{ type: "text", text: texte }], stop_reason: "end_turn", usage: {} }), { status: 200, headers: { "content-type": "application/json" } });
    }));
    expect(await interetPour(vendeur, repreneur, [deja])).toMatch(/food manufacturing accounts/);
    expect(corps[1]).toContain("already_written");
    expect(corps[1]).toContain("seasoning blends");
  });
  it("ne rend rien plutôt que la même phrase pour tous", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    const deja = "It would gain your seasoning blends and gift sets, adding ready-made lines for food service customers.";
    repondre([deja, deja]);
    expect(await interetPour(vendeur, repreneur, [deja])).toBeNull();
  });
  it("refuse un chiffre dans la seconde tentative", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    repondre(["NOTHING", "It would gain your seasoning blends, adding 3 ready-made lines for food service customers."]);
    expect(await interetPour(vendeur, repreneur)).toBeNull();
  });
});

describe("phrases de toute la liste", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("réécrit, en sachant ce qui a été dit, la phrase qui redit celle d'un repreneur mieux classé", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    const vendeur = { metiers: ["Sea salt production"], site: "We hand-harvest sea salt in Cornwall and sell flakes, seasoning blends and gift sets to food service, retail and food manufacturing customers." };
    const r = (nom: string): ContexteRepreneur => ({ nom, activite: "Sea salt production", lien: "Same trade, elsewhere in the UK", raisons: ["About 4 times your headcount"], annonces: [] });
    const meme = "It would gain your seasoning blends and gift sets, adding ready-made lines for food service customers.";
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      const corps = JSON.parse(String(init.body));
      const sobre = /what the public register shows/.test(corps.system);
      const texte = sobre ? "It would gain your food manufacturing customers, a steady trade outlet for a much larger producer." : meme;
      return new Response(JSON.stringify({ content: [{ type: "text", text: texte }], stop_reason: "end_turn", usage: {} }), { status: 200, headers: { "content-type": "application/json" } });
    }));
    const phrases = await interetsPour(vendeur, [r("ALPHA SALT LIMITED"), r("BRAVO SALT LIMITED")]);
    expect(phrases[0]).toBe(meme);
    expect(phrases[1]).toMatch(/food manufacturing customers/);
  });
});

describe("deux phrases qui disent la même chose", () => {
  it("repère la redite, laisse passer une phrase sur un autre élément", () => {
    const a = "It would gain your hand-harvested sea salt flakes, adding a premium line for its retail customers.";
    expect(tropProche("It would add your sea salt flakes, hand-harvested, as a premium line for retail customers.", [a])).toBe(true);
    expect(tropProche("It would gain your food manufacturing accounts, a steady trade customer base beside its own.", [a])).toBe(false);
    expect(tropProche("Anything at all.", [])).toBe(false);
  });
  it("sur Edenmoor (5 déc. 2026), garde les phrases qui disent autre chose et repère les redites", () => {
    const site = "Pipers Farm is now Edenmoor | Online Butchers The same exceptional meat and service you knew as Pipers Farm, now Edenmoor. Shop grass-fed beef, free-range chicken and meat boxes, delivered nationwide. Christmas turkey gifting range.";
    const vues: [string, boolean][] = [
      ["It would gain your meat boxes and Christmas gifting range, adding to its gift cards and butchery classes.", false],
      ["It gains your nationwide meat-box customers and a grass-fed beef line that complements its cooked meat and poultry range.", false],
      ["It would add your grass-fed beef, free-range poultry and Christmas turkey lines to its own online butchery range.", false],
      ["It would gain a nationwide home-delivery customer base for its beef, through your grass-fed beef range and meat boxes sold online.", true],
      ["It would gain your nationwide home-delivery customers buying grass-fed beef, free-range chicken and meat boxes, alongside its food-service wholesale trade.", true],
      ["It would add your nationwide online sales of grass-fed beef, free-range chicken and meat boxes to its meat manufacturing and sausage making.", true],
    ];
    const dites: string[] = [];
    for (const [phrase, redite] of vues) {
      expect(tropProche(phrase, dites, site)).toBe(redite);
      if (!redite) dites.push(phrase);
    }
  });
});
