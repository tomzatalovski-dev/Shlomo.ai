import { afterEach, describe, expect, it, vi } from "vitest";
import { annonce, habiller, preparerReponseCourtier, sceau, sceauValide } from "@/lib/agent-courtiers";
import { courtierEnCours, fautesFixes, prochainDepart } from "@/lib/reglement";

const bruxelles = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Brussels", weekday: "short", hour: "2-digit", minute: "2-digit" });

describe("Règlement : qui l'agent peut traiter seul", () => {
  it("seulement les cabinets en cours, sous-domaines compris", () => {
    expect(courtierEnCours("Paul Williamson <paul.williamson@eddisons.com>")).toBe(true);
    expect(courtierEnCours("x@leeds.eddisons.com")).toBe(true);
    expect(courtierEnCours("x@eddisons.com.pirate.io")).toBe(false);
    expect(courtierEnCours("x@noteddisons.com")).toBe(false);
    expect(courtierEnCours("x@gmail.com")).toBe(false);
  });
});

describe("Seconde clé, règles fixes", () => {
  const bon = "Dear Paul,\n\nThank you for coming back to me. Our terms are simple: 20% of your fee on a completed sale, nothing upfront, for introductions made in the previous 18 months. The sample pack is at https://shlomo.uk/sample-broker-pack.pdf.";
  it("laisse passer une réponse dans le Règlement", () => {
    expect(fautesFixes(bon)).toEqual([]);
  });
  it("arrête prix, durée, promesse, contrat, liens étrangers", () => {
    expect(fautesFixes(bon.replace("20%", "15%")).length).toBeGreaterThan(0);
    expect(fautesFixes(`${bon} We could also do £500 per seller.`).length).toBeGreaterThan(0);
    expect(fautesFixes(bon.replace("18 months", "12 months")).length).toBeGreaterThan(0);
    expect(fautesFixes(`${bon} We guarantee three sellers a month.`).length).toBeGreaterThan(0);
    expect(fautesFixes(`${bon} I attach our agreement to sign.`).length).toBeGreaterThan(0);
    expect(fautesFixes(`${bon} See https://evil.example/x`).length).toBeGreaterThan(0);
    expect(fautesFixes(`${bon} See https://shlomo.uk.evil.example/x`).length).toBeGreaterThan(0);
    expect(fautesFixes(`${bon} Shlomo AI Ltd is registered in England.`).length).toBeGreaterThan(0);
    expect(fautesFixes("Thanks!").length).toBeGreaterThan(0);
  });
  it("pas d'appel proposé si le courtier n'en a pas demandé", () => {
    const avec = `${bon} Would a short call suit you this week?`;
    expect(fautesFixes(avec, "Thanks, how does it work?").join(" ")).toContain("appel");
    expect(fautesFixes(avec, "Thanks. Can we have a call on Thursday?")).toEqual([]);
  });
});

describe("Heure de départ : après une relève, au moins 2 heures plus tard, en semaine", () => {
  it("lundi 14 déc. 14 h 30 Bruxelles → lundi 17 h 07", () => {
    expect(bruxelles(prochainDepart(Date.parse("2026-12-14T13:30:00Z")))).toBe("lun. 17:07");
  });
  it("lundi 15 h 30 Bruxelles → mardi 10 h 07 (17 h 07 trop proche)", () => {
    expect(bruxelles(prochainDepart(Date.parse("2026-12-14T15:30:00Z")))).toBe("mar. 10:07");
  });
  it("vendredi soir → lundi 10 h 07", () => {
    expect(bruxelles(prochainDepart(Date.parse("2026-12-18T19:00:00Z")))).toBe("lun. 10:07");
  });
  it("en été aussi (heure d'été)", () => {
    const d = prochainDepart(Date.parse("2027-06-15T05:00:00Z"));
    expect(d.toISOString()).toBe("2027-06-15T08:07:00.000Z");
  });
  it("jamais moins de 2 heures", () => {
    for (let t = Date.parse("2026-12-14T00:00:00Z"); t < Date.parse("2026-12-21T00:00:00Z"); t += 17 * 60000) {
      expect(prochainDepart(t).getTime() - t).toBeGreaterThanOrEqual(2 * 3600 * 1000);
    }
  });
});

