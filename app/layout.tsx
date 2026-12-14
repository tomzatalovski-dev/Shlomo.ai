import type { Metadata } from "next";
import "./globals.css";
import { Compteur } from "./composants/Compteur";

export const metadata: Metadata = {
  metadataBase: new URL("https://shlomo.uk"),
  title: "Shlomo AI — Selling your business has never been this simple",
  description: "Selling your business has never been this simple. Enter your website or company number: Shlomo finds the companies with a real reason to buy yours, in minutes.",
  openGraph: {
    type: "website",
    siteName: "Shlomo AI",
    locale: "en_GB",
    title: "Shlomo AI — Selling your business has never been this simple",
    description: "Enter your website or company number: Shlomo finds the companies with a real reason to buy yours, in minutes.",
  },
  twitter: { card: "summary_large_image" },
};

export default function Racine({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <head>
        <link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        {children}
        <Compteur />
      </body>
    </html>
  );
}
