# Maquettes v2 — Gestion ferme : à lire avant de coder

Ce dossier contient la **maquette finale** de l'app (écrans validés le 02/12/2026). Ce n'est **pas** du code à réutiliser tel quel : c'est la référence visuelle et fonctionnelle à reproduire en Next.js.

## Contenu

| Fichier | Rôle |
|---|---|
| `project/*.dc.html` | Un écran par fichier (voir la liste ci-dessous) |
| `project/canvas.json` | Disposition des écrans sur le canevas (ignorer pour le code) |
| `decisions.md` | **Source de vérité** : règles métier, calculs, champs obligatoires, variables et catégories nécessaires |
| `questions-client.md` | Points encore ouverts côté client |

## Comment lire un fichier `.dc.html`

- Entre `<x-dc>` et `</x-dc>` : le gabarit HTML. Les `{{nom}}` sont des valeurs calculées, `<sc-if value=…>` = affichage conditionnel, `<sc-for list=… as=…>` = boucle.
- `<script type="text/x-dc">` : une classe `Component` ; `constructor` = état initial de la maquette, `renderVals()` = toutes les valeurs et actions affichées. **Les calculs (totaux, prorata, rendement, prix moyen, contrôles d'erreur) y sont écrits et vérifiés** : bonne référence pour la logique.
- `support.js` et `DCLogic` sont le moteur du canevas de maquettes : **ne pas les reprendre**.
- Les styles sont en ligne : reprendre couleurs, tailles et espacements, pas la technique.
- `data-props` (ex. `mode: nouvelle | modifier`, `centimes`) = variantes d'un même écran.

## Données dans les maquettes

- Données **réelles de la campagne 2024 / 2025** (fichiers FARM 24-25, BL 2025, Factures 24-25), écrites en dur pour la démo. Dans l'app, tout vient d'Airtable **côté serveur uniquement**.
- Lignes **en rose avec [TEST]** = exemples fictifs pour montrer un cas (facture multiligne, sortie de stock…) : à ne pas importer.
- Rattachement des livraisons aux champs : déduit des observations des bons (exemple).

## Écrans

| # | Fichier | Écran |
|---|---|---|
| 1 | `Main.dc.html` | Synthèse : compte d'exploitation réel / prévisionnel (onglets budgets), colonne Total + cultures, blocs dépliants |
| 2 | `Livraisons.dc.html` | Livraisons par culture (onglets), « Voir le détail », tableau Rendement par champ |
| 2a / 2b | `NouvelleLivraison` / `ModifierLivraison` | Formulaire livraison (champs selon la culture, champ facultatif) |
| 3 | `Ventes.dc.html` | Ventes par culture, cumul vente, part de la récolte vendue |
| 3a / 3b | `NouvelleVente` / `ModifierVente` | Formulaire vente (grain, paille / foin, indemnité grêle) |
| 3c / 3d | `NouvelleAidePAC` / `ModifierAidePAC` | Aide PAC : montant réparti par culture au prorata des surfaces, modifiable |
| 4 | `Achats.dc.html` | Factures, filtre par famille, recherche + tri, stock |
| 4a / 4b | `NouvelAchat` / `ModifierAchat` | Facture en onglets (une ligne par onglet), montant produit + taxes pour les intrants, usage par culture |
| 5 | `Usages.dc.html` | Usages (intrants, travaux agricoles, frais généraux) par culture |
| 5a / 5b | `NouvelUsage` / `ModifierUsage` | Sortie de stock répartie par culture |
| 6 | `Admin.dc.html` | Onglets Parcellaire → Champs → Assolement → Cultures |
| 6a / 6b | `NouvelleParcelle` / `ModifierParcelle` | Parcelle (surface PAC + surface cadastre) |
| 6c / 6d | `NouveauChamp` / `ModifierChamp` | Champ (parcelles, campagnes, surface PAC) |
| 7 | `NouvelleCampagne.dc.html` | Assistant 3 étapes : champs, cultures, report de stock |

Barre du haut commune : Synthèse · Livraisons · Ventes · Achats · Usages · Admin + choix de la campagne (avec « + Nouvelle campagne »).

## Règles d'interface à respecter partout

- Utilisateur âgé, sur ordinateur d'abord : gros textes, grosses cibles, un écran = une action.
- Pas de texte d'explication ni de bouton « ? ». Seule exception : formule en petit sous une valeur calculée.
- Valeurs proposées en gris, modifiables. Erreurs : case en rouge + message + bandeau avec le nombre d'erreurs.
- Toute suppression : « Oui, supprimer / Non, garder ».
- Menus « ⋯ » et listes déroulantes : un clic ailleurs les ferme.
- Dates : sélecteur de date ; montants en format français (1 234,56).

## Rappels techniques (cahier des charges)

- Aucun token ni appel Airtable côté client ; aucun secret dans le dépôt ; authentification obligatoire.
- Validation côté serveur (ex. Zod) ; l'app doit tolérer des données imparfaites.
- Comptabilité de gestion uniquement (pas de partie double, FEC, liasse) ; prévoir un export pour le comptable.
