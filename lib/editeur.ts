/**
 * Qui publie Shlomo. Une seule source pour les pages légales, les lettres et les messages.
 * Chaque valeur vient de Vercel ; tant qu'une valeur manque, la page montre le passage entre crochets
 * et le bandeau « projet » reste affiché.
 */
const v = (nom: string) => (process.env[nom] ?? "").trim();

export function editeur() {
  const e = {
    nom: v("EDITEUR_NOM"),
    forme: v("EDITEUR_FORME") || "private company limited by shares",
    pays: v("EDITEUR_PAYS") || "England and Wales",
    numero: v("EDITEUR_NUMERO"),
    siege: v("EDITEUR_SIEGE"),
    tva: v("EDITEUR_TVA"),
    hmrc: v("EDITEUR_HMRC"),
    ico: v("EDITEUR_ICO"),
    courriel: v("CONTACT_COURRIEL"),
    telephone: v("CONTACT_TELEPHONE"),
  };
  const manque = !e.nom || !e.numero || !e.siege || !e.courriel || !e.hmrc;
  return { ...e, manque };
}

/** La valeur, ou le passage à compléter entre crochets. */
export const ou = (valeur: string, aCompleter: string) => valeur || `[${aCompleter}]`;
