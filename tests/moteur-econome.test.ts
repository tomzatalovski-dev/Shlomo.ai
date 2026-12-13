import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Moteur économe (9 déc. 2026) : une veille gardée est relue au lieu d'être refaite,
 * le podium garde deux recherches, et le modèle fin écrit à l'effort « medium ».
 */
const base = vi.hoisted(() => ({ memo: new Map<string, unknown>(), lus: 0, gardes: 0 }));
vi.mock("@/lib/base", () => ({
  lireMemoWeb: async (genre: string, cle: string) => {
    base.lus++;
    return (base.memo.get(`${genre}:${cle}`) as never) ?? null;
  },
  garderMemoWeb: async (genre: string, cle: string, valeur: unknown) => {
    base.gardes++;
    base.memo.set(`${genre}:${cle}`, valeur);
  },
}));

const corps: Record<string, unknown>[] = [];
function reponseRecherche() {
  return new Response(
    JSON.stringify({
      stop_reason: "end_turn",
      usage: { input_tokens: 10, output_tokens: 10 },
      content: [
        { type: "server_tool_use", name: "web_search", input: { query: "Acme Haulage Leeds" } },
        { type: "web_search_tool_result", content: [{ type: "web_search_result", title: "Acme buys Beta", url: "https://acme.co.uk/news/beta" }] },
        { type: "text", text: JSON.stringify({ site: "acme.co.uk", signaux: [{ fait: "Acme bought Beta Transport in 2025", source: "https://acme.co.uk/news/beta", genre: "rachat" }] }) },
      ],
    }),
    { status: 200 },
  );
}

beforeEach(() => {
  base.memo.clear();
  base.lus = 0;
  base.gardes = 0;
  corps.length = 0;
  process.env.ANTHROPIC_API_KEY = "test";
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    corps.push(JSON.parse(String(init.body)));
    return reponseRecherche();
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.ANTHROPIC_API_KEY;
});

describe("veille gardée", () => {
  it("relit une veille déjà faite au lieu de relancer la recherche", async () => {
    const { veiller } = await import("@/lib/veille");
    const premiere = await veiller({ nom: "Acme", siren: "01234567", ville: "Leeds" });
    expect(corps).toHaveLength(1);
    expect(premiere?.signaux).toHaveLength(1);
    const seconde = await veiller({ nom: "Acme", siren: "01234567", ville: "Leeds" });
    expect(corps).toHaveLength(1);
    expect(seconde).toEqual(premiere);
  });

  it("refait la veille du podium si elle n'avait eu droit qu'à une recherche", async () => {
    const { veiller } = await import("@/lib/veille");
    await veiller({ nom: "Acme", siren: "01234567" }, 1);
    expect((corps[0].tools as { max_uses: number }[])[0].max_uses).toBe(1);
    await veiller({ nom: "Acme", siren: "01234567" }, 2);
    expect(corps).toHaveLength(2);
    // L'atelier se contente d'une veille à une recherche.
    await veiller({ nom: "Acme", siren: "01234567" }, 2, 1);
    expect(corps).toHaveLength(2);
  });

  it("demande une réflexion courte pour la recherche de faits", async () => {
    const { veiller } = await import("@/lib/veille");
    await veiller({ nom: "Acme", siren: "07654321" });
    expect(corps[0].output_config).toEqual({ effort: "low" });
  });

  it("ne garde pas une recherche qui n'a lu aucune page", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      corps.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "{}" }] }), { status: 200 });
    }));
    const { veiller } = await import("@/lib/veille");
    await veiller({ nom: "Acme", siren: "01111111" });
    expect(base.gardes).toBe(0);
  });
});

describe("effort du modèle fin", () => {
  it("écrit les messages à l'effort medium, avec la consigne en cache", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      corps.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "Bonjour" }] }), { status: 200 });
    }));
    const { ecrire } = await import("@/lib/ia");
    await ecrire("consigne", "contenu", 500, true);
    expect(corps[0].output_config).toEqual({ effort: "medium" });
    await ecrire("consigne", "contenu", 120);
    expect(corps[1].output_config).toBeUndefined();
  });
});
