import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { aFaire, colonneRepreneur, colonneVendeur, parColonne, trier, type LeadRepreneur } from "@/lib/centre";
import { adresseNue, classerSansIA, codeDeReponse, lireClassement, signatureValide, texteUtile } from "@/lib/reponses";

const maintenant = new Date("2026-12-03T12:00:00Z");
const ilYA = (j: number) => new Date(maintenant.getTime() - j * 86_400_000).toISOString();
const lead = (plus: Partial<LeadRepreneur>): LeadRepreneur => ({ dossier: "d1", dossier_nom: "ADROIT", essai: false, siren: "01234567", nom: "GIRAUD LTD", statut: "contacte", relances: 0, accord: false, a_relire: 0, derniere: null, ...plus });

describe("adresse de réponse", () => {
  it("retrouve le code du repreneur dans l'adresse, quelle que soit sa forme", () => {
    expect(codeDeReponse(["r-3f9a1c0b77de@reponses.shlomo.ai"])).toBe("3f9a1c0b77de");
    expect(codeDeReponse(["Shlomo <R-3F9A1C0B77DE@reponses.shlomo.ai>"])).toBe("3f9a1c0b77de");
    expect(codeDeReponse(["contact@shlomo.ai", "bar-3f9a1c0b77de@x.io"])).toBeNull();
    expect(codeDeReponse(["r-3f9a@x.io"])).toBeNull();
  });
  it("n'en fabrique une que si la réception est réglée", () => {
    process.env.RECEPTION_DOMAINE = "";
    return import("@/lib/reponses").then(({ adresseDeReponse }) => {
      expect(adresseDeReponse("3f9a1c0b77de")).toBeUndefined();
      process.env.RECEPTION_DOMAINE = "reponses.shlomo.ai";
      expect(adresseDeReponse("3f9a1c0b77de")).toBe("r-3f9a1c0b77de@reponses.shlomo.ai");
      expect(adresseDeReponse("pas-un-code")).toBeUndefined();
      process.env.RECEPTION_DOMAINE = "";
    });
  });
  it("lit l'adresse nue de l'expéditeur", () => {
    expect(adresseNue("John Smith <John@Smith.co.uk>")).toBe("john@smith.co.uk");
    expect(adresseNue("john@smith.co.uk")).toBe("john@smith.co.uk");
  });
});

describe("lecture d'une réponse", () => {
  it("garde ce que la personne a écrit, sans l'historique cité", () => {
    const t = "Yes, tell me more.\nCall me on Monday.\n\nOn Tue, 2 Dec 2026 at 10:00, Shlomo <r-3f9a1c0b77de@x.io> wrote:\n> A business for sale in your trade\n> ...";
    expect(texteUtile(t)).toBe("Yes, tell me more.\nCall me on Monday.");
    expect(texteUtile("Not for us.\n\n-----Original Message-----\nFrom: Shlomo")).toBe("Not for us.");
    expect(texteUtile("> cité\nMa réponse")).toBe("Ma réponse");
  });
  it("reconnaît sans IA la demande d'arrêt et l'absence", () => {
    expect(classerSansIA("STOP")).toBe("stop");
    expect(classerSansIA("stop.")).toBe("stop");
    expect(classerSansIA("Please remove me from your list, thanks")).toBe("stop");
    expect(classerSansIA("Do not contact me again.")).toBe("stop");
    expect(classerSansIA("Thanks", "Automatic reply: A business for sale")).toBe("absence");
    expect(classerSansIA("I am currently out of the office and will return on 8 December.")).toBe("absence");
    // « stop » au milieu d'une phrase n'est pas une demande d'arrêt.
    expect(classerSansIA("We could stop by your office next week to discuss.")).toBeNull();
    expect(classerSansIA("Yes, interested.")).toBeNull();
  });
  it("ne croit l'IA que si elle rend une étiquette connue", () => {
    expect(lireClassement('{"classement":"positive","resume":"Veut un appel lundi"}')).toEqual({ classement: "positive", resume: "Veut un appel lundi" });
    expect(lireClassement('Voici : {"classement":"refus","resume":"Pas intéressé"}').classement).toBe("refus");
    expect(lireClassement('{"classement":"enthousiaste"}').classement).toBe("a_verifier");
    expect(lireClassement(null).classement).toBe("a_verifier");
    expect(lireClassement("pas de json").classement).toBe("a_verifier");
  });
});

