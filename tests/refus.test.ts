import { describe, expect, it } from "vitest";
import { ajusterRecherche, contexteDeRetour, dansMois, lireRefus } from "@/lib/refus";
import { lireClassement } from "@/lib/reponses";
import { enAnglais } from "@/lib/journal";
import { messageModele } from "@/lib/approche";

const maintenant = new Date("2026-12-09T20:00:00Z");

describe("chaque non nous apprend", () => {
  it("garde la raison et la date de retour d'un refus", () => {
    const lu = lireClassement('{"classement":"refus","resume":"Pas avant l\'été","raison":"pas_maintenant","retour":"2027-06-01","envie":""}', maintenant);
    expect(lu.classement).toBe("refus");
    expect(lu.refus).toEqual({ raison: "pas_maintenant", retour: "2027-06-01", envie: null });
  });

  it("« pas maintenant » sans date : retour dans six mois", () => {
    expect(lireRefus({ raison: "pas_maintenant", retour: "" }, maintenant).retour).toBe("2027-06-09");
    expect(dansMois(new Date("2026-08-31T00:00:00Z"), 6)).toBe("2027-02-28");
  });

  it("refuse une date passée ou trop lointaine, et une raison inventée", () => {
    expect(lireRefus({ raison: "trop_loin", retour: "2025-01-01" }, maintenant).retour).toBeNull();
    expect(lireRefus({ raison: "prix", retour: "2031-01-01" }, maintenant).retour).toBeNull();
    expect(lireRefus({ raison: "fatigue" }, maintenant)).toEqual({ raison: "autre", retour: null, envie: null });
    expect(lireRefus(null, maintenant).raison).toBe("autre");
  });

  it("garde ce qu'il achèterait, seulement pour « autre envie »", () => {
    expect(lireRefus({ raison: "autre_envie", envie: "Une boulangerie de plus de 20 salariés dans le Nord" }, maintenant).envie).toBe("Une boulangerie de plus de 20 salariés dans le Nord");
    expect(lireRefus({ raison: "prix", envie: "rien" }, maintenant).envie).toBeNull();
  });

  it("n'ajoute rien aux autres classements", () => {
    expect(lireClassement('{"classement":"positive","resume":"Veut un appel"}')).toEqual({ classement: "positive", resume: "Veut un appel" });
  });

  it("ajuste la recherche à partir de deux refus pour la même raison", () => {
    expect(ajusterRecherche(["pas_notre_metier", null, "trop_loin"])).toEqual({ sansVoisins: false, procheDAbord: false });
    expect(ajusterRecherche(["pas_notre_metier", "pas_notre_metier", "trop_loin", "trop_loin"])).toEqual({ sansVoisins: true, procheDAbord: true });
  });

  it("le message de recontact dit que ce n'est pas un premier contact", () => {
    expect(contexteDeRetour({ deja_contacte_le: "2026-03-14T10:00:00Z", raison_refus: "pas_maintenant" })).toBe("Shlomo wrote to the reader about this business in March 2026; they replied that the timing was not right then.");
    expect(contexteDeRetour({ deja_contacte_le: "2026-03-14T10:00:00Z" })).toBe("Shlomo wrote to the reader about this business in March 2026; they did not reply.");
    expect(contexteDeRetour({})).toBeNull();
    const m = messageModele({ repreneur: "X", raisons: [], interdits: [], retour: "Shlomo wrote…" });
    expect(m.split("\n\n")[1]).toBe("We wrote to you about this business a while ago, and I am coming back to you now.");
    expect(messageModele({ repreneur: "X", raisons: [], interdits: [] })).not.toContain("coming back");
  });

  it("dit au vendeur la raison et le retour, en anglais", () => {
    expect(enAnglais("ACME LTD : raison du refus, pas le bon moment")).toBe("Acme Ltd: reason given, not the right time (Shlomo will come back to them)");
    expect(enAnglais("Retour prévu : Shlomo reprend contact avec ACME LTD")).toBe("Planned return: Shlomo is getting back in touch with Acme Ltd");
    expect(enAnglais("Recherche continue : 4 nouveaux repreneurs ajoutés, il restait 3 pistes en cours, 312 sociétés examinées")).toBe("Continuous search: 4 new buyers added (3 leads were still active; 312 companies examined)");
  });
});
