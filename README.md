# Lycée Jean Moulin — Messagerie (démo)

Application front-end React simulant une messagerie de lycée avec un écran de
connexion façon Pronote. Aucune donnée n'est envoyée à un serveur : tout est
géré côté client avec des données de démonstration.

## Prérequis

- Node.js 18 ou plus récent
- npm 9 ou plus récent

## Installation

```bash
npm install
```

## Lancer en développement

```bash
npm run dev
```

L'application est ensuite accessible sur http://localhost:5173

## Comptes de démonstration

Compte élève :
- Identifiant : `camille.bernard`
- Mot de passe : `lycee2026`

Compte administration :
- Identifiant : `admin.lycee`
- Mot de passe : `admin2026`

Deux boutons sur l'écran de connexion préremplissent automatiquement ces
identifiants. Le compte administration donne accès à un espace de gestion
(`/administration`) permettant d'ajouter ou de supprimer des élèves, et de
créer ou supprimer des groupes.

## Build de production

```bash
npm run build
npm run preview
```

## Structure du projet

```
src/
  components/
    login/     Écran de connexion
    layout/    Coquille de la messagerie (barre latérale, conteneur)
    chat/      Fenêtre de conversation, bulles, champ de saisie
    admin/     Espace administration (élèves, groupes)
  context/     Authentification et annuaire (élèves, groupes)
  data/        Données de démonstration (établissement, comptes, conversations)
  router/      Gardes de route (utilisateur connecté, administrateur)
```
