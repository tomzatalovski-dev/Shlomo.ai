import { describe, expect, it } from "vitest";
import { choisirSociete, correspondance, nomsCandidats, normaliser } from "@/lib/identite";
import { composerMetiers, lireMetiers, nettoyerMetiers } from "@/lib/metiers";
import type { Societe } from "@/lib/types";

const soc = (siren: string, nom: string, plus: Partial<Societe> = {}): Societe => ({ siren, nom, active: true, dirigeants: [], finances: [], source: "test", ...plus });

describe("retrouver la société du site", () => {
  it("normalise les noms", () => {
    expect(normaliser("La Fourche Limited")).toBe("lafourche");
    expect(normaliser("THE LEEDS JOINERY CO. LTD")).toBe("leedsjoinery");
    expect(normaliser("Société Générale d'Électricité")).toBe("societegeneraledelectricite");
  });
  it("tire des noms du titre et du domaine", () => {
    expect(nomsCandidats("www.la-fourche.fr", "La Fourche | Épicerie bio en ligne")).toEqual(["La Fourche", "Épicerie bio en ligne"].slice(0, 2));
    expect(nomsCandidats("atelier-morel.fr", undefined, "Atelier Morel SARL")[0]).toBe("Atelier Morel SARL");
  });
  it("n'est sûre que si le nom est exact et l'adresse sur le site", () => {
    const bonne = soc("111111118", "ATELIER MOREL", { codePostal: "74000", ville: "ANNECY" });
    const homonyme = soc("222222226", "ATELIER MOREL ET FILS", { codePostal: "33000", ville: "BORDEAUX" });
    const fiches = [{ candidat: "Atelier Morel", societes: [homonyme, bonne] }];
    expect(choisirSociete(fiches, "Atelier Morel, 12 rue du Lac, 74000 Annecy").sure?.siren).toBe("111111118");
    const sansAdresse = choisirSociete(fiches, "Menuiserie sur mesure");
    expect(sansAdresse.sure).toBeUndefined();
    expect(sansAdresse.propositions.map((p) => p.siren)).toEqual(["111111118"]);
    const homonymes = [1, 2, 3, 4].map((i) => soc(`90000000${i}`, "ALAN"));
    expect(choisirSociete([{ candidat: "Alan", societes: homonymes }], "Assurance santé").propositions).toEqual([]);
  });
  it("ne propose pas une société sans rapport ni un indépendant", () => {
    expect(correspondance(soc("1", "BOULANGERIE DUPONT"), "Atelier Morel", "")).toBe(0);
    expect(choisirSociete([{ candidat: "Morel", societes: [soc("333333334", "MOREL", { entrepreneurIndividuel: true })] }], "").propositions).toEqual([]);
  });
  it("reconnaît le sigle entre parenthèses", () => {
    expect(correspondance(soc("1", "SOCIETE NOUVELLE DE DISTRIBUTION (LA FOURCHE)"), "La Fourche", "")).toBe(3);
  });
});

describe("activités où chercher", () => {
  it("rejette les codes mal formés et limite à quatre", () => {
    const liste = nettoyerMetiers([{ code: "62012", libelle: "Programmation <b>", lien: "meme" }, { code: "6201" }, { code: "58290" }, { code: "62020" }, { code: "63110" }, { code: "70229" }]);
    expect(liste.map((m) => m.code)).toEqual(["62012", "58290", "62020", "63110"]);
    expect(liste[0]).toEqual({ code: "62012", libelle: "Programmation b", lien: "meme" });
    expect(liste[1].lien).toBe("voisin");
  });
  it("suit l'IA quand elle écarte un code administratif, garde le registre sinon", () => {
    expect(composerMetiers("82110", [{ code: "62012", libelle: "", lien: "meme" }]).map((m) => m.code)).toEqual(["62012"]);
    expect(composerMetiers("43320", [{ code: "43910", libelle: "", lien: "voisin" }]).map((m) => m.code)).toEqual(["43320", "43910"]);
    expect(composerMetiers("43320", [])).toEqual([{ code: "43320", libelle: "", lien: "meme" }]);
    // Barry Ives : 49410 déclaré, l'IA ajoute 45200 (entretien de véhicules) comme « même métier » : il devient voisin.
    expect(composerMetiers("49410", [{ code: "49410", libelle: "", lien: "meme" }, { code: "45200", libelle: "", lien: "meme" }]).map((m) => `${m.code}:${m.lien}`)).toEqual(["49410:meme", "45200:voisin"]);
    // Glentons : deux codes déclarés, tous deux gardés « même métier ».
    expect(composerMetiers("10710", [{ code: "10710", libelle: "", lien: "meme" }, { code: "47240", libelle: "", lien: "meme" }], ["10710", "47240"]).map((m) => m.lien)).toEqual(["meme", "meme"]);
    expect(composerMetiers("10710", [{ code: "10710", libelle: "", lien: "meme" }, { code: "10720", libelle: "", lien: "meme" }, { code: "47240", libelle: "", lien: "voisin" }], ["10710", "47240"]).map((m) => `${m.code}:${m.lien}`)).toEqual(["10710:meme", "47240:meme", "10720:voisin"]);
  });
  it("revient au code du registre si le paramètre est absent ou illisible", () => {
    expect(lireMetiers("pas du json", "43320")).toEqual([{ code: "43320", libelle: "", lien: "meme" }]);
    expect(lireMetiers(null, undefined)).toEqual([]);
    expect(lireMetiers(JSON.stringify([{ code: "43910", lien: "voisin" }, { code: "43320", lien: "meme" }]), "43320").map((m) => m.code)).toEqual(["43320", "43910"]);
  });
});
