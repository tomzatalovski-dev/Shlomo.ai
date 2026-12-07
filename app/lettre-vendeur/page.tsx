import type { Metadata } from "next";
import { headers } from "next/headers";
import { lireEntonnoir } from "@/lib/base";
import { nomLisible } from "@/lib/lieu";
import { chercherSociete } from "@/lib/registre";
import { lettreVendeur } from "@/lib/uk/lettre-vendeur";
import Imprimer from "../lettre/Imprimer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Letter — Shlomo.ai", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * La lettre papier à un dirigeant repéré par le moteur : elle lui présente le rapport que Shlomo a déjà écrit sur sa société.
 * Réservée aux fondateurs. Rien n'est posté d'ici ; aucune lettre ne part sans l'accord de la fondatrice.
 * `n` : nombre de repreneurs trouvés par le rapport, à reporter après l'avoir lancé.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; s?: string; n?: string }> }) {
  const { c: code = "", s: numero = "", n } = await searchParams;
  if ((await lireEntonnoir(code).catch(() => null)) === null) return <main className="lettre-papier"><p>Accès refusé : cette page demande le code de pilotage.</p></main>;
  const societe = await chercherSociete(numero).catch(() => null);
  if (!societe) return <main className="lettre-papier"><p>Société introuvable au registre.</p></main>;

  const entetes = await headers();
  const origine = `${entetes.get("x-forwarded-proto") ?? "https"}://${entetes.get("host") ?? "shlomo-ai.vercel.app"}`;
  const destinataire = societe.dirigeants.filter((d) => !d.societe).sort((a, b) => (a.anneeNaissance ?? 9999) - (b.anneeNaissance ?? 9999))[0]?.nom;
  const texte = lettreVendeur({ societe, destinataire, repreneurs: Number(n) || undefined, lien: `${origine.replace(/^https?:\/\//, "")}/explore?q=${societe.siren}`, contact: process.env.CONTACT_NOM });
  const aujourdhui = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

  return (
    <main className="lettre-papier">
      <Imprimer />
      <header>
        <p className="expediteur"><b>Shlomo.ai</b></p>
        <p className="destinataire">{destinataire && <>{destinataire}<br /></>}{nomLisible(societe.nom)}<br />{societe.adresse}</p>
        <p className="date">{aujourdhui}</p>
      </header>
      <p className="objet">Private and confidential: who could buy {nomLisible(societe.nom)}</p>
      <div className="texte">{texte}</div>
      <footer>If you would rather not hear from us again{process.env.CONTACT_COURRIEL ? `, write to ${process.env.CONTACT_COURRIEL} and` : ","} we will not contact you again. How we use company data: {origine.replace(/^https?:\/\//, "")}/confidentialite. Company data from Companies House, Open Government Licence v3.0.</footer>
    </main>
  );
}
