import { BaseIndisponible, lireDossierServeur, noterRefus, lireFiche, proposerReponseServeur, recevoirCourriel } from "@/lib/base";
import { prevenirEquipe, prevenirVendeur } from "@/lib/courriel";
import { iaActive } from "@/lib/ia";
import { VERSION } from "@/lib/negociation/manuel";
import { repondre } from "@/lib/negociation/negociateur";
import { conversation, dossierPour } from "@/lib/negociation/poste";
import { classer, codeDeReponse, lireCourrielRecu, recuChezNous, signatureValide, texteUtile } from "@/lib/reponses";
import { origineSure } from "@/lib/origine";
import { lienCourt } from "@/lib/envoi";
import { annonce, preparerReponseCourtier, programmer, sceau } from "@/lib/agent-courtiers";
import { agentCourtiersActif, courtierEnCours } from "@/lib/reglement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Réception des réponses. Le service d'envoi (Resend) appelle cette adresse à chaque courriel reçu.
 * L'appel est signé. Si la signature ne colle pas (secret mal recopié), le courriel n'est cru que s'il existe
 * dans notre compte Resend, reçu sur notre domaine depuis moins de 3 jours (voir recuChezNous). Le courriel est lu, classé, puis rangé par la base,
 * qui fait avancer l'étape du lead. Si un repreneur répond autre chose qu'un refus, le négociateur prépare la suite :
 * elle attend une personne dans le poste, rien ne part seul.
 */
export async function POST(requete: Request) {
  const corps = await requete.text();
  const h = requete.headers;
  const signe = signatureValide(process.env.RESEND_WEBHOOK_SECRET ?? "", h.get("svix-id") ?? "", h.get("svix-timestamp") ?? "", corps, h.get("svix-signature") ?? "");
  let evenement: { type?: string; data?: { email_id?: string } };
  try {
    evenement = JSON.parse(corps);
  } catch {
    return Response.json({ erreur: "Appel illisible." }, { status: 400 });
  }
  if (evenement.type !== "email.received" || !evenement.data?.email_id) {
    return signe ? Response.json({ ignore: true }) : Response.json({ erreur: "Signature refusée." }, { status: 401 });
  }

  const cle = process.env.CLE_SERVEUR ?? "";
  if (!cle) return Response.json({ erreur: "Clé du serveur absente." }, { status: 503 });

  try {
    const recu = await lireCourrielRecu(evenement.data.email_id);
    if (!signe && !recuChezNous(recu)) return Response.json({ erreur: "Signature refusée." }, { status: 401 });
    // 500 : le service réessaiera plus tard.
    if (!recu) return Response.json({ erreur: "Courriel illisible pour l'instant." }, { status: 500 });
    const texte = texteUtile(recu.texte) || recu.texte.trim();
    let { classement, resume, refus } = await classer(texte, recu.sujet);
    // Un expéditeur dont le domaine échoue au contrôle d'authenticité ne fait rien avancer seul : une personne vérifie.
    if (recu.dmarc === "fail" && classement !== "absence") classement = "a_verifier";

    const range = await recevoirCourriel(cle, { id: recu.id, de: recu.de, sujet: recu.sujet, texte, codeCourt: codeDeReponse(recu.a), classement, resume });
    // Un courriel que rien ne rattache (un courtier qui répond à tom@shlomo.uk, par exemple) : l'équipe le lit tout de suite.
    if (range && !("deja" in range) && range.genre === "inconnu") {
      // Suite d'un échange avec un cabinet en cours : l'agent répond seul, en différé, sauf si Auriane dit stop (décision du 14 déc. 2026).
      if (agentCourtiersActif() && iaActive() && courtierEnCours(recu.de) && recu.dmarc !== "fail" && !["stop", "absence"].includes(classement)) {
        const origine = origineSure(requete);
        try {
          const d = await preparerReponseCourtier({ de: recu.de, sujet: recu.sujet, texte });
          if (d.voie === "auto") {
            const id = await programmer(recu.de, recu.sujet, d.texte, d.depart, recu.messageId);
            if (id) {
              const a = annonce(recu.de, recu.sujet, d.texte, d.depart, `${origine}/api/veto?id=${id}&s=${sceau(id)}`);
              await prevenirEquipe(a.sujet, `${a.texte}\n\n— — —\nCe qu'il a écrit :\n${texte.slice(0, 3000)}`);
              return Response.json({ fait: true, genre: "inconnu", agent: "programme", depart: d.depart.toISOString() });
            }
            await prevenirEquipe(`[Réponse à envoyer] ${recu.de} : ${recu.sujet || "(sans objet)"}`, `L'agent a écrit une réponse mais n'a pas pu la programmer. Rien n'est parti.\n\n${d.texte}\n\n— — —\nCe qu'il a écrit :\n${texte.slice(0, 3000)}`);
          } else {
            await prevenirEquipe(`${/^courtier partant/i.test(d.raison) ? "[COURTIER PARTANT] " : ""}[Une personne doit répondre] ${recu.de} : ${recu.sujet || "(sans objet)"}`, `Raison : ${d.raison}\nRien n'est parti.${d.brouillon ? `\n\nBrouillon de l'agent (non envoyé) :\n${d.brouillon}` : ""}\n\n— — —\nCe qu'il a écrit :\n${texte.slice(0, 3000)}`);
          }
          return Response.json({ fait: true, genre: "inconnu", agent: d.voie });
        } catch (e) {
          console.error("Agent courtiers :", e instanceof Error ? e.message : e);
        }
      }
      await prevenirEquipe(`Réponse reçue de ${recu.de} : ${recu.sujet || "(sans objet)"}`, `${texte.slice(0, 4000)}\n\n—\nReçu sur shlomo.uk, rangé dans le centre de commande (${origineSure(requete)}/leads), en attente : dites de qui il s'agit. Rien n'a été répondu.`);
    }
    if (!range || "deja" in range || range.genre !== "repreneur") return Response.json({ fait: true, genre: range && "genre" in range ? range.genre : null });

    // Un refus garde sa raison et, pour « pas maintenant », la date où Shlomo reviendra vers lui.
    if (classement === "refus" && refus && range.apres === "sans_suite") {
      await noterRefus(cle, range.dossier, range.siren, refus).catch(() => false);
    }

    if (["positive", "question", "neutre", "a_verifier"].includes(classement)) {
      const origine = origineSure(requete);
      await prevenirVendeur(range.jeton_accord, origine, (n) => `${n} has replied`, (n) => `${n} has replied to our message. Shlomo is preparing the next step; the exchange is on your dashboard.`);
      // Une panne ici ne doit pas faire renvoyer le courriel : il est déjà rangé, la réponse se préparera depuis le poste.
      if (iaActive()) try {
        const d = await lireDossierServeur(cle, range.dossier);
        const lui = d?.presentations.find((p) => p.siren === range.siren);
        const code = codeDeReponse(recu.a);
        const faits = d && dossierPour(d, range.siren, d.jeton_fiche ? (await lireFiche(d.jeton_fiche).catch(() => null))?.presentation : null, code ? lienCourt(origine, code) : null);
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
