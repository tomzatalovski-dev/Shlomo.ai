import { describe, expect, it } from "vitest";
import { lettreVendeur } from "@/lib/uk/lettre-vendeur";
import type { OfficierUK, ProfilUK } from "@/lib/uk/registre";
import { aLAgeDeTransmettre, ageDe, jugerVendeur, ordonnerVendeursUK } from "@/lib/uk/vendeurs";

const AUJOURDHUI = new Date("2026-12-03T12:00:00Z");
const profil = (plus: Partial<ProfilUK> = {}): ProfilUK => ({
  company_name: "ACME TOOLING LIMITED", company_number: "01234567", company_status: "active", type: "ltd", date_of_creation: "1988-04-01",
  sic_codes: ["25620"], registered_office_address: { address_line_1: "1 Mill Lane", locality: "Leeds", postal_code: "LS11 9LS" },
  accounts: { last_accounts: { type: "total-exemption-full" } }, ...plus,
});
const dir = (name: string, year: number, plus: Partial<OfficierUK> = {}): OfficierUK => ({ name, officer_role: "director", date_of_birth: { year, month: 3 }, ...plus });
const comptes = [{ annee: 2024, actifNet: 400_000 }, { annee: 2025, actifNet: 520_000, effectif: 14 }];

describe("vendeurs probables au Royaume-Uni", () => {
  it("calcule l'âge au mois près", () => {
    expect(ageDe({ year: 1960, month: 11 }, AUJOURDHUI)).toBe(66);
    expect(ageDe({ year: 1967, month: 12 }, AUJOURDHUI)).toBe(59);
    expect(ageDe(undefined, AUJOURDHUI)).toBeUndefined();
  });

  it("retient une société saine dont tous les administrateurs ont 60 ans ou plus", () => {
    const j = jugerVendeur(profil(), [dir("SMITH, John", 1957), dir("SMITH, Mary", 1960), dir("OLD, Gone", 1940, { resigned_on: "2010-01-01" })], [], comptes, AUJOURDHUI);
    expect("vendeur" in j && j.vendeur.priorite).toBe("forte");
    expect("vendeur" in j && j.vendeur.indices).toEqual(["Directors aged 69, 66", "No younger director on the register", "Trading for 38 years", "Net assets £520k, growing", "14 employees"]);
  });

  it("baisse la priorité quand un plus jeune est en place", () => {
    const j = jugerVendeur(profil(), [dir("SMITH, John", 1957), dir("SMITH, Junior", 1990)], [], comptes, AUJOURDHUI);
    expect("vendeur" in j && j.vendeur.priorite).toBe("moyenne");
  });

  it("écarte ce qui ne se prête pas à l'approche", () => {
    const raison = (...a: Parameters<typeof jugerVendeur>) => { const j = jugerVendeur(...a); return "ecartee" in j ? j.ecartee : null; };
    const vieux = [dir("SMITH, John", 1957)];
    expect(raison(profil(), [dir("YOUNG, Ann", 1980)], [], comptes, AUJOURDHUI)).toMatch(/60 ans/);
    expect(raison(profil({ accounts: { last_accounts: { type: "dormant" } } }), vieux, [], comptes, AUJOURDHUI)).toMatch(/dormant/);
    expect(raison(profil({ accounts: { last_accounts: { type: "group" } } }), vieux, [], comptes, AUJOURDHUI)).toMatch(/group/);
    expect(raison(profil({ accounts: { overdue: true } }), vieux, [], comptes, AUJOURDHUI)).toMatch(/retard/);
    expect(raison(profil({ has_insolvency_history: true }), vieux, [], comptes, AUJOURDHUI)).toMatch(/insolvabilité/);
    expect(raison(profil(), vieux, [{ kind: "corporate-entity-person-with-significant-control", name: "HOLDCO LTD" }], comptes, AUJOURDHUI)).toMatch(/autre société/);
    expect(raison(profil(), [...vieux, { name: "CORP DIRECTORS LTD", officer_role: "corporate-director" }], [], comptes, AUJOURDHUI)).toMatch(/administrée/);
    expect(raison(profil(), vieux, [], [{ annee: 2025, actifNet: -5_000 }], AUJOURDHUI)).toMatch(/actif net/);
    expect(raison(profil(), vieux, [], [{ annee: 2025, actifNet: 50_000, effectif: 1 }], AUJOURDHUI)).toMatch(/salariés/);
  });

  it("trie au premier passage sur la seule liste des administrateurs", () => {
    expect(aLAgeDeTransmettre([dir("A, B", 1955), dir("C, D", 1985)], AUJOURDHUI)).toBe(true);
    expect(aLAgeDeTransmettre([dir("A, B", 1975)], AUJOURDHUI)).toBe(false);
    expect(aLAgeDeTransmettre([dir("A, B", 1955), { name: "X LTD", officer_role: "corporate-director" }], AUJOURDHUI)).toBe(false);
  });

  it("classe priorité forte d'abord, puis la plus grande équipe", () => {
    const v = (num: string, annee: number, effectif: number, jeune = false) => {
      const j = jugerVendeur(profil({ company_number: num }), [dir("A, B", annee), ...(jeune ? [dir("C, D", 1990)] : [])], [], [{ annee: 2025, actifNet: 1, effectif }], AUJOURDHUI);
      if (!("vendeur" in j)) throw new Error(j.ecartee);
      return j.vendeur;
    };
    expect(ordonnerVendeursUK([v("1", 1950, 30, true), v("2", 1960, 5), v("3", 1962, 20)]).map((x) => x.societe.siren)).toEqual(["3", "2", "1"]);
  });

  it("écrit une lettre qui montre le travail fait, sans parler d'âge ni presser", () => {
    const j = jugerVendeur(profil(), [dir("SMITH, John", 1957)], [], comptes, AUJOURDHUI);
    if (!("vendeur" in j)) throw new Error();
    const t = lettreVendeur({ societe: j.vendeur.societe, destinataire: "John Smith", repreneurs: 9, lien: "shlomo-ai.vercel.app/explore?q=01234567" }, 2026);
    expect(t).toMatch(/^Dear John Smith,/);
    expect(t).toMatch(/found 9 UK companies/);
    expect(t).toMatch(/38 years of trading/);
    expect(t).toMatch(/explore\?q=01234567/);
    expect(t).not.toMatch(/\bage\b|retire|retirement|hurry|limited time|only \d+ places/i);
  });
});

