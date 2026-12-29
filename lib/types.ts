import type { Exploitant } from "./exploitant";
/** Ce que l'utilisateur a saisi, une fois compris. */
export type Saisie =
  | { type: "siren"; siren: string }
  | { type: "nom"; nom: string }
  | { type: "site"; domaine: string; url: string }
  | { type: "invalide"; raison: string };

/** `societe` vaut vrai quand le dirigeant inscrit au registre est lui-même une société. */
export type Dirigeant = { nom: string; qualite?: string; societe?: boolean; siren?: string; anneeNaissance?: number; occupation?: string; /** Date de nomination (AAAA-MM-JJ). */ depuis?: string; /** Date de la vérification d'identité enregistrée par Companies House, si elle existe. */ identiteVerifiee?: string };

/** Royaume-Uni : une personne qui déclare détenir une part de la société (registre des contrôles). `part` : 75, 50, 25, ou 0 sans part chiffrée. */
export type Actionnaire = { nom: string; part: 0 | 25 | 50 | 75 };

/** `actifNet`, `tresorerie` et `effectif` viennent des comptes britanniques, qui donnent le bilan plus souvent que le résultat. */
export type ExerciceFinancier = { annee: number; chiffreAffaires?: number; resultat?: number; actifNet?: number; tresorerie?: number; effectif?: number };

/** Fiche d'une société telle que lue au registre. Tout champ absent du registre reste absent. */
export type Societe = {
  siren: string;
  nom: string;
  active: boolean;
  /** Royaume-Uni : état au registre tel quel (active, dissolved, liquidation, administration…). */
  statutRegistre?: string;
  /** Royaume-Uni : la société a un historique de procédure collective. */
  procedures?: boolean;
  /** Royaume-Uni : comptes ou déclaration annuelle en retard. */
  depotsEnRetard?: boolean;
  formeJuridique?: string;
  /** Si présent : cette structure ne se vend pas par ce parcours, et voici pourquoi. */
  horsParcours?: string;
  anneeCreation?: number;
  codeActivite?: string;
  /** Royaume-Uni : tous les codes SIC déclarés, quand il y en a plusieurs (le premier est codeActivite). */
  codesActivite?: string[];
  effectif?: string;
  anneeEffectif?: number;
  ville?: string;
  codePostal?: string;
  /** Adresse postale du siège, telle que le registre l'écrit. */
  adresse?: string;
  departement?: string;
  region?: string;
  /** Acheteur actif du métier trouvé sur le web (lib/acquereurs.ts) : un groupe qui rachète dans le métier, ou un fonds qui prend la majorité. */
  acquereurWeb?: "groupe" | "fonds";
  /** Royaume-Uni : le comté écrit dans l'adresse du siège (« Essex »), quand le registre le donne. Sert à chercher dans le comté. */
  comte?: string;
  /** Code de tranche d'effectif de l'INSEE, par exemple "11" pour 10 à 19 salariés. */
  trancheEffectif?: string;
  entrepreneurIndividuel?: boolean;
  /** La société a demandé que ses données ne servent pas à la prospection : on ne la propose jamais. */
  refuseProspection?: boolean;
  /** Nombre d'établissements ouverts, quand le registre le donne. */
  etablissements?: number;
  dirigeants: Dirigeant[];
  finances: ExerciceFinancier[];
  source: string;
  /** Royaume-Uni : catégorie des derniers comptes déposés (micro-entity, small, medium, full, group, dormant…). Elle dit la taille quand aucun chiffre n'est publié. */
  typeComptes?: string;
  /** Royaume-Uni : sociétés qui exercent un contrôle déclaré sur celle-ci. */
  detenuePar?: string[];
  /** Royaume-Uni : nombre de personnes physiques qui exercent un contrôle déclaré. */
  proprietaires?: number;
  /** Royaume-Uni : les personnes qui détiennent la société, de la plus grosse part à la plus petite. */
  actionnaires?: Actionnaire[];
  /** Royaume-Uni : la société a été rachetée par une autre société, d'après le registre des contrôles (date de la prise de contrôle). */
  rachetee?: { par: string; numero?: string; le: string };
  /** Taille de l'équipe que le vendeur a retenue sur sa fiche, quand elle remplace celle des comptes. */
  effectifRetenu?: number;
};

