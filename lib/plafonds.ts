/**
 * Toutes les limites d'usage des étapes qui coûtent (IA, registre), au même endroit.
 * `minute` : appels par visiteur et par minute, tenus en mémoire. `heure` : par visiteur et par heure, tenus en base.
 * `jour` : pour tout le site et par jour, tenus en base : c'est ce qui borne la dépense, même si un robot change d'adresse.
 */
export type Plafond = { minute: number; heure: number; jour: number };

const DEFAUT = {
  analyse: { minute: 10, heure: 20, jour: 400 },
  repreneurs: { minute: 6, heure: 20, jour: 300 },
  mandat: { minute: 4, heure: 6, jour: 60 },
  atelier: { minute: 6, heure: 20, jour: 100 },
} as const satisfies Record<string, Plafond>;

export type EtapePayante = keyof typeof DEFAUT;

/**
 * La limite d'une étape. Le plafond du jour se règle dans Vercel sans toucher au code (`PLAFOND_JOUR_ANALYSE=800`),
 * pour un jour de forte affluence ; une valeur illisible est ignorée.
 */
export function plafondDe(etape: EtapePayante, env: Record<string, string | undefined> = process.env): Plafond {
  const regle = (env[`PLAFOND_JOUR_${etape.toUpperCase()}`] ?? "").trim();
  return { ...DEFAUT[etape], ...(/^[1-9]\d{0,4}$/.test(regle) ? { jour: Number(regle) } : {}) };
}

/** Agents qui préparent les approches en parallèle : le serveur les fait travailler, l'écran les montre. */
export const AGENTS_ATELIER = 5;
