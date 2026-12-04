<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/chatnote-logo-dark.svg">
    <img src="brand/chatnote-logo.svg" alt="ChatNote" width="420">
  </picture>
</p>

<h3 align="center">La messagerie scolaire libre et respectueuse de la vie privée, branchée sur PRONOTE.</h3>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-1f8a55.svg" alt="Licence MIT"></a>
  <img src="https://img.shields.io/badge/chiffrement-de%20bout%20en%20bout-5b4bb7.svg" alt="Chiffrement de bout en bout">
  <img src="https://img.shields.io/badge/traceurs-aucun-c0352a.svg" alt="Aucun traceur">
  <img src="https://img.shields.io/badge/auto--h%C3%A9bergeable-Docker-0b0b0b.svg" alt="Auto-hébergeable avec Docker">
  <img src="https://img.shields.io/badge/PWA-installable-e0457b.svg" alt="Application installable">
</p>

<p align="center">
  <a href="#essayer-en-deux-minutes">Essayer</a> ·
  <a href="#en-images">En images</a> ·
  <a href="#fonctionnalités">Fonctionnalités</a> ·
  <a href="#nos-engagements">Engagements</a> ·
  <a href="#déploiement-docker">Déployer</a> ·
  <a href="#contribuer">Contribuer</a>
</p>

<p align="center">
  <img src="docs/screenshots/apercu.jpg" alt="ChatNote sur ordinateur et sur téléphone : la messagerie de la classe et l'écran Aujourd'hui" width="100%">
</p>

# ChatNote

Les élèves, les parents et les professeurs se connectent avec leur compte PRONOTE, leur ENT ou un QR code, et retrouvent leur classe déjà créée. À côté des messages : l'emploi du temps, les devoirs, les notes, la vie scolaire et la cantine, avec des notifications quand quelque chose change.

ChatNote est ouvert à tous les collèges et lycées qui utilisent PRONOTE. Le code est public sous licence MIT, chaque établissement peut l'héberger lui-même, et les conversations privées peuvent être chiffrées de bout en bout.

