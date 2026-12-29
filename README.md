# Shlomo AI

Site en ligne : https://shlomo.uk (l’ancienne adresse shlomo-ai.vercel.app y renvoie).

Site web qui aide le dirigeant d'une société britannique à trouver un repreneur. Il saisit son site ou son numéro de société (« company number »), et l'agent travaille sous ses yeux. Tout ce que voit un client est en anglais britannique ; le code, ses commentaires et les outils des fondateurs (poste, pilotage) restent en français.

La version française d'origine est gardée sur la branche `france`.

## Lancer le site

Il faut Node.js 20 ou plus récent.

```bash
npm install
npm run dev
```

Copier `.env.example` en `.env.local` et y mettre au moins `COMPANIES_HOUSE_API_KEY` (gratuite, portail développeur de Companies House). Sans elle, le site répond que le branchement au registre n'est pas fait.

## Le parcours

1. Saisie : un numéro de société (« 05098701 », « SC123456 ») ou un site. Sur un site, Shlomo cherche le numéro que la loi oblige à afficher, sinon retrouve la société par son nom.
2. Fiche : profil, administrateurs, personnes exerçant un contrôle, derniers comptes déposés lus chiffre par chiffre (actif net, trésorerie, effectif ; chiffre d'affaires et résultat quand ils sont publiés), dépôts qui pèsent sur une cession. Puis recherche web et description rédigée par l'IA.
3. Repreneurs : sociétés actives du même code SIC (et de codes voisins proposés par l'IA), dans la ville du vendeur puis dans tout le pays. Le registre ne dit pas la taille dans sa recherche : le profil des 45 plus proches est lu un par un, puis la fiche complète des 12 mieux notés. Concurrents directs trouvés sur le web en plus.
4. Note : métier, proximité (zone postale, région, reste du pays), taille, comptes (actif net, son évolution, trésorerie, résultat), ancienneté. Avant le mandat, rien ne sort qui nomme un repreneur : ni nom, ni numéro, ni ville, ni chiffre exact.
5. Mandat, préparation des approches, page du repreneur, accord de confidentialité, négociateur, envois et relances : inchangés dans leur principe.

## Ce que le Royaume-Uni ne donne pas

- Pas de chiffre d'affaires pour la plupart des petites sociétés : la note s'appuie sur le bilan.
- Pas de prix de vente publiés : aucun prix comparable n'est avancé.
- Pas de liste d'opposition au démarchage au registre : seule compte la liste d'opposition tenue par Shlomo.
- Le signal « a déjà racheté » ne vient pour l'instant que du web ; les changements de contrôle du registre ne sont pas encore exploités pour trouver des acheteurs.

## Limites connues

- Le registre accepte 600 appels par cinq minutes ; une recherche en fait une centaine. Cinq recherches simultanées peuvent donc le saturer.
- Les tests rejouent des réponses calquées sur des dépôts réels ; le registre réel n'est interrogé qu'en ligne (la clé n'est pas sur les versions de test Vercel).

## Organisation

| Dossier | Contenu |
| --- | --- |
| `app/page.tsx` | Page d'accueil |
| `app/explore/page.tsx` | Tout le parcours du vendeur sur un écran : analyse, repreneurs, fenêtre du mandat, rapport |
| `app/api/analyse/route.ts` | L'analyse, envoyée au navigateur ligne par ligne |
| `app/api/repreneurs/route.ts` | La recherche de repreneurs, envoyée ligne par ligne |
| `app/api/mandat/route.ts` | Signature du mandat : contrôle du signataire au registre, recherche refaite côté serveur |
| `app/suivi/` | Tableau de bord du vendeur (lien secret) |
| `app/accord/`, `app/fiche/` | Pages du repreneur : fiche anonyme, accord de confidentialité, offre |
| `app/leads`, `app/poste`, `app/pilotage`, `app/memoire`, `app/banc` | Pages internes des fondateurs (code de pilotage) |
| `app/api/sante`, `plancher`, `preparation`, `orchestre`, `journal`, `relances` | Tâches planifiées (vercel.json), protégées par `CRON_SECRET` : santé des services, nouvelles pistes, approches restées en route, tour du matin, courriel du lundi, relances aux courtiers |
| `lib/marque.ts`, `lib/contact.ts` | Adresse du site, contact et signature : le seul endroit où les changer |
| `lib/plafonds.ts` | Toutes les limites d'usage des étapes payantes, et le nombre d'agents |
| `lib/acces-base.ts` | Adresse et clés de la base |
| `lib/flux.ts`, `lib/suivre-flux.ts` | Flux d'événements, côté serveur et côté navigateur : le travail survit à une page fermée |
| `lib/preparation.ts` | Préparation des approches, partagée par la page du vendeur et le tour du matin |
| `lib/sceau.ts`, `lib/liste-vue.ts` | La liste vue par le vendeur, scellée jusqu'à la signature |
| `app/api/reponses/route.ts` | Réception des courriels (webhook Resend signé) et agent de réponse aux courtiers |
| `lib/repreneurs.ts` | Filtrage, notation, classement et masquage des repreneurs |
| `lib/limite.ts` | Limites par adresse (mémoire) et plafonds en base |
| `lib/saisie.ts` | Compréhension de la saisie |
| `lib/registre.ts` | Le registre du produit : façade sur `lib/uk/registre.ts` (Companies House) |
| `lib/site.ts` | Lecture d'un site public |
| `lib/ia.ts` | Seul fichier qui appelle un modèle d'IA |
| `lib/base.ts` | Seul fichier qui parle à la base |
| `tests/` | Tests automatiques : `npm test` |

## Règles tenues par le code

- Aucune donnée inventée : un champ absent du registre s'affiche « Non publié ».
- Le texte d'un site est traité comme une donnée, jamais comme une consigne pour l'IA.
- Le serveur ne lit que des sites publics : adresses locales et privées refusées, redirections revérifiées, robots.txt respecté.
- Aucune clé dans le code : tout passe par les variables d'environnement.

## Limite connue

La vérification qu'un site est public se fait juste avant la lecture. Un attaquant qui contrôle son propre nom de domaine pourrait changer sa réponse entre les deux. À durcir avant une mise en ligne publique, en forçant la connexion vers l'adresse vérifiée.

## Mémoire, mandat et suivi

Depuis cette version, le site garde en mémoire ce qui suit la signature du mandat, dans une base Supabase (projet « Shlomo.ai », région Paris, eu-west-3).

- `app/api/mandat/route.ts` : la signature (la fenêtre est dans `app/explore`). Le serveur refait lui-même la recherche, puis enregistre le mandat et la liste des repreneurs présentés, chacun daté.
- `app/suivi/page.tsx` : la page du vendeur après signature. Compteurs, liste nominative, fil d'actualité, et un bouton pour rayer un repreneur tant qu'il n'a pas été contacté.
- `lib/base.ts` : seul fichier qui parle à la base.

Règles tenues par la base elle-même :

- Aucune table n'est lisible directement, et aucune fonction n'est appelable par un visiteur anonyme : le serveur seul appelle la base, avec la clé secrète (`SUPABASE_SECRET_KEY`). Chaque fonction exige en plus le jeton du dossier, le code de pilotage ou la clé du serveur.
- Le dossier `supabase/migrations` ne contient que les migrations écrites depuis le 3 déc. 2026 : les premières (novembre) n'existent que dans la base. Pour reconstruire la base ailleurs, partir d'un export du schéma (`supabase db dump`).
- Le nom, le numéro de société et la date d'une présentation ne peuvent plus être modifiés une fois enregistrés.
- Chaque changement de statut d'un repreneur ajoute une ligne au fil d'actualité du vendeur.

Pour faire avancer un dossier à la main : dans Supabase, table `presentations`, changer la colonne `statut` (`contacte`, `relance`, `a_repondu`, `interesse`, `confidentialite_signee`, `rendez_vous`, `sans_suite`). La page de suivi du vendeur se met à jour au rechargement.

Limites : le mandat est une version de test sans valeur juridique, il n'y a pas encore de comptes, et les messages aux repreneurs ne partent vraiment que si `ENVOI_REEL=oui`.

## Prospection après le mandat

Après la signature, `/atelier?d=<jeton>` montre trois agents qui préparent les approches : fiche du repreneur au registre, choix du décideur (`lib/approche.ts`), rédaction du message par l'IA, enregistrement en base (`enregistrer_approche`).

- Le message ne cite jamais le vendeur : s'il contient son nom ou sa ville, il est remplacé par un modèle fixe. Sans clé d'IA, le modèle fixe sert aussi.
- Une société qui s'est opposée au démarchage au registre est laissée de côté.
- Rien n'est envoyé par le site. L'équipe relit, envoie, puis change `presentations.statut` dans Supabase ; la page de suivi se met à jour.
- Limite connue : toute personne qui détient le jeton peut enregistrer une approche (une seule fois par repreneur). La relecture avant envoi couvre ce risque.

## Vrai métier, activités voisines et notes

- Quand le site est donné, l'IA propose, avec la fiche, le métier réel et quatre codes d'activité au plus (`lib/ia.ts`). Chaque code est vérifié au registre avant usage ; un code inconnu est écarté (`lib/metiers.ts`).
- La recherche porte sur ces activités : département, région, France pour le métier du vendeur ; région, France pour les voisines. Neuf appels au registre au plus.
- La note (`noter`, `lib/repreneurs.ts`) repose sur cinq critères du registre : lien avec le métier, proximité, taille, comptes publiés (marge, évolution du chiffre d'affaires), ancienneté et nombre d'établissements.
- Sans SIREN sur le site, la société est cherchée au registre par son nom (`lib/identite.ts`). Elle n'est retenue d'office que si le nom est exact et l'adresse présente sur le site ; sinon le vendeur choisit parmi trois fiches au plus, ou saisit son SIREN.

## Veille, écrans d'agents et présentation anonyme

- Veille (`lib/veille.ts`) : pour chaque repreneur, l'IA cherche sur le web son site et des faits publics (rachat, ouverture, investissement). Chaque fait garde l'adresse de sa source. Un homonyme reste possible : la relecture avant envoi est obligatoire.
- Écrans d'agents (`/atelier`) : ils rejouent ce que chaque recherche a réellement fait, c'est-à-dire les requêtes lancées, les pages reçues, les faits retenus. Rien n'est simulé.
- Présentation anonyme (`/fiche?f=<jeton de fiche>`) : activité, région, effectif, ancienneté en tranche, chiffre d'affaires à un chiffre significatif. Ni nom, ni SIREN, ni ville. Le jeton de fiche est distinct du jeton du vendeur.
- Un repreneur intéressé laisse ses coordonnées (`interets`, lisible seulement dans Supabase). Le vendeur voit qu'une demande est arrivée, jamais de qui.

## Mesure, relecture et présentation rédigée

- Mesure (`mesures`, `enregistrer_mesure`) : une ligne par étape, par dossier et par jour, sans donnée personnelle. Le serveur note chaque étape ; seul l'ouverture du mandat est signalée par le navigateur. Lecture sur `/pilotage?c=<code de pilotage>` (le code est dans la table `reglages`).
- Provenance (`verifierProvenance`) : un fait public n'est gardé que si sa source est une page réellement reçue par la recherche.
- Relecture (`redigerEtRelire`) : un second appel à l'IA relit chaque message contre les faits autorisés. Un défaut entraîne une réécriture, puis une seconde relecture ; en cas de nouvel échec, le modèle fixe remplace le message. Une réponse illisible du relecteur ne vaut jamais validation.
- Présentation anonyme (`presenter`) : trois phrases écrites à partir du site du vendeur. Le texte est rejeté s'il contient un mot du nom, la ville ou le nom de domaine. La raison de la cession vient d'une liste fermée.

## Négociateur et banc d'essai

- Manuel (`lib/negociation/manuel.ts`) : principes et situations, avec un numéro de version. Tout changement de fond change la version, pour que les essais restent comparables.
- Garde-fous (`lib/negociation/gardefous.ts`) : du code, pas des consignes. Avant l'accord de confidentialité, aucun message ne peut laisser reconnaître le vendeur ; aucun montant hors des bornes validées ; aucune concurrence, offre ou échéance qui ne figure pas au dossier. Une faute grave entraîne une seconde tentative, puis une réponse d'attente.
- Négociateur (`lib/negociation/negociateur.ts`) : il ne reçoit jamais le nom du vendeur. La signature, posée par le code, dit que le message vient d'un assistant d'IA.
- Banc d'essai (`/banc?c=<code de pilotage>`) : douze repreneurs simulés, sur un dossier fictif. Chaque conversation est enregistrée (`essais`) avec la version du manuel, les fautes tentées et arrêtées, le rendez-vous obtenu ou non, et la note d'un arbitre.
- Limites : le repreneur, le négociateur et l'arbitre sont le même modèle ; les garde-fous reposent sur des motifs de texte et peuvent laisser passer une formulation imprévue. Le banc mesure la discipline, pas la réaction de vrais repreneurs.

## Centre de commande des leads

`/leads?c=<code de pilotage>` : tous les leads sur un seul écran, en cinq colonnes (À contacter, En attente, A répondu, Intéressé, Terminé). Un onglet pour les repreneurs, un pour les vendeurs suivis. Un clic sur un repreneur ouvre sa conversation dans le poste.

Les réponses sont captées seules :

1. Chaque message à un repreneur part avec une adresse de réponse propre à lui, `r-<code court>@<RECEPTION_DOMAINE>`.
2. Le service Resend reçoit la réponse et prévient `/api/reponses` (appel signé, vérifié avec `RESEND_WEBHOOK_SECRET`).
3. Le site lit le courriel, enlève l'historique cité, le classe (demande d'arrêt et absence par règles, le reste par l'IA : positive, question, refus, neutre) et la base fait avancer l'étape. Rien ne recule ; un refus ne ferme jamais une ligne dont l'accord de confidentialité est signé ; une demande d'arrêt inscrit la société sur la liste d'opposition.
4. Si le repreneur n'a pas refusé, le négociateur prépare la réponse ; elle attend un clic dans le poste. Rien ne part seul.

Un courriel dont l'expéditeur n'est pas reconnu attend en haut du centre de commande qu'on le range. Un expéditeur dont le domaine échoue au contrôle DMARC ne fait rien avancer seul.

Réglages : `RECEPTION_DOMAINE` (domaine de réception activé dans Resend), `RESEND_WEBHOOK_SECRET` (secret du webhook `email.received` pointé sur `/api/reponses`). Sans eux, le centre de commande marche et le dit : les étapes avancent quand on colle une réponse dans le poste.

Base : `supabase/migrations/20261203_centre_de_commande.sql` (tables `reponses_recues` et `vendeurs_suivis`, fonctions ajoutées ; aucune fonction existante n'est modifiée).
