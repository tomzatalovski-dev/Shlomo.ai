import { afterEach, describe, expect, it, vi } from "vitest";
import { cleDeMesure } from "@/lib/base";
import { fluxEvenements } from "@/lib/flux";
import { ouvrirListe, scellerListe } from "@/lib/liste-vue";
import { ouvrirSceau } from "@/lib/etrangers";
import { origineDesEntetes } from "@/lib/origine";
import { plafondDe } from "@/lib/plafonds";
import { aPreparer } from "@/lib/preparation";
import { diagnostiquer } from "@/lib/sante";
import { suivreFlux } from "@/lib/suivre-flux";
import { lire } from "@/lib/uk/registre";
import { ecrire } from "@/lib/ia";
import type { DossierOrchestre, RepreneurOrchestre } from "@/lib/base";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });
const json = (corps: unknown, status = 200, headers?: Record<string, string>) => new Response(JSON.stringify(corps), { status, headers });

describe("mesure de l'entonnoir", () => {
  // La règle de la fonction enregistrer_mesure, en base.
  const acceptee = /^[0-9a-f-]{9,36}$/;
  it("un numéro britannique est accepté par la base, toujours sous la même clé, et distinct des autres", () => {
    for (const n of ["05098701", "SC123456", "NI012345"]) expect(cleDeMesure(n)).toMatch(acceptee);
    expect(cleDeMesure("05098701")).toBe(cleDeMesure("05098701"));
    expect(cleDeMesure("05098701")).not.toBe(cleDeMesure("05098702"));
  });
  it("un jeton de dossier garde sa clé d'avant", () => {
    expect(cleDeMesure("3f9a1c0b-77de-4b1a-9c1d-0a1b2c3d4e5f")).toBe("3f9a1c0b-77de-4b1a-9c1d-0a1b2c3d4e5f");
  });
});

describe("flux vers le navigateur", () => {
  it("le travail va au bout quand le visiteur ferme la page", async () => {
    let fini = false;
    let continuer = () => {};
    const pause = new Promise<void>((r) => { continuer = r; });
    let marque = () => {};
    const termine = new Promise<void>((r) => { marque = r; });
    const rep = fluxEvenements<{ n: number }>(async ({ dire, parti }) => {
      dire({ n: 1 });
      await pause;
      expect(parti()).toBe(true);
      dire({ n: 2 });
      fini = true;
      marque();
    });
    const lecteur = rep.body!.getReader();
    expect(new TextDecoder().decode((await lecteur.read()).value)).toBe('data: {"n":1}\n\n');
    await lecteur.cancel();
    continuer();
    await termine;
    expect(fini).toBe(true);
  });
  it("se ferme proprement à la fin", async () => {
    expect(await fluxEvenements<{ n: number }>(async ({ dire }) => dire({ n: 1 })).text()).toBe('data: {"n":1}\n\n');
  });
});

describe("la liste vue est la liste signée", () => {
  const vue = { repreneurs: [{ rang: 1, nom: "NORTHERN BAKERIES LTD", siren: "01234567", profil: "Same trade", score: 80, raisons: ["r"] }], examinees: 40 };
  const jour = 86_400_000;
  it("revient intacte au bon vendeur, sans se laisser lire", () => {
    const s = scellerListe("05098701", vue, "secret", 0)!;
    expect(Buffer.from(s, "base64url").toString("latin1")).not.toContain("NORTHERN");
    expect(ouvrirListe("05098701", s, "secret", jour)).toEqual(vue);
  });
  it("est refusée pour une autre société, une autre clé, passé deux jours, ou à la place d'un autre sceau", () => {
    const s = scellerListe("05098701", vue, "secret", 0)!;
    expect(ouvrirListe("05098702", s, "secret", 0)).toBeNull();
    expect(ouvrirListe("05098701", s, "autre", 0)).toBeNull();
    expect(ouvrirListe("05098701", s, "secret", 3 * jour)).toBeNull();
    expect(ouvrirListe("05098701", undefined, "secret", 0)).toBeNull();
    expect(ouvrirSceau("05098701", s, "secret", 0)).toEqual([]);
  });
  it("ne scelle ni une liste vide ni sans clé", () => {
    expect(scellerListe("05098701", { repreneurs: [], examinees: 0 }, "secret")).toBeUndefined();
    expect(scellerListe("05098701", vue, "")).toBeUndefined();
  });
});

