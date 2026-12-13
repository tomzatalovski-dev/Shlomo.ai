import { afterEach, describe, expect, it } from "vitest";
import { recuChezNous } from "@/lib/reponses";

const maintenant = Date.parse("2026-12-13T10:00:00Z");
const courriel = (a: string[], recuLe: string | null) => ({ id: "x", de: "a@b.co", a, sujet: "", texte: "", recuLe });

describe("appel non signé : courriel cru seulement s'il est bien chez nous", () => {
  afterEach(() => { delete process.env.RECEPTION_DOMAINE; });
  it("accepte un courriel récent reçu sur notre domaine", () => {
    process.env.RECEPTION_DOMAINE = "shlomo.uk";
    expect(recuChezNous(courriel(["Tom <tom@shlomo.uk>"], "2026-12-13T09:46:58Z"), maintenant)).toBe(true);
    expect(recuChezNous(courriel(["r-3f9a1c0b77de@shlomo.uk"], "2026-12-11T10:00:00Z"), maintenant)).toBe(true);
  });
  it("refuse le reste", () => {
    process.env.RECEPTION_DOMAINE = "shlomo.uk";
    expect(recuChezNous(null, maintenant)).toBe(false);
    expect(recuChezNous(courriel(["x@autre.uk"], "2026-12-13T09:46:58Z"), maintenant)).toBe(false);
    expect(recuChezNous(courriel(["x@pirate-shlomo.uk.example"], "2026-12-13T09:46:58Z"), maintenant)).toBe(false);
    expect(recuChezNous(courriel(["tom@shlomo.uk"], "2026-12-01T09:00:00Z"), maintenant)).toBe(false);
    expect(recuChezNous(courriel(["tom@shlomo.uk"], null), maintenant)).toBe(false);
    delete process.env.RECEPTION_DOMAINE;
    expect(recuChezNous(courriel(["tom@shlomo.uk"], "2026-12-13T09:46:58Z"), maintenant)).toBe(false);
  });
});