/** Une activité où chercher des repreneurs : celle du vendeur, ou une activité voisine. */
export type Metier = { code: string; libelle: string; lien: "meme" | "voisin" };

/** Une société proposée au vendeur quand le site ne suffit pas à l'identifier avec certitude. */
export type Proposition = { siren: string; nom: string; ville?: string; codePostal?: string };

export type ProfilRepreneur = "departement" | "region" | "national";

/** Repreneur complet, tel que le serveur le connaît. Ne quitte jamais le serveur avant le mandat. */
export type Repreneur = {
  societe: Societe;
  profil: ProfilRepreneur;
  metier?: Metier;
  score: number;
  raisons: string[];
  /** Ce qui joue contre lui dans ses comptes publiés. Jamais repris dans un message d'approche. */
  reserves: string[];
  /** Ce qui fait la note, critère par critère. */
  criteres: Critere[];
};

/** Un critère de la note : 0 faible, 3 fort ; null quand la donnée n'est pas publiée. */
export type Critere = { nom: string; niveau: 0 | 1 | 2 | 3 | null };

/** Ce que le navigateur reçoit avant la signature du mandat : ni nom, ni SIREN, ni ville. */
export type RepreneurMasque = {
  rang: number;
  profil: string;
  zone: string;
  effectif?: string;
  score: number;
  raison: string;
  details: string[];
  reserves?: string[];
  criteres?: Critere[];
};

/** Ce que le vendeur reçoit une fois le mandat signé. */
export type RepreneurRevele = {
  rang: number;
  nom: string;
  siren: string;
  ville?: string;
  effectif?: string;
  profil: string;
  score: number;
  raisons: string[];
  reserves?: string[];
};

/** Une société examinée, telle que l'écran peut la montrer pendant la recherche : jamais de nom. */
export type CandidatMasque = {
  effectif?: string;
  anneeCreation?: number;
  retenu: boolean;
  motif?: string;
  score?: number;
  raison?: string;
  details?: string[];
};

export type EvenementRepreneurs =
  | { type: "journal"; texte: string; etat: "ok" | "alerte" }
  | { type: "encours"; texte: string }
  | { type: "vendeur"; nom: string; siren: string }
  | { type: "metier"; total: number }
  | { type: "metiers"; liste: Metier[] }
  | { type: "passage"; profil: ProfilRepreneur; libelle: string; candidats: CandidatMasque[]; echec?: boolean }
  | { type: "repreneurs"; liste: RepreneurMasque[]; examinees: number; /** La liste complète, illisible pour le navigateur (lib/liste-vue.ts), rendue à la signature. */ scelle?: string }
  /** Acheteurs hors du Royaume-Uni : pays et genre seulement ; `scelle` porte les noms, illisibles, jusqu'à la signature (lib/etrangers.ts). */
  | { type: "etrangers"; liste: { pays: string; genre: "groupe" | "fonds" }[]; scelle: string }
  | { type: "indices"; rang: number; genres: ("rachat" | "croissance" | "alerte")[]; pages: number }
  | { type: "interet"; rang: number; texte: string }
  | { type: "veille_faite" }
  | { type: "bilan"; rang: number; annee: number; titre?: string; lignes: string[]; reserves: string[] }
  | { type: "reveles"; liste: RepreneurRevele[]; examinees: number }
  /** Le décideur d'un repreneur, réduit à sa fonction : son nom ne sort qu'après le mandat. */
  | { type: "decideur"; rang: number; qualite: string }
  /** Le premier message au repreneur n° 1, écrit sans son nom ni celui de son dirigeant : ils sont remplacés par [Buyer] et [Director]. */
  | { type: "apercu"; rang: number; texte: string; sujet?: string }
  | { type: "erreur"; message: string }
  | { type: "fin" };