describe("reprises", () => {
  const sansAttendre = async () => undefined;
  it("le registre est relu une fois après une coupure ou une réponse 5xx", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "x");
    const f = vi.fn().mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValueOnce(json({ a: 1 })).mockResolvedValueOnce(json({}, 502)).mockResolvedValueOnce(json({ a: 2 }));
    vi.stubGlobal("fetch", f);
    expect(await lire("/a", 100, sansAttendre)).toEqual({ a: 1 });
    expect(await lire("/b", 100, sansAttendre)).toEqual({ a: 2 });
    expect(f).toHaveBeenCalledTimes(4);
  });
  it("en ligne, la même fiche n'est demandée qu'une fois, même lue deux fois en même temps, et chacun a sa copie", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "x");
    vi.stubEnv("NODE_ENV", "production");
    const f = vi.fn(async () => json({ nom: "X" }));
    vi.stubGlobal("fetch", f);
    const [a, b] = await Promise.all([lire<{ nom: string }>("/memoire"), lire<{ nom: string }>("/memoire")]);
    a!.nom = "changé";
    expect(b!.nom).toBe("X");
    expect((await lire<{ nom: string }>("/memoire"))!.nom).toBe("X");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("un échec du registre n'est pas retenu", async () => {
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", "x");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(json({}, 400)).mockResolvedValueOnce(json({ a: 1 })));
    await expect(lire("/echec", 100, sansAttendre)).rejects.toThrow("400");
    expect(await lire("/echec", 100, sansAttendre)).toEqual({ a: 1 });
  });
  it("l'IA encombrée est redemandée ; une clé refusée ne l'est pas", async () => {
    vi.useFakeTimers();
    vi.stubEnv("ANTHROPIC_API_KEY", "x");
    const f = vi.fn().mockResolvedValueOnce(json({}, 529)).mockResolvedValueOnce(json({ content: [{ type: "text", text: "yes" }], stop_reason: "end_turn" }));
    vi.stubGlobal("fetch", f);
    const p = ecrire("c", "t");
    await vi.runAllTimersAsync();
    expect(await p).toBe("yes");
    const refus = vi.fn(async () => json({ error: {} }, 401));
    vi.stubGlobal("fetch", refus);
    await expect(ecrire("c", "t")).rejects.toThrow("401");
    expect(refus).toHaveBeenCalledTimes(1);
  });
});

describe("connexion perdue dans le navigateur", () => {
  type Faux = { onmessage?: (m: { data: string }) => void; onerror?: () => void; close: () => void };
  const monter = () => {
    const ouverts: Faux[] = [];
    class Source { onmessage?: Faux["onmessage"]; onerror?: Faux["onerror"]; constructor() { ouverts.push(this as unknown as Faux); } close() {} }
    const recus: string[] = [];
    const coupure = vi.fn();
    suivreFlux<{ type: string }>("/x", (e) => e.type === "fin", (e) => recus.push(e.type), coupure, Source as unknown as typeof EventSource);
    return { ouverts, recus, coupure };
  };
  it("réessaie sans rien dire si rien n'est encore arrivé, puis le dit", () => {
    vi.useFakeTimers();
    const { ouverts, coupure } = monter();
    for (let i = 0; i < 2; i++) { ouverts.at(-1)!.onerror!(); vi.runAllTimers(); }
    expect(ouverts).toHaveLength(3);
    expect(coupure).not.toHaveBeenCalled();
    ouverts.at(-1)!.onerror!();
    expect(coupure).toHaveBeenCalledTimes(1);
  });
  it("ne rejoue pas un travail déjà raconté, et ne se plaint pas après la fin", () => {
    const a = monter();
    a.ouverts[0].onmessage!({ data: '{"type":"encours"}' });
    a.ouverts[0].onerror!();
    expect(a.ouverts).toHaveLength(1);
    expect(a.coupure).toHaveBeenCalledTimes(1);
    const b = monter();
    b.ouverts[0].onmessage!({ data: '{"type":"fin"}' });
    b.ouverts[0].onerror!();
    expect(b.coupure).not.toHaveBeenCalled();
  });
});

describe("tours du matin", () => {
  const p = (x: Partial<RepreneurOrchestre>) => ({ siren: "01234567", nom: "X", statut: "identifie", canal: null, pret: false, relances: 0, a_courriel: false, code_court: "", accord: false, a_relire: 0, ...x }) as RepreneurOrchestre;
  const d = (id: string, x: Partial<DossierOrchestre>) => ({ id, nom: id, essai: false, qualite: "validee", signe_le: "2026-12-20T00:00:00Z", presentations: [p({})], ...x }) as DossierOrchestre;
  it("reprend les approches restées en route, jamais un essai, un refus, une vente ou un mandat fini", () => {
    const liste = aPreparer([
      d("un", {}), d("deux", { presentations: [p({}), p({})] }), d("essai", { essai: true }), d("refuse", { qualite: "refusee" }),
      d("vendu", { presentations: [p({}), p({ statut: "conclu" })] }), d("fini", { signe_le: "2025-01-01T00:00:00Z" }), d("pret", { presentations: [p({ canal: "a_envoyer", pret: true })] }),
    ], new Date("2026-12-29T00:00:00Z"));
    expect(liste.map((x) => x.id)).toEqual(["deux", "un"]);
  });
  it("ne dit rien quand tout répond, et dit quoi faire pour une clé expirée", () => {
    const sain = { base: true, registre: true, courriel: true, ia: 200, iaFine: 200 };
    expect(diagnostiquer(sain)).toEqual([]);
    const expiree = diagnostiquer({ ...sain, ia: 401, iaFine: 401 });
    expect(expiree).toHaveLength(1);
    expect(expiree[0]).toContain("expiré");
  });
});

describe("réglages", () => {
  it("le plafond du jour se règle sans toucher au code, une valeur illisible est ignorée", () => {
    expect(plafondDe("analyse", {}).jour).toBe(400);
    expect(plafondDe("analyse", { PLAFOND_JOUR_ANALYSE: "800" }).jour).toBe(800);
    expect(plafondDe("analyse", { PLAFOND_JOUR_ANALYSE: "beaucoup" }).jour).toBe(400);
  });
  it("une page ne recopie jamais un hôte inconnu dans un lien secret", () => {
    const h = (host: string) => ({ get: (n: string) => (n === "host" ? host : null) });
    expect(origineDesEntetes(h("pirate.example"))).toBe("https://shlomo.uk");
    expect(origineDesEntetes(h("shlomo.uk"))).toBe("https://shlomo.uk");
  });
});