| | |
|---|---|
| **web/** | front React (Vite), application installable (PWA), servi par nginx |
| **server/** | API FastAPI + PostgreSQL, connexion PRONOTE via [UpNote](https://github.com/ChatNote-Hub/UpNote) (MIT) |

## Essayer en deux minutes

Il faut seulement [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/ChatNote-Hub/ChatNote
cd ChatNote
cp .env.example .env        # puis choisir un POSTGRES_PASSWORD
docker compose up -d --build
```

Ouvrez http://localhost:8080 et cliquez sur **Essayer la démo**. L'établissement de démonstration n'a pas besoin de PRONOTE :

| Compte | Mot de passe | Ce qu'on y voit |
|---|---|---|
| `camille.bernard` | `lycee2026` | élève de Terminale : Aujourd'hui, messagerie, notes, devoirs, vie scolaire |
| `parent.bernard` | `parent2026` | parent de Camille : un espace par enfant |
| `prof.girard` | `prof2026` | professeure : messagerie, emploi du temps, annonces |
| `admin.lycee` | `admin2026` | administration : comptes, groupes, signalements, journal d'accès |

## En images

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/aujourdhui.png" alt="Écran Aujourd'hui"></td>
    <td width="50%"><img src="docs/screenshots/messagerie-sombre.png" alt="Messagerie en thème sombre"></td>
  </tr>
  <tr>
    <td><b>Aujourd'hui</b> · prochain cours, devoirs pour demain, cours du jour, dernières notes et menu de la cantine.</td>
    <td><b>Messagerie</b> · groupes de classe, cours et devoirs partagés, sondages, mentions, ici en thème sombre.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/notes.png" alt="Notes et moyennes"></td>
    <td><img src="docs/screenshots/emploi-du-temps.png" alt="Emploi du temps"></td>
  </tr>
  <tr>
    <td><b>Notes et moyennes</b> · moyenne générale et par matière, comparées à la classe, avec une notification à chaque nouvelle note.</td>
    <td><b>Emploi du temps</b> · la semaine PRONOTE, cours annulés ou modifiés signalés, partage d'un cours en un geste.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/vie-scolaire.png" alt="Vie scolaire et cantine"></td>
    <td><img src="docs/screenshots/confidentialite.png" alt="Page Confidentialité"></td>
  </tr>
  <tr>
    <td><b>Vie scolaire et cantine</b> · absences, retards et sanctions à justifier, menu de la semaine.</td>
    <td><b>Confidentialité</b> · qui peut lire quoi, chiffrement de bout en bout, accès de l'administration, export des données.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/parent.png" alt="Espace parent"></td>
    <td><img src="docs/screenshots/admin-journal.png" alt="Journal d'accès de l'administration"></td>
  </tr>
  <tr>
    <td><b>Espace parent</b> · la journée de chaque enfant et la messagerie avec les professeurs.</td>
    <td><b>Administration</b> · comptes, groupes et signalements, sans accès aux conversations : chaque consultation est inscrite au journal.</td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile.jpg" alt="ChatNote sur téléphone : Aujourd'hui, une conversation de classe et les notes en thème sombre" width="100%">
  <br>
  <sub>Pensé pour le téléphone : installable depuis le navigateur, notifications, thème clair ou sombre.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/landing-clair-sombre.jpg" alt="Page d'accueil en thème clair et sombre" width="100%">
  <br>
  <sub>La page d'accueil, avec la recherche d'établissement, en thème clair et sombre.</sub>
</p>

## Fonctionnalités

| | Élèves | Parents | Professeurs | Administration |
|---|:---:|:---:|:---:|:---:|
| Connexion PRONOTE, ENT ou QR code | ✓ | ✓ | ✓ | ✓ |
| Messagerie, groupes de classe automatiques | ✓ | ✓ | ✓ | ✓ |
| Photos, fichiers, messages vocaux, sondages | ✓ | ✓ | ✓ | ✓ |
| Réponses, réactions, mentions, recherche | ✓ | ✓ | ✓ | ✓ |
| Chiffrement de bout en bout (conversations privées) | ✓ | ✓ | ✓ | ✓ |
| Signaler et bloquer | ✓ | ✓ | ✓ | |
| Écran Aujourd'hui | ✓ | ✓ par enfant | | |
| Emploi du temps, devoirs | ✓ | ✓ par enfant | ✓ emploi du temps | |
| Notes et moyennes, vie scolaire, cantine | ✓ | ✓ par enfant | | |
| Notifications PRONOTE (notes, devoirs, cours annulés, absences, rappel à 18 h) | ✓ | ✓ | | |
| Annonces aux classes | | | ✓ | ✓ |
| Comptes, groupes, signalements, journal d'accès | | | | ✓ |

Et partout : application installable (PWA), notifications push, temps réel, thème clair ou sombre, mode hors ligne pour l'interface.

## Nos engagements

La confidentialité n'est pas une option ajoutée après coup : elle guide l'architecture.

| Engagement | Comment c'est garanti |
|---|---|
| **Personne d'autre ne lit tes messages** | Il n'existe aucune route pour parcourir les conversations, même pour l'administration. Elle ne voit qu'un message signalé par un membre de la conversation, avec un contexte limité, tant que le signalement est ouvert. |
| **Chaque accès est tracé et annoncé** | Journal d'accès en ajout seul, protégé par un déclencheur PostgreSQL. Les auteurs concernés sont prévenus en direct et voient l'accès dans leur page Confidentialité. |
| **Chiffré sur le serveur** | Messages, sondages, fichiers et signalements chiffrés en AES-256-GCM, une clé par conversation, clé maîtresse hors de la base. Supprimer une conversation détruit sa clé. |
| **Chiffré de bout en bout** | Dans une conversation privée où les deux personnes l'ont activé, messages et fichiers sont chiffrés dans le navigateur : le serveur ne reçoit que des données illisibles et refuse tout message en clair. |
| **Le mot de passe PRONOTE n'est jamais stocké** | Il est transmis à PRONOTE puis oublié. Seul le jeton d'une connexion par QR code est conservé, chiffré. |
| **Aucun traceur** | Pas de publicité, pas de statistiques, pas de revente. Polices, scripts et icônes sont servis par ChatNote : la page ne charge rien depuis un service tiers. |
| **Données minimales et limitées dans le temps** | Effacement automatique après un an (réglable), compte supprimé = messages effacés, photos ré-encodées sans métadonnées (GPS compris). |
| **Tes données t'appartiennent** | Export de tes messages et des accès à tes messages en un clic, contenu des notifications masquable sur l'écran verrouillé. |
| **Vérifiable** | Tout le code est public : ce README décrit le comportement réel, et les tests (`server/tests/test_privacy.py`) le vérifient. |

Détails techniques et limites : section [Confidentialité et protection des données](#confidentialité-et-protection-des-données).

## Open source

ChatNote est un logiciel libre sous [licence MIT](LICENSE) : vous pouvez le lire, l'utiliser, le modifier et le redistribuer, y compris pour un usage commercial.

- **Auto-hébergeable** : un établissement, un rectorat ou une association peut l'installer sur son propre serveur en quelques commandes (voir [Déploiement](#déploiement-docker)). Les données ne quittent alors jamais ses machines.
- **Uniquement des briques libres** : React, FastAPI, PostgreSQL, Docker, nginx et Caddy. Aucun service payant ni compte cloud n'est requis ; les notifications push utilisent le standard Web Push avec vos propres clés VAPID.
- **UpNote**, la bibliothèque Python qui dialogue avec PRONOTE, est elle aussi publique sous MIT : [ChatNote-Hub/UpNote](https://github.com/ChatNote-Hub/UpNote).

### Contribuer

Les contributions sont bienvenues : signalement de bug, idée, traduction, correction ou nouvelle fonctionnalité.

1. Ouvrez une issue pour discuter du changement.
2. Forkez le dépôt et créez une branche.
3. Lancez les tests (voir [Développement](#développement)) et gardez-les au vert : toute modification qui touche aux données personnelles doit rester couverte par `test_privacy.py`.
4. Ouvrez une pull request.

### Signaler une faille de sécurité

Ne publiez pas de faille dans une issue publique. Utilisez le signalement privé de GitHub (onglet **Security** › **Report a vulnerability**) , pour qu'un correctif soit publié avant toute divulgation.

ChatNote est un projet indépendant, non affilié à Index Éducation, éditeur de PRONOTE.

## Déploiement (Docker)

Même démarrage que dans [Essayer en deux minutes](#essayer-en-deux-minutes) : `cp .env.example .env`, choisir `POSTGRES_PASSWORD`, puis `docker compose up -d --build`.

L'application est servie sur http://localhost:8080 (port réglable avec `HTTP_PORT`, écoute limitée à la machine par défaut ; `HTTP_BIND=0.0.0.0` pour l'ouvrir au réseau local).

| Service | Rôle |
|---|---|
| `db` | PostgreSQL 17, données dans le volume `db-data` |
| `api` (médias) | photos, fichiers et messages vocaux dans le volume `media-data` |
| `api` | FastAPI sur le port 8000 (interne), applique les migrations au démarrage |
| `web` | nginx : fichiers statiques + proxy `/api` vers `api` |
| `caddy` (profil `https`) | HTTPS automatique (Let's Encrypt), HTTP/2 et HTTP/3, redirection HTTP → HTTPS, en frontal de `web` |

Mise à jour : `git pull && docker compose up -d --build` (ajouter `--profile https` en production).

### Production en HTTPS (Caddy)

L'installation sur téléphone, le service worker et les notifications push exigent HTTPS.

1. Un serveur joignable depuis Internet, avec les ports 80 et 443 ouverts.
2. Un nom de domaine dont l'enregistrement DNS `A` (et `AAAA` en IPv6) pointe vers ce serveur, par exemple `chatnote.mon-lycee.fr`.
3. Dans `.env` :

   ```bash
   CHATNOTE_DOMAIN=chatnote.mon-lycee.fr
   CHATNOTE_VAPID_SUBJECT=https://chatnote.mon-lycee.fr
   ```

4. Démarrer avec le profil `https` :

   ```bash
   docker compose --profile https up -d --build
   ```

Caddy obtient et renouvelle seul le certificat (stocké dans le volume `caddy-data`), redirige HTTP vers HTTPS, active HSTS et transmet l'adresse IP du visiteur (utilisée par la limitation des tentatives de connexion). Le cookie de session passe automatiquement en `Secure` derrière HTTPS. `nginx` reste accessible uniquement depuis la machine (`127.0.0.1:8080`).

Pour essayer en local avec un certificat auto-signé : `CHATNOTE_DOMAIN=localhost HTTPS_HTTP_PORT=8081 HTTPS_PORT=8443 docker compose --profile https up -d`, puis https://localhost:8443 (le navigateur demande d'accepter le certificat local de Caddy).

## Configuration (`.env`)

| Variable | Rôle |
|---|---|
| `CHATNOTE_SECRET_KEY` | clé (32 caractères minimum) qui chiffre les jetons PRONOTE en base. Sans elle, aucun jeton n'est enregistré. La changer rend les jetons existants illisibles : ils sont alors supprimés et les élèves concernés se reconnectent |
| `CHATNOTE_DATA_KEY_FILE` | trousseau de la clé maîtresse qui chiffre messages et fichiers (`/data/keys/data.key` dans Docker, volume `key-data`). Créé au premier démarrage ; à sauvegarder à part, sa perte rend les données illisibles |
| `CHATNOTE_RETENTION_DAYS` | durée de conservation des messages, fichiers et signalements clos (365 par défaut, `0` pour tout garder) |
| `CHATNOTE_APP_NAME` | nom affiché de l'application |
| `CHATNOTE_ADMINS` | administrateurs, au format `<établissement>:<identifiant PRONOTE>` séparés par des virgules, ex. `0860034v:jdupont`. L'identifiant d'établissement est le préfixe de son adresse PRONOTE (`0860034v.index-education.net`) |
| `CHATNOTE_DEMO` | `true` : établissement de démonstration avec comptes et données d'exemple |
| `CHATNOTE_COOKIE_SECURE` | `true` derrière HTTPS |
| `CHATNOTE_SESSION_TTL_MINUTES` | durée de session |
| `CHATNOTE_HTTP_TIMEOUT` | délai des appels vers l'annuaire et PRONOTE |
| `CHATNOTE_AUTO_CLASS_GROUPS` | `true` (défaut) : à chaque connexion PRONOTE, l'élève rejoint le groupe de sa classe (créé au besoin) et quitte son ancien groupe de classe |
| `CHATNOTE_VAPID_PUBLIC_KEY` / `CHATNOTE_VAPID_PRIVATE_KEY` | clés Web Push, générées avec `docker compose run --rm api python -m app.cli vapid`. Sans elles, les notifications push sont désactivées |
| `CHATNOTE_VAPID_SUBJECT` | contact transmis aux services de notification (`mailto:…` ou URL du site) |
| `CHATNOTE_MAX_UPLOAD_MB` | taille maximale d'une photo, d'un fichier ou d'un message vocal (10 Mo par défaut ; garder `client_max_body_size` de nginx un peu au-dessus) |

Comptes de démonstration : `camille.bernard` / `lycee2026` (élève), `parent.bernard` / `parent2026` (parent de Camille), `prof.girard` / `prof2026` (professeure) et `admin.lycee` / `admin2026` (administration).

## Rôles

| Rôle | Espace PRONOTE | Interface |
|---|---|---|
| Élève | Élève | Aujourd'hui, messagerie, emploi du temps, devoirs, notes, vie scolaire et cantine |
| Parent | Parent | Aujourd'hui, messagerie avec les professeurs et la vie scolaire, emploi du temps, devoirs, notes et vie scolaire de chaque enfant (lecture seule) |
| Professeur | Professeur | messagerie, son emploi du temps, annonces dans ses groupes |
| Personnel | Vie scolaire, direction | messagerie, annonces dans ses groupes |
| Administration | `CHATNOTE_ADMINS` ou attribué dans la console | tableau de bord, messagerie, annonces à toutes les classes, utilisateurs, groupes, signalements, journal d'accès (aucune lecture des conversations) |

L'espace est choisi à l'écran de connexion (ou déduit du QR code). Un parent ne peut écrire qu'aux professeurs, au personnel et à ses enfants ; un élève n'écrit à un parent que s'il s'agit du sien. Les enfants d'un parent PRONOTE sont rattachés automatiquement ; l'administration peut aussi les rattacher depuis la console.

### PRONOTE injoignable

Si la détection affiche « Le serveur PRONOTE ne répond pas », tester depuis la machine qui fait tourner l'API :

```bash
docker compose exec api python -m app.cli pronote 0160004T   # UAI ou adresse PRONOTE
```

La commande affiche l'IP publique (et signale une sortie VPN), la résolution DNS, la connexion TCP au port 443 et la réponse de PRONOTE. Les serveurs d'Index Éducation ne répondent pas à certaines plages d'adresses (VPN, hébergeurs, IP hors de France) : un échec à l'étape « Connexion TCP 443 » vient du réseau, pas de ChatNote.

## Connexion

1. **Trouver l'établissement** : recherche par nom, ville ou code postal dans l'[annuaire de l'Éducation nationale](https://data.education.gouv.fr/explore/dataset/fr-en-annuaire-education/), géolocalisation (service d'Index Éducation, avec l'annuaire en secours) ou adresse PRONOTE collée à la main. Le dernier établissement est mémorisé.
2. **Détection** : `InfoMobileApp.json` donne le nom de l'établissement, la version de PRONOTE et la présence d'un ENT (CAS).
3. **Mode de connexion** :
   - *Identifiants PRONOTE* quand l'établissement n'utilise pas d'ENT ;
   - *ENT* (formulaire CAS classique) quand il en annonce un ;
   - *QR code*, toujours proposé : l'élève génère le QR code dans PRONOTE (icône QR code, code à 4 chiffres), le scanne avec la caméra, importe une capture ou colle son contenu. Fonctionne avec tous les ENT, ÉduConnect compris.

Le premier login crée l'établissement et l'utilisateur (nom et classe repris de PRONOTE). Le mot de passe n'est jamais stocké. Chaque établissement a ses propres utilisateurs, conversations et administrateurs.

Session : cookie `HttpOnly` dont seul le hash est stocké. La session PRONOTE (emploi du temps) est gardée en mémoire.

Jeton PRONOTE : une connexion par QR code renvoie un jeton « appli mobile ». Il est chiffré (Fernet, clé dérivée de `CHATNOTE_SECRET_KEY`) dans `pronote_credentials`, avec l'identifiant de l'appareil. Si la session en mémoire est perdue (redémarrage de l'API), l'emploi du temps se reconnecte avec ce jeton et enregistre le nouveau jeton que PRONOTE renvoie à chaque connexion. Un jeton refusé ou illisible est supprimé ; la déconnexion le supprime aussi. Les connexions par identifiants ou ENT ne donnent pas de jeton (et le mot de passe n'est jamais stocké) : il faut se reconnecter après un redémarrage.

## Messages et médias

- Messages enrichis : cours ou emploi du temps partagé (copie figée), sondages (anonymes ou non, une ou plusieurs réponses, clôture).
- Photos : ré-encodées côté serveur (EXIF et position GPS supprimés, rotation appliquée, 2048 px maximum, miniature 480 px).
- Fichiers : PDF, documents Office et LibreOffice, texte, ZIP. Le type est vérifié sur le contenu, pas sur l'extension ; ils sont toujours servis en téléchargement.
- Messages vocaux : enregistrés dans le navigateur (2 minutes maximum).
- Les médias ne sont jamais publics : `/api/medias/{id}` vérifie que l'on est membre de la conversation. L'administration n'ouvre qu'une pièce jointe signalée, tant que le signalement est ouvert, et l'accès est journalisé. Supprimer un message signalé supprime ses fichiers ; les fichiers orphelins sont nettoyés au démarrage.

## PRONOTE+

- Groupes de classe automatiques : la classe donnée par PRONOTE crée ou rejoint un groupe « Classe » par établissement ; un changement de classe déplace l'élève. Les administrateurs ne sont pas ajoutés. Le badge « Classe auto » les signale dans l'administration.
- Devoirs (`/devoirs`) : liste par échéance sur deux semaines, case « fait » synchronisée avec PRONOTE (`SaisieTAFFaitEleve`), liens externes (http/https uniquement), descriptions converties en texte brut (aucun HTML PRONOTE n'est affiché). Les fichiers joints se téléchargent via `/api/devoirs/fichier` : le serveur les récupère auprès de PRONOTE (seulement les pièces jointes déjà vues dans la liste de cette session), l'URL PRONOTE et son identifiant de session ne quittent jamais le serveur, et le fichier est toujours servi en téléchargement.
- Un devoir se partage dans une conversation (copie figée), depuis la page Devoirs ou le menu « + ».

## Aujourd'hui

Écran d'accueil des élèves et des parents (`/aujourdhui`) : prochain cours (en cours, dans combien de temps, salle, professeur, cours annulé), devoirs du prochain jour à cocher, cours de la journée, messages non lus, absences et retards à justifier, dernières notes avec la moyenne générale et menu de la cantine du jour. Il réutilise les routes existantes ; la lecture des notes s'y fait avec `apercu=true` pour ne pas consommer le badge « Nouveau » de la page Notes. Chaque bloc se rafraîchit quand une notification PRONOTE arrive.

## Vie scolaire et cantine

Page **Vie scolaire** (`GET /api/vie-scolaire?periode&enfant`) : absences (justifiées ou non, heures manquées), retards, sanctions et punitions, dispenses, avec un résumé par période. Menu de la cantine (`GET /api/cantine?jour`) sur les prochains jours ouvrés, entrée, plat, accompagnement, fromage et dessert, avec les labels (bio, fait maison…). Les données viennent d'UpNote (`get_presence`, `get_menus`).

## Signaler et bloquer

- Chaque message d'un autre membre peut être signalé (harcèlement, insultes, contenu inapproprié, spam, autre). L'administration reçoit les signalements dans **Signalements** avec le message signalé, les classe ou les rejette et peut supprimer le message. Elle peut afficher le contexte (5 messages avant et après) tant que le signalement est ouvert : voir « Confidentialité ».
- Bloquer une personne depuis une conversation privée : elle ne peut plus vous écrire en privé, ses messages de groupe sont masqués derrière « Afficher » et ne déclenchent plus de notification.

## Confidentialité et protection des données

**Ce que l'administration ne peut pas faire.** Il n'existe aucune route pour parcourir les conversations ni lire un message. L'administration voit uniquement ce qu'un membre de la conversation lui transmet en signalant : le message signalé, ses détails et, sur demande explicite, 5 messages avant et après (en texte, sans pièces jointes), puis la pièce jointe signalée. Ces accès ne sont possibles que tant que le signalement est ouvert.

**Journal d'accès inaltérable.** Chaque consultation (`contexte`, `piece_jointe`, `suppression`) est inscrite dans `content_access_log` avec l'administrateur, le signalement, les messages et les personnes concernées. Un déclencheur Postgres interdit toute modification et toute suppression avant 3 ans. Le journal est visible par toute l'administration (**Journal d'accès**), et chaque auteur concerné est prévenu en direct et retrouve l'accès dans **Confidentialité**. La personne qui signale n'est pas comptée : elle a elle-même transmis le message.

**Chiffrement au repos.** Contenu des messages, données riches (cours, devoirs partagés, sondages et leurs options, noms de fichiers), fichiers et miniatures sur le disque, extraits et détails des signalements sont chiffrés en AES-256-GCM :

- une clé de données aléatoire par conversation (`conversation_keys`) et par établissement pour les signalements (`establishment_keys`) ;
- chaque clé de données est enveloppée par la clé maîtresse, stockée hors de la base dans `CHATNOTE_DATA_KEY_FILE` (volume Docker `key-data`, fichier `0600`, créé au premier démarrage) ;
- chaque chiffré est lié à son emplacement (`message:<id>`, `file:<clé>`, `report:<id>`) : on ne peut pas déplacer un chiffré d'un message à un autre ;
- supprimer une conversation supprime sa clé : son contenu devient définitivement illisible, y compris dans les anciennes sauvegardes.

Une copie de la base ou du dossier des médias seule ne révèle rien. Les données en clair existantes sont chiffrées automatiquement au démarrage. La recherche se fait en mémoire, sur les conversations de l'utilisateur uniquement.

> **Sauvegardez la clé maîtresse à part** (gestionnaire de secrets, coffre hors ligne), jamais avec les sauvegardes de la base. Sans elle, messages et fichiers sont perdus.

Changer de clé maîtresse (par exemple chaque année ou après un départ) sans rechiffrer les messages :

```bash
docker compose exec api python -m app.cli rotate-key
```

Le trousseau garde l'ancienne clé le temps de ré-envelopper chaque clé de données, puis ne conserve que la nouvelle.

**Limites du chiffrement côté serveur.** Le serveur détient la clé maîtresse : quelqu'un qui contrôle le serveur en fonctionnement (l'hébergeur) pourrait techniquement lire les conversations qui ne sont pas chiffrées de bout en bout.

### Chiffrement de bout en bout (conversations privées)

Chaque personne peut l'activer dans **Confidentialité** ou depuis une conversation privée. Dès que les deux membres d'une conversation privée l'ont activé, tous les nouveaux messages y sont chiffrés sur l'appareil (WebCrypto, aucune bibliothèque externe) :

- **Clé d'identité** : une paire ECDH P-256 générée dans le navigateur. La clé publique est publiée (`/api/cles`), la clé privée est stockée sur l'appareil (IndexedDB, non exportable) et sauvegardée sur le serveur chiffrée par un code secret (PBKDF2-SHA-256, 600 000 itérations, AES-256-GCM). Le serveur ne voit jamais le code ni la clé privée ; un nouvel appareil se déverrouille avec le code.
- **Messages** : clé de conversation dérivée par ECDH puis HKDF-SHA-256 (sel = conversation, contexte = versions des deux clés), AES-256-GCM avec l'identifiant de la conversation et de l'auteur en données associées. Le serveur stocke une enveloppe `{iv, donnees, cles}` de type `chiffre` et vérifie seulement qu'elle vise les clés actuelles des deux membres.
- **Fichiers, photos, vocaux** : chiffrés avec une clé aléatoire transmise dans le message chiffré. Les photos sont ré-encodées dans le navigateur avant chiffrement (métadonnées et GPS supprimés). Le serveur ne connaît que la taille.
- **Aucun retour en arrière** : dans une conversation chiffrée de bout en bout, l'API refuse les messages et fichiers en clair (`409`).
- **Vérification** : un code de sécurité de 60 chiffres, calculé à partir des deux clés publiques, permet de vérifier en personne que le serveur n'a pas substitué de clé. Un changement de clé du correspondant est signalé dans la conversation.
- **Notifications** : la notification transporte l'enveloppe chiffrée, que le service worker déchiffre sur l'appareil. Avec « masquer le contenu des notifications », elle n'est pas envoyée.
- **Signalements** : l'administration ne peut pas lire un message chiffré de bout en bout. La personne qui signale transmet elle-même le texte qu'elle voit, marqué comme tel dans **Signalements**.
- **Code oublié** : « J'ai oublié mon code » crée une nouvelle clé. Les anciens messages chiffrés deviennent illisibles pour cette personne, et son correspondant est averti du changement de clé.
- **Déconnexion** : la clé privée est effacée de l'appareil.

Limites connues :

- Les métadonnées restent visibles du serveur : qui écrit à qui, quand, la taille des messages et fichiers, les réactions et les réponses (sans leur contenu).
- Les clés sont statiques (pas de confidentialité persistante à la Signal) : un code secret faible ou une clé privée volée exposerait l'historique.
- Une application web reçoit son code du serveur : un serveur compromis pourrait servir un code piégé. Une application native signée réduirait ce risque.
- Les groupes et classes restent chiffrés côté serveur (niveau précédent) : la modération y reste possible et la gestion des clés à 30 membres demande un protocole de groupe (MLS).

**Durée de conservation.** Les messages et fichiers de plus de `CHATNOTE_RETENTION_DAYS` jours (365 par défaut, `0` pour tout garder) sont effacés chaque jour, ainsi que les signalements clos de cette ancienneté. Supprimer un compte efface aussi tous ses messages, y compris dans les groupes.

**Droits des personnes.** La page **Confidentialité** explique qui peut lire quoi, liste les accès de l'administration aux messages de la personne, permet de masquer le contenu des notifications sur l'écran verrouillé et de télécharger ses données (`GET /api/confidentialite/export` : profil, messages envoyés en clair, signalements envoyés, accès à ses messages).

## Notes et moyennes

- Page **Notes** pour les élèves et les parents (enfant au choix) : moyenne générale comparée à la classe, moyenne de chaque matière avec la moyenne de classe en repère, et liste des dernières notes (coefficient, statut « Absent », « Dispensé »…). Les périodes (trimestres, semestres) viennent de PRONOTE.
- Les notes déjà vues sont mémorisées (`pronote_seen`) : celles apparues depuis la dernière visite portent un badge « Nouveau ».

## Notifications PRONOTE

Toutes les `CHATNOTE_PRONOTE_WATCH_MINUTES` (30 par défaut, `0` pour désactiver), l'API relit PRONOTE pour les élèves et parents abonnés aux notifications (`app/services/pronote_watch.py`) :

| Préférence | Notification |
| --- | --- |
| `notes` | « Nouvelle note en Mathématiques · 15,5/20 » |
| `devoirs` | « Nouveau devoir en Français · Pour jeu. 10 déc. · … » (14 jours à venir) |
| `cours` | « Cours annulé : Physique · mar. 8 déc. à 8h00 · Prof. absent » (7 jours à venir) |
| `vie_scolaire` | « Absence enregistrée », « Retard enregistré », « Nouvelle sanction : … » |
| `rappel` | « Devoirs pour demain · 2 devoirs à faire : … », une fois par jour à partir de 18 h (heure de Paris) |

Chaque type garde sa propre référence dans `pronote_seen` : le premier passage ne notifie rien. Pour un parent, le prénom de l'enfant précède le titre. Chacun choisit ses notifications dans « Moi » (`GET/PUT /api/notifications/preferences`, tout activé par défaut). La surveillance utilise la session PRONOTE ouverte ou, après un redémarrage, le jeton chiffré d'une connexion par QR code.

## Temps réel et notifications

- WebSocket `/api/ws` (authentifié par le cookie de session, origine vérifiée) : nouveaux messages, sondages, lectures, suppressions et « … écrit » arrivent instantanément. Les événements ne transportent que des identifiants ; le client relit le contenu via l'API. Le rafraîchissement périodique reste en secours (30 s connecté, 3 à 5 s sinon).
- Les événements partent après le commit, depuis un hub en mémoire (`app/realtime/hub.py`). Avec plusieurs instances de l'API, remplacer ce hub par Postgres `LISTEN/NOTIFY` ou Redis.
- Mentions : `@` propose les membres de la conversation (et `@tous` dans un groupe). Les mentions sont validées côté serveur, surlignées, et comptées à part (badge « @ »).
- Notifications push (PWA + Web Push) : bouton « Notifications » dans la barre latérale. Seuls les membres non connectés sont notifiés ; les abonnements expirés sont supprimés. Les notifications exigent HTTPS en production (localhost est toléré par les navigateurs).
- Application installable : sur Android et ordinateur, une carte « Installe ChatNote » (et l'entrée « Installer l'appli » de la barre latérale) ouvre l'installation du navigateur ; sur iPhone, un guide explique « Partager → Sur l'écran d'accueil », obligatoire pour recevoir les notifications sur iOS (16.4 et plus). Une fois installée, l'app s'ouvre en plein écran, propose des raccourcis (Messagerie, Emploi du temps, Devoirs) et démarre hors ligne.
- Chaque notification affiche l'expéditeur ou le groupe, ouvre la bonne conversation au clic et met à jour la pastille de non-lus sur l'icône de l'app. Une carte propose d'activer les notifications après la connexion.

## Identité visuelle

Logo, symbole, icônes et couleurs dans [`brand/`](brand/README.md).

## Architecture

```
server/app/
  core/          config, database, security, text
  db/            migrations SQL versionnées, migrate, seed
  repositories/  establishments, users, conversations, messages, polls, attachments, mentions, push_subscriptions, sessions, pronote_credentials
  realtime/      hub d'événements, notifier (WebSocket + push)
  services/      pronote (UpNote), pronote_sessions, schools (annuaire), media, storage, push, demo_timetable, throttle
  api/           deps, schemas, routes/{meta,establishments,auth,directory,conversations,media,notifications,realtime,timetable,admin}
  main.py        create_app()

web/src/
  api/           client HTTP + endpoints
  context/       config, auth, conversations
  hooks/         polling, ressources, debounce
  lib/           formatage, stockage local
  components/ui/ composants réutilisables
  features/      landing, auth, establishments, layout, messaging, timetable, admin
  styles/        tokens (clair / sombre), styles globaux
```

Nouvelle migration : ajouter `server/app/db/migrations/00N_nom.sql`, elle est appliquée au prochain démarrage.

## Développement

```bash
docker run -d --name chatnote-pg -e POSTGRES_PASSWORD=chatnote -e POSTGRES_USER=chatnote -p 5432:5432 postgres:17-alpine

cd server
pip install -e ".[dev]"
uvicorn app.main:create_app --factory --reload

cd web
npm install
npm run dev                  # http://localhost:5173, /api est proxifié vers :8000
```

Tests de l'API (base PostgreSQL jetable, réinitialisée à chaque test, PRONOTE simulé) :

```bash
docker run -d --name chatnote-pg-test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=chatnote_test -p 55432:5432 postgres:17-alpine
cd server && pytest
```

`TEST_DATABASE_URL` permet de viser une autre base.

Captures du README (application lancée sur http://localhost:8080 avec la démo, Chrome installé) :

```bash
pip install playwright pillow
python scripts/screenshots/capture.py build/screenshots
python scripts/screenshots/compose.py build/screenshots docs/screenshots
```

> Les serveurs d'Index Éducation bloquent certains VPN : si la détection PRONOTE échoue en local, désactive le VPN.

## Licence

[MIT](LICENSE) © 2026 ChatNote-Hub.

