# Identité ChatNote

Une bulle de discussion dont le coin est corné comme une page de cahier : « Chat » et « Note » en un seul signe.

## Fichiers

| Fichier | Usage |
|---|---|
| `chatnote-logo.svg` | logo complet sur fond clair |
| `chatnote-logo-dark.svg` | logo complet sur fond sombre |
| `chatnote-mark.svg` / `chatnote-mark-dark.svg` | symbole seul |
| `chatnote-icon.svg` | icône d'application (carré arrondi) |
| `chatnote-icon-maskable.svg` | icône Android « maskable » (symbole dans la zone de sécurité) |
| `chatnote-badge.svg` | silhouette monochrome des notifications Android (`web/public/icons/badge-96.png`) |
| `png/` | exports PNG (logo 1200 px, icônes 512 / 192 / 64 px, planche d'aperçu) |

Le nom est vectorisé (Fraunces 600, licence SIL OFL) : il s'affiche à l'identique sans la police.

## Couleurs

| Nom | Hex |
|---|---|
| Bleu nuit | `#16213a` |
| Bleu accent | `#3e6fa6` |
| Bleu accent clair (fonds sombres) | `#6e9fd6` |
| Papier | `#f3f1ea` |

## Règles

- Garder autour du logo un espace libre au moins égal à la hauteur du coin corné.
- Ne pas déformer, recolorer ni séparer « Chat » et « Note ».
- Sur fond sombre, utiliser les variantes `-dark`.

## Régénérer

Les fichiers sont produits par les scripts de `tools/` (Python avec `fonttools` et `brotli`, Node avec les paquets de `tools/package.json`) :

```bash
cd brand/tools
npm install
pip install fonttools brotli
python make_logo.py .. node_modules/@fontsource/fraunces/files/fraunces-latin-600-normal.woff2
node render.js ..
node app_icons.js .. ../../web/public/icons
```

Les icônes de l'application (`web/public/icons`) et les logos servis par le front (`web/public/brand`) en sont des copies.
