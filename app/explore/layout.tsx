import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Find the buyers for your UK company — Shlomo AI",
  description: "Enter your website or Companies House number: Shlomo reads your company, ranks the companies with a reason to buy it and finds the person who decides at each one. Free.",
  alternates: { canonical: "/explore" },
};

export default function Cadre({ children }: { children: React.ReactNode }) {
  return children;
}