describe("propriétaires d'un vendeur probable", () => {
  it("ne prend pas une erreur du registre pour « aucun propriétaire »", async () => {
    const { lireControle } = await import("@/lib/uk/vendeurs");
    const avant = { cle: process.env.COMPANIES_HOUSE_API_KEY, fetch: globalThis.fetch };
    process.env.COMPANIES_HOUSE_API_KEY = "essai";
    let appels = 0;
    globalThis.fetch = (async () => { appels++; return new Response("trop", { status: 429 }); }) as typeof fetch;
    try {
      expect(await lireControle("01234567", 0)).toBe("illisible");
      // Une lecture, puis deux relectures après les pauses du registre saturé.
      expect(appels).toBe(3);
      globalThis.fetch = (async () => new Response("", { status: 404 })) as typeof fetch;
      expect(await lireControle("01234567", 0)).toEqual([]);
      const filiale = [{ kind: "corporate-entity-person-with-significant-control", name: "A And G Structures Limited", natures_of_control: ["ownership-of-shares-75-to-100-percent"] }];
      globalThis.fetch = (async () => Response.json({ items: filiale })) as typeof fetch;
      expect(await lireControle("00450550", 0)).toEqual(filiale);
    } finally {
      process.env.COMPANIES_HOUSE_API_KEY = avant.cle;
      globalThis.fetch = avant.fetch;
    }
  });
});
