import { describe, expect, it } from "vitest";
import { cheminRobot, robotDe } from "@/lib/robots-ia";
import { enJsonLd, faq, grapheDuSite } from "@/lib/donnees-structurees";
import robots from "@/app/robots";
import { GET } from "@/app/llms.txt/route";

describe("robots des moteurs et des IA", () => {
  it("reconnaît les robots de recherche des IA, du plus précis au plus général", () => {
    expect(robotDe("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot")).toBe("ChatGPT (recherche)");
    expect(robotDe("Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)")).toBe("OpenAI (entraînement)");
    expect(robotDe("Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)")).toBe("Claude (recherche)");
    expect(robotDe("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")).toBe("Claude (entraînement)");
    expect(robotDe("Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)")).toBe("Perplexity (recherche)");
    expect(robotDe("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe("Google");
    expect(robotDe("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)")).toBe("Bing (et Copilot, ChatGPT)");
  });
  it("ne note jamais une personne", () => {
    expect(robotDe("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15")).toBeNull();
    expect(robotDe("")).toBeNull();
    expect(robotDe(null)).toBeNull();
  });
  it("garde un chemin propre et court", () => {
    expect(cheminRobot("/brokers/?ref=x")).toBe("/brokers");
    expect(cheminRobot("/")).toBe("/");
    expect(cheminRobot("/" + "a".repeat(80)).length).toBe(40);
  });
  it("ouvre le site aux robots nommés et laisse les pages internes fermées", () => {
    const r = robots();
    const regles = Array.isArray(r.rules) ? r.rules : [r.rules];
    const nommes = regles.flatMap((x) => (Array.isArray(x.userAgent) ? x.userAgent : [x.userAgent]));
    for (const nom of ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Googlebot", "Bingbot", "*"]) expect(nommes).toContain(nom);
    for (const x of regles) expect(x.disallow).toContain("/pilotage");
    expect(r.sitemap).toBe("https://shlomo.uk/sitemap.xml");
  });
});

describe("données structurées et llms.txt", () => {
  it("décrit Shlomo sans note, avis ni raison sociale inventés", () => {
    const texte = JSON.stringify(grapheDuSite());
    expect(texte).toContain("Shlomo AI");
    expect(texte).not.toMatch(/aggregateRating|review|Ltd|Limited/);
  });
  it("reprend les questions de la page mot pour mot", () => {
    const f = faq([["Q ?", "R."]]);
    expect(f.mainEntity[0]).toEqual({ "@type": "Question", name: "Q ?", acceptedAnswer: { "@type": "Answer", text: "R." } });
  });
  it("échappe tout ce qui pourrait fermer la balise script", () => {
    expect(enJsonLd({ a: "</script><b>" })).not.toContain("</script>");
  });
  it("llms.txt dit la vérité sur l'état du service", async () => {
    const texte = await GET().text();
    expect(texte).toMatch(/^# Shlomo AI/);
    expect(texte).toContain("No sale has been completed through Shlomo yet");
    expect(texte).toContain("https://shlomo.uk/brokers");
    expect(texte).not.toMatch(/free forever|for ever/i);
  });
  it("llms.txt répond aux questions témoins et ne renvoie qu'à des articles qui existent", async () => {
    const texte = await GET().text();
    expect(texte).toContain("## Short answers to common questions");
    expect(texte).toMatch(/AI tool that finds buyers for a UK limited company/);
    const { ARTICLES } = await import("@/lib/blog");
    const slugs = new Set(ARTICLES.map((a) => a.slug));
    const reponses = texte.split("## Short answers")[1].split("## Pages")[0];
    for (const m of reponses.matchAll(/shlomo\.uk\/blog\/([a-z0-9-]+)/g)) expect(slugs.has(m[1])).toBe(true);
  });
});

describe("chaque page publique a sa propre description et son adresse canonique", () => {
  it("pages légales, analyse et page de lien de suivi", async () => {
    const pages: [string, string][] = [
      ["@/app/conditions/page", "/conditions"],
      ["@/app/confidentialite/page", "/confidentialite"],
      ["@/app/mentions-legales/page", "/mentions-legales"],
      ["@/app/explore/layout", "/explore"],
      ["@/app/accountant/page", "/accountant"],
      ["@/app/a-propos/page", "/a-propos"],
      ["@/app/brokers/page", "/brokers"],
      ["@/app/buy/page", "/buy"],
    ];
    const vues = new Set<string>();
    for (const [module, chemin] of pages) {
      const { metadata } = await import(/* @vite-ignore */ module);
      expect(metadata.description, module).toBeTruthy();
      expect(vues.has(metadata.description), `${module} : description déjà prise`).toBe(false);
      vues.add(metadata.description);
      expect(metadata.alternates?.canonical, module).toBe(chemin);
    }
    const { metadata } = await import("@/app/retrouver/layout");
    expect(metadata.robots).toMatchObject({ index: false });
  });
});

describe("Shlomo AI se définit sans ambiguïté pour les IA de recherche", () => {
  it("l'organisation dit ce qu'elle est (un service, pas une personne)", () => {
    const g = JSON.stringify(grapheDuSite());
    expect(g).toContain("disambiguatingDescription");
    expect(g).toMatch(/not a person/);
  });
});