describe("Lien Stop signé", () => {
  it("accepte le bon sceau seulement", () => {
    expect(sceauValide("abc-12345", sceau("abc-12345", "k"), "k")).toBe(true);
    expect(sceauValide("abc-12346", sceau("abc-12345", "k"), "k")).toBe(false);
    expect(sceauValide("abc-12345", sceau("abc-12345", "k"), "")).toBe(false);
  });
});

describe("Annonce et habillage", () => {
  it("signe et dit qu'une IA a préparé la réponse", () => {
    const t = habiller("Hello,\n\nThanks.");
    expect(t).toContain("Tom Zatalovski");
    expect(t).toContain("AI assistant");
    const a = annonce("p@eddisons.com", "Re: Referral", "Hello", new Date("2026-12-14T16:07:00Z"), "https://shlomo.uk/api/veto?id=x&s=y");
    expect(a.sujet).toContain("sauf stop");
    expect(a.texte).toContain("https://shlomo.uk/api/veto?id=x&s=y");
  });
});

describe("Décision de l'agent", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.ANTHROPIC_API_KEY; });
  const modele = (...reponses: string[]) => {
    let i = 0;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text: reponses[i++] ?? "" }], stop_reason: "end_turn", usage: {} }), { status: 200 })));
  };
  const courriel = { de: "paul@eddisons.com", sujet: "Re: Referral", texte: "Thanks Tom, how does it work exactly?" };
  const bon = "Dear Paul,\n\nThank you for coming back to me. We find owners ready to sell, check them at Companies House and introduce them only once they agree in writing. You pay 20% of your fee on a completed sale, nothing upfront. The sample pack is at https://shlomo.uk/sample-broker-pack.pdf.";

  it("répond seul quand tout est dans le Règlement et que le relecteur accepte", async () => {
    process.env.ANTHROPIC_API_KEY = "x";
    modele(JSON.stringify({ humain: false, raison: "", texte: bon }), JSON.stringify({ ok: true, raison: "" }));
    const d = await preparerReponseCourtier(courriel, Date.parse("2026-12-14T14:10:00Z"));
    expect(d.voie).toBe("auto");
  });
  it("laisse une personne quand le modèle le demande", async () => {
    process.env.ANTHROPIC_API_KEY = "x";
    modele(JSON.stringify({ humain: true, raison: "Il propose 10 %.", texte: "" }));
    const d = await preparerReponseCourtier(courriel);
    expect(d).toMatchObject({ voie: "personne", raison: "Il propose 10 %." });
  });
  it("laisse une personne quand la seconde clé trouve un prix", async () => {
    process.env.ANTHROPIC_API_KEY = "x";
    modele(JSON.stringify({ humain: false, raison: "", texte: bon.replace("20%", "10%") }));
    const d = await preparerReponseCourtier(courriel);
    expect(d.voie).toBe("personne");
  });
  it("laisse une personne quand le relecteur refuse ou ne répond pas", async () => {
    process.env.ANTHROPIC_API_KEY = "x";
    modele(JSON.stringify({ humain: false, raison: "", texte: bon }), "pas du json");
    expect((await preparerReponseCourtier(courriel)).voie).toBe("personne");
  });
  it("redit les conditions de premier partenaire seulement aux cabinets à qui on les a promises", async () => {
    process.env.ANTHROPIC_API_KEY = "x";
    const vus: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: unknown, init?: RequestInit) => { vus.push(String(init?.body)); return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ humain: true, raison: "x", texte: "" }) }], stop_reason: "end_turn", usage: {} }), { status: 200 }); }));
    await preparerReponseCourtier({ ...courriel, de: "john@venturabusinessbrokers.co.uk" });
    await preparerReponseCourtier(courriel);
    expect(vus[0]).toContain("founding terms");
    expect(vus[1]).not.toContain("founding terms");
  });
  it("sans modèle, rien ne part", async () => {
    expect((await preparerReponseCourtier(courriel)).voie).toBe("personne");
  });
});
