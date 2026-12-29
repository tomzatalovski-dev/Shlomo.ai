import { SITE } from "@/lib/marque";
import type { Metadata } from "next";
import { Pied } from "../composants/Pied";
import { ARTICLES, dateLisible } from "@/lib/blog";
import { enJsonLd } from "@/lib/donnees-structurees";
import { Logo } from "@/app/composants/Logo";

export const metadata: Metadata = {
  title: "Blog: selling a UK company, buyers, tax and AI — Shlomo AI",
  description: "Practical articles for owners of UK companies who are thinking of selling, and for business brokers: buyers, tax deadlines, deals and AI. Every figure sourced.",
  alternates: { canonical: "/blog" },
  openGraph: { title: "Shlomo AI blog", description: "AI, business and the biggest company sales in the UK and US, with every figure sourced.", url: "/blog", images: ["/opengraph-image"] },
};

/** Liste des articles du blog, du plus récent au plus ancien. */
export default function Page() {
  const liste = [...ARTICLES].sort((a, b) => b.publie.localeCompare(a.publie));
  const donnees = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Shlomo AI blog",
    url: `${SITE}/blog`,
    publisher: { "@id": `${SITE}/#organisation` },
    blogPost: liste.map((a) => ({ "@type": "BlogPosting", headline: a.titre, url: `${SITE}/blog/${a.slug}`, datePublished: a.publie })),
  };
  return (
    <div className="page epure blanc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(donnees) }} />
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <h1>Blog.</h1>
            <p className="sous">For owners of UK companies who are thinking of selling, and for the brokers who sell them. Every figure links to its source.</p>
          </div>
          <article className="contrat legal">
            {liste.map((a) => (
              <section key={a.slug}>
                <h2><a href={`/blog/${a.slug}`}>{a.titre}</a></h2>
                <p className="date">{a.theme} · {dateLisible(a.publie)}</p>
                <p>{a.description}</p>
              </section>
            ))}
          </article>
          <Pied />
        </main>
      </div>
    </div>
  );
}
