/**
 * Où est la base et avec quelle clé on lui parle, écrit une seule fois (lib/base.ts et proxy.ts).
 * La clé publique est faite pour être visible : elle ne donne accès qu'aux fonctions ouvertes de la base.
 */
export const URL_BASE = process.env.SUPABASE_URL ?? "https://ceapsneunznyyjplpgib.supabase.co";
export const CLE_PUBLIQUE = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_b1biTFFj_MgHYopG9_U3Dw_-5iQnOns";
/** Clé secrète du projet (sb_secret_…), réglée seulement dans Vercel. Avec elle, la base peut fermer ses fonctions aux visiteurs anonymes. */
export const CLE_SECRETE = (process.env.SUPABASE_SECRET_KEY ?? "").trim();
export const CLE_BASE = CLE_SECRETE || CLE_PUBLIQUE;
