# ChatNote

Messagerie scolaire avec connexion PRONOTE, emploi du temps et espace de modération.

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
| `api` | FastAPI sur le port 8000 (interne), crée le schéma au démarrage |
| `web` | nginx : fichiers statiques + proxy `/api` vers `api` |

Mise à jour : `git pull && docker compose up -d --build`.

## Configuration (`.env`)

| Variable | Rôle |
|---|---|
| `CHATNOTE_PRONOTE_URL` | URL directe de l'espace PRONOTE, ex. `https://0000000a.index-education.net/pronote/eleve.html`. Vide : connexion PRONOTE désactivée |
| `CHATNOTE_PRONOTE_ENT` | `true` pour passer par le CAS/ENT de l'instance |
| `CHATNOTE_ADMINS` | identifiants PRONOTE (séparés par des virgules) qui reçoivent le rôle administration |
| `CHATNOTE_DEMO` | `true` : comptes de démonstration et données d'exemple dans une base vide |
| `CHATNOTE_COOKIE_SECURE` | `true` derrière HTTPS |
| `CHATNOTE_SESSION_TTL_MINUTES` | durée de session |

Comptes de démonstration : `camille.bernard` / `lycee2026` (élève) et `admin.lycee` / `admin2026` (administration).

## Fonctionnement

- Connexion : un compte de démo, sinon l'identifiant et le mot de passe sont transmis à PRONOTE via UpNote. Le mot de passe n'est jamais stocké. Le premier login crée l'utilisateur (nom et classe repris de PRONOTE).
- Session : cookie `HttpOnly` dont seul le hash est stocké en base. La session PRONOTE (pour l'emploi du temps) reste en mémoire : après un redémarrage de l'API, l'utilisateur doit se reconnecter pour voir son emploi du temps.
- Messagerie : conversations privées et groupes, non-lus, rafraîchissement par polling.
- Administration : utilisateurs, groupes, modération des messages.

## Architecture

```
server/app/
  core/          config, database, security, text
  db/            schema.sql, seed
  repositories/  users, conversations, messages, sessions
  services/      pronote, demo_timetable, throttle
  api/           deps, schemas, routes/{meta,auth,directory,conversations,timetable,admin}
  main.py        create_app()

web/src/
  api/           client HTTP + endpoints
  context/       config, auth, conversations
  hooks/         polling, chargement de ressources
  components/ui/ composants réutilisables
  features/      auth, layout, messaging, timetable, admin
  styles/        tokens (clair / sombre), styles globaux
```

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

Tests de l'API (base PostgreSQL jetable, réinitialisée à chaque test) :

```bash
docker run -d --name chatnote-pg-test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=chatnote_test -p 55432:5432 postgres:17-alpine
cd server && pytest
```

`TEST_DATABASE_URL` permet de viser une autre base.
