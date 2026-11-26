import { describe, expect, it } from "vitest";
import { direEtape, etapeDe, phraseEtat, prochaineEtape } from "@/lib/parcours";
import type { Presentation, Suivi } from "@/lib/base";

const p = (plus: Partial<Presentation>): Presentation => ({ siren: "1", nom: "GIRAUD", rang: 1, raisons: [], statut: "identifie", exclu: false, presente_le: "", ...plus }) as Presentation;
const suivi = (liste: Presentation[], plus: Partial<Suivi> = {}): Suivi => ({ societe: { siren: "9", nom: "ZM" }, mandat: { signataire: "x", signe_le: "", autorisation_approche: true, version: "1" }, qualite: "validee", presentations: liste, evenements: [], ...plus });

describe("parcours d'un repreneur", () => {
  it("place chaque repreneur à l'étape que la base a enregistrée", () => {
    expect(etapeDe(p({}))).toBe(0);
    expect(etapeDe(p({ canal: "a_envoyer" }))).toBe(1);
    expect(etapeDe(p({ statut: "relance" }))).toBe(2);
    expect(etapeDe(p({ statut: "interesse" }))).toBe(3);
    expect(etapeDe(p({ statut: "contacte", accord: { signataire: "a", signe_le: "" } }))).toBe(4);
    expect(etapeDe(p({ rendez_vous: "2026-12-01T10:00" }))).toBe(5);
    expect(etapeDe(p({ offres: [{ id: 1, prix: 1, deposee_le: "" }] }))).toBe(6);
  });
  it("dit en une phrase ce qui compte maintenant", () => {
    expect(phraseEtat(suivi([p({}), p({ siren: "2" })]))).toBe("Shlomo is preparing a message for each of your 2 buyers.");
    expect(phraseEtat(suivi([p({ canal: "a_envoyer" })]))).toBe("One message is ready. Nothing goes out unreviewed.");
    expect(phraseEtat(suivi([p({ statut: "contacte" }), p({ siren: "2", statut: "contacte" })]))).toBe("2 buyers contacted. Shlomo is waiting for their replies.");
    expect(phraseEtat(suivi([p({ statut: "interesse" })]))).toBe("Shlomo is talking to one buyer.");
    expect(phraseEtat(suivi([p({ accord: { signataire: "a", signe_le: "" } })]))).toBe("A buyer has signed the NDA. You decide whether they learn your name.");
    expect(phraseEtat(suivi([p({ accord: { signataire: "a", signe_le: "" }, revelation: "autorisee", rendez_vous: "2026-12-01T10:00" })]))).toBe("Shlomo is talking to one buyer. You meet Giraud on Tuesday 1 December at 10:00.");
    expect(phraseEtat(suivi([p({ offres: [{ id: 1, prix: 1, deposee_le: "" }] })]))).toBe("An offer is waiting for your answer.");
  });
  it("dit qu'une offre est acceptée", () => {
    const accepte = suivi([p({ offres: [{ id: 1, prix: 1, deposee_le: "", reponse: "acceptee" }] })]);
    expect(phraseEtat(accepte)).toBe("You accepted the offer from Giraud. The Shlomo team is arranging the next steps with you.");
    expect(prochaineEtape(accepte)).toContain("heads of terms");
    expect(direEtape(accepte.presentations[0])).toBe("Offer accepted");
  });
  it("annonce la suite sans promettre de date", () => {
    expect(prochaineEtape(suivi([p({ canal: "a_envoyer" })], { qualite: "a_verifier" }))).toContain("confirming that you are a director");
    expect(prochaineEtape(suivi([p({ canal: "a_envoyer" }), p({ siren: "2", canal: "a_envoyer" })]))).toBe("Check the list below and remove anyone you like. The 2 messages then go out, once the Shlomo team has reviewed them.");
    expect(prochaineEtape(suivi([p({ statut: "contacte" })]))).toBe("Following up with buyers who have not replied.");
    expect(prochaineEtape(suivi([p({ statut: "interesse" })]))).toBe("Set your price range: buyers are about to ask for it.");
  });
});
