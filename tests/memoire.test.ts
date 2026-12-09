import { describe, expect, it } from "vitest";
import { apprendre, avecApprentissage, avecMemoire, chaudsPour, chercheCeMetier, issue, juger, signaux, SEUIL_APPRENTISSAGE, type Contexte, type Issue, type Memoire } from "@/lib/memoire";
import { classer, trouverRepreneurs } from "@/lib/repreneurs";
import { lireLecon } from "@/lib/reponses";
import type { Repreneur, Societe } from "@/lib/types";

const maintenant = new Date("2026-12-09T12:00:00Z");
const ctx: Contexte = { codes: ["43320"], libelles: ["Joinery installation"], taille: 24, region: "YH", dossier: "nouveau" };
const vide: Memoire = { oppose: false, passages: [], lecons: [], envies: [] };
const m = (plus: Partial<Memoire>): Memoire => ({ ...vide, ...plus });
const lecon = (plus: Partial<Memoire["lecons"][number]>) => ({ le: "2026-10-01T00:00:00Z", metiers: ["43320"], ...plus });
const passage = (plus: Partial<Memoire["passages"][number]>) => ({ dossier: "ancien", statut: "contacte", le: "2026-10-01T00:00:00Z", contacte: true, metiers: ["43320"], ...plus });

describe("mémoire : ne jamais écrire à l'aveugle", () => {
  it("ne change rien à une société inconnue", () => {
    expect(juger(undefined, ctx, maintenant)).toEqual({ points: 0 });
    expect(juger(vide, ctx, maintenant)).toEqual({ points: 0 });
  });
  it("écarte qui s'est opposé à tout contact", () => {
    expect(juger(m({ oppose: true }), ctx, maintenant).ecarte).toBeTruthy();
    expect(juger(m({ lecons: [lecon({ classement: "stop" })] }), ctx, maintenant).ecarte).toBeTruthy();
  });
  it("respecte la date de retour, puis revient vers lui au bon moment", () => {
    expect(juger(m({ lecons: [lecon({ motif: "moment", revenir_le: "2027-03-01" })] }), ctx, maintenant).ecarte).toMatch(/2027-03-01/);
    const apres = juger(m({ lecons: [lecon({ motif: "moment", revenir_le: "2026-11-01" })] }), ctx, maintenant);
    expect(apres.ecarte).toBeUndefined();
    expect(apres.raison).toMatch(/^Asked Shlomo to get back in touch around November 2026/);
  });
  it("écarte un « pas ce métier » sur le même métier, pas sur un autre", () => {
    const non = m({ lecons: [lecon({ motif: "metier" })] });
    expect(juger(non, ctx, maintenant).ecarte).toBe("a dit non à ce métier");
    expect(juger(non, { ...ctx, codes: ["62020"] }, maintenant).ecarte).toBeUndefined();
  });
  it("écarte un « trop petit » pour une société pas plus grande, pas pour une bien plus grande", () => {
    const non = m({ lecons: [lecon({ motif: "taille_petit", taille: 20 })] });
    expect(juger(non, ctx, maintenant).ecarte).toBeTruthy();
    expect(juger(non, { ...ctx, taille: 80 }, maintenant).ecarte).toBeUndefined();
  });
  it("écarte un « trop loin » dans la même région seulement", () => {
    const non = m({ lecons: [lecon({ motif: "lieu", region: "YH" })] });
    expect(juger(non, ctx, maintenant).ecarte).toBeTruthy();
    expect(juger(non, { ...ctx, region: "LON" }, maintenant).ecarte).toBeUndefined();
  });
  it("oublie une leçon de plus de deux ans", () => {
    expect(juger(m({ lecons: [lecon({ motif: "metier", le: "2024-06-01T00:00:00Z" })] }), ctx, maintenant).ecarte).toBeUndefined();
  });
  it("fait descendre, sans l'écarter, qui n'a pas donné suite sur le même métier cette année", () => {
    const v = juger(m({ passages: [passage({ statut: "sans_suite" })] }), ctx, maintenant);
    expect(v.ecarte).toBeUndefined();
    expect(v.points).toBeLessThan(0);
    expect(v.reserve).toMatch(/Did not follow up/);
  });
});

