import { SITE } from "@/lib/marque";
import type { Metadata } from "next";
import "./globals.css";
import { Compteur } from "./composants/Compteur";
import { enJsonLd, grapheDuSite } from "@/lib/donnees-structurees";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Sell your UK business: find your buyers in minutes — Shlomo AI",
  description: "Thinking of selling your UK company? Enter your website or company number: Shlomo finds the companies with a real reason to buy yours, and the person who decides at each one. Free to see your buyers, no commission to Shlomo.",
  openGraph: {
    type: "website",
    siteName: "Shlomo AI",
    locale: "en_GB",
    title: "Shlomo AI — The first LLM that really helps you find a buyer",
    description: "Enter your website or company number: Shlomo finds the companies with a real reason to buy yours, in minutes.",
  },
  twitter: { card: "summary_large_image" },
};

export default function Racine({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <head>
        <link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="Shlomo AI for AI assistants" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: enJsonLd(grapheDuSite()) }} />
      </head>
      <body>
        {children}
        <Compteur />
      </body>
    </html>
  );
}
