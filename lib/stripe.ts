/**
 * Empreinte de carte par Stripe, sans prélèvement : la carte confirme le sérieux du vendeur, comme chez Explee.
 * Rien n'est jamais débité ici. Le vendeur ne paie rien à Shlomo (décision du 9 déc. 2026) : Shlomo est payé par le courtier qui conclut.
 * Sans clés Stripe, le parcours signe le mandat sans carte.
 */

const API = "https://api.stripe.com/v1";

export const stripeActif = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);

async function appeler<T>(chemin: string, champs?: Record<string, string>): Promise<T> {
  const rep = await fetch(`${API}${chemin}`, {
    method: champs ? "POST" : "GET",
    headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, ...(champs ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: champs ? new URLSearchParams(champs).toString() : undefined,
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  const json = (await rep.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!rep.ok || !json) throw new Error(json?.error?.message ?? `Stripe a répondu ${rep.status}`);
  return json;
}

/** Ouvre l'empreinte : un client Stripe et une préparation de paiement pour usage ultérieur. Renvoie le secret que le navigateur confirme. */
export async function preparerCarte(d: { courriel: string; nom: string; siren: string; societe: string }): Promise<string> {
  const client = await appeler<{ id: string }>("/customers", { email: d.courriel, name: d.nom, "metadata[company_number]": d.siren, "metadata[company]": d.societe });
  const prep = await appeler<{ client_secret: string }>("/setup_intents", {
    customer: client.id,
    usage: "off_session",
    "payment_method_types[]": "card",
    "metadata[company_number]": d.siren,
  });
  return prep.client_secret;
}

/** Vérifie côté serveur que l'empreinte a bien été faite : le navigateur ne fait jamais foi. */
export async function lireCarte(id: string, siren: string): Promise<{ client: string; moyen: string } | null> {
  if (!/^seti_[A-Za-z0-9]{8,64}$/.test(id)) return null;
  const prep = await appeler<{ status: string; customer: string | null; payment_method: string | null; metadata?: Record<string, string> }>(`/setup_intents/${id}`);
  // L'empreinte doit avoir été ouverte pour cette société : celle d'un autre mandat ne peut pas resservir.
  if (prep.metadata?.company_number !== siren) return null;
  return prep.status === "succeeded" && prep.customer && prep.payment_method ? { client: prep.customer, moyen: prep.payment_method } : null;
}
