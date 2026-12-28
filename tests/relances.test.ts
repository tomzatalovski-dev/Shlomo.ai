import { describe, expect, it } from "vitest";
import { RELANCES, departRelance, due, empechement, type Relance } from "@/lib/relances";
import { COURTIERS_EN_COURS, courtierEnCours, fautesFixes } from "@/lib/reglement";

const r: Relance = { id: "x-1", a: "info@cabinet.co.uk", sujet: "Hello", texte: "Hi,\n\nFollowing up.\n\nTom", premierLe: "2026-12-14", le: "2026-12-21" };
const t = (iso: string) => Date.parse(iso);

describe("relances aux courtiers par le serveur", () => {
  it("ne part ni avant le jour prévu, ni le week-end, ni après 6 jours de rattrapage", () => {
    expect(due(r, t("2026-12-18T07:00:00Z"))).toBe(false);
    expect(due(r, t("2026-12-21T07:00:00Z"))).toBe(true);
    expect(due(r, t("2026-12-22T07:00:00Z"))).toBe(true);
    expect(due(r, t("2026-12-26T07:00:00Z"))).toBe(false);
    expect(due(r, t("2026-12-28T07:00:00Z"))).toBe(false);
  });

  it("part à 9 h 30 UTC, et jamais moins de 2 heures après l'annonce", () => {
    expect(departRelance(t("2026-12-21T07:03:00Z")).toISOString()).toBe("2026-12-21T09:30:00.000Z");
    expect(departRelance(t("2026-12-21T07:55:00Z")).toISOString()).toBe("2026-12-21T09:55:00.000Z");
  });

  it("part si le cabinet est resté silencieux et que rien ne lui a été envoyé depuis le premier message", () => {
    const etat = { recus: [{ from: "Someone <x@autre.co.uk>", created_at: "2026-12-16T10:00:00Z" }], envoyes: [{ to: ["info@cabinet.co.uk"], created_at: "2026-12-14T14:50:00Z" }] };
    expect(empechement(r, etat)).toBeNull();
  });

  it("ne part pas si le cabinet a écrit, même d'une autre adresse du même domaine", () => {
    const etat = { recus: [{ from: "Paul <paul@cabinet.co.uk>", created_at: "2026-12-15T09:00:00Z" }], envoyes: [] };
    expect(empechement(r, etat)).toMatch(/a écrit/);
  });

  it("ne part pas deux fois : un envoi déjà fait, programmé ou arrêté depuis le premier message suffit", () => {
    const etat = { recus: [], envoyes: [{ to: ["info@cabinet.co.uk"], created_at: "2026-12-21T07:01:00Z" }] };
    expect(empechement(r, etat)).toMatch(/déjà/);
  });

  it("n'écrit qu'aux cabinets déjà contactés, une fois chacun, sans appel ni engagement de prix", () => {
    expect(new Set(RELANCES.map((x) => x.a)).size).toBe(RELANCES.length);
    for (const x of RELANCES) {
      expect(courtierEnCours(x.a, COURTIERS_EN_COURS)).toBe(true);
      // Les règles fixes sont celles des suites d'échange ; un premier message est le texte approuvé tel quel (« your phone that rings »).
      if (!x.premier) expect(fautesFixes(x.texte.replace("shlomo.uk/", "https://shlomo.uk/"))).toEqual([]);
      expect(x.texte).toContain(x.premier ? `?ref=${x.id.replace("-0", "")}\n`.trim() : `?ref=${x.id.replace("-1", "")}-relance`);
    }
  });

  it("un premier message ne part pas si un courriel a déjà été échangé avec le cabinet, et part sans « Re: »", () => {
    const p = RELANCES.find((x) => x.premier)!;
    expect(empechement(p, { recus: [], envoyes: [] })).toBeNull();
    expect(empechement(p, { recus: [], envoyes: [{ to: [p.a], created_at: "2026-12-30T10:00:00Z" }] })).toMatch(/déjà/);
    expect(RELANCES.filter((x) => x.premier).length).toBe(5);
  });
});
