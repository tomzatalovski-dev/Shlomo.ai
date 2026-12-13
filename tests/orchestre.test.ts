import { describe, expect, it } from "vitest";
import { codeDe, composerPremier, composerRelance, destination, habillerEssai, lienCourt } from "@/lib/envoi";
import { composerRefusCedant, composerRelanceConversation, decider, direAFaire, lireConversation, mandatEchu, resumeDuJour } from "@/lib/orchestre";
import type { DossierOrchestre, RepreneurOrchestre } from "@/lib/base";

const maintenant = new Date("2026-11-20T08:00:00Z");
const ilYA = (j: number) => new Date(maintenant.getTime() - j * 86_400_000).toISOString();
const r = (plus: Partial<RepreneurOrchestre>): RepreneurOrchestre => ({ siren: "111111111", nom: "GIRAUD", statut: "identifie", canal: "a_envoyer", relances: 0, a_courriel: false, code_court: "3f9a1c0b77de", pret: true, accord: false, a_relire: 0, ...plus });
const d = (liste: RepreneurOrchestre[], plus: Partial<DossierOrchestre> = {}): DossierOrchestre => ({ id: "d1", nom: "ZM", essai: false, qualite: "validee", signe_le: ilYA(2), presentations: liste, ...plus });

describe("chef d'orchestre", () => {
  it("ne demande que la vérification tant que le signataire n'est pas vérifié", () => {
    expect(decider([d([r({})], { qualite: "a_verifier" })], maintenant).map((x) => x.action)).toEqual(["verifier_qualite"]);
    expect(decider([d([r({})], { qualite: "refusee" })], maintenant)).toEqual([]);
  });
  it("enchaîne premier message, deux relances, puis classement", () => {
    const action = (p: Partial<RepreneurOrchestre>) => decider([d([r(p)])], maintenant)[0]?.action;
    expect(action({})).toBe("premier_message");
    expect(action({ statut: "contacte", statut_le: ilYA(3) })).toBeUndefined();
    expect(action({ statut: "contacte", statut_le: ilYA(4) })).toBe("relance_1");
    expect(action({ statut: "relance", relances: 1, statut_le: ilYA(5) })).toBeUndefined();
    expect(action({ statut: "relance", relances: 1, statut_le: ilYA(6) })).toBe("relance_2");
    expect(action({ statut: "relance", relances: 2, statut_le: ilYA(10) })).toBe("classer_sans_suite");
  });
  it("s'arrête dès qu'il répond, refuse ou signe", () => {
    const action = (p: Partial<RepreneurOrchestre>) => decider([d([r(p)])], maintenant)[0]?.action;
    expect(action({ statut: "a_repondu", statut_le: ilYA(30) })).toBeUndefined();
    expect(action({ statut: "sans_suite", statut_le: ilYA(30) })).toBeUndefined();
    expect(action({ canal: "refus_demarchage" })).toBeUndefined();
    expect(action({ statut: "a_repondu", a_relire: 1 })).toBe("reponse_a_relire");
    expect(action({ statut: "confidentialite_signee", accord: true })).toBe("decision_du_cedant");
  });
  it("écrit le courriel du matin, ou rien s'il n'y a rien", () => {
    expect(resumeDuJour([], [], "x")).toBeNull();
    const restantes = decider([d([r({}), r({ siren: "2", nom: "BLANC", statut: "contacte", statut_le: ilYA(5) })])], maintenant);
    const m = resumeDuJour([], restantes, "https://x/poste")!;
    expect(m.sujet).toBe("Shlomo : 2 actions à faire");
    expect(m.texte).toContain("Relire et envoyer le premier message à GIRAUD");
    expect(direAFaire(restantes[1])).toBe("Relancer BLANC, sans réponse depuis 5 jours");
  });
});

