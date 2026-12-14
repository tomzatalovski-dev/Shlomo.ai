import { describe, expect, it } from "vitest";
import { appareilDe, cheminCompte, empreinteDuJour, estRobot, sourceDe, villeDe } from "@/lib/audience";

describe("compteur de visites", () => {
  it("ne compte que les pages publiques, sans paramètres", () => {
    expect(cheminCompte("/brokers")).toBe("/brokers");
    expect(cheminCompte("/brokers/")).toBe("/brokers");
    expect(cheminCompte("/suivi?d=secret")).toBe("/suivi");
    expect(cheminCompte("/pilotage")).toBeNull();
    expect(cheminCompte("/leads")).toBeNull();
    expect(cheminCompte(42)).toBeNull();
  });
  it("écarte les robots et les scanners de messagerie", () => {
    expect(estRobot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(estRobot("")).toBe(true);
    expect(estRobot("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15")).toBe(false);
  });
  it("reconnaît l'appareil", () => {
    expect(appareilDe("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile")).toBe("téléphone");
    expect(appareilDe("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("tablette");
    expect(appareilDe("Mozilla/5.0 (Windows NT 10.0)")).toBe("ordinateur");
  });
  it("trouve la source : marqueur du lien, site précédent, sinon direct", () => {
    expect(sourceDe("/brokers?ref=Courtier-Hampton", "")).toBe("courtier-hampton");
    expect(sourceDe("/?utm_source=linkedin", "https://google.com")).toBe("linkedin");
    expect(sourceDe("/", "https://www.google.co.uk/search")).toBe("google.co.uk");
    expect(sourceDe("/explore", "https://shlomo.uk/")).toBe("interne");
    expect(sourceDe("/", "")).toBe("direct");
    expect(sourceDe("/", "android-app://com.google.android.gm")).toBe("direct");
  });
  it("l'empreinte change chaque jour et ne contient pas l'adresse", () => {
    const a = empreinteDuJour("81.2.69.160", "ua", "s", "2026-12-14");
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(a).toBe(empreinteDuJour("81.2.69.160", "ua", "s", "2026-12-14"));
    expect(a).not.toBe(empreinteDuJour("81.2.69.160", "ua", "s", "2026-12-15"));
  });
  it("décode la ville", () => {
    expect(villeDe("S%C3%A3o%20Paulo")).toBe("São Paulo");
    expect(villeDe(null)).toBeNull();
  });
});