describe("signature du service de réception", () => {
  const secret = `whsec_${Buffer.from("une-cle-de-test-assez-longue").toString("base64")}`;
  const signer = (id: string, t: string, corps: string) => createHmac("sha256", Buffer.from("une-cle-de-test-assez-longue")).update(`${id}.${t}.${corps}`).digest("base64");
  const t = String(Math.floor(maintenant.getTime() / 1000));
  const corps = '{"type":"email.received","data":{"email_id":"abc"}}';
  it("accepte une signature juste, parmi plusieurs", () => {
    expect(signatureValide(secret, "msg_1", t, corps, `v1,${signer("msg_1", t, corps)}`, maintenant.getTime())).toBe(true);
    expect(signatureValide(secret, "msg_1", t, corps, `v1,AAAA v1,${signer("msg_1", t, corps)}`, maintenant.getTime())).toBe(true);
  });
  it("refuse un corps modifié, un appel trop vieux, une signature absente", () => {
    expect(signatureValide(secret, "msg_1", t, corps.replace("abc", "abd"), `v1,${signer("msg_1", t, corps)}`, maintenant.getTime())).toBe(false);
    expect(signatureValide(secret, "msg_1", t, corps, `v1,${signer("msg_1", t, corps)}`, maintenant.getTime() + 10 * 60_000)).toBe(false);
    expect(signatureValide(secret, "msg_1", t, corps, "", maintenant.getTime())).toBe(false);
    expect(signatureValide("", "msg_1", t, corps, `v1,${signer("msg_1", t, corps)}`, maintenant.getTime())).toBe(false);
  });
});

describe("colonnes du centre de commande", () => {
  it("range chaque étape dans l'une des cinq colonnes", () => {
    expect(colonneRepreneur({ statut: "identifie" })).toBe("a_contacter");
    expect(colonneRepreneur({ statut: "contacte" })).toBe("en_attente");
    expect(colonneRepreneur({ statut: "relance" })).toBe("en_attente");
    expect(colonneRepreneur({ statut: "a_repondu" })).toBe("a_repondu");
    for (const s of ["interesse", "confidentialite_signee", "rendez_vous", "offre"] as const) expect(colonneRepreneur({ statut: s })).toBe("interesse");
    expect(colonneRepreneur({ statut: "sans_suite" })).toBe("termine");
    expect(colonneRepreneur({ statut: "conclu" })).toBe("termine");
    expect(colonneRepreneur({ statut: "interesse", canal: "refus_demarchage" })).toBe("termine");
    expect(colonneVendeur("lettre_envoyee")).toBe("en_attente");
    expect(colonneVendeur("mandat_signe")).toBe("interesse");
    expect(colonneVendeur("pas_vendeur")).toBe("termine");
  });
  it("dit le geste attendu, et rien quand il n'y a rien à faire", () => {
    expect(aFaire(lead({ statut: "a_repondu", a_relire: 1 }), maintenant)).toBe("Réponse prête : relire et envoyer");
    expect(aFaire(lead({ statut: "a_repondu" }), maintenant)).toBe("Lire sa réponse");
    expect(aFaire(lead({ statut: "identifie" }), maintenant)).toBe("Envoyer le premier message");
    expect(aFaire(lead({ statut: "contacte", statut_le: ilYA(2) }), maintenant)).toBeNull();
    expect(aFaire(lead({ statut: "contacte", statut_le: ilYA(5) }), maintenant)).toBe("Relancer (5 j sans réponse)");
    expect(aFaire(lead({ statut: "relance", relances: 2, statut_le: ilYA(9) }), maintenant)).toBeNull();
    expect(aFaire(lead({ statut: "sans_suite", a_relire: 1 }), maintenant)).toBeNull();
  });
  it("met en tête ce qui attend un geste, puis le plus récent", () => {
    const a = lead({ nom: "A", statut_le: ilYA(1) });
    const b = lead({ nom: "B", statut_le: ilYA(3), derniere: { le: ilYA(0), classement: "positive" } });
    const c = lead({ nom: "C", statut_le: ilYA(6) });
    expect(trier([a, b, c], (l) => aFaire(l, maintenant) !== null).map((l) => l.nom)).toEqual(["C", "B", "A"]);
    const colonnes = parColonne([a, lead({ statut: "identifie" }), lead({ statut: "sans_suite" })], colonneRepreneur);
    expect([colonnes.en_attente.length, colonnes.a_contacter.length, colonnes.termine.length, colonnes.interesse.length]).toEqual([1, 1, 1, 0]);
  });
});

