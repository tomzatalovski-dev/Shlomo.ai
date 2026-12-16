import type { Metadata } from "next";

/** Page utilitaire (renvoi du lien de suivi par courriel) : rien à trouver dans Google, on la sort de l'index (16 déc. 2026). */
export const metadata: Metadata = { title: "Find your file — Shlomo AI", robots: { index: false, follow: true } };

export default function Cadre({ children }: { children: React.ReactNode }) {
  return children;
}