describe("envoi", () => {
  it("n'envoie jamais un essai au repreneur, ni un vrai message tant que l'envoi réel est fermé", () => {
    delete process.env.ENVOI_REEL;
    process.env.COURRIEL_EQUIPE = "Equipe@Exemple.fr";
    expect(destination(true, "patron@giraud.fr")).toEqual({ a: "equipe@exemple.fr", essai: true });
    expect(destination(false, "patron@giraud.fr")).toHaveProperty("refus");
    process.env.ENVOI_REEL = "oui";
    expect(destination(false, "patron@giraud.fr")).toEqual({ a: "patron@giraud.fr", essai: false });
    expect(destination(false, null)).toHaveProperty("refus");
    expect(destination(true, "patron@giraud.fr")).toEqual({ a: "equipe@exemple.fr", essai: true });
    delete process.env.ENVOI_REEL;
    delete process.env.COURRIEL_EQUIPE;
    expect(destination(true, null)).toHaveProperty("refus");
  });
  it("remplace le lien commun par la page du repreneur", () => {
    const lien = lienCourt("https://shlomo.ai", "3f9a1c0b77de");
    expect(lien).toBe("https://shlomo.ai/r/3f9a-1c0b-77de");
    expect(codeDe("3F9A-1c0b 77de")).toBe("3f9a1c0b77de");
    const m = composerPremier("Dear Jean Martin,\n\nA joinery business is for sale.\n\nAnonymous summary: https://shlomo-ai.vercel.app/fiche?f=abc\n\nThe Shlomo team\n\n\nYour details come from the public register. To stop hearing from us, reply STOP.", lien);
    expect(m.texte).toBe("Dear Jean Martin,\n\nA joinery business is for sale.\n\nThe page written for you, with no commitment: https://shlomo.ai/r/3f9a-1c0b-77de\n\nThe Shlomo team\n\nYour details come from the public register. To stop hearing from us, reply STOP.\n\nThis message was prepared by an artificial intelligence and reviewed by the Shlomo team.");
    const nu = composerPremier("Hello,\n\nA business is for sale.", lien).texte;
    expect(nu).toContain("The Shlomo team");
    expect(nu).toContain("artificial intelligence");
    expect(nu).toContain('simply reply "stop"');
  });
  it("écrit deux relances distinctes et marque l'essai", () => {
    const un = composerRelance(1, { decideur: "Jean Martin", premierLe: "2026-11-16T09:00:00Z", lien: "L" });
    const deux = composerRelance(2, { lien: "L" });
    expect(un.texte).toContain("Dear Jean Martin,");
    expect(un.texte).toContain("on 16 November");
    expect(deux.texte).toContain("I will not write again");
    expect(habillerEssai(un, "GIRAUD", null).sujet).toBe("[Test] Following up: a business for sale");
    expect(habillerEssai(un, "GIRAUD", "a@b.fr").texte).toContain("to GIRAUD (a@b.fr)");
  });
});

