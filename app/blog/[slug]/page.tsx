import { SITE } from "@/lib/marque";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pied } from "../../composants/Pied";
import { ARTICLES, articleDe, articlesLies, dateLisible } from "@/lib/blog";
import { enJsonLd } from "@/lib/donnees-structurees";
import { Logo } from "@/app/composants/Logo";

export const dynamicParams = false;
export const generateStaticParams = () => ARTICLES.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = articleDe((await params).slug);
  if (!a) return {};
  const chemin = `/blog/${a.slug}`;
  const titre = a.titreSeo ?? a.titre;
  const description = a.descriptionSeo ?? a.description;
  return {
    title: `${titre} — Shlomo AI`,
    description,
    alternates: { canonical: chemin },
    openGraph: { type: "article", title: titre, description, url: chemin, publishedTime: a.publie, images: ["/opengraph-image"] },
  };
}

/** Un article du blog : texte, renvois numérotés [n] vers les sources listées en bas. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const a = articleDe((await params).slug);
  if (!a) notFound();
  const donnees = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: a.titre,
    description: a.description,
    datePublished: a.publie,
    dateModified: a.publie,
    inLanguage: "en-GB",
    url: `${SITE}/blog/${a.slug}`,
    mainEntityOfPage: `${SITE}/blog/${a.slug}`,
    author: { "@id": `${SITE}/#organisation` },
    publisher: { "@id": `${SITE}/#organisation` },
    citation: a.sources.map((s) => s.url),
  };
  const fil = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Shlomo AI", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` },
      { "@type": "ListItem", position: 3, name: a.titre, item: `${SITE}/blog/${a.slug}` },
    ],
  };
  return (
    <div className="page epure blanc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(donnees) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(fil) }} />
      <header className="haut"><a className="logo" href="/"><Logo /></a></header>
      <div className="corps seul contrat-page">
        <main className="resultat">
          <div>
            <p className="date"><a href="/blog">Blog</a> · {a.theme} · {dateLisible(a.publie)}</p>
            <h1>{a.titre}</h1>
            <p className="sous">{a.chapeau}</p>
          </div>
          <article className="contrat legal">
            {a.sections.map((s, i) => (
              <section key={i}>
                {s.titre && <h2>{s.titre}</h2>}
                {s.paragraphes.map((p, j) => <p key={j}>{p}</p>)}
                {s.liste && <ul>{s.liste.map((l) => <li key={l}>{l}</li>)}</ul>}
              </section>
            ))}
            {a.avertissement && <p className="message alerte-douce">{a.avertissement}</p>}
            {a.outil && <p><a className="bouton" href={a.outil.href}>{a.outil.texte}</a></p>}
            <section>
              <h2>Sources</h2>
              <ol>
                {a.sources.map((s) => (
                  <li key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.titre}</a>, {s.editeur}</li>
                ))}
              </ol>
            </section>
            <section>
              <h2>Read next</h2>
              <ul>
                {articlesLies(a.slug).map((x) => (
                  <li key={x.slug}><a href={`/blog/${x.slug}`}>{x.titre}</a></li>
                ))}
              </ul>
            </section>
            {a.theme === "For brokers" ? (
              <section>
                <h2>Are you a UK business broker?</h2>
                <p>Shlomo brings you owners who want to sell, with the signatory checked and the file started. No upfront fee; you share part of your fee only on completion.</p>
                <p><a className="bouton" href="/brokers">See how it works for brokers</a></p>
              </section>
            ) : (
              <section>
                <h2>Thinking of selling your company?</h2>
                <p>Shlomo shows you which companies could have a reason to buy yours, from your website or company number. It is free and commits you to nothing.</p>
                <p><a className="bouton" href="/#q">Find my buyers</a></p>
              </section>
            )}
          </article>
          <Pied />
        </main>
      </div>
    </div>
  );
}
