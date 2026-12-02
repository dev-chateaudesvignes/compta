# Journal des décisions — Gestion ferme

Source de vérité du projet (voir `.claude/CLAUDE.md` §2). Entrées les plus récentes en haut. On n'efface ni ne réécrit une entrée : on la remplace par une nouvelle qui la cite.

## Phase en cours

**A. Import** (jalon « base confirmée » pas encore atteint).

## Décisions

### 02/12/2026 — Option « Hors culture » dans Achats.Famille
- **Décision** : l'option de liste « Hors culture » de `Achats.Famille` est créée par l'import 23/24 (`typecast`), pour les intrants de la colonne HC de Factures (Praixone, Premazor Turbo, Nimrod).
- **Par** : Nardis
- **Pourquoi** : prévue dans `docs/schema.md` (intrants jamais répartis, hors résultat) mais absente de la base ; la simulation du lot 23/24 l'a signalée.
- **Impact** : Achats.Famille ; lot `lot_2324.json` (`2324-080` à `2324-082`).

### 02/12/2026 — Base de travail
- **Décision** : `AIRTABLE_BASE_ID` de `.env.local` = `appI9fdIVEe0h0iaN` (« Farm pour mokcup »), base de travail sur laquelle les lots sont appliqués.
- **Par** : Nardis
- **Pourquoi** : les IDs de tables de `import_lot.py` et de `docs/schema.md` sont ceux de cette base.
- **Impact** : `.env.local`, `scripts/import/import_lot.py`.

### 02/12/2026 — Organisation des fichiers d'import et nouveau CLAUDE.md
- **Décision** : nouveau `CLAUDE.md` (dans `.claude/`) = référence, l'ancien est supprimé. Lots dans `data/import/`, chargeur dans `scripts/import/import_lot.py` (tient lieu de skill `import-lot-airtable`), rapports dans `docs/import/`. `data/import/`, `logs/` et `venv/` sont dans `.gitignore`. Le chargeur tourne avec le venv du projet (`venv/bin/python`, `requests` + `python-dotenv`). Pas de `questions-client.md` pour l'instant.
- **Par** : Nardis
- **Pourquoi** : les lots et journaux contiennent des données client ; un seul document de règles.
- **Impact** : arborescence du repo, `.gitignore`.

## Variables / catégories nécessaires

- `AIRTABLE_TOKEN`, `AIRTABLE_BASE_ID` (`.env.local`, non versionné).
- Achats.Famille : 30 familles + « Hors culture ».
