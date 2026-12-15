import { describe, expect, it } from "vitest";
import { ARTICLES, dateLisible } from "@/lib/blog";
import { cheminCompte } from "@/lib/audience";
import sitemap from "@/app/sitemap";
import { GET } from "@/app/llms.txt/route";

describe("blog", () => {
  it("chaque renvoi [n] pointe vers une source qui existe, et chaque source est citée", () => {
    for (const a of ARTICLES) {
      const texte = [a.chapeau, ...a.sections.flatMap((s) => [...s.paragraphes, ...(s.liste ?? [])])].join(" ");
      const renvois = [...texte.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
      for (const n of renvois) expect(n, `${a.slug} [${n}]`).toBeLessThanOrEqual(a.sources.length);
      for (let n = 1; n <= a.sources.length; n++) expect(renvois, `${a.slug} source ${n} jamais citée`).toContain(n);
      for (const s of a.sources) expect(s.url).toMatch(/^https:\/\//);
    }
  });
  it("les articles sur de vraies ventes disent que Shlomo n'y a pas pris part", () => {
    for (const a of ARTICLES.filter((x) => x.theme === "UK deals")) expect(a.avertissement).toMatch(/not involved/);
  });
  it("chaque article parle du métier : vendre sa société ou trouver des mandats", () => {
    for (const a of ARTICLES) expect(JSON.stringify(a)).toMatch(/sell|buyer|broker/i);
  });
  it("rien de faux sur Shlomo : pas de vente conclue ni de promesse « gratuit pour toujours »", () => {
    const tout = JSON.stringify(ARTICLES);
    expect(tout).not.toMatch(/free forever|for ever|Shlomo (has )?(sold|completed|closed) /i);
    for (const a of ARTICLES) if (/Shlomo AI, which publishes/.test(JSON.stringify(a))) expect(JSON.stringify(a)).toContain("no sale has yet been completed");
  });
  it("adresses courtes et uniques, comptées par le compteur de visites, présentes dans le plan du site et llms.txt", async () => {
    const slugs = ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const plan = sitemap().map((p) => p.url);
    const llms = await GET().text();
    for (const s of slugs) {
      expect(s).toMatch(/^[a-z0-9-]{1,34}$/);
      expect(cheminCompte(`/blog/${s}`)).toBe(`/blog/${s}`);
      expect(plan).toContain(`https://shlomo.uk/blog/${s}`);
      expect(llms).toContain(`https://shlomo.uk/blog/${s}`);
    }
    expect(cheminCompte("/blog")).toBe("/blog");
    expect(cheminCompte("/blog/../pilotage")).toBeNull();
  });
  it("date en anglais britannique", () => {
    expect(dateLisible("2026-12-15")).toBe("15 December 2026");
  });
});