describe("mémoire : un deal en amène un autre", () => {
  it("fait remonter qui a dit oui sur un dossier du même métier", () => {
    const v = juger(m({ passages: [passage({ statut: "interesse" })] }), ctx, maintenant);
    expect(v.points).toBeGreaterThanOrEqual(10);
    expect(v.raison).toMatch(/^Already in touch with Shlomo: interested in a business like yours/);
  });
  it("ne compte pas le oui donné sur ce même dossier", () => {
    expect(juger(m({ passages: [passage({ statut: "interesse", dossier: "nouveau" })] }), ctx, maintenant).points).toBe(0);
  });
  it("reconnaît une envie d'achat qui parle de ce métier", () => {
    expect(chercheCeMetier("joinery or carpentry firms in Yorkshire", ctx)).toBe(true);
    expect(chercheCeMetier("software companies", ctx)).toBe(false);
    const v = juger(m({ envies: [{ le: "2026-11-01T00:00:00Z", metiers: "Joinery businesses, 20-50 staff" }] }), ctx, maintenant);
    expect(v.raison).toMatch(/^Told Shlomo it wants to buy in your trade/);
  });
  it("choisit les chauds du même métier, sans le vendeur ni les déjà présentés", () => {
    const chauds = [
      { siren: "11111111", nom: "A", le: "2026-11-01", metiers: ["43320"] },
      { siren: "22222222", nom: "B", le: "2026-11-01", metiers: ["62020"] },
      { siren: "33333333", nom: "C", le: "2026-11-01", metiers: [], cherche: "joinery" },
      { siren: "05098701", nom: "Vendeur", le: "2026-11-01", metiers: ["43320"] },
      { siren: "44444444", nom: "Déjà", le: "2026-11-01", metiers: ["43320"] },
    ];
    expect(chaudsPour(chauds, ctx, "05098701", new Set(["44444444"])).map((c) => c.siren)).toEqual(["11111111", "33333333"]);
  });
  it("garde les raisons fortes en tête et borne la note", () => {
    const r = { score: 90, raisons: ["Direct competitor: does the same work as you, according to the web", "Positive net assets"], reserves: [], criteres: [] } as unknown as Repreneur;
    const apres = avecMemoire(r, { points: 12, raison: "Already in touch with Shlomo: x" });
    expect(apres.raisons[1]).toBe("Already in touch with Shlomo: x");
    expect(apres.score).toBe(97);
  });
});

const vendeur: Societe = {
  siren: "05098701", nom: "VENDEUR JOINERY LIMITED", active: true, codeActivite: "43320", ville: "Leeds", departement: "LS", region: "YH",
  trancheEffectif: "2", effectif: "24 employees", anneeCreation: 2004, dirigeants: [], source: "test",
  finances: [{ annee: 2025, actifNet: 500_000, effectif: 24 }],
};
const soc = (siren: string, plus: Partial<Societe> = {}): Societe => ({
  siren, nom: `COMPANY ${siren} LIMITED`, active: true, codeActivite: "43320", ville: "Leeds", departement: "LS", region: "YH",
  trancheEffectif: "3", effectif: "Up to 250 employees", anneeCreation: 1998, dirigeants: [], finances: [], source: "test", ...plus,
});

