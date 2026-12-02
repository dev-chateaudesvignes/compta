---
created: 2026-11-17
tags: [roadmap]
---
# Roadmap — Gestion ferme

Source : notes du rendez-vous avec Guillaume (17/11/2026). Une ligne `- [ ]` = une issue GitHub. 🔒 = jalon qui demande la validation de Guillaume avant de continuer.


```dataviewjs
const t = dv.current().file.tasks;const pct = n => Math.round(n.where(x => x.completed).length / n.length * 100); dv.paragraph(`**Avancement global : ${pct(t)} %**`); for (const g of t.groupBy(x => x.section.subpath)) dv.paragraph(`${g.key} : ${pct(g.rows)} %`);
```


## Phase 0 — Setup 

- [x] Hébergement : creer compte Vercel
- [x] Repo GitHub dans l'organisation du client, Nardis en collaborateur
- [x] Clé API Airtable : jeton personnel créé depuis le compte du client, limité aux bases prod + test, droits minimum (lecture du schéma, lecture/écriture des enregistrements). Stockée uniquement dans les variables d'environnement Vercel et dans un `.env.local` ignoré par git
- [x] Base de test : dupliquer « Gestion ferme v2 » avec ses données. Le développement et les imports se font d'abord ici
- [x] Bugs : décider méthode
- [x] Roadmap Notion côté client, avec pourcentage d'avancement
- [x] Initialiser Next.js : authentification obligatoire, `CLAUDE.md`, lint, Sentry
- [x] Couche d'accès Airtable côté serveur uniquement + schémas Zod tolérants (Synthèse, Vente, Livraison, Achat, Travaux, Campagnes, Cultures) — page provisoire `/controle`
- [x] Avoir des données valides pour 24/25, conforme a la doc du drive.
- [x] Nettoyer les form et toutes las variables de l'ancienne base.
## Phase 1 — Synthèse + saisie

- [x] Mockup de l'écran Synthèse avec les vraies données de la base de test
- [x] 🔒 Envoyer le mockup (artifact Claude) à Guillaume et attendre sa validation **avant d'intégrer**
- [x] Intégrer l'écran Synthèse (lecture seule). Accent sur le **Résultat de l'exploitation** : sous la ligne Total, ajouter « Hors culture (bonus TSA…) » et « Résultat de l'exploitation » (écart à la maquette accepté le 24/11), lus dans Campagnes
- [x] Intégrer l'écran Livraisons (consultation, lecture seule) — le bouton « + Nouvelle livraison » attend le formulaire
- [x] Intégrer l'écran Ventes (consultation, lecture seule) — le bouton « + Nouvelle vente » attend le formulaire
- [x] Campagnes : champs « Hors culture (€) », « Résultat cultures (€) », « Résultat exploitation (€) » ; référence 24/25 = 8 204,01 €
- [x] Ligne Total de l'écran Résultat (surface, livré, ventes, aides, dépenses) : rollups dans Campagnes (fait le 25/11)
- [ ] (plus tard, on finit d'abord 24/25) Campagne 25/26 dans la base de test : lignes Synthèse culture × 2026 (+ assolement / surfaces PAC pour les prorata) — liste des cultures à donner
- [ ] Repasser à la date du jour + campagne 26/27 (`DATE_PAR_DEFAUT_TEMPORAIRE` = 2025-06-30, campagne 24/25, dans `src/lib/config.ts`) — issue GitHub à ouvrir (`gh` pas installé)
- [ ] Achat « Statut campagne » (lookup) + Produit « Total acheté » / « Quantité achetée » filtrés (hors Report stock N-1, campagne en cours) — config validée, à appliquer à la main puis à reporter dans `docs/schema-api.md`
- [ ] Retirer (ou réserver à l'admin) la page provisoire `/controle` quand les écrans sont en place
- [ ] Bouton « Se déconnecter » : retiré de l'accueil avec l'écran Synthèse (absent de la maquette) → lui trouver une place (écran Admin ?) et la faire valider
- [ ] Mockups des formulaires de saisie : lesquels en priorité ? (Livraison, Vente, Achat, Travaux)
- [ ] 🔒 Validation des mockups de formulaires
- [ ] Formulaires : envoi en server action, validation Zod, valeurs par défaut (date du jour, dernière catégorie), écran de confirmation, messages d'erreur 

## Phase 2 — Reprise des données Google Sheets

Objectif : remonter le plus loin possible dans l'historique.

- [ ] Inventaire en lecture seule des feuilles : `FARM+dates`, `factures+YY`, `surfaces`, `assolement_culturtable`
- [ ] Document de correspondance colonnes → tables/champs Airtable + règles pour les données orphelines (livraison sans campagne, vente sans culture, parcelle inconnue…)
- [ ] Script d'import idempotent (clé anti-doublon) + rapport d'anomalies
- [ ] Import sur la base de test, puis relecture
- [ ] 🔒 Validation de Guillaume, puis import en prod

## Phase 3 — Améliorations

- [ ] Export pour le comptable (prévu dans le périmètre, mais absent des notes du rendez-vous → à confirmer)
- [ ] Nettoyage du schéma : champs morts (`Synthèse copy`, `Field 20/22`, `Livraison_test`…), champs écrits en dur pour chaque culture
- [ ] Responsive téléphone
- [ ] Suivi de trésorerie
- [ ] Doc utilisateur + doc de reprise du projet