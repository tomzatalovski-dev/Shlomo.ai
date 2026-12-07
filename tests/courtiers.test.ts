import { beforeEach, describe, expect, it, vi } from "vitest";

const noterCourtier = vi.fn(async () => true);
vi.mock("@/lib/base", () => ({ noterCourtier, BaseIndisponible: class extends Error {} }));
vi.mock("@/lib/limite", () => ({ adresseDe: () => "1.2.3.4", tropDappels: () => false }));

const { POST } = await import("@/app/api/courtiers/route");
const demande = (corps: unknown) => new Request("http://x/api/courtiers", { method: "POST", body: JSON.stringify(corps) });

describe("demande d'un courtier partenaire (/brokers)", () => {
  beforeEach(() => noterCourtier.mockClear());

  it("garde une demande complète, adresse en minuscules", async () => {
    const rep = await POST(demande({ cabinet: "Smith & Co", nom: "Jane Smith", courriel: "Jane@Smith.co.uk", zones: "North West" }));
    expect(rep.status).toBe(200);
    expect(noterCourtier).toHaveBeenCalledWith(expect.objectContaining({ cabinet: "Smith & Co", courriel: "jane@smith.co.uk", zones: "North West" }));
  });

  it("refuse sans cabinet ou avec une adresse invalide, sans toucher la base", async () => {
    expect((await POST(demande({ cabinet: "", nom: "Jane", courriel: "jane@smith.co.uk" }))).status).toBe(400);
    expect((await POST(demande({ cabinet: "Smith", nom: "Jane", courriel: "jane@smith" }))).status).toBe(400);
    expect(noterCourtier).not.toHaveBeenCalled();
  });
});
