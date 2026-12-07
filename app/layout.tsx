import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shlomo.ai — Selling your business has never been this simple",
  description: "Selling your business has never been this simple. Enter your website or company number: Shlomo finds the companies with a real reason to buy yours, in minutes.",
};

export default function Racine({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