describe("chef d'orchestre : la conversation jusqu'à la vente (répétition du 13 déc. 2026)", () => {
  const conv = (de: "shlomo" | "repreneur", j: number, nos = de === "shlomo" ? 1 : 0, texte = "Hello") => ({ dernier_de: de, dernier_le: ilYA(j), dernier_texte: texte, nos_messages_sans_reponse: nos });
  const action = (p: Partial<RepreneurOrchestre>, plus: Partial<DossierOrchestre> = {}) => decider([d([r(p)], plus)], maintenant).map((x) => x.action);

  it("relance une conversation qui se tait après sa réponse, deux fois, puis tranche", () => {
    expect(action({ statut: "a_repondu", conversation: conv("shlomo", 6) })).toEqual([]);
    expect(action({ statut: "a_repondu", conversation: conv("shlomo", 7) })).toEqual(["relance_conversation"]);
    expect(action({ statut: "interesse", conversation: conv("shlomo", 7, 2) })).toEqual(["relance_conversation"]);
    expect(action({ statut: "interesse", conversation: conv("shlomo", 13, 3) })).toEqual([]);
    expect(action({ statut: "interesse", conversation: conv("shlomo", 14, 3) })).toEqual(["classer_sans_suite"]);
    // Après l'accord signé, on ne classe pas un repreneur qui se tait : on l'appelle.
    expect(action({ statut: "confidentialite_signee", accord: true, revelation: "autorisee", conversation: conv("shlomo", 14, 3) })).toEqual(["appeler_le_repreneur"]);
  });
  it("demande une réponse quand son message attend, et prévient le repreneur quand le cédant ne se nomme pas", () => {
    expect(action({ statut: "a_repondu", conversation: conv("repreneur", 0) })).toEqual([]);
    expect(action({ statut: "a_repondu", conversation: conv("repreneur", 1) })).toEqual(["repondre_au_repreneur"]);
    expect(action({ statut: "confidentialite_signee", accord: true, revelation: "refusee", conversation: conv("shlomo", 3) })).toEqual(["prevenir_refus_cedant"]);
    expect(action({ statut: "confidentialite_signee", accord: true, revelation: "refusee", conversation: conv("shlomo", 0, 1, composerRefusCedant("Jo Bloggs")) })).toEqual(["classer_sans_suite"]);
  });
  it("rappelle une offre sans réponse du cédant, et l'offre acceptée une fois par semaine seulement", () => {
    expect(action({ statut: "offre", accord: true, revelation: "autorisee", offre_en_attente_le: ilYA(3), conversation: conv("repreneur", 0) })).toEqual(["offre_sans_reponse"]);
    expect(action({ statut: "offre", offre_acceptee: true, acceptee_le: ilYA(0) })).toEqual(["organiser_la_vente"]);
    expect(action({ statut: "offre", offre_acceptee: true, acceptee_le: ilYA(3) })).toEqual([]);
    expect(action({ statut: "offre", offre_acceptee: true, acceptee_le: ilYA(14) })).toEqual(["organiser_la_vente"]);
  });
  it("n'approche plus personne une fois la société vendue ou le mandat échu", () => {
    const tous = [r({ statut: "contacte", statut_le: ilYA(5) }), r({ siren: "2", statut: "conclu" })];
    expect(decider([d(tous)], maintenant)).toEqual([]);
    expect(action({ statut: "contacte", statut_le: ilYA(5) }, { signe_le: ilYA(364) })).toEqual(["relance_1"]);
    expect(action({ statut: "contacte", statut_le: ilYA(5) }, { signe_le: ilYA(365) })).toEqual(["mandat_echu"]);
    expect(action({ statut: "contacte", statut_le: ilYA(5) }, { signe_le: ilYA(366) })).toEqual([]);
    expect(mandatEchu({ echeance: ilYA(1) }, maintenant)).toBe(true);
  });
  it("lit la conversation : dernier à écrire, et nos messages restés sans réponse", () => {
    const e = (id: number, de: "repreneur" | "shlomo", etat: "recu" | "propose" | "envoye" | "ecarte", j: number) => ({ id, de, texte: `m${id}`, etat, cree_le: ilYA(j) });
    expect(lireConversation({ echanges: [e(1, "shlomo", "envoye", 20), e(2, "repreneur", "recu", 18), e(3, "shlomo", "envoye", 17), e(4, "shlomo", "envoye", 9), e(5, "shlomo", "propose", 1)] }))
      .toEqual({ dernier_de: "shlomo", dernier_le: ilYA(9), dernier_texte: "m4", nos_messages_sans_reponse: 2 });
    expect(lireConversation({ echanges: [] }).dernier_de).toBeNull();
  });
  it("écrit des relances de conversation sans montant ni nom, et dit qu'on n'écrira plus à la seconde", () => {
    const t1 = composerRelanceConversation("interesse", 1, "Jo Bloggs");
    expect(t1.startsWith("Dear Jo,")).toBe(true);
    expect(t1).not.toMatch(/£|\d/);
    expect(composerRelanceConversation("a_repondu", 2, "ACME LTD")).toMatch(/^Hello,[\s\S]*will not write again/);
  });
});
