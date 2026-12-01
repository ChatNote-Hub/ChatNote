# ChatNote

Messagerie scolaire connectée à PRONOTE, ouverte à tous les collèges et lycées : recherche de l'établissement, connexion PRONOTE / ENT / QR code, messagerie cloisonnée par établissement, emploi du temps et modération.

- **web/** : front React (Vite), servi par nginx
- **server/** : API FastAPI + PostgreSQL, connexion PRONOTE via [UpNote](https://github.com/ChatNote-Hub/UpNote)

## Déploiement (Docker)

```bash
cp .env.example .env        # puis changer POSTGRES_PASSWORD
docker compose up -d --build
```

L'application est servie sur http://localhost:8080 (port réglable avec `HTTP_PORT`).

| Service | Rôle |
|---|---|
| `db` | PostgreSQL 17, données dans le volume `db-data` |
| `api` (médias) | photos, fichiers et messages vocaux dans le volume `media-data` |
| `api` | FastAPI sur le port 8000 (interne), applique les migrations au démarrage |
| `web` | nginx : fichiers statiques + proxy `/api` vers `api` |

Mise à jour : `git pull && docker compose up -d --build`.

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
| `CHATNOTE_MAX_UPLOAD_MB` | taille maximale d'une photo, d'un fichier ou d'un message vocal (10 Mo par défaut ; garder `client_max_body_size` de nginx un peu au-dessus) |

Comptes de démonstration : `camille.bernard` / `lycee2026` (élève) et `admin.lycee` / `admin2026` (administration).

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

## Architecture

```
server/app/
  core/          config, database, security, text
  db/            migrations SQL versionnées, migrate, seed
  repositories/  establishments, users, conversations, messages, polls, attachments, sessions, pronote_credentials
  services/      pronote (UpNote), pronote_sessions, schools (annuaire), media, storage, demo_timetable, throttle
  api/           deps, schemas, routes/{meta,establishments,auth,directory,conversations,media,timetable,admin}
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
