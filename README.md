<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/chatnote-logo-dark.svg">
    <img src="brand/chatnote-logo.svg" alt="ChatNote" width="420">
  </picture>
</p>

# ChatNote

Messagerie scolaire connectée à PRONOTE, ouverte à tous les collèges et lycées : recherche de l'établissement, connexion PRONOTE / ENT / QR code, messagerie cloisonnée par établissement, emploi du temps et modération.

- **web/** : front React (Vite), servi par nginx
- **server/** : API FastAPI + PostgreSQL, connexion PRONOTE via [UpNote](https://github.com/ChatNote-Hub/UpNote)

## Déploiement (Docker)

```bash
cp .env.example .env        # puis changer POSTGRES_PASSWORD
docker compose up -d --build
```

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
| Administration | `CHATNOTE_ADMINS` ou attribué dans la console | tableau de bord, messagerie, annonces à toutes les classes, utilisateurs, groupes, modération |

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
- Les médias ne sont jamais publics : `/api/medias/{id}` vérifie que l'on est membre de la conversation (ou administrateur de l'établissement). Supprimer un message en modération supprime ses fichiers ; les fichiers orphelins sont nettoyés au démarrage.

## PRONOTE+

- Groupes de classe automatiques : la classe donnée par PRONOTE crée ou rejoint un groupe « Classe » par établissement ; un changement de classe déplace l'élève. Les administrateurs ne sont pas ajoutés. Le badge « Classe auto » les signale dans l'administration.
- Devoirs (`/devoirs`) : liste par échéance sur deux semaines, case « fait » synchronisée avec PRONOTE (`SaisieTAFFaitEleve`), liens externes (http/https uniquement), descriptions converties en texte brut (aucun HTML PRONOTE n'est affiché). Les fichiers joints se téléchargent via `/api/devoirs/fichier` : le serveur les récupère auprès de PRONOTE (seulement les pièces jointes déjà vues dans la liste de cette session), l'URL PRONOTE et son identifiant de session ne quittent jamais le serveur, et le fichier est toujours servi en téléchargement.
- Un devoir se partage dans une conversation (copie figée), depuis la page Devoirs ou le menu « + ».

## Aujourd'hui

Écran d'accueil des élèves et des parents (`/aujourdhui`) : prochain cours (en cours, dans combien de temps, salle, professeur, cours annulé), devoirs du prochain jour à cocher, cours de la journée, messages non lus, absences et retards à justifier, dernières notes avec la moyenne générale et menu de la cantine du jour. Il réutilise les routes existantes ; la lecture des notes s'y fait avec `apercu=true` pour ne pas consommer le badge « Nouveau » de la page Notes. Chaque bloc se rafraîchit quand une notification PRONOTE arrive.

## Vie scolaire et cantine

Page **Vie scolaire** (`GET /api/vie-scolaire?periode&enfant`) : absences (justifiées ou non, heures manquées), retards, sanctions et punitions, dispenses, avec un résumé par période. Menu de la cantine (`GET /api/cantine?jour`) sur les prochains jours ouvrés, entrée, plat, accompagnement, fromage et dessert, avec les labels (bio, fait maison…). Les données viennent d'UpNote (`get_presence`, `get_menus`).

## Signaler et bloquer

- Chaque message d'un autre membre peut être signalé (harcèlement, insultes, contenu inapproprié, spam, autre). L'administration reçoit les signalements dans **Signalements**, les classe ou les rejette et peut supprimer le message en un clic.
- Bloquer une personne depuis une conversation privée : elle ne peut plus vous écrire en privé, ses messages de groupe sont masqués derrière « Afficher » et ne déclenchent plus de notification.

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

> Les serveurs d'Index Éducation bloquent certains VPN : si la détection PRONOTE échoue en local, désactive le VPN.
