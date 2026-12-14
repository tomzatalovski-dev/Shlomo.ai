/** Petites icônes au trait fin (charte « l'encre et le papier ») : une seule couleur, celle du texte, aucun remplissage. */
const TRACES: Record<string, React.ReactNode> = {
  // Aucune commission : une livre dans un cercle.
  livre: (<><circle cx="12" cy="12" r="9" /><path d="M14.5 8.6a2.3 2.3 0 0 0-4.3 1.1V15.5M8.8 12.4h4.4M8.8 15.5h6.4" /></>),
  // Nom caché : un œil barré.
  cache: (<><path d="M9.9 5.2A9.6 9.6 0 0 1 12 5c5 0 8.5 4.6 9.5 7a12 12 0 0 1-2.4 3.4M6.6 6.6C4.6 7.9 3.2 10 2.5 12c1 2.4 4.5 7 9.5 7 1.9 0 3.6-.7 5-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /><path d="M3 3l18 18" /></>),
  // Rien ne part sans votre oui : une main levée.
  accord: (<><path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11" /><path d="M11 10V4.5a1.5 1.5 0 0 1 3 0V11" /><path d="M14 10.5V6a1.5 1.5 0 0 1 3 0v5" /><path d="M17 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1.2a6 6 0 0 1-4.4-1.9L4.3 15.8a1.5 1.5 0 0 1 2.2-2.1L8 15.2V12" /></>),
  // Registre officiel : un bâtiment à colonnes.
  registre: (<><path d="M3 10l9-6 9 6" /><path d="M4.5 10h15M6 10v8M10 10v8M14 10v8M18 10v8M3.5 20.5h17" /></>),
  // Signataire contrôlé : une plume et sa ligne.
  signature: (<><path d="M15.5 4.5l4 4L9 19H5v-4z" /><path d="M13 7l4 4" /><path d="M13 21h8" /></>),
  // Une personne relit : une bulle avec une coche.
  relu: (<><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z" /><path d="M8.8 12.2l2.2 2.2 4.2-4.4" /></>),
};

export function Icone({ nom, taille = 18 }: { nom: keyof typeof TRACES; taille?: number }) {
  return (
    <svg className="icone" width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {TRACES[nom]}
    </svg>
  );
}
