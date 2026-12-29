import { SITE } from "@/lib/marque";
import type { MetadataRoute } from "next";
import { ARTICLES } from "@/lib/blog";

/** Les pages publiques de shlomo.uk, pour Google et Bing. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE;
  const pages: [string, number][] = [
    ["/", 1],
    ["/brokers", 0.9],
    ["/buy", 0.8],
    ["/explore", 0.8],
    ["/what-is-my-business-worth", 0.8],
    ["/blog", 0.7],
    ["/a-propos", 0.6],
    ["/accountant", 0.5],
    ["/mentions-legales", 0.2],
    ["/confidentialite", 0.2],
    ["/conditions", 0.2],
  ];
  return [
    ...pages.map(([chemin, priority]) => ({ url: base + chemin, changeFrequency: "weekly" as const, priority })),
    ...ARTICLES.map((a) => ({ url: `${base}/blog/${a.slug}`, lastModified: a.publie, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
