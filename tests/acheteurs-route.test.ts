import { beforeEach, describe, expect, it, vi } from "vitest";

const inscrireRepreneur = vi.fn(async () => true);
const prevenirEquipe = vi.fn(async (_objet: string, _texte: string) => true);
vi.mock("@/lib/base", () => ({ inscrireRepreneur, BaseIndisponible: class extends Error {} }));
vi.mock("@/lib/courriel", () => ({ prevenirEquipe }));
vi.mock("@/lib/limite", () => ({ adresseDe: () => "1.2.3.4", tropDappels: () => false }));

const { POST } = await import("@/app/api/acheteurs/route");
const demande = (corps: unknown) => new Request("http://x/api/acheteurs", { method: "POST", body: JSON.stringify(corps) });
const bonne = { nom: "Jane Buyer", courriel: "Jane@Example.co.uk", genre: "societe", societe: "Buyer Ltd", secteurs: ["batiment"], regions: ["WM"], budget: "1m_5m", financement: ["propre"], majoritaire: true, consentement: true };

describe("inscription d'un repreneur (/buy)", () => {
  beforeEach(() => { inscrireRepreneur.mockClear(); prevenirEquipe.mockClear(); });

  it("enregistre l'inscription et prévient l'équipe", async () => {
    expect((await POST(demande(bonne))).status).toBe(200);
    expect(inscrireRepreneur).toHaveBeenCalledWith(expect.objectContaining({ courriel: "jane@example.co.uk", financement: ["propre"] }), expect.stringContaining("at least 50%"));
    expect(prevenirEquipe.mock.calls[0][0]).toContain("Buyer Ltd");
    expect(prevenirEquipe.mock.calls[0][1]).toContain("fonds propres");
  });

  it("ne touche ni la base ni la boîte de l'équipe sans contrôle ou sans consentement", async () => {
    expect((await POST(demande({ ...bonne, majoritaire: false }))).status).toBe(400);
    expect((await POST(demande({ ...bonne, consentement: false }))).status).toBe(400);
    expect(inscrireRepreneur).not.toHaveBeenCalled();
    expect(prevenirEquipe).not.toHaveBeenCalled();
  });
});
