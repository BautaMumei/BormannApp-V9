# BormannApp – V9 (version d'essai)

Outil interne du Cirque Bormann : séances, réservations, accueil, placement, calendrier, ateliers, anniversaires, événementiel, Silvanout's Events, recettes, fréquentation, stocks, animaux, messages.
Données partagées entre appareils par Supabase, avec une copie locale pour travailler sans réseau.

**Aucune donnée du cirque n'est dans ce dépôt.** Ne jamais y ajouter de liste de clients, de sauvegarde, de code d'équipe ou de clé secrète.

## Mise en place de la base
1. Créer un projet Supabase gratuit.
2. SQL Editor : coller `supabase/schema.sql`, puis Run.
3. Settings > API Keys : copier l'adresse du projet et la clé **publishable** dans `src/config.js` (ou les saisir dans l'application).
4. Ouvrir l'application et choisir le code d'équipe.

Code oublié : exécuter `delete from bormann.equipe; delete from bormann.sessions;` dans SQL Editor. Les données restent ; la prochaine personne qui ouvre l'application choisit un nouveau code.

## Sécurité
- Les tables sont dans un schéma non exposé. Le site n'appelle que des fonctions qui exigent un jeton, obtenu avec le code d'équipe.
- Le code est haché, 15 essais ratés bloquent l'entrée 10 minutes, et le changer déconnecte les autres appareils.
- Un second code, « gestion », ouvre les clients, devis, factures, règlements et dépenses. Sans lui, la base refuse de les lire ou de les écrire.
- Il n'y a pas encore de compte par personne.
- Une facture émise ne peut plus être modifiée ni supprimée ; les numéros se suivent et chaque empreinte dépend de la précédente. Ce n'est ni un logiciel de caisse certifié, ni une plateforme agréée de facturation électronique.
- Un lien client n'ouvre qu'un plan de salle, et sa proposition est rangée à côté du plan du cirque.
- Passer de la V7 à la V8 : exécuter à nouveau `supabase/schema.sql`. Les données restent.

## Organisation du code
| Dossier | Rôle |
|---|---|
| `src/core/` | Règles sans écran : placement, séances, `moteur.js` (synchronisation), `importpdf.js`, `finances.js`, `amenagement.js`, `types.js` (champs des fiches) |
| `src/core/programme.js` | Spectacle en cours : dates, horaire, zones condamnées par défaut |
| `src/modules/` | Une page par rubrique, inscrite dans `modules/index.js` |
| `src/ui/` | Éléments partagés |
| `supabase/` | Script de la base |
| `tests/` | Tests, dont la base dans un vrai PostgreSQL embarqué |

`npm install`, `npm run dev`, `npm test`, `npm run build`. Chaque envoi sur `main` teste puis met le site à jour.
