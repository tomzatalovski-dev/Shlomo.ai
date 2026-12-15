import { beforeEach, describe, expect, it, vi } from "vitest";

const ecrire = vi.fn<(consigne: string, contenu: string) => Promise<string | null>>();
vi.mock("@/lib/ia", () => ({ ecrire: (consigne: string, contenu: string) => ecrire(consigne, contenu) }));

import { avecPage, lignePage, repondre, SIGNATURE } from "@/lib/negociation/negociateur";
import { verifier, type Dossier } from "@/lib/negociation/gardefous";
import { texteManuel, VERSION } from "@/lib/negociation/manuel";
import { composerRelanceConversation } from "@/lib/orchestre";

const LIEN = "https://shlomo.uk/r/3f9a-1c0b-77de";
const dossier: Dossier = {
  vendeur: { nom: "HARGREAVE JOINERY LTD", ville: "HARROGATE", site: "hargreavejoinery.co.uk" },
  activite: "Commercial joinery",
  region: "Yorkshire and The Humber",
  effectif: "10 to 19 employees",
  fourchette: null,
  accordSigne: false,
  repreneursActifs: 1,
  offresRecues: 0,
  echeance: null,
  lienPage: LIEN,
};
const ia = (o: object) => JSON.stringify(o);
const oui = [{ de: "shlomo" as const, texte: "Dear Jo,\n\nA joinery business…" }, { de: "repreneur" as const, texte: "Yes, interested." }];

beforeEach(() => ecrire.mockReset());

describe("le négociateur tient la promesse du « yes »", () => {
  it("pose la page du repreneur sous sa réponse, sans que l'IA écrive d'adresse", async () => {
    ecrire.mockResolvedValueOnce(ia({ situation: "First interest", lecture: "Wants the profile.", reponse: "Thank you. The business would give you a trained team in your region. Signing the short agreement on your page gives you the name once the owner agrees." }));
    const r = await repondre(dossier, oui);
    expect(r.repli).toBe(false);
    expect(r.texte).toContain(`one-minute confidentiality agreement: ${LIEN}`);
    expect(r.texte.endsWith(SIGNATURE)).toBe(true);
    // Le texte complet repasse les garde-fous du poste sans faute grave.
    expect(verifier(r.texte.replace(SIGNATURE, ""), dossier, "Yes, interested.").filter((f) => f.grave)).toEqual([]);
  });

  it("donne au négociateur l'existence de la page, jamais son adresse", async () => {
    ecrire.mockResolvedValueOnce(ia({ situation: "First interest", lecture: "", reponse: "Thank you for your reply, here is the next step on your page." }));
    await repondre(dossier, oui);
    const [, contenu] = ecrire.mock.calls[0];
    expect(contenu).toContain("page_for_this_buyer");
    expect(contenu).not.toContain(LIEN);
  });

  it("ne renvoie pas la page à qui refuse", async () => {
    ecrire.mockResolvedValueOnce(ia({ situation: "They decline", lecture: "", reponse: "Thank you for letting me know. What would have made this of interest? We will not contact you again about this business." }));
    const r = await repondre(dossier, [...oui.slice(0, 1), { de: "repreneur", texte: "Not for us." }]);
    expect(r.texte).not.toContain(LIEN);
  });

  it("arrête une adresse web écrite par l'IA et retente", async () => {
    ecrire
      .mockResolvedValueOnce(ia({ situation: "First interest", lecture: "", reponse: "Thank you. Have a look at www.hargreave-example.co.uk for more before signing." }))
      .mockResolvedValueOnce(ia({ situation: "First interest", lecture: "", reponse: "Thank you. Signing the agreement on your page gives you the name once the owner agrees." }));
    const r = await repondre(dossier, oui);
    expect(r.arretees.map((f) => f.regle)).toContain("lien");
    expect(r.texte).not.toContain("www.");
    expect(r.texte).toContain(LIEN);
  });

  it("répond d'attente, page comprise, quand l'IA échoue deux fois", async () => {
    ecrire.mockResolvedValue(null);
    const r = await repondre(dossier, oui);
    expect(r.repli).toBe(true);
    expect(r.texte).toContain(LIEN);
  });

  it("adapte la ligne à l'étape de l'accord", () => {
    expect(lignePage({ ...dossier, accordEnAttente: true })).toMatch(/name will appear/);
    expect(lignePage({ ...dossier, accordSigne: true })).toMatch(/documents/);
    expect(lignePage({ ...dossier, lienPage: undefined })).toBeNull();
    expect(avecPage(`See ${LIEN}`, dossier)).toBe(`See ${LIEN}`);
  });
});

describe("garde-fou des liens", () => {
  it("laisse passer la page du repreneur, arrête toute autre adresse", () => {
    const regles = (t: string, d: Dossier = dossier) => verifier(t, d).map((f) => f.regle);
    expect(regles(`Your page: ${LIEN}.`)).not.toContain("lien");
    expect(regles("See https://example.com/x")).toContain("lien");
    expect(regles(`Your page: ${LIEN}`, { ...dossier, lienPage: undefined })).toContain("lien");
  });
});

describe("manuel 0.6", () => {
  it("ne pousse plus l'appel de lui-même", () => {
    expect(VERSION).toBe("0.6");
    const m = texteManuel();
    expect(m).not.toMatch(/Offer a (short )?call|Get a fifteen-minute phone call|fix the call/i);
    expect(m).toMatch(/Do not propose a call or a meeting yourself/);
  });
  it("la relance d'une conversation ne propose pas d'appel et donne la page", () => {
    const t = composerRelanceConversation("a_repondu", 1, "Jo Bloggs", LIEN);
    expect(t).not.toMatch(/call/i);
    expect(t).toContain(LIEN);
  });
});