describe("mémoire dans le classement", () => {
  it("écarte qui a dit non, et garde qui a dit oui même trop gros", () => {
    const geant = soc("99999999", { finances: [{ annee: 2025, effectif: 5000 }] });
    const non = soc("10000001");
    const neutre = soc("10000002");
    const juges = new Map([["10000001", { ecarte: "a dit non à ce métier", points: 0 }], ["99999999", { points: 12, raison: "Already in touch with Shlomo: interested in a business like yours (October 2026)" }]]);
    const liste = classer(vendeur, [{ profil: "departement", societes: [non, neutre, geant] }], 10, new Set(), new Map(), juges);
    expect(liste.map((r) => r.societe.siren)).toEqual(["99999999", "10000002"]);
    expect(liste[0].raisons[0]).toMatch(/^Already in touch with Shlomo/);
    // Sans mémoire, le classement est celui d'avant.
    expect(classer(vendeur, [{ profil: "departement", societes: [non, neutre, geant] }]).map((r) => r.societe.siren).sort()).toEqual(["10000001", "10000002"]);
  });
  it("une recherche sans source de mémoire rend une mémoire vide", async () => {
    expect((await trouverRepreneurs(vendeur, undefined, undefined, [])).memoire).toEqual({ ecartes: 0, chauds: 0 });
  });
});

describe("apprentissage : du comptage, borné, et rien sous le seuil", () => {
  const i = (statut: string, raisons: string[], profil = "Same trade, your area"): Issue => ({ statut, raisons, profil, premier_le: "2026-10-01T00:00:00Z" });
  it("lit l'issue d'un repreneur contacté", () => {
    expect(issue(i("interesse", []), maintenant)).toBe("oui");
    expect(issue(i("sans_suite", []), maintenant)).toBe("non");
    expect(issue(i("contacte", []), maintenant)).toBe("non");
    expect(issue({ ...i("contacte", []), premier_le: "2026-12-01T00:00:00Z" }, maintenant)).toBeNull();
    expect(issue(i("a_repondu", []), maintenant)).toBeNull();
  });
  it("ramène les raisons à des signaux", () => {
    expect(signaux(["Direct competitor: x", "Growing: net assets up 20% since 2022"], "Related trade, your region").sort()).toEqual(["concurrent", "croissance", "metier_voisin", "region"]);
  });
  it("ne bouge rien sous le seuil", () => {
    const a = apprendre([i("interesse", ["Direct competitor: x"]), i("sans_suite", [])], maintenant);
    expect(a.actif).toBe(false);
    expect(Object.values(a.poids).every((p) => p!.points === 0)).toBe(true);
    const r = { score: 50, raisons: ["Direct competitor: x"], reserves: [], criteres: [] } as unknown as Repreneur;
    expect(avecApprentissage(r, a, "Same trade, your area").score).toBe(50);
  });
  it("au-dessus du seuil, une raison qui mène plus souvent au oui gagne des points, bornés", () => {
    const liste: Issue[] = [];
    for (let k = 0; k < 10; k++) liste.push(i(k < 6 ? "interesse" : "sans_suite", ["Direct competitor: x"]));
    for (let k = 0; k < SEUIL_APPRENTISSAGE; k++) liste.push(i(k < 3 ? "interesse" : "sans_suite", [], "Same trade, elsewhere in the UK"));
    const a = apprendre(liste, maintenant);
    expect(a.actif).toBe(true);
    expect(a.poids.concurrent!.points).toBeGreaterThan(0);
    expect(a.poids.loin!.points).toBeLessThan(0);
    expect(Math.abs(a.poids.concurrent!.points)).toBeLessThanOrEqual(6);
  });
});

describe("leçon d'une réponse", () => {
  it("lit le motif, la date de retour et ce qu'il cherche", () => {
    expect(lireLecon('{"classement":"refus","resume":"x","motif":"taille_petit","revenir_dans_mois":null,"cherche":"des imprimeries plus grandes"}', maintenant)).toEqual({ motif: "taille_petit", revenirLe: null, cherche: "des imprimeries plus grandes" });
    expect(lireLecon('{"classement":"refus","motif":null,"revenir_dans_mois":6}', maintenant)).toEqual({ motif: "moment", revenirLe: "2027-06-01", cherche: null });
    expect(lireLecon('{"motif":"n_importe","revenir_dans_mois":99}', maintenant)).toEqual({ motif: null, revenirLe: null, cherche: null });
    expect(lireLecon(null)).toEqual({ motif: null, revenirLe: null, cherche: null });
  });
});
