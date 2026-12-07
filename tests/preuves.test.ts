import { describe, expect, it } from "vitest";
import { construirePreuves } from "@/lib/preuves";
import type { DossierPoste, RepreneurPoste } from "@/lib/base";

const rep = (siren: string, rang: number, x: Partial<RepreneurPoste> = {}): RepreneurPoste => ({ siren, nom: `Buyer ${rang}`, rang, statut: "identifie", exclu: false, jeton_accord: "j", echanges: [], ...x });
const dossier: DossierPoste = {
  id: "d", nom: "Seller Ltd", siren: "01234567", jeton: "t", jeton_fiche: "f", qualite: "validee", signataire: "Mark Cockerham", courriel: "m@s.co.uk",
  fiche: { securite: { version: "1", fait_le: "2026-12-07T10:00:00Z", source: "Companies House", verdict: "conforme", points: [] } },
  presentations: [
    rep("11111111", 1),
    rep("22222222", 2, { statut: "contacte" }),
    rep("33333333", 3, { statut: "offre", accord: { signataire: "Jo Bloggs", signe_le: "2026-12-20T09:00:00Z" }, offres: [{ id: 1, prix: 400000, deposee_le: "2027-01-05T09:00:00Z" }],
      echanges: [{ id: 1, de: "repreneur", texte: "Yes, interested", etat: "recu", cree_le: "2026-12-15T09:00:00Z" }, { id: 2, de: "shlomo", texte: "brouillon", etat: "propose", cree_le: "2026-12-15T10:00:00Z" }] }),
  ],
  interets: [],
};

describe("dossier de transmission", () => {
  const p = construirePreuves({
    dossier,
    suivi: null,
    envois: { "22222222": { relances: 1, code_court: "a", envois: [{ genre: "premier", essai: false, le: "2026-12-08T09:00:00Z" }, { genre: "relance", essai: false, le: "2026-12-12T09:00:00Z" }] }, "33333333": { relances: 0, code_court: "b", envois: [{ genre: "premier", essai: true, le: "2026-12-08T09:00:00Z" }] } },
    actes: [{ id: 2, acteur: "repreneur", acte: "offre_deposee", detail: { prix: 400000 }, cree_le: "2027-01-05T09:00:00Z" }, { id: 1, acteur: "vendeur", acte: "mandat_signe", detail: {}, cree_le: "2026-12-07T10:00:00Z" }],
    registre: null,
    maintenant: new Date("2027-01-06T00:00:00Z"),
  });
  it("ne garde que les repreneurs contactés ou engagés, les plus avancés d'abord", () => {
    expect(p.repreneurs.map((r) => r.numero)).toEqual(["33333333", "22222222"]);
  });
  it("date le premier contact réel, ignore les envois d'essai et les brouillons", () => {
    expect(p.repreneurs[1]).toMatchObject({ premier_contact: "2026-12-08T09:00:00Z", relances: 1 });
    expect(p.repreneurs[0].premier_contact).toBeNull();
    expect(p.repreneurs[0].echanges).toEqual([{ de: "buyer", le: "2026-12-15T09:00:00Z", texte: "Yes, interested" }]);
  });
  it("garde le contrôle de sécurité, la validation de l'équipe et le journal dans l'ordre des dates", () => {
    expect(p.securite?.verdict).toBe("conforme");
    expect(p.mandat.validation_equipe).toBe("validee");
    expect(p.journal.map((a) => a.acte)).toEqual(["mandat_signe", "offre_deposee"]);
  });
});
