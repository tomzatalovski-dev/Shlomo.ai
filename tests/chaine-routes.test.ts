import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as signer } from "@/app/api/mandat/route";
import { GET as atelier } from "@/app/api/atelier/route";
import { scellerListe } from "@/lib/liste-vue";

/**
 * Les vraies routes de signature et de préparation, avec une base, un registre et un service de courriel factices :
 * aucun appel ne sort. On vérifie ce qui compte pour le vendeur, de la liste vue à la liste signée puis préparée.
 */
const JETON = "33333333-3333-4333-8333-333333333333";
const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });
let rpc: { nom: string; corps: Record<string, unknown> }[] = [];
let registre: string[] = [];
let courriels: { to: string[]; subject: string; text: string }[] = [];
let prises: Set<string>;

const presentation = (siren: string, rang: number) => ({ siren, nom: `BUYER ${rang} LTD`, rang, raisons: ["Same trade"], statut: "identifie", exclu: false, presente_le: "2026-12-29", canal: null as string | null, message: null as string | null });
let presentations = [presentation("01111111", 1), presentation("02222222", 2)];

beforeEach(() => {
  rpc = []; registre = []; courriels = []; prises = new Set();
  presentations = [presentation("01111111", 1), presentation("02222222", 2)];
  vi.stubEnv("COMPANIES_HOUSE_API_KEY", "x");
  vi.stubEnv("CLE_SERVEUR", "secret-de-test");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("RESEND_API_KEY", "x");
  vi.stubEnv("COURRIEL_EXPEDITEUR", "essai@example.com");
  vi.stubEnv("COURRIEL_EQUIPE", "equipe@example.com");
  vi.stubGlobal("fetch", async (adresse: string | URL, init?: RequestInit) => {
    const url = new URL(String(adresse));
    const corps = typeof init?.body === "string" ? JSON.parse(init.body) : {};
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const nom = url.pathname.split("/").at(-1)!;
      rpc.push({ nom, corps });
      if (nom === "signer_mandat") return json(JETON);
      if (nom === "compter_appel") {
        if (corps.p_max !== 1) return json(true);
        const libre = !prises.has(corps.p_cle);
        prises.add(corps.p_cle);
        return json(libre);
      }
      if (nom === "lire_suivi") return json({ societe: { siren: "05098701", nom: "SELLER LTD" }, fiche: { ville: "Walsall", activite: "Joinery", effectif: "20 to 49 employees" }, mandat: { signataire: "John Smith", signe_le: "2026-12-29", autorisation_approche: true, version: "1" }, presentations, evenements: [] });
      if (nom === "enregistrer_approche") {
        const p = presentations.find((x) => x.siren === corps.p_siren)!;
        p.canal = "a_envoyer"; p.message = "prêt";
        return json(true);
      }
      if (nom === "lire_travail") return json({});
      if (nom === "lire_concurrents") return json([]);
      if (nom.startsWith("lire_")) return json(null, 404);
      return json(true);
    }
    if (url.hostname === "api.resend.com") { courriels.push(corps); return json({ id: "1" }); }
    registre.push(url.pathname);
    const [, , numero, quoi] = url.pathname.split("/");
    if (url.pathname.startsWith("/advanced-search")) return json({ items: [], hits: 5000 });
    if (!quoi) return json({ company_name: numero === "05098701" ? "SELLER LTD" : `BUYER ${numero}`, company_number: numero, company_status: "active", type: "ltd", date_of_creation: "1990-01-01", sic_codes: ["16230"], registered_office_address: { locality: "Walsall", postal_code: "WS1 1AA" } });
    if (quoi === "officers") return json({ items: [{ name: "SMITH, John", officer_role: "director", appointed_on: "1990-01-01" }] });
    return json({ items: [] });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const demande = (corps: unknown, ip: string) => new Request("https://shlomo.uk/api/mandat", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify(corps) });
const vue = { repreneurs: [{ rang: 1, nom: "BUYER 1 LTD", siren: "01111111", profil: "Same trade", score: 80, raisons: ["Same trade"] }], examinees: 40 };
const base = { siren: "05098701", signataire: "John Smith", courriel: "john@example.com", autorisation: true, metiers: JSON.stringify([{ code: "16230", libelle: "Joinery", lien: "meme" }]) };

describe("signature", () => {
  it("signe la liste vue, sans refaire la recherche, et prévient le vendeur et l'équipe", async () => {
    const rep = await signer(demande({ ...base, liste: scellerListe("05098701", vue) }, "10.0.0.1"));
    expect(await rep.json()).toEqual({ jeton: JETON });
    expect(JSON.stringify(rpc.find((x) => x.nom === "signer_mandat")!.corps)).toContain("BUYER 1 LTD");
    // Une seule question au moteur de recherche du registre : combien de sociétés font ce métier (règle des métiers rares).
    expect(registre.filter((x) => x.startsWith("/advanced-search")).length).toBeLessThanOrEqual(1);
    expect(courriels.map((c) => c.to[0])).toEqual(["john@example.com", "equipe@example.com"]);
    expect(rpc.some((x) => x.nom === "enregistrer_mesure" && x.corps.p_etape === "mandat_signe" && /^[0-9a-f-]{9,36}$/.test(String(x.corps.p_cle)))).toBe(true);
  });
  it("refait la recherche si la liste a été trafiquée, et ne signe rien si elle ne trouve personne", async () => {
    const s = scellerListe("05098701", vue)!;
    const rep = await signer(demande({ ...base, liste: `${s.slice(0, -4)}AAAA` }, "10.0.0.2"));
    expect(rep.status).toBe(409);
    expect(rpc.some((x) => x.nom === "signer_mandat")).toBe(false);
  });
  it("refuse toujours un nom qui n'est pas au registre", async () => {
    const rep = await signer(demande({ ...base, signataire: "Wrong Name", liste: scellerListe("05098701", vue) }, "10.0.0.3"));
    expect(rep.status).toBe(403);
    expect(rpc.some((x) => x.nom === "signer_mandat")).toBe(false);
  });
});

describe("préparation des approches", () => {
  const ouvrir = (ip: string) => atelier(new Request(`https://shlomo.uk/api/atelier?d=${JETON}`, { headers: { "x-forwarded-for": ip } }));
  const approches = () => rpc.filter((x) => x.nom === "enregistrer_approche").map((x) => x.corps.p_siren).sort();
  it("prépare chaque repreneur une fois et finit", async () => {
    const texte = await (await ouvrir("10.0.0.4")).text();
    expect(approches()).toEqual(["01111111", "02222222"]);
    expect(texte).toContain('"type":"fin"');
  });
  it("va au bout quand le vendeur ferme la page tout de suite", async () => {
    const lecteur = (await ouvrir("10.0.0.5")).body!.getReader();
    await lecteur.read();
    await lecteur.cancel();
    await vi.waitFor(() => expect(rpc.some((x) => x.corps.p_etape === "approches_pretes")).toBe(true), 4000);
    expect(approches()).toEqual(["01111111", "02222222"]);
  });
  it("deux pages ouvertes en même temps ne préparent pas deux fois", async () => {
    vi.useFakeTimers();
    const deux = Promise.all([ouvrir("10.0.0.6").then((r) => r.text()), ouvrir("10.0.0.7").then((r) => r.text())]);
    await vi.advanceTimersByTimeAsync(30_000);
    const textes = await deux;
    vi.useRealTimers();
    expect(approches()).toEqual(["01111111", "02222222"]);
    for (const t of textes) { expect(t.match(/"type":"pret"/g)).toHaveLength(2); expect(t).toContain('"type":"fin"'); }
  });
});
