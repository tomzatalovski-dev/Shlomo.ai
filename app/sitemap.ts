import type { MetadataRoute } from "next";

/** Les pages publiques de shlomo.uk, pour Google et Bing. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://shlomo.uk";
  const pages: [string, number][] = [
    ["/", 1],
    ["/brokers", 0.9],
    ["/explore", 0.8],
    ["/a-propos", 0.6],
    ["/accountant", 0.5],
    ["/mentions-legales", 0.2],
    ["/confidentialite", 0.2],
    ["/conditions", 0.2],
  ];
  return pages.map(([chemin, priority]) => ({ url: base + chemin, changeFrequency: "weekly", priority }));
}
