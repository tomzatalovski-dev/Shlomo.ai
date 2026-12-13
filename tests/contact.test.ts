import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, signatureCourriel } from "../lib/contact";
import { prevenirEquipe } from "../lib/courriel";

describe("contact et signature", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("signe « Tom Zatalovski, CEO, Shlomo AI » avec shlomo.uk, jamais shlomo.ai", () => {
    expect(contact()).toMatchObject({ nom: "Tom Zatalovski", courriel: "tom@shlomo.uk" });
    expect(contact().role).toMatch(/^CEO/);
    expect(signatureCourriel()).toBe("Tom Zatalovski\nCEO, Shlomo AI\nshlomo.uk");
    expect(signatureCourriel()).not.toMatch(/shlomo\.ai/i);
  });

  it("prévient l'équipe seulement, et rien sans adresse d'équipe", async () => {
    const appels: { to: string[]; text: string }[] = [];
    vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => { appels.push(JSON.parse(o.body)); return new Response("{}"); });
    vi.stubEnv("RESEND_API_KEY", "x");
    vi.stubEnv("COURRIEL_EXPEDITEUR", "Tom Zatalovski <tom@shlomo.uk>");
    vi.stubEnv("COURRIEL_EQUIPE", "");
    expect(await prevenirEquipe("s", "t")).toBe(false);
    vi.stubEnv("COURRIEL_EQUIPE", "equipe@example.com");
    expect(await prevenirEquipe("Nouveau courtier", "texte")).toBe(true);
    expect(appels).toHaveLength(1);
    expect(appels[0].to).toEqual(["equipe@example.com"]);
    expect(appels[0].text).toContain("CEO, Shlomo AI");
  });
});
