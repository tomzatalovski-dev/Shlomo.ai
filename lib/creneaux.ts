import { montant } from "./argent";

/** Un créneau est une date et une heure locales, telles que le vendeur les a saisies : « 2026-11-24T10:00 ». */
const FORME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function creneauValide(c: unknown): c is string {
  return typeof c === "string" && FORME.test(c) && !Number.isNaN(Date.parse(`${c}:00Z`));
}

/** « Tuesday 24 November at 10:00 ». L'heure est celle que le vendeur a écrite : aucun décalage n'est appliqué. */
export function direCreneau(c: string): string {
  if (!creneauValide(c)) return c;
  const d = new Date(`${c}:00Z`);
  const jour = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return `${jour} at ${c.slice(11, 13)}:${c.slice(14, 16)}`;
}

/** Un montant en livres : « £520,000 ». */
export const livres = (n: number) => montant(n);
export const jourUK = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });
export const dateHeureUK = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
export const poids = (octets: number) => (octets >= 1_000_000 ? `${(octets / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(octets / 1000))} KB`);
export const euros = livres;
