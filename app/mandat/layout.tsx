import type { Metadata } from "next";

export const metadata: Metadata = { title: "Your mandate — Shlomo.ai", robots: { index: false, follow: false } };

export default function Cadre({ children }: { children: React.ReactNode }) {
  return children;
}
