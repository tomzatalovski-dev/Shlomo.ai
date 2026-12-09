import { BaseIndisponible, lireDossierServeur, lireFiche, proposerReponseServeur, recevoirCourriel, retenir } from "@/lib/base";
import { prevenirVendeur } from "@/lib/courriel";
import { iaActive } from "@/lib/ia";
import { VERSION } from "@/lib/negociation/manuel";
import { repondre } from "@/lib/negociation/negociateur";
import { conversation, dossierPour } from "@/lib/negociation/poste";
import { classer, codeDeReponse, lireCourrielRecu, signatureValide, texteUtile } from "@/lib/reponses";
import { origineSure } from "@/lib/origine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Réception des réponses. Le service d'envoi (Resend) appelle cette adresse à chaque courriel reçu.
 * L'appel est signé : sans la bonne signature, rien n'est lu. Le courriel est lu, classé, puis rangé par la base,
 * qui fait avancer l'étape du lead. Si un repreneur répond autre chose qu'un refus, le négociateur prépare la suite :
 * elle attend une personne dans le poste, rien ne part seul.
 */
export async function POST(requete: Request) {
  const corps = await requete.text();
  const h = requete.headers;
  if (!signatureValide(process.env.RESEND_WEBHOOK_SECRET ?? "", h.get("svix-id") ?? "", h.get("svix-timestamp") ?? "", corps, h.get("svix-signature") ?? "")) {
    return Response.json({ erreur: "Signature refusée." }, { status: 401 });
  }
  const evenement = JSON.parse(corps) as { type?: string; data?: { email_id?: string } };
  if (evenement.type !== "email.received" || !evenement.data?.email_id) return Response.json({ ignore: true });

  const cle = process.env.CLE_SERVEUR ?? "";
  if (!cle) return Response.json({ erreur: "Clé du serveur absente." }, { status: 503 });

  try {
    const recu = await lireCourrielRecu(evenement.data.email_id);
    // 500 : le service réessaiera plus tard.
    if (!recu) return Response.json({ erreur: "Courriel illisible pour l'instant." }, { status: 500 });
    const texte = texteUtile(recu.texte) || recu.texte.trim();
    let { classement, resume, lecon } = await classer(texte, recu.sujet);
    // Un expéditeur dont le domaine échoue au contrôle d'authenticité ne fait rien avancer seul : une personne vérifie.
    if (recu.dmarc === "fail" && classement !== "absence") classement = "a_verifier";

    const range = await recevoirCourriel(cle, { id: recu.id, de: recu.de, sujet: recu.sujet, texte, codeCourt: codeDeReponse(recu.a), classement, resume });
    // La mémoire de Shlomo garde la leçon de la réponse (pourquoi non, quand revenir, ce qu'il cherche), pour tous les dossiers suivants.
    // Une panne ici ne doit pas faire renvoyer le courriel : il est déjà rangé.
    if (range && "genre" in range && range.genre !== "inconnu" && classement !== "absence") {
      await retenir(cle, range.genre === "repreneur"
        ? { siren: range.siren, nom: range.nom, role: "repreneur", dossier: range.dossier, classement, motif: lecon.motif, revenirLe: lecon.revenirLe, cherche: lecon.cherche, resume }
        : { siren: range.numero, nom: range.nom, role: "vendeur", dossier: null, classement, motif: lecon.motif, revenirLe: lecon.revenirLe, cherche: lecon.cherche, resume }).catch(() => null);
    }
    if (!range || "deja" in range || range.genre !== "repreneur") return Response.json({ fait: true, genre: range && "genre" in range ? range.genre : null });

    if (["positive", "question", "neutre", "a_verifier"].includes(classement)) {
      const origine = origineSure(requete);
      await prevenirVendeur(range.jeton_accord, origine, (n) => `${n} has replied`, (n) => `${n} has replied to our message. Shlomo is preparing the next step; the exchange is on your dashboard.`);
      // Une panne ici ne doit pas faire renvoyer le courriel : il est déjà rangé, la réponse se préparera depuis le poste.
      if (iaActive()) try {
        const d = await lireDossierServeur(cle, range.dossier);
        const lui = d?.presentations.find((p) => p.siren === range.siren);
        const faits = d && dossierPour(d, range.siren, d.jeton_fiche ? (await lireFiche(d.jeton_fiche).catch(() => null))?.presentation : null);
        if (d && lui && faits) {
          const r = await repondre(faits, conversation(lui));
          const fautes = [...r.fautes.map((f) => ({ ...f, arretee: false })), ...r.arretees.map((f) => ({ ...f, arretee: true }))];
          await proposerReponseServeur(cle, range.dossier, range.siren, { texte: r.texte, situation: r.situation, lecture: r.lecture, version: VERSION, fautes, repli: r.repli });
        }
      } catch (e) {
        console.error("Réponse non préparée :", e instanceof Error ? e.message : e);
      }
    }
    return Response.json({ fait: true, genre: "repreneur", avant: range.avant, apres: range.apres });
  } catch (e) {
    return Response.json({ erreur: "Réception échouée." }, { status: e instanceof BaseIndisponible ? 503 : 500 });
  }
}
