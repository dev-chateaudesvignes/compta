# Journal des décisions — Gestion ferme

Source de vérité du projet (voir `.claude/CLAUDE.md` §2). Entrées les plus récentes en haut. On n'efface ni ne réécrit une entrée : on la remplace par une nouvelle qui la cite.

## Phase en cours

**A. Import** (jalon « base confirmée » pas encore atteint).

## Décisions

### 04/12/2026 — Coûts reportés sans produit : restent en Report stock
- **Décision** : les lignes du bloc « Report » de Factures qui sont des coûts sans produit (22/23 : TSA Mise en sacs 45 €, sacs plastique 51 € ; 21/22 : TSA mise en sac engrais 45 €) restent de type **Report stock**, sans Stock produit, réparties sur les cultures. Le contrôle « Stock d'ouverture » d'un lot ne compte que les lignes de report rattachées à un produit, comme `Campagnes.Stock d'ouverture (€)`.
- **Par** : Nardis (proposition du projet « compta_airtable_2 », transmise le 04/12)
- **Pourquoi** : ce sont des coûts reportés de l'année d'avant ; en « Intrants » ils passeraient pour des achats de la campagne.
- **Impact** : Achats `2223-025`, `2223-026` (inchangés) ; contrôles des lots (22/23 : stock d'ouverture attendu 4 657,46 € au lieu de 4 753,46 €) ; lot 21/22.

### 04/12/2026 — Lot et script de préparation hors du dépôt versionné
- **Décision** : `lot_2223.json` et `build_2223.py`, livrés dans `docs/import/` (versionné), sont rangés dans `data/import/` (non versionné). Les scripts de préparation `build_<AANN>.py` vivent à côté de leur lot, hors git.
- **Par** : agent (à valider)
- **Pourquoi** : les deux fichiers contiennent des données client (montants, BL, prix) ; `docs/import/` ne doit contenir que les rapports.
- **Impact** : `data/import/`.

### 04/12/2026 — Lot 22/23 : corrections demandées avant l'écriture
- **Décision** : avant `--apply`, le lot 22/23 est corrigé dans le repo sur demande de Nardis : (1) « U 600 Pro », déjà au catalogue, n'est plus réécrit (pas de note « Créé à l'import 22/23 » sur un produit existant) ; (2) « (sans date) » / « (date absente) » retiré des notes des ventes qui reçoivent une date (4 pailles 23/24, 3 pailles et 2 grêles 24/25) ; (3) les 4 usages Bonus TSA 23/24 (`2324-169-*`) sont supprimés directement (journal `logs/suppression_bonus_tsa_2324_20261204.json`) au lieu d'être mis à 0 €. Lot d'origine gardé en `data/import/lot_2223.orig.json`.
- **Par** : Nardis
- **Pourquoi** : pas de fausse trace sur un produit existant ; notes cohérentes avec les dates ; pas d'usages à 0 € qui traînent.
- **Impact** : Produits, Ventes (notes), Usages. Exception à la règle « on ne corrige pas un lot dans le repo », décidée par Nardis.

### 04/12/2026 — Réponses aux questions client (1 à 14)
- **Prix moyen pondéré = (stock reporté + achats de la campagne) ÷ (quantité reportée + quantités achetées)** (n° 1). Formule `Stock produit.Prix moyen pondéré` mise à jour. Remplace « calculé sur la campagne courante seulement » (27/11, Achats).
- **Bonus TSA toujours hors culture** (colonne Total seulement), comme l'app, quelle que soit la façon dont le FARM le traite (n° 3). Remplace « traité comme le FARM de chaque campagne » (02/12, import 23/24, et `.claude/CLAUDE.md` §4) : 23/24 repassé hors culture (usages 2324-169-* supprimés) ; champ `Synthèse.Bonus TSA` → « À SUPPRIMER ».
- **Paille, aides PAC, grêle sans date dans le FARM → date de clôture de la campagne (30/06)** (n° 4), pour 22/23, 23/24 et 24/25. Remplace « sans date si le FARM n'en donne pas » (`.claude/CLAUDE.md` §4).
- **Dates manifestement fausses d'un an → corrigées** (n° 12 et 14) quand la ligne compte dans le résultat de la campagne ; date du fichier gardée en note. Remplace « note à vérifier » (`.claude/CLAUDE.md` §4).
- **Packs** (n° 9, à valider) : produits séparés dans l'app ; un seul produit pour l'historique importé (pas de ventilation inventée). Petits écarts de stock des anciennes années acceptés (n° 8).
- **Champs** : pas de question client, ils seront modifiables dans l'app (n° 7). Maïs 2025 sans BL : anomalie notée (n° 6).
- **Écarts avec les FARM** : documentés dans `ecarts.md` ; question au client sur des lignes fictives **[ECARTS]** pour coller exactement au FARM (n° 5, 10, 13 regroupés).
- **Par** : Nardis

### 04/12/2026 — Import 22/23
- **Lambdastar 23/24 : la séparation du 02/12 était fausse.** Factures 22-23 montre que les 0,85 l / 54,57 € viennent d'un achat de février 2023 encore en stock au 30/06/23 : la ligne de report 23/24 « Lambdastar 3,5 l » (223,13 €) était juste. La ligne 2324-018 redevient une ligne **Report stock** (0,85 l) ; le stock d'ouverture 23/24 passe de 5 342,59 € à **5 397,16 €** (= stock au 30/06/23 de Factures 22-23). Totaux et résultat 23/24 inchangés (ces 54,57 € étaient entièrement en stock). La correction 24/25 (2425-R31 + 2425-042) reste valable.
- **Répartition : les factures priment sur le FARM 22-23.** Le FARM 22-23 décale Unibore d'une colonne (orge au lieu de colza / tournesol), compte 54,57 € au lieu de 73,83 € de Lambdastar sur le colza (compensé en divers à répartir), met les sacs TSA (96 €) entièrement sur le blé, et oublie la part tournesol de l'entretien jachère et chemins (27,65 €). Total intrants identique ; écarts par culture expliqués dans le rapport.
- **Clause gasoil 22/23 = facture seule** (912,79 €) ; le FARM compte 927,46 €. Résultat 22/23 = **13 328,98 €** (FARM 13 314,31 €, écart +14,67 € expliqué).
- **Champs 22/23** : noms gardés d'une année à l'autre, surface de la campagne (« Combe Martin 0,58 » = 0,45 ha en 22/23 d'après Surfaces 2023 / PAC 2020) ; **Courrières** = un seul champ de 7,85 ha en 22/23 (réunion des parcelles de « Courrières 5,74 » et « Courrières 2,09 »).
- **Bonus TSA 22/23** (1 788,66 €, absent de Factures) : hors culture comme le FARM 22-23. **Colonne « Invests » des frais généraux** (motoculture 310,43 €, pulvérisateur 209,60 €) : famille « Hors culture », exclue du résultat comme le FARM (des investissements relèvent de la compta officielle).
- Contrôle 22/23 vs FARM 22-23 : CA 110 044,14 ; intrants 55 572,36 ; prestations 20 837,44 (+ Bonus TSA 1 788,66) ; frais généraux 18 516,70 ; tonnage BL 374,034 t (colza 59,932 t contre 59,921 t dans le FARM : on suit le BL). Report 30/06/23 = ouverture 23/24 produit par produit (25 produits, 5 397,16 €).
- **Par** : Nardis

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
- Bonus TSA : toujours hors culture (aucun usage), seulement dans la colonne Total ; retiré du résultat via `Campagnes.Bonus TSA non réparti` (décision du 04/12/2026).
