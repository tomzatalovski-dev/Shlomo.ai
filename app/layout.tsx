import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shlomo.ai — Find who has a real reason to buy your company",
  description: "Enter your website or your company number. Shlomo understands your business and finds its buyers, in front of you.",
};

export default function Racine({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