export type LectureSite = {
  domaine: string;
  titre?: string;
  description?: string;
  pagesLues: string[];
  sirenTrouve?: string;
  /** Texte brut du site, tronqué. Reste côté serveur. */
  texte: string;
  /** Les sociétés que les pages légales du site désignent comme son exploitant (« Fleek Commerce Inc. »). */
  exploitants?: Exploitant[];
};

export type ResumeIA = {
  description: string;
  pointsForts: string[];
  /** Le métier réel, en quelques mots, tel que le site le montre. */
  metier?: string;
  /** Codes d'activité proposés par l'IA. À vérifier au registre avant tout usage. */
  codes?: Metier[];
  /** Taille de l'équipe telle que le site la donne en chiffres. Peut différer du registre. */
  effectifAnnonce?: number;
};

/** Événements envoyés au navigateur pendant l'analyse. */
export type Evenement =
  | { type: "journal"; texte: string; etat: "ok" | "alerte" }
  | { type: "encours"; texte: string }
  | { type: "societe"; societe: Societe }
  | { type: "site"; domaine: string; titre?: string; description?: string; confirmation?: "sur" | "probable" }
  | { type: "resume"; resume: ResumeIA }
  | { type: "annonces"; liste: { date: string; famille: string; genre: string; detail?: string; confidentiel?: boolean; url: string }[]; total: number; comptes: "confidentiels" | "deposes" | "aucun_depot" }
  | { type: "faits"; faits: { texte: string; source: string }[]; requetes: string[]; pages: PageLue[] }
  | { type: "besoin_siren"; message: string; propositions?: Proposition[] }
  | { type: "vendeur_us"; societe: { domaine: string; nom?: string; description?: string; points: string[] } }
  | { type: "hors_parcours"; message: string }
  | { type: "metiers"; libelle?: string; liste: (Metier & { total?: number })[] }
  | { type: "erreur"; message: string }
  | { type: "fin" };

/** Un fait public trouvé sur un repreneur, avec la page où il a été lu. */
/** `genre` dit ce que le fait change : un rachat passé, une croissance, ou une alerte (société en difficulté). */
export type Signal = { texte: string; source: string; genre?: "rachat" | "croissance" | "alerte" };

/** Une page reçue pendant une recherche, telle que l'écran la montre. */
export type PageLue = { titre: string; domaine: string };

/** Une ligne du tableau de prospection : un repreneur et l'état de son approche. */
export type LigneAtelier = {
  siren: string;
  nom: string;
  rang: number;
  ville?: string | null;
  effectif?: string | null;
  etat: "a_faire" | "pret" | "refus" | "raye" | "contacte" | "echec";
  decideur?: string | null;
  qualite?: string | null;
  message?: string | null;
  site?: string | null;
  signaux?: Signal[] | null;
};

/** Événements envoyés au navigateur pendant la préparation des approches. */
export type EvenementAtelier =
  | { type: "plan"; societe: string; lignes: LigneAtelier[] }
  | { type: "etape"; agent: number; siren: string; etape: "registre" | "veille" | "redaction" | "relecture" | "enregistrement" | "briefing" }
  | { type: "coordonnees"; agent: number; siren: string; trouvees: boolean }
  | { type: "relecture"; agent: number; siren: string; issue: "valide" | "corrige" | "remplace" | "modele" | "non_relu"; problemes: string[] }
  | { type: "presentation"; etat: "debut" | "prete" | "sans"; texte?: string }
  | { type: "signaux"; agent: number; siren: string; site?: string; signaux: Signal[]; requetes?: string[]; pages?: PageLue[]; ecartes?: number }
  | { type: "decideur"; agent: number; siren: string; nom?: string; qualite?: string }
  | { type: "refus"; agent: number; siren: string }
  | { type: "message"; agent: number; siren: string; texte: string }
  | { type: "pret"; agent: number; siren: string }
  | { type: "echec"; agent: number; siren: string }
  | { type: "erreur"; message: string }
  | { type: "fin" };
