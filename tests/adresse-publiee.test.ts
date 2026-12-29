import { afterEach, describe, expect, it, vi } from "vitest";
import { adresseGenerale, siteDeLaSociete } from "@/lib/adresse-publiee";

describe("adresse générale publiée par la société", () => {
  it("prend la boîte générale au domaine de la société, jamais une adresse nominative ni le service client", () => {
    const html = '<a href="mailto:Info@Sigma.co.uk">x</a> john.smith@sigma.co.uk support@sigma.co.uk hello@agence-web.com';
    expect(adresseGenerale(html, "sigma.co.uk")).toBe("info@sigma.co.uk");
    expect(adresseGenerale("john.smith@sigma.co.uk careers@sigma.co.uk", "sigma.co.uk")).toBeUndefined();
    expect(adresseGenerale("info@sigma.co.uk.evil.com", "sigma.co.uk")).toBeUndefined();
    expect(adresseGenerale("enquiries&#64;sigma.co.uk", "sigma.co.uk")).toBe("enquiries@sigma.co.uk");
  });
  it("refuse un site qui n'est pas celui de la société", () => {
    expect(siteDeLaSociete("Registered in England no. 08929153", "autre.co.uk", { nom: "GLENTONS LIMITED", siren: "08929153" })).toBe(true);
    expect(siteDeLaSociete("Company number 8929153", "autre.co.uk", { nom: "GLENTONS LIMITED", siren: "08929153" })).toBe(true);
    expect(siteDeLaSociete("© Steel Media Ltd", "sm.co.uk", { nom: "STEEL MEDIA LIMITED" })).toBe(true);
    expect(siteDeLaSociete("Welcome", "steelmedia.co.uk", { nom: "STEEL MEDIA LIMITED" })).toBe(true);
    expect(siteDeLaSociete("Welcome to our bakery", "bakery.co.uk", { nom: "STEEL MEDIA LIMITED", siren: "04071124" })).toBe(false);
  });
});

describe("dirigeant d'abord, adresse générale ensuite", () => {
  afterEach(() => { vi.resetModules(); vi.doUnmock("@/lib/coordonnees"); vi.doUnmock("@/lib/adresse-publiee"); });
  const charger = async (service: () => Promise<unknown>) => {
    const publiee = vi.fn(async () => "info@sigma.co.uk");
    vi.doMock("@/lib/coordonnees", () => ({ chercherCoordonnees: vi.fn(service) }));
    vi.doMock("@/lib/adresse-publiee", () => ({ adressePubliee: publiee }));
    return { publiee, ...(await import("@/lib/trouver-adresse")) };
  };
  it("garde l'adresse du dirigeant sans lire le site", async () => {
    const { trouverAdresse, publiee } = await charger(async () => ({ courriel: "john@sigma.co.uk" }));
    expect(await trouverAdresse("John Smith", { nom: "Sigma" }, "sigma.co.uk")).toEqual({ courriel: "john@sigma.co.uk" });
    expect(publiee).not.toHaveBeenCalled();
  });
  it("se rabat sur l'adresse générale, et garde le téléphone trouvé", async () => {
    const { trouverAdresse } = await charger(async () => ({ telephone: "+44 1" }));
    expect(await trouverAdresse("John Smith", { nom: "Sigma" }, "sigma.co.uk")).toEqual({ telephone: "+44 1", courriel: "info@sigma.co.uk" });
  });
  it("laisse passer la panne du service pour retenter plus tard", async () => {
    const { trouverAdresse } = await charger(async () => { throw new Error("réponse 500"); });
    await expect(trouverAdresse("John Smith", { nom: "Sigma" }, "sigma.co.uk")).rejects.toThrow("500");
  });
});