describe("vue du centre de commande", () => {
  it("ne montre par défaut que les vrais dossiers britanniques", async () => {
    const { leadReel, numeroBritannique } = await import("@/lib/centre");
    expect(numeroBritannique("05169406")).toBe(true);
    expect(numeroBritannique("SC123456")).toBe(true);
    expect(numeroBritannique("793842634")).toBe(false);
    expect(leadReel(lead({ siren: "05169406" }))).toBe(true);
    expect(leadReel(lead({ siren: "05169406", essai: true }))).toBe(false);
    expect(leadReel(lead({ siren: "793842634" }))).toBe(false);
  });
  it("dit ce qui bloque un repreneur prêt plutôt que « envoyer »", async () => {
    const { prochaineAction } = await import("@/lib/centre");
    expect(prochaineAction(lead({ statut: "identifie", a_courriel: false }), false, maintenant)).toBe("Trouver l'adresse du décideur");
    expect(prochaineAction(lead({ statut: "identifie", a_courriel: true }), false, maintenant)).toBe("Prêt · envoi réel fermé");
    expect(prochaineAction(lead({ statut: "identifie", a_courriel: true }), true, maintenant)).toBe("Envoyer le premier message");
    expect(prochaineAction(lead({ statut: "identifie", a_courriel: true, essai: true }), false, maintenant)).toBe("Envoyer le premier message");
    expect(prochaineAction(lead({ statut: "a_repondu" }), false, maintenant)).toBe("Lire sa réponse");
  });
  it("range par dossier, ce qui bouge en tête", async () => {
    const { grouperParDossier, priorites } = await import("@/lib/centre");
    const calme = [lead({ dossier: "a", nom: "A1", statut: "identifie", rang: 2 }), lead({ dossier: "a", nom: "A2", statut: "identifie", rang: 1 }), lead({ dossier: "a", nom: "A3", statut: "identifie", rang: 3 })];
    const vivant = [lead({ dossier: "b", nom: "B1", statut: "identifie" }), lead({ dossier: "b", nom: "B2", statut: "a_repondu" })];
    const g = grouperParDossier([...calme, ...vivant], maintenant);
    expect(g.map((x) => x.dossier)).toEqual(["b", "a"]);
    expect(g[0].leads.map((l) => l.nom)).toEqual(["B2", "B1"]);
    expect(g[1].leads.map((l) => l.nom)).toEqual(["A2", "A1", "A3"]);
    expect(priorites([...calme, ...vivant, lead({ statut: "contacte", statut_le: ilYA(6) })], [], 1, maintenant)).toEqual([
      "1 réponse à ranger (expéditeur inconnu)", "1 réponse de repreneur à lire", "1 repreneur à relancer",
    ]);
  });
  it("raccourcit les noms du registre", async () => {
    const { nomCourt } = await import("@/lib/centre");
    const { nomLisible } = await import("@/lib/lieu");
    expect(nomCourt("CIRCUS (CIRCUS)", nomLisible)).toBe("Circus");
    expect(nomCourt("(X)", nomLisible)).toBe("(X)");
  });
});

describe("vue par affaire", () => {
  const nom = (n: string) => n;
  const v = (numero: string, nom: string, statut: import("@/lib/centre").StatutVendeur) => ({ numero, nom, statut, statut_le: ilYA(12), cree_le: ilYA(20), derniere: null });
  it("range chaque vendeur et chaque dossier à son étape, avec un geste honnête", async () => {
    const { affaires } = await import("@/lib/centre");
    const r = affaires({
      repreneurs: [
        lead({ dossier: "k", dossier_nom: "KIMAI LTD", siren: "01111111", statut: "identifie", a_courriel: false }),
        lead({ dossier: "a", dossier_nom: "ATTIO", siren: "02222222", statut: "contacte", statut_le: ilYA(6) }),
        lead({ dossier: "a", dossier_nom: "ATTIO", siren: "03333333", statut: "interesse" }),
        lead({ dossier: "f", dossier_nom: "VIEUX", siren: "793842634", statut: "identifie" }),
      ],
      vendeurs: [v("04428622", "Nova", "repere"), v("06871111", "DB", "lettre_envoyee"), v("00450550", "Thanet", "pas_vendeur"), v("01111111", "Kimai Limited", "mandat_signe"), v("05555555", "Mill", "interesse")],
    }, { avecEssais: false, envoiOuvert: false, nom, maintenant });
    expect(r.colonnes.approcher.map((a) => [a.nom, a.action, a.bloque])).toEqual([["DB", "Relancer (12 j sans réponse)", false], ["Nova", "Envoyer la lettre", false]]);
    expect(r.colonnes.partant.map((a) => a.action)).toEqual(["Faire signer le mandat"]);
    // Kimai n'apparaît qu'une fois, par son dossier.
    expect(r.colonnes.a_presenter.map((a) => [a.nom, a.action, a.bloque])).toEqual([["KIMAI LTD", "En attente : adresses des décideurs", true]]);
    expect(r.colonnes.interesse.map((a) => a.action)).toEqual(["Relancer GIRAUD LTD"]);
    expect(r.ecartees).toBe(1);
    expect(r.essaisCaches).toBe(1);
    expect(r.aujourdhui.map((a) => a.nom)).toEqual(["ATTIO", "Mill", "Nova", "DB"]);
  });
});
