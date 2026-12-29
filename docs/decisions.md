<!-- Version : 04/12/2026 12:40 (projet compta_airtable_2), fusionnée dans le repo le 04/12/2026 avec les entrées propres au repo (aucune entrée effacée). -->
# Décisions & besoins de données

_Journal des décisions prises sur l'app + liste des variables / catégories nécessaires pour construire les tables. Schéma Airtable correspondant : `schema.md`. Règles du projet : `.claude/CLAUDE.md`._

## Phase en cours

**B. Typage** (jalon « base confirmée » atteint le 07/12/2026) ; l'import 25/26 continue en parallèle.

## Décisions

### 28/12/2026 — Campagne 26/27 dans la base de travail avant la prod
- **Décision** : la campagne 2026 / 2027 est importée dans la base de travail depuis la source (`lot_2627.json`, Factures 26-27 du 14/12/2026). Aucune donnée de test de « Farm TEST » n'est recopiée. Appliqué le 28/12/2026 : 173 créations, 16 mises à jour, 11 contrôles sur 11 OK.
- **Par** : Nardis
- **Pourquoi** : ces achats et ce stock reporté sont de vraies données, absentes de la base de travail.
- **Impact** : base de travail (Produits, Synthèse, Assolement, Stock produit, Achats, Usages). La culture « Orge fourragère » (22/12) et le budget du 17/12 créés par Guillaume dans « Farm TEST » sont des essais : non repris.

### 28/12/2026 — Retours de Guillaume : 5 corrections
- **Décision** :
  1. **Total prestations** : calcul inchangé (Bonus TSA dans la colonne Total seulement, décision du 07/12). La ligne « Autres travaux Bonus TSA » reste visible **même quand le bloc Prestations est replié**, si elle n'est pas nulle ; toujours visible dans le prévisionnel (case à saisir).
  2. **Grain non vendu (t)** : nouvelle ligne du bloc Informations, après « Tonnage livré » = tonnage livré − quantité vendue, par culture et au total. Compte réel seulement. En tonnes, pas en euros : le chiffre d'affaires et la marge ne changent pas.
  3. **Barre du haut** toujours visible au défilement, au-dessus de 900 px de large ; les en-têtes de tableau s'arrêtent dessous.
  4. **Livraison modifiée** : changer le poids brut ou les impuretés remplace le poids net enregistré par la valeur proposée (en gris) ; même règle pour le poids calibré et les orgettes. Une valeur retapée depuis l'ouverture du formulaire est gardée ; remettre l'ancienne valeur remet l'ancien poids net.
  5. **Historique** : page `/historique`, 3e bouton de la Synthèse. Un graphique par chiffre (chiffre d'affaires, intrants, marge brute, prestations, frais généraux, résultat), au total ou pour une culture, et le tableau des mêmes valeurs. Mêmes calculs que la Synthèse. Seules les campagnes qui ont un chiffre d'affaires sont montrées.
- **Par** : Nardis (demandes de Guillaume, 27/12) ; agent (à valider) pour la manière de faire de chaque point.
- **Pourquoi** : les 244 € de 25/26 sont le Bonus TSA (−242,65 €, compté dans le Total mais dans aucune culture) et les arrondis à l'euro ; replié, le bloc ne le montrait pas.
- **Impact** : `src/lib/calculs/` (`synthese.ts`, `livraisons.ts`, `historique.ts`), `src/lib/donnees/historique.ts`, `src/app/historique/`, `TableauSynthese.tsx`, `FormulaireLivraison.tsx`, `ChoixCompte.tsx`, `globals.css`. Aucun changement de structure Airtable.
- **Limite** : en 13/14 et 15/16, « Grain non vendu » montre des tonnages sans vente enregistrée (blé 43,4 t et maïs 56,3 t en 2014 ; blé 20,4 t et orge de printemps 21,7 t en 2016) : ventes sans quantité dans l'import, pas du stock réel.
- **Écarté** : répartir le Bonus TSA entre les cultures (contraire à la décision du 04/12) ; un seul graphique avec six courbes (illisible).

### 15/12/2026 — Bouton « Un problème, une remarque ? » sur toutes les pages
- **Décision** : un bouton en bas à droite du site permet d'envoyer un problème ou une remarque, avec la page concernée (ou « Tout le site (général) ») et un message. Il écrit dans le bug tracker (table Signalements).
- **Par** : Nardis. Agent (à valider) :
  - trois types : « Problème », « Chiffre faux », « Remarque » (libellés courts « Type », « Page », « Explication » : Nardis) ;
  - le bug tracker n'a pas de colonne « type » : le type est en tête du `Message` (`[BUG]`, `[CHIFFRE À VÉRIFIER]`, `[REMARQUE]`), sans changement de structure ; Source « signalé », Statut « Nouveau », page dans `Contexte` ;
  - la page ouverte est proposée d'office ; l'adresse, la base (Farm TEST ou base de travail), la taille d'écran et le navigateur sont ajoutés dans `Détails` ;
  - même message encore ouvert : noté dans le signalement existant, pas de doublon ;
  - bouton absent de la page de connexion.
- **Pourquoi** : le client teste l'app et doit pouvoir signaler sans outil technique.
- **Impact** : `src/app/_signalement/`, `src/lib/formulaires/signalement.ts`, `src/lib/bugs/signalements.ts`, `src/app/layout.tsx` ; tests `signalement.spec.ts`. Demande `BUG_TOKEN` et `BUG_BASE_ID` dans Vercel.

### 15/12/2026 — Budget prévisionnel : valeurs grises par hectare
- **Décision** : les valeurs grises du premier budget viennent **de la campagne précédente** :
  - montants (recettes hors grain, intrants, prestations, frais généraux) = montant ÷ surface de l'an dernier × surface de cette année, culture par culture ;
  - rendement et prix : ceux de l'an dernier ; Bonus TSA : montant de l'an dernier, sans surface ;
  - les achats de la campagne en cours ne sont jamais pris en compte ; une culture absente l'an dernier part de zéro.
  Les budgets suivants copient les valeurs tapées du précédent. Le calcul est écrit en petit sous le nom du budget.
- **Par** : Nardis
- **Pourquoi** : le montant total de l'an dernier était faux dès que la surface changeait (orge 21 → 6,05 ha), et le premier achat de l'année remplaçait la dépense de toute l'année (V-10).
- **Impact** : `src/lib/calculs/budget.ts` (`baseBudget`), `src/lib/donnees/budget.ts`, `src/app/previsionnel/`. Remplace la « valeur grise de départ » du 27/11 et la précision 3 de « Compte d'exploitation prévisionnel : développé ».
- **Écarté** : premier budget vide (une centaine de cases à taper, résultat trop beau tant qu'il n'est pas complet) ; le plus grand des deux montants.

### 15/12/2026 — Livraison sur plusieurs champs, assolement par lieu-dit
- **Décision** : une livraison reste rattachée à un seul champ ; plusieurs champs seulement si le besoin se confirme (K-18). Pas d'assolement par lieu-dit (K-19).
- **Par** : Nardis
- **Pourquoi** : pas de besoin confirmé.
- **Impact** : aucun ; la décision du 02/12 (un champ par livraison) est gardée.

### 15/12/2026 — Budget prévisionnel figé, avec « Actualiser »
- **Décision** :
  - **Budget figé (V-02)** : un budget est figé quand il est saisi. Le bouton « Actualiser les prix et les charges » le remet à jour.
  - **Fermer ou recharger la page (V-05)** avec une saisie non enregistrée : le navigateur avertit.
- **Par** : Nardis. Agent (à valider) :
  - le budget se fige à son **premier enregistrement** ; avant, il suit les comptes ;
  - sont gardés : surfaces, rendements, prix et charges proposés, arrondis à 2 décimales ;
  - « Actualiser » les remplace par ceux du jour, après confirmation, sans toucher aux valeurs tapées ; le bouton n'apparaît que si les comptes ont changé.
- **Pourquoi** : historique des prévisions ; un ancien budget changeait tout seul avec les achats.
- **Impact** : Budget valeurs, sans changement de structure : les lignes gardées ont une `Clé` finissant par `-figé` ; la surface a la clé `…-Surface-figé` et un `Poste` vide. Environ 100 lignes de plus par budget enregistré (forfait Airtable à vérifier). `src/lib/calculs/budget.ts`, `src/lib/donnees/budget.ts`, `src/app/previsionnel/` ; tests `budget.spec.ts`, `prevision.spec.ts`.

### 15/12/2026 — Compte d'exploitation prévisionnel : développé
- **Décision** : développé maintenant, avant la mise en ligne (remplace « plus tard » de « Demandes du client revues »), d'après les décisions des 27/11 et 28/11. Précisions :
  1. **Page** `/previsionnel`, ouverte depuis la Synthèse. Sans campagne choisie : la campagne « En cours ».
  2. **Nouveau budget = copie des valeurs tapées du dernier** (demande du client) : modifier ou supprimer un budget ne change pas les autres. Les valeurs copiées restent en gris tant qu'elles ne sont pas retouchées.
  3. **Valeur grise** : celle de la campagne, sinon celle de la campagne précédente, **sans la ramener à la surface** (règle du 27/11 telle quelle).
     → remplacée le 15/12/2026 (voir « Budget prévisionnel : valeurs grises par hectare »)
  4. **Prix gris** = ventes ÷ quantité **vendue**, pas ÷ quantité livrée : le blé 2026, vendu à moitié, donne 200 €/t au lieu de 97,51 €/t.
  5. **Bonus TSA** : saisi dans la colonne Total seulement.
  6. Seules les cases modifiées sont envoyées ; une case vidée redevient grise. Un 2e budget le même jour s'appelle « Budget du jj/mm/aaaa (2) ».
  7. **Clé** de `Budget valeurs` : `<ID du budget>-<ID Synthèse ou Total>-<Poste>` (le nom du budget peut changer).
- **Par** : Nardis (développer maintenant) ; précisions 1 à 7 : agent (à valider)
- **Pourquoi** : 7 à 10 prévisions par an, avec leur historique.
- **Impact** : Budgets, Budget valeurs (aucun changement de structure) ; `src/app/previsionnel/`, `src/lib/calculs/budget.ts`, `src/lib/formulaires/budget.ts`, `src/lib/donnees/budget.ts`, `TableauSynthese.tsx` ; tests `budget.test.ts`, `tests/recette/budget.spec.ts`, `tests/e2e/budget-ecriture.spec.ts`.
- **Limite** : seules les valeurs tapées sont enregistrées. Les valeurs grises d'un ancien budget suivent donc les comptes de la campagne au fil des saisies.
  → limite levée le 15/12/2026 (voir « Budget prévisionnel figé, avec « Actualiser » »)

### 15/12/2026 — Demandes du client revues : usage, prévision, pièces jointes
- **Décision** :
  - **Valeur des usages (K-02)** : la décision du 14/12 (« Achat / stock : correction d'un achat passé, nouvel import ») est gardée : un achat saisi en retard ou corrigé recalcule les sorties suivantes.
  - **Compte prévisionnel (K-10)** : développé plus tard, après les corrections.
  - **Facture (K-11)** : pas de pièce jointe dans l'app.
  - **Base de test (K-17)** : « Farm TEST » peut être remise à l'état de la sauvegarde du 15/12 à 9h43 avant la reprise du développement.
- **Par** : Nardis
- **Pourquoi** : facture : trop compliqué d'après le compte rendu du client.
- **Impact** : signalements cités ; aucun changement de structure Airtable.
  → « Compte prévisionnel » remplacé le 15/12/2026 (voir « Compte d'exploitation prévisionnel : développé »)

### 15/12/2026 — Correction des signalements de la recette : choix de l'agent
- **Décision** :
  1. **Réponse perdue, puis 2e clic (P-05, P-06)** : le formulaire renvoie ses essais précédents. Si un enregistrement identique a été créé depuis le premier essai, il est repris au lieu d'être créé une 2e fois. Deux ventes identiques saisies l'une après l'autre restent deux ventes.
  2. **Saisies simultanées (C-01, C-02, C-03, C-05)** : le N° (facture, sortie, aide PAC) est relu juste après l'écriture ; s'il est pris deux fois, il est changé jusqu'à être unique. La série peut donc avoir un trou.
  3. **Assolement (C-04, S-14)** : une ligne ajoutée ailleurs et pas affichée à l'écran est gardée. Une ligne qui a des livraisons ne change ni de champ ni de culture ; sa surface reste modifiable.
  4. **Répartition en euros (S-10)** : le plus fort reste s'applique aussi aux achats et aux aides PAC saisis dans l'app (S-01 ne le disait que pour les % des sorties). L'import garde « reste sur la dernière culture ».
  5. **Question de campagne (S-18)** : posée pour un nouvel achat ou usage, et en modification seulement si la date change. Les erreurs de saisie sont montrées d'abord. En modification, on peut garder la campagne ou changer la date, pas passer à une autre campagne.
  6. **Campagne par défaut (S-19)** : tant que personne n'a choisi de campagne, les liens des écrans n'en imposent pas au formulaire.
  7. **Connexion (X-01)** : essais comptés dans la mémoire du serveur ; même le bon mot de passe est refusé pendant le blocage ; durée réglable par `CONNEXION_BLOCAGE_MINUTES`. **Limite** : sur Vercel, chaque instance a son compteur et il disparaît quand elle s'arrête. Stockage commun à choisir par Nardis.
  8. **Session expirée (P-11)** : un enregistrement reçoit une erreur 401 au lieu d'une redirection, pour garder la saisie à l'écran.
- **Par** : agent (à valider)
- **Pourquoi** : Airtable n'a ni transaction ni numéro unique, et l'heure de création des enregistrements suffit à reconnaître un essai interrompu sans ajouter de champ.
- **Impact** : `src/lib/formulaires/` (`essais.ts`, `empreinte-achat.ts`), `src/lib/donnees/numero-unique.ts`, `src/lib/calculs/prorata.ts`, `src/lib/auth/essais-connexion.ts`, `src/proxy.ts`, `src/components/` (`envoi.ts`, `QuestionCampagne.tsx`, `Neuf.tsx`), `.env.example` ; tests `tests/recette/corrections.spec.ts`. Aucun changement de structure Airtable.
- **Écarté** : un champ « identifiant de saisie » dans Airtable (changement de structure).

### 15/12/2026 — Campagne préremplie : la campagne logique de chaque saisie
- **Décision** : sans campagne choisie, chaque formulaire propose la campagne logique pour la date du jour, modifiable. Précise « Campagne par défaut dans les formulaires » :
  - **achats, usages** : la campagne qui contient la date (01/07 → 30/06) ;
  - **livraisons** : la récolte de l'année de la date (octobre 2026 → récolte 2026 = 2025 / 2026) ;
  - **ventes, aides PAC** : la dernière récolte, soit l'année de la date à partir de mai, l'année d'avant de janvier à avril.
- **Par** : Nardis (la campagne logique est préremplie) ; agent, validée par Nardis le 15/12, pour la règle des livraisons et des ventes.
- **Pourquoi** : vérifié sur Farm TEST : règle juste pour 317 livraisons sur 317 et 248 ventes datées sur 281 (la date seule : 94 et 158). Les autres ventes portent surtout sur une récolte plus ancienne ou vendue d'avance : choix à la main.
- **Impact** : formulaires de saisie, `src/lib/donnees/campagnes.ts`, signalement S-19. La question de confirmation (S-18) reste limitée aux achats et aux usages.

### 15/12/2026 — Contrôles de saisie tranchés après la recette
- **Décision** :
  - **Nombres (S-06, S-07)** : la virgule est le seul séparateur décimal. Tout point est refusé (« 1.234 », « 12.5 », « 1.234,56 ») avec un message qui montre la bonne écriture. Espaces, « € » et vrai signe moins acceptés.
  - **Dates (S-03)** : une date est acceptée si elle tombe dans une campagne existante de la base (aujourd'hui du 01/07/2003 au 30/06/2027), sinon refusée.
  - **Date hors de la campagne affichée (S-18)** : signaler et demander de confirmer la campagne, avec la possibilité d'en changer sans perdre la saisie.
  - **Connexion (X-01)** : 3 essais au maximum, puis blocage de 15 minutes.
  - **Livraison (S-05)** : poids net plus grand que le poids brut refusé.
  - **Vente (S-08)** : taxes + cotisations plus grandes que le montant d'une vente positive refusées, avec un message qui le dit. Ventes négatives (ajustements) inchangées.
  - **Répartition (S-11)** : achats et aides PAC refusent une part de signe contraire au total, comme les usages. Avoirs toujours possibles.
  - **N° de bon (S-20)** : majuscules et minuscules = même bon ; le N° est enregistré en majuscules.
  - **Sortie de stock (S-01)** : % entiers répartis au plus fort reste, jamais négatifs (remplace « reste sur la dernière culture » pour ces %).
  - **Ancienne sortie sans N° (S-21)** : elle reçoit un N° à sa première modification.
  - **Achat modifié entre-temps (C-06)** : le second enregistrement est refusé, avec un message.
- **Par** : Nardis. Agent, validée par Nardis le 15/12 : S-18 et la campagne par date ne s'appliquent qu'aux achats et aux usages ; blocage de 15 minutes. Agent (à valider) : blocage par adresse internet ; les N° de bon déjà en base ne sont pas réécrits.
- **Pourquoi** : 223 livraisons sur 317 et 123 ventes sont datées après la fin de leur campagne, ce qui est normal (campagne = récolte) : la date n'y désigne pas la campagne. Les bons `RECONST-…` servent de clé d'import.
- **Impact** : `src/lib/formulaires/`, `src/lib/calculs/`, `src/lib/auth/`, signalements cités. Aucun enregistrement existant de Farm TEST n'enfreint S-05, S-08 ou S-11.

### 15/12/2026 — Campagne par défaut dans les formulaires
- **Décision** : un formulaire (achat, usage ; livraison et vente : voir « Contrôles de saisie tranchés ») ouvert sans campagne choisie prend la campagne qui **contient la date préremplie** (date du jour). L'utilisateur peut la changer. Le 15/12/2026 : 2026 / 2027.
- **Par** : Nardis
- **Pourquoi** : un nouvel achat partait dans 2025 / 2026, déjà terminée.
- **Impact** : formulaires de saisie, `src/lib/donnees/campagnes.ts` (signalement S-19). Les écrans de consultation gardent la règle du 07/12/2026 (la plus récente avec un chiffre d'affaires).

### 15/12/2026 — Recette sur un faux Airtable en mémoire
- **Décision** : les pannes, les saisies fautives et la base abîmée se testent dans `tests/recette/` sur un faux Airtable local, rempli avec une sauvegarde de « Farm TEST » ; `tests/e2e/` reste la recette sur la vraie base de test. Un test de recette en échec = un signalement du bug tracker, retrouvé par sa référence (ex. `C-04`).
- **Par** : agent (à valider)
- **Pourquoi** : provoquer des erreurs 429 / 500, des réponses perdues et des saisies simultanées sans risque pour les données et sans la limite de 5 requêtes/s.
- **Impact** : `tests/recette/`, `playwright.recette.config.ts`. Limite : les formules et rollups ne sont pas recalculés ; ce qui en dépend se vérifie dans `tests/e2e/`.

### 15/12/2026 — Assistant « Nouvelle campagne »
- **Décision** : l'écran `/nouvelle-campagne` (lien « + Nouvelle campagne » au bas du menu des campagnes) prépare la campagne suivante en trois étapes : champs, cultures, report de stock. Rien n'est écrit avant « Oui, créer ». Règles retenues :
  1. **Campagne visée** : celle qui suit la dernière campagne commencée. Si elle existe déjà sans être complète (2026 / 2027 dans la base de travail), elle est **complétée** : ses champs et ses cultures restent, et son assolement est rattaché aux cultures.
  2. **Report** : campagne précédente terminée → `Stock au 30/06` de la base ; campagne en cours → stock disponible calculé (prix moyen). La quantité est modifiable, 0 = pas reporté. Une ligne « Report stock » par produit, au 1er juillet, clé `AANN-R01`, `AANN-R02`…
  3. **Clôture** : si la campagne précédente est en cours, son `Stock au 30/06` est écrit (= quantités reportées) et elle passe « Terminée », donc plus de sortie de stock. Déjà terminée : elle n'est pas modifiée.
  4. **Coupure au milieu** : la campagne reste « À venir » et n'est pas proposée dans le menu tant que tout n'est pas écrit ; relancer l'assistant termine le travail sans doublon.
- **Par** : Nardis (« prépare la transition nouvelle campagne ») ; règles 1 à 4 : agent (à valider)
- **Pourquoi** : Airtable n'a pas de transaction ; l'ouverture de N doit être égale au stock au 30/06 de N-1, produit par produit.
- **Impact** : Campagnes, Champs, Synthèse, Assolement (lien Synthèse), Stock produit, Achats ; `src/app/nouvelle-campagne/`, `src/lib/formulaires/campagne.ts`, `src/lib/donnees/formulaire-campagne.ts`, `src/lib/calculs/stock.ts`, menu des campagnes. Aucun changement de structure Airtable.
- **Limites** : un coût reporté sans produit (ex. sacs EVPP) n'est pas repris ; un achat mis en stock ajouté à N-1 après la clôture ne met pas à jour le report ; la clôture ne s'annule pas dans l'app.

### 15/12/2026 — Mode test / mode normal de l'app
- **Décision** : la variable `AIRTABLE_MODE` choisit la base de l'app, en lecture **et** en écriture : `normal` (ou absente) = base de travail (`AIRTABLE_BASE_ID`) ; `test` = « Farm TEST » (`AIRTABLE_BASE_ID_TEST`). En mode test, un bandeau orange « MODE TEST » est affiché en haut de toutes les pages. Mode inconnu, base de test absente ou égale à la base de travail : erreur, jamais de repli sur la base de travail. Le mode se change dans `.env.local` (relancer l'app) ou dans Vercel (redéployer). Les scripts d'import et `gen:fields` ne suivent pas ce mode : ils utilisent toujours `AIRTABLE_BASE_ID`.
- **Par** : Nardis (deux modes, passage en test maintenant) ; agent (à valider) pour la variable, le bandeau et l'arrêt en cas de doute
- **Pourquoi** : faire tester le client sans toucher à la base de travail, et voir d'un coup d'œil où l'on écrit.
- **Impact** : `src/lib/airtable/base.ts` (+ 3 tests), `client.ts`, `src/app/layout.tsx`, `globals.css`, `playwright.config.ts` (serveur de test en mode test), `.env.example` ; `.env.local` du poste passé en `test`. Variables `AIRTABLE_MODE` et `AIRTABLE_BASE_ID_TEST` à ajouter dans Vercel.
- **Écarté** : un bouton dans l'app pour changer de mode (le client pourrait passer en normal sans s'en rendre compte).

### 15/12/2026 — Import partiel 26/27 dans la base de test, avant les tests du client
- **Décision** : le lot partiel `lot_2627.json` (Factures 26-27 du 14/12/2026) est importé **dans « Farm TEST » seulement**, tel que livré. Les incohérences du fichier ne sont pas corrigées à l'import : le client les corrigera lui-même dans l'app pendant ses tests. Appliqué le 15/12/2026 : 173 créations, 16 mises à jour, 11 contrôles sur 11 OK. Rapport : `docs/import/2026-2027.md`.
- **Par** : Nardis
- **Pourquoi** : le client doit pouvoir tester sur l'année courante, sans risque pour la base de travail ; le stock du lot est provisoire (31/12/2026).
- **Impact** : campagne 2026 / 2027 de « Farm TEST » (Produits, Synthèse, Assolement, Stock produit, Achats, Usages) ; `scripts/import/config_2627.py` (chemins relatifs à `IMPORT_DIR`), `prep_commun.py` (option `BL_CSV = None`). Base de travail non modifiée.

### 15/12/2026 — Sauvegarde de « Farm TEST » avant les tests du client
- **Décision** : copie complète (schéma et 9 866 enregistrements) dans `logs/sauvegardes/farm_test_20261215-094303.json` (non versionnée), prise juste après l'import 26/27. Elle sert de point de comparaison : les corrections faites par le client pendant ses tests sont repérées par différence, et seules celles que Nardis valide sont reportées dans la base de travail.
- **Par** : Nardis (copie demandée) ; agent (à valider) pour le format et l'emplacement
- **Pourquoi** : séparer les saisies de test des vraies corrections.
- **Impact** : « Farm TEST », `logs/sauvegardes/`. Ne pas lancer les tests Playwright pendant les tests du client (même base).

### 15/12/2026 — Livraisons reconstituées : aussi dans la base de test
- **Décision** : les 4 livraisons reconstituées du 14/12 (lot `reconst_1412`) sont ajoutées à « Farm TEST ». Appliqué le 15/12/2026 : 4 créations, 6 contrôles sur 6 OK (24/25 : CA 102 587,70 et résultat 6 758,48 inchangés).
- **Par** : Nardis
- **Pourquoi** : base de test identique à la base de travail avant les tests du client.
- **Impact** : Livraisons et tonnages (Synthèse, Campagnes) de « Farm TEST ». Complète « Livraisons reconstituées pour les cultures vendues sans bon » (14/12), qui laissait la base de test non modifiée.

### 14/12/2026 — Livraisons reconstituées pour les cultures vendues sans bon
- **Décision** : une culture vendue sans aucun bon de livraison reçoit **une livraison reconstituée** égale à la **quantité vendue**, pour avoir un tonnage et un rendement. Cas : maïs 2025 (45,763 t), orge d'hiver 2022 (112,88 t), soja 2026 (11,023 t), maïs 2026 (35,68 t, ajouté à l'application : même règle). Forme : N° BL `RECONST-<Année>-<Culture>`, date = 30/06 de l'année de récolte, poids net = quantité vendue, aucun champ rattaché, Observations « [ECARTS] livraison reconstituée : aucun bon, quantité = ventes ». Saisie par un petit lot correctif préparé comme les autres (pas de correction à la main dans le repo), puis `ecarts.md` mis à jour. **Appliqué le 14/12/2026** dans la base de travail (lot `reconst_1412`, 4 livraisons ; contrôles OK, 24/25 inchangé en CA et résultat).
- **Par** : Nardis (principe et forme, « vas-y » du 14/12) ; agent (à valider) pour l'ajout du maïs 2026
- **Pourquoi** : historique de rendements sans trous (souhait du client, question n° 16).
- **Impact** : Livraisons ; Synthèse (tonnage, rendement, prix unitaire) des campagnes 21/22, 24/25, 25/26. Base de test non modifiée (copie d'avant). **Attention 24/25** : le tonnage livré et le rendement du maïs changent ; le CA et le résultat (non-régression FARM) ne bougent pas.
- **Écarté** : volume du FARM à la place des ventes (les ventes sont dans la base et contrôlées) ; maïs 2019 : aucune quantité connue (seulement 479,94 €), **pas de livraison** tant qu'on n'a pas de volume.

### 14/12/2026 — Lieu-dit et Commune restent des listes (v1)
- **Décision** : `Parcellaire.Lieu-dit` et `Parcellaire.Commune` restent des listes Airtable (sélection unique). Le formulaire Parcelle ne propose que les options existantes ; un nouveau lieu-dit ou une nouvelle commune s'ajoute comme option directement dans Airtable. Pas de « + Nouveau lieu-dit » dans l'app pour la v1.
- **Par** : Nardis
- **Pourquoi** : finir une v1 ; cas rare.
- **Impact** : formulaire Parcelle ; remplace le « nouveau lieu-dit » de l'entrée du 27/11 « Nouvelle campagne, formulaires Admin » et clôt la proposition de l'entrée « Formulaires Admin » du 14/12.

### 14/12/2026 — Formulaires Admin (Parcelle, Champ, Assolement, Cultures)
- **Décision** :
  - **Parcelle** (`/admin/parcelles/nouvelle`, `/admin/parcelles/<id>/modifier`) : Lieu-dit et Commune choisis parmi les **options existantes** de ces deux listes Airtable (pas de « + Nouveau lieu-dit » : l'app ne crée jamais d'option). Surface cadastre, propriétaire, fin de bail facultatifs. Section unique (accents et espaces ignorés). Modifier n'écrit que les champs changés. Supprimer : seulement une parcelle rattachée à aucun champ (« Oui, supprimer / Non, garder »).
  - **Champ** (`/admin/champs/nouveau?campagne=…`, `/admin/champs/<id>/modifier`) : créé sur la campagne affichée ; parcelles facultatives (recherche, ✕ pour retirer) ; surface PAC vide = surface proposée en gris (somme des parts des parcelles). **Renommer un champ réécrit la `Clé` de ses lignes d'assolement** (`<Champ>-<Année>-<Culture>`). Supprimer : seulement un champ absent de l'assolement.
  - **Assolement** : tableau modifiable sur place (champ, culture, surface, « Retirer » avec confirmation, « + Ajouter une ligne »), enregistré d'un coup par « Enregistrer l'assolement » (« Annuler les modifications » remet la base). Refusé : ligne sans champ de la campagne, sans culture, surface vide ou à 0, champ ayant deux fois la même culture, **retrait d'une ligne qui a des livraisons**. Un écart de total (assolement ≠ champs) **n'empêche pas** d'enregistrer : le bouton du contrôle reste rouge. Chaque ligne écrite reçoit Clé, Campagne, Champ, Culture, Surface et le lien **Synthèse** ; si la culture n'a pas encore de ligne Synthèse sur la campagne, elle est créée (Clé `<Culture>-<Année>`, Campagne, Culture). Rejouable après une coupure : une ligne ajoutée reprend la ligne déjà créée de même champ et culture (pas de doublon) ; seules les lignes qui changent sont écrites.
  - **Cultures** : « Affichée / Masquée » enregistré au clic ; « Modifier » ouvre les cases des champs de la livraison (Enregistrer / Annuler), absent pour une culture qui ne se livre pas (Jachère) ; « Ajouter la culture » : nom obligatoire et nouveau (accents ignorés), couleur de la palette, mesures cochées ; créée Affichée, Se livre, `Ordre` = après la dernière. Une ligne d'assolement garde sa culture même masquée.
  - **À proposer à Nardis (changement de structure, non fait)** : passer `Parcellaire.Lieu-dit` et `Parcellaire.Commune` en **texte** pour pouvoir saisir un nouveau lieu-dit ou une nouvelle commune depuis l'app. En attendant, un nouveau lieu-dit s'ajoute comme option dans Airtable.
  → proposition refusée le 14/12/2026 (voir « Lieu-dit et Commune restent des listes (v1) »)
- **Par** : agent (à valider)
- **Pourquoi** : maquettes Admin ; décision de Nardis du jour (campagne affichée seule, champs facultatifs, campagnes terminées modifiables) ; pas de `typecast` (l'app ne change pas la structure de la base, CLAUDE.md §0.3).
- **Impact** : `src/lib/formulaires/admin.ts`, `src/lib/donnees/formulaire-admin.ts`, `src/app/admin/actions.ts`, `src/app/admin/_formulaires/`, `src/app/admin/parcelles/`, `src/app/admin/champs/`, `EcranAdminClient.tsx` ; tables Parcellaire, Champs, Assolement, Synthèse, Cultures ; tests `admin-ecriture.spec.ts`.
- **Écarté** : un formulaire séparé par ligne d'assolement (la maquette édite le tableau sur place) ; bloquer l'enregistrement quand le total ne tombe pas juste (la saisie se fait souvent en plusieurs fois).

### 14/12/2026 — Admin : campagne d'un champ, champs facultatifs, campagnes terminées
- **Décision** :
  - **Nouveau / Modifier champ** : le champ est créé ou modifié **pour la campagne affichée seulement** (pas de cases « Campagnes » ; la maquette en avait). « Nouvelle campagne » recopie les champs l'année suivante.
  - **Parcelle facultative sur un champ** (la surface PAC est alors à taper) et **surface cadastre facultative** sur une parcelle (informative).
  - **Campagnes terminées** : Parcellaire, champs, assolement et cultures restent modifiables dans Admin, pour corriger l'historique ; les montants déjà répartis au prorata ne sont pas recalculés.
- **Par** : Nardis
- **Pourquoi** : règle « un champ = une ligne par campagne » (02/12) ; « Autre (soja 2026) » n'a pas de parcelle et 5 parcelles n'ont pas de surface cadastre.
- **Impact** : formulaires Parcelle et Champ, onglet Assolement.
- **Tranche** : les deux points « À trancher » de « Écran Admin : règles d'affichage, de contrôle et de suppression » (10/12).

### 14/12/2026 — Formulaire Usage (sortie de stock : Nouvel / Modifier / Supprimer) et revalorisation des sorties
- **Décision** :
  - **Pages** : `/usages/nouvel?campagne=…`, `/usages/<N° sortie>/modifier` ; Supprimer depuis le menu ⋯ de l'écran Usages (« Supprimer cet usage ? Le produit retourne en stock. »). « Modifier l'achat » du menu ⋯ ouvre maintenant l'achat. Écran de fin avec récapitulatif, comme la maquette.
  - **Campagne terminée** (Statut « Terminée ») : « + Nouvel usage » inactif, sortie ni créée, ni modifiée, ni supprimée (le stock au 30/06 de ces campagnes est celui de la base). Aujourd'hui toutes les campagnes de la base sont terminées et 2026 / 2027 n'a pas encore de cultures : le formulaire servira après « Nouvelle campagne ».
  - **Contrôles** (maquette) : date ; produit en stock ; quantité vide, 0, négative ou au-delà du **disponible à la date** (une sortie datée dans le passé ne peut pas faire manquer une sortie suivante) ; répartition juste. Produit dont le prix est inconnu (stock « à vérifier ») : refusé, « Le prix de ce produit est à vérifier. ». Date proposée : date du jour.
  - **Écrit dans Usages** : un usage par culture cochée dont la quantité ≠ 0 : Synthèse, Sorte « Intrants », Famille = famille du produit, Stock produit, N° sortie `S-<année de récolte>-NNNN`, Date, Quantité, Montant (valeur de la sortie au PMP glissant, au centime, reste sur la dernière culture), Mode « Saisi » / « Prorata surfaces ». Pas de lien Achat. En modification, seuls les usages qui changent sont écrits ; culture retirée = usage supprimé. Écriture **rejouable** : un essai interrompu renvoie le N° et un nouveau clic termine la même sortie sans doublon.
  - **Revalorisation** (règle du 14/12 « Achat / stock : correction d'un achat passé », codée ici) : après chaque enregistrement ou suppression d'une **sortie** ou d'un **achat**, le stock de chaque produit touché est rejoué et les sorties dont la valeur change sont réécrites (chaque culture garde sa quantité). Le récapitulatif affiche « Autres sorties recalculées » (usage) ou « Sorties de stock recalculées » (achat). Rien n'est réécrit pour une campagne terminée ni pour un stock « à vérifier » (mouvement sans date, quantité inconnue, sortie au-delà du stock).
  - **Limite connue** : corriger ou supprimer un achat peut laisser des sorties au-delà du stock (rien ne l'empêche) ; le stock passe alors « à vérifier » et ses sorties ne sont plus revalorisées jusqu'à correction.
  - **Tests** : `tests/e2e/usages-ecriture.spec.ts` rouvre 2025 / 2026 dans la **base de test** pendant le test (Statut « En cours », remis à « Terminée » à la fin) ; produit, stock, achats et sorties de test commencent par « TEST-AUTO » et sont supprimés avant et après.
- **Par** : agent (à valider)
- **Pourquoi** : maquettes `NouvelUsage` / `ModifierUsage` ; décisions des 27/11 (Usages), 10/12 (Prix moyen pondéré glissant, Écran Usages) et 14/12 (mail de Guillaume) ; CLAUDE.md §7 (sortie de stock, écritures en plusieurs requêtes).
- **Impact** : `src/lib/formulaires/usage.ts` (+ 15 tests), `src/lib/donnees/formulaire-usage.ts`, `src/lib/donnees/revalorisation.ts`, `src/lib/donnees/formulaire-achat.ts` (revalorisation après un achat), `src/app/usages/actions.ts`, `nouvel/`, `[numero]/modifier/`, `_formulaire/`, `_usages/` (menu ⋯ actif), `page.tsx` ; tests `usages-ecriture.spec.ts` (9), `usages.spec.ts`, `securite.spec.ts`. Contrôlé sur la base de test : après les tests, CA 24/25 102 587,70 et résultat 6 758,48 inchangés.

### 14/12/2026 — Achat / stock : correction d'un achat passé, nouvel import
- **Décision** :
  - **Achat ou sortie passés modifiés ou supprimés** : on applique la règle de Guillaume (« valoriser le stock à chaque achat », mail du 14/12) jusqu'au bout : le stock du produit est rejoué dans l'ordre et les sorties suivantes prennent leur nouvelle valeur (leurs usages sont réécrits). C'est la « règle proposée » du 10/12 (« Prix moyen pondéré glissant », détails du rejeu). Elle sera codée avec le formulaire Usage, puisqu'aucune sortie n'est encore saisie dans l'app. L'historique importé (usages sans date ni quantité) n'est pas rejoué.
  - **Nouvel import d'un lot déjà appliqué** : pas prévu. La limite (2) de « Formulaire Achat » est acceptée telle quelle.
- **Par** : Nardis (renvoie au mail de Guillaume ; « on ne va pas réimporter ») ; application du mail aux corrections : agent (à valider)
- **Pourquoi** : le mail décrit la valorisation à chaque achat, sans parler des corrections ; le rejeu est la seule façon de garder sa règle vraie après une correction.
- **Impact** : formulaire Usage (à venir), `src/lib/calculs/stock.ts`, enregistrement d'un achat « Mis en stock » modifié ou supprimé.

### 14/12/2026 — Formulaire Achat (Nouvel / Modifier / Supprimer)
- **Décision** :
  - **Pages** : `/achats/nouvel?campagne=…&famille=…` (la famille d'intrants de l'écran Achats est proposée sur la 1re ligne), `/achats/<Clé facture>/modifier` ; Modifier / Supprimer dans le menu ⋯ de l'écran Achats. Un **report de stock** n'est ni modifiable ni supprimable ici.
  - **Clé** `AANN-A001` donnée par le serveur à l'enregistrement (décision du 10/12) ; toutes les lignes de la facture ont la même clé, la même date, le même fournisseur, n° et total imprimé.
  - **Nouveau produit** : créé dans `Produits` à l'enregistrement (nom, famille de la ligne, unité de la famille) ; un nom qui existe déjà dans la famille (sans accents ni majuscules) reprend ce produit. Les produits ne sont jamais supprimés par l'app.
  - **Stock produit** : toute ligne d'intrant avec un produit (mise en stock **ou** usage immédiat, comme l'import) est liée au Stock produit produit × campagne, créé s'il manque (clé « Produit-Année ») ; un Stock produit qui n'a plus ni ligne d'achat ni usage après une modification ou une suppression est supprimé.
  - **Libellé** d'une ligne de catalogue = nom du produit ; le libellé d'import est gardé tant que le produit ne change pas. Les **lignes d'intrant enregistrées sans produit** (49 lignes d'historique : ristournes, épandages…) gardent leur libellé ; une nouvelle ligne doit avoir un produit. « Hors culture » n'est proposé que pour garder la famille d'une ligne importée. Une facture importée sans Fournisseur le garde vide tant que l'en-tête n'est pas changé.
  - **Contrôles** : ceux du 27/11 ; **quantité 0 = vide**, quantité négative acceptée (retour avec un avoir).
  - **Usages** : un par culture cochée dont la part ≠ 0 (Sorte selon le type, Famille de la ligne, Date de l'achat, Mode « Saisi » / « Prorata surfaces ») ; une ligne passée en « Mis en stock » (ou Bonus TSA) perd ses usages. Un usage importé **sans date reste sans date** tant que la date de l'achat ne change pas, et un changement de mode seul n'est pas écrit : enregistrer un achat importé sans rien toucher n'écrit rien (testé).
  - **Écriture en plusieurs requêtes, rejouable** : produits → Stock produit → lignes → usages → lignes retirées (usages d'abord) → Stock produit vides. Si une requête échoue, la clé est renvoyée et un nouveau clic termine la même facture sans doublon (les lignes d'un essai interrompu, inconnues du formulaire, sont supprimées et recréées une fois).
  - **Suppression** : toute la facture (usages, lignes, Stock produit devenus vides), confirmation « Oui, supprimer / Non, garder ».
  - **Limites connues** : (1) modifier ou supprimer un achat « Mis en stock » ne revalorise pas les sorties de stock déjà faites (règle « à trancher » du 10/12, Prix moyen pondéré glissant) ; (2) ajouter une ligne à une facture importée (`AANN-NNN`) est possible, mais un nouvel import du même lot s'arrêterait alors sur la clé en double (arrêt sans écriture) : ne concerne que 25/26.
  → limite (1) levée le 14/12/2026 (voir « Formulaire Usage (sortie de stock : Nouvel / Modifier / Supprimer) et revalorisation des sorties ») ; limite (2) acceptée par Nardis le 14/12 (pas de nouvel import prévu).
- **Par** : agent (à valider)
- **Pourquoi** : maquettes `NouvelAchat` / `ModifierAchat` ; décisions des 27/11 (Achats, erreurs), 02/12 (montant produit + taxes), 10/12 (saisie d'une culture à la main, clé `AANN-A001`) ; conventions d'import (CLAUDE.md §4) ; CLAUDE.md §7 (écritures en plusieurs requêtes, rien d'orphelin).
- **Impact** : `src/lib/formulaires/achat.ts` (+ 15 tests), `src/lib/donnees/formulaire-achat.ts`, `src/app/achats/actions.ts`, `nouvel/`, `[cle]/modifier/`, `_formulaire/`, `_achats/` (menu ⋯ actif), `page.tsx` (« + Nouvel achat »), `tests/e2e/achats-ecriture.spec.ts` (7 tests, base de test ; achats, produits et Stock produit de test commencent par « TEST-AUTO »), `achats.spec.ts`, `securite.spec.ts`. Contrôlé sur la base de test : après les tests, CA 24/25 102 587,70 et résultat 6 758,48 inchangés.

### 14/12/2026 — Formulaires Vente et Aide PAC
- **Décision** :
  - **Pages** : `/ventes/nouvelle?campagne=…&culture=…`, `/ventes/<id>/modifier`, `/ventes/aide-pac/nouvelle?campagne=…`, `/ventes/aide-pac/<N° aide PAC>/modifier`. Écran de fin avec récapitulatif, comme la maquette.
  - **Vente** : cultures proposées = lignes Synthèse de la campagne avec une surface PAC > 0 (+ la ligne actuelle d'une vente modifiée) ; Jachère grisée pour la vente de grain (venir de l'onglet Jachère ouvre sur « Paille / foin »). Contrôles : obligatoires du 27/11 ; **montant brut négatif accepté** (≠ 0 : ajustements, ristournes) ; quantité négative, nombre illisible, date impossible refusés ; taxes et cotisations libres. **Passer d'une vente de grain à un autre type efface la quantité.** Une vente de grain **enregistrée sans quantité** (ajustement d'import, ristourne) peut être modifiée en restant sans quantité. En modification, seuls les champs qui changent sont écrits ; une part d'aide PAC ouverte par `/ventes/<id>/modifier` renvoie vers son aide.
  - **Aide PAC** : une part (vente « Aides PAC ») par culture ; **une part à 0 n'est pas enregistrée** (et est supprimée en modification) ; deux parts pour la même culture : la première est gardée, l'autre supprimée. **N° donné à l'enregistrement** : `PAC-<année de récolte>-<plus grand n de toute la table + 1>`. Écriture en plusieurs requêtes **rejouable** : si une requête échoue, le message dit de cliquer de nouveau sur « Enregistrer », ce qui termine la même aide (même n°) sans doublon. Suppression dans l'écran de l'aide, confirmation dans la page comme la maquette ; elle enlève toutes les parts de ce n°. Les parts liées à une ligne hors de la campagne ne sont pas touchées en modification.
  - **Tests** : ventes et aides de test datées du **02/01/2001** (le formulaire n'a pas de Note où écrire [TEST-AUTO]), supprimées avant et après (`tests/e2e/ventes-ecriture.spec.ts`).
- **Par** : agent (à valider)
- **Pourquoi** : maquettes `NouvelleVente`, `ModifierVente`, `NouvelleAidePAC`, `ModifierAidePAC` ; règles des 27/11, 02/12 et 10/12 ; l'historique importé contient des ventes de grain négatives et sans quantité ; CLAUDE.md §7 (écritures en plusieurs requêtes jamais laissées à moitié).
- **Impact** : `src/lib/formulaires/vente.ts` (+ tests), `src/lib/donnees/formulaire-vente.ts`, `src/app/ventes/actions.ts`, `nouvelle/`, `[id]/modifier/`, `aide-pac/`, `_formulaire/`, `_ventes/` (menus actifs), `src/lib/airtable/client.ts` (écriture par lots de 10), `tests/e2e/ventes-ecriture.spec.ts`, `ventes.spec.ts` (boutons désormais actifs). Contrôlé sur la base de test : aide PAC 24/25 relue = 14 531,84 € au prorata ; après les tests, CA 24/25 102 587,70 et résultat 6 758,48 inchangés.

### 14/12/2026 — Bug tracker : erreurs de l'app et agents testeur / correcteur
- **Décision** : la base Airtable « farm_bug_tracker » (table **Signalements** : Message, Contexte, Détails, Source auto / signalé, Environnement prod / test, Statut Nouveau / En cours / Résolu, Issue GitHub) sert de bug tracker.
  - **L'app y envoie ses erreurs serveur** : chaque `logError` crée un signalement Source « auto » (Environnement « prod » sur la production Vercel, « test » ailleurs). Jamais depuis le navigateur ni pendant les tests unitaires ; rien sans `BUG_TOKEN` / `BUG_BASE_ID` ; la même erreur n'est renvoyée qu'après 10 minutes, et un signalement encore ouvert identique (même message, même contexte) n'est jamais recréé. Envoi en tâche de fond (`after` de Next) : il ne bloque ni ne fait échouer l'écran.
  - **Deux agents Claude Code** (`.claude/agents/`) : **testeur** (lance tous les tests sur la base de test, essaie les écrans comme un utilisateur maladroit, enregistre chaque problème, ne touche pas au code) et **correcteur** (prend les « Nouveau », reproduit, corrige au plus juste avec un test, passe à « Résolu » avec une note ; renvoie à Nardis en « [À TRANCHER] » tout ce qui demande une règle métier ; ne commite pas, n'écrit pas dans `decisions.md`).
  - Outil commun : `npm run bugs -- lister | creer | statut` (`scripts/bugs/signalements.mts`, `src/lib/bugs/signalements.ts`).
  - Pas de bouton « Signaler un problème » dans l'app pour l'instant.
    → remplacée le 15/12/2026 (voir « Bouton « Un problème, une remarque ? » sur toutes les pages »)
- **Par** : Nardis (bug tracker, deux agents, pas de bouton) ; agent (à valider) pour l'anti-doublon, le délai de 10 minutes, prod / test et le fonctionnement des agents
- **Pourquoi** : suivre les bugs sans GitHub côté client ; recette continue (CLAUDE.md §7).
- **Impact** : `src/lib/logger.ts`, `src/lib/bugs/`, `scripts/bugs/`, `package.json` (`bugs`), `.claude/agents/`, `.env.example` ; variables `BUG_TOKEN` et `BUG_BASE_ID` à ajouter dans Vercel. CLAUDE.md §1 (« Roadmap et bugs : GitHub Issues ») : le champ « Issue GitHub » du signalement fait le lien quand un bug devient une issue.

### 14/12/2026 — Formulaire Livraison (Nouvelle / Modifier / Supprimer)
- **Décision** :
  - **Pages** : `/livraisons/nouvelle?campagne=…&culture=…` (culture de l'onglet d'où l'on vient, date du jour en France) et `/livraisons/<id>/modifier`. Après l'enregistrement : écran « Livraison enregistrée / modifiée » avec récapitulatif, comme la maquette.
  - **Cultures proposées** : celles qui ont une ligne Synthèse dans la campagne et « Se livre » cochée (+ la culture actuelle d'une livraison modifiée). Changer de culture vide le champ. Liste « Champ » = lignes d'assolement de la culture (règle du 10/12).
  - **Contrôles** (en plus des obligatoires du 27/11) : n° de bon **unique toutes campagnes** (« Ce n° de bon est déjà enregistré (livraison du …) ») ; nombre illisible, négatif, ou pourcentage > 100 refusés ; date impossible refusée ; champ d'une autre culture refusé. Bandeau : texte de la maquette quand toutes les erreurs sont des cases vides ou à 0, sinon « N cases sont à corriger ».
  - **Écriture** : seuls les champs affichés pour la culture sont écrits ; en modification, **seuls les champs qui changent** sont envoyés (une mesure remplie à la main mais non prévue pour la culture n'est jamais effacée). Poids net, poids calibré et orgettes laissés vides = valeur proposée. Une seule requête par enregistrement : jamais de base à moitié écrite.
  - **Double clic** : bouton désactivé pendant l'envoi ; la règle du n° unique empêche aussi un doublon. Une **création** n'est pas relancée automatiquement après une coupure ou une erreur 5xx (elle a pu être écrite) : message « L'enregistrement n'a pas marché, rien n'a été changé… » ; seul le 429 est relancé.
  - **Suppression** : depuis le menu « ⋯ », confirmation « Oui, supprimer / Non, garder » (focus sur « Non, garder ») ; aucune suppression bloquée (rien ne dépend d'une livraison).
- **Par** : agent (à valider)
- **Pourquoi** : maquettes `NouvelleLivraison` / `ModifierLivraison` ; le n° BL est la clé d'import (unique) ; « Modifier → seuls les champs modifiés changent » (recette §7).
- **Impact** : `src/lib/formulaires/livraison.ts` (+ tests), `src/lib/donnees/formulaire-livraison.ts`, `src/app/livraisons/actions.ts`, `nouvelle/`, `[id]/modifier/`, `_formulaire/`, `src/components/ConfirmerSuppression.tsx`, `MenuActions.tsx` (entrées actives avec `href` / `onClick`), `src/lib/airtable/client.ts` (`creerBrut`, `modifierBrut`, `supprimerBrut`), `tests/e2e/livraisons-ecriture.spec.ts`.

### 14/12/2026 — Tests sur la base de test
- **Décision** : la base de test « Farm TEST » (copie de la base de travail, **mêmes IDs** de tables et de champs) est en place ; variable `AIRTABLE_BASE_ID_TEST` (renommée depuis `AIRTABLE_TEST_ID` dans `.env.local`). **Tous les tests Playwright tournent désormais sur la base de test** : Playwright démarre son propre serveur de dev sur le port **3100** (`NEXT_DIST_DIR=.next-test`, `AIRTABLE_BASE_ID` = base de test), à côté du `npm run dev` habituel (3000, base de travail) ; la config refuse de tourner si la base de test manque ou vaut la base de travail. Les tests d'écriture relisent la base de test directement (`tests/e2e/airtable-test.ts`, même garde-fou), nomment leurs enregistrements `TEST-AUTO-…` (+ `[TEST-AUTO]` en observations) et les suppriment avant et après.
- **Par** : agent (à valider)
- **Pourquoi** : CLAUDE.md §7 (recette uniquement sur la base de test) ; Next refuse deux `next dev` dans le même dossier de build.
- **Impact** : `playwright.config.ts`, `next.config.ts` (`distDir`), `.gitignore`, `eslint.config.mjs` (`.next-test/`), `tsconfig.json` (réécrit par Next : chemins `.next-test/types`), `.env.example`.
- **Remplace** : « tests e2e en lecture seule sur la base de travail tant qu'il n'y a pas de base de test » (10/12, « Organisation du dev »).

### 14/12/2026 — Recherche en menu déroulant (Achats, Usages)
- **Décision** : le champ « Rechercher » d'Achats et d'Usages marche comme Google ou YouTube. Pendant la frappe, un menu déroulant sous le champ propose jusqu'à 3 libellés de la famille ou de l'onglet choisi (mêmes règles que les propositions du 14/12 : début du libellé ou d'un mot, les 3 plus fréquents, de A à Z). **La liste n'est plus filtrée pendant la frappe** : elle l'est quand on choisit une proposition (clic, ou flèches + Entrée), qu'on appuie sur Entrée ou sur la loupe ; la recherche validée garde la règle « contient le texte » (libellé, n° de facture, lignes pour Achats ; libellé, famille, N° sortie pour Usages). Vider le champ ré-affiche tout de suite toute la liste. Échap ferme le menu sans vider le champ.
- **Par** : Nardis ; détails (Entrée, loupe, Échap, champ vidé) : agent (à valider)
- **Pourquoi** : les boutons sous le champ n'étaient pas intuitifs ; filtrer à chaque lettre (« p » = tout ce qui contient un p) gênait.
- **Impact** : `src/components/ChampRecherche.tsx`, `src/lib/calculs/recherche.ts` (`proposerTextes`, `normaliser`), `suggestionsFactures` (achats.ts), `suggestionsRecherche` (usages.ts), écrans Achats et Usages, `globals.css`, tests e2e Achats et Usages.
- **Remplace** : « Écran Usages : 3 libellés proposés sous la recherche » (14/12) et la recherche « pendant la frappe » de « Écran Achats : règles d'affichage » (10/12).

### 14/12/2026 — Écran Usages : 3 libellés proposés sous la recherche
- **Décision** : pendant la frappe dans « Rechercher », jusqu'à 3 boutons proposent un libellé de l'onglet choisi qui commence par le texte tapé (début du libellé ou d'un mot, sans accents ni majuscules). Ce sont les 3 plus fréquents (à égalité : ordre alphabétique), affichés de A à Z. Un clic remplit la recherche. Rien si le champ est vide ou s'il contient déjà exactement un libellé ; un libellé « à vérifier » n'est jamais proposé.
- **Par** : Nardis (demande) ; détails : agent (à valider)
- **Pourquoi** : retrouver plus vite les usages courants en tapant peu.
- **Impact** : `src/lib/calculs/usages.ts` (`suggestionsRecherche`, testé), `src/app/usages/_usages/EcranUsagesClient.tsx`, `globals.css`.
- **Écarté** : `<datalist>` du navigateur (nombre et ordre des propositions non maîtrisés, petites cibles).
→ remplacée le 14/12/2026 (voir « Recherche en menu déroulant (Achats, Usages) »)

### 14/12/2026 — Écran Achats : onglets Factures / Stock
- **Décision** : pour une famille d'intrants, deux onglets « Factures » (« N factures ») et « Stock » (« N produits » ou « Rien en stock… ») au-dessus de la partie droite, au lieu des deux tableaux l'un sous l'autre. Factures par défaut. L'onglet est recopié dans l'URL (`vue=stock`) et reste choisi quand on passe d'une famille d'intrants à une autre. Pour Tous les achats, Travaux, Frais généraux et Hors culture, il n'y a pas d'onglets, seulement les factures.
- **Par** : Nardis (demande) ; détails : agent (à valider)
- **Pourquoi** : un écran = une chose à regarder ; le stock était caché sous de longues listes de factures.
- **Impact** : `src/app/achats/` (`page.tsx`, `_achats/EcranAchatsClient.tsx`, `_achats/vue.ts`), `globals.css`, `tests/e2e/achats.spec.ts`. Écart voulu à la maquette `Achats.dc.html` (tableaux empilés).

### 14/12/2026 — Historique arrêté à 13/14 ; petits écarts au FARM non comblés
- **Décision** :
  - **L'import de l'historique s'arrête à la campagne 2013 / 2014** (pas d'import 2008 → 2013, fichiers xls). Le stock d'ouverture 13/14 reste celui des reports de Factures 13-14, pris tel quel (1 638,10 €).
  - **Les petits écarts entre les factures et les FARM (quelques dizaines d'euros) ne sont pas comblés** : pas de lignes fictives [ECARTS] ; ils restent documentés dans `ecarts.md`. Les lignes « AJUSTEMENT IMPORT » des ventes de grain et les montants déjà repris des FARM (grêle, fermages, MSA, Bonus TSA…) restent en place.
- **Par** : client (Guillaume, mail en réponse à celui de Nardis du 07/12/2026), reporté par Nardis le 14/12
- **Pourquoi** : 13/14 suffit pour l'historique ; écarts trop faibles pour justifier des écritures sans pièce.
- **Impact** : fin de la phase d'import historique (seule 25/26 continue) ; `questions-client.md` n° 5 passée dans « Tranchées » ; `ecarts.md` (question en tête close). Écart le plus gros encore non comblé : 21/22, −208,87 € (semences, report Slider, colza).
- **Écarté** : importer jusqu'à 2008 ; lignes [ECARTS] pour retomber au centime sur chaque FARM.

### 10/12/2026 — Écran Admin : règles d'affichage, de contrôle et de suppression
- **Décision** :
  - **Suppressions bloquées** (raison affichée) : parcelle liée à un champ de **n'importe quelle campagne** (« Rattachée au champ X » ou « … d'une autre campagne ») ; champ présent dans l'assolement **ou** ayant des livraisons ; ligne d'assolement ayant des livraisons ; culture utilisée dans l'assolement ou la Synthèse (pas de bouton Supprimer sur les cultures, comme la maquette).
  - **Doublons refusés** : nom de champ déjà pris dans une campagne cochée ; section de parcelle existante. Surface négative ou illisible refusée.
  - **Contrôle des surfaces** de l'assolement : tolérance 0,005 ha ; erreurs par ligne (champ, culture, surface, doublon). 24/25 : 63,98 ha, écart 0 ; 25/26 : 75,33 ha, écart 0.
  - **Tris** : lieux-dits et champs par ordre alphabétique (lieu-dit par défaut = le premier) ; assolement par ordre des cultures puis surface décroissante.
  - **Formats** : surfaces de parcelle à 3 décimales (4 si la donnée en a 4, ex. ZH 10 = 3,0466) ; surface proposée d'un champ arrondie à 4 décimales ; cadastre absent « — ». Colonne « Campagnes » d'un champ = campagnes où un champ du même nom existe, en plages.
  - **Nouvelle culture** : première couleur libre de la palette, ordre après la dernière culture (avant la Jachère, 99), « Affichée » et « Se livre » cochés ; 9 mesures de livraison (décision du 02/12 ; la maquette en avait 6) ; pas de « Modifier » des mesures pour une culture qui ne se livre pas.
  - **Partage d'une parcelle** entre champs : calculé sur la campagne affichée.
  - **Écran** : onglet et lieu-dit recopiés dans l'URL (`onglet`, `lieu`) ; changer de campagne ramène sur Parcellaire (comme les autres écrans). Colonne Campagnes d'un champ : une pastille par plage. Assolement affiché en lecture (mêmes colonnes que la maquette) ; raison d'un « Retirer » impossible en infobulle. Tant qu'il n'y a pas de base de test, tout ce qui écrit est visible mais inactif.
- **Par** : agent (à valider)
- **Pourquoi** : maquettes `Admin`, `NouvelleParcelle`, `NouveauChamp` ; règle « un champ = une ligne par campagne » (02/12) ; ne rien laisser d'orphelin (CLAUDE.md §7).
- **Impact** : `src/lib/calculs/admin.ts`, écran `/admin`, formulaires Parcelle / Champ / Culture.
- **À trancher** : formulaires Nouveau / Modifier champ : la maquette permet de cocher plusieurs campagnes, la décision du 27/11 dit « créé pour la campagne affichée ». Parcelles obligatoires sur un champ (maquette) alors que « Autre (soja 2026) » n'en a pas ; surface cadastre obligatoire alors que 5 parcelles n'en ont pas.
  → « À trancher » tranché le 14/12/2026 (voir « Admin : campagne d'un champ, champs facultatifs, campagnes terminées »)

### 10/12/2026 — Écran Usages : règles d'affichage et de calcul
- **Décision** :
  - Une ligne = un achat (« Saisi avec l'achat ») ou un N° sortie (« Sortie de stock »), coupée par sorte (intrants / travaux / frais généraux) ; € par culture + Total ; ligne « Total par culture » = somme des lignes affichées. Onglet par défaut : Intrants (maquette). Totaux contrôlés égaux à la Synthèse sur 13 campagnes (24/25 : 50 628,48 ; 24 120,90 ; 19 561,39).
  - **Ligne « Saisi avec l'achat » : pas de Supprimer**, seulement « Modifier l'achat » (règle du 27/11 « un usage saisi avec un achat se modifie depuis l'achat » ; la maquette proposait Supprimer, qui aurait laissé un reste à répartir sur l'achat). Usages d'un Report stock et lignes « à vérifier » : pas de menu.
  - Date d'une ligne saisie avec l'achat = date de l'achat (les usages importés n'ont pas de date).
  - Usage d'une ligne Report stock : origine « Report de stock <campagne d'où vient le stock> » (en 24/25 : « Report de stock 23/24 ») au lieu de « Saisi avec l'achat » (Nardis, 10/12).
  - Onglets de sorte = boutons filtrés dans le navigateur (comme la maquette) ; onglet, recherche et tri recopiés dans l'URL (`sorte`, `q`, `tri`), remis à zéro au changement de campagne. Ligne « Total par culture » : 0,00 pour une culture vide.
  - Base modifiée à la main : usage sans Achat ni Stock produit → ligne « à vérifier » sans action ; sorte inconnue → onglet « À vérifier » (seulement s'il y en a) ; usage lié à une autre campagne compté nulle part (listé à part).
  - Formulaire sortie de stock : % proposés **entiers** au prorata des cultures cochées (reste sur la dernière), montants au centime ; part négative refusée ; sortie datée dans le passé : disponible = maximum qui ne fait dépasser aucune sortie suivante ; N° de sortie `S-<année de récolte>-NNNN`.
- **Par** : agent (à valider)
- **Pourquoi** : maquette `Usages.dc.html`, `NouvelUsage.dc.html` ; décisions du 27/11 et du 10/12.
- **Impact** : `src/lib/calculs/usages.ts`, écran `/usages`, formulaires Nouvel / Modifier usage.

### 10/12/2026 — 24/25 : centimes non répartis corrigés
- **Décision** : les 0,01 € non répartis de Clause gasoil (`2425-167`) et Quad antilimace (`2425-096`) sont mis sur la dernière culture : usage n° 455 (Maïs) 53,77 → 53,78 € ; usage n° 130 (Colza) 81,78 → 81,79 €. Écrit dans la base de travail le 10/12 (journal `logs/correction_centimes_2425_2026-12-10.json`), relu : Reste à répartir = 0 sur les deux achats. **Résultat 24/25 = 6 758,48** (= FARM ; 6 758,50 avant) : valeur de non-régression mise à jour dans CLAUDE.md §6-§7 et les tests. Les mentions « 6 758,50 » des entrées précédentes datent d'avant cette correction.
- **Par** : Nardis
- **Pourquoi** : `Reste à répartir` = 0 attendu sur tous les achats ; l'écran Achats les affichait « à vérifier ».
- **Impact** : Usages `recMX8UXOa7xucrMY`, `recExHIZYDSHPUAWF` ; `docs/schema.md` (24/25) ; `src/lib/calculs/*.test.ts`, `tests/e2e/synthese.spec.ts`, `achats.spec.ts`.

### 10/12/2026 — Prix moyen pondéré glissant
- **Décision** : le stock est valorisé au **coût moyen pondéré recalculé après chaque entrée**. Chaque sortie est valorisée au prix moyen du moment. Exemple de Nardis : 100 kg achetés 200 € → 2 €/kg ; sortie de 50 kg = 100 € ; achat de 100 kg à 300 € → 150 kg valant 400 € → 2,67 €/kg ; sortie de 50 kg = 133,33 €. L'app rejoue les mouvements dans l'ordre (report d'ouverture, achats « Mis en stock » au montant produit + taxes, sorties) ; disponible et valeur = état après le dernier mouvement. Report proposé à la nouvelle campagne = quantité et valeur restantes au 30/06 (pour les campagnes importées : `Stock au 30/06` de la base, pris tel quel).
- **Par** : Nardis (réponse à la question client n° 2)
- **Pourquoi** : valeur juste de chaque utilisation au moment où elle a lieu.
- **Impact** : `src/lib/calculs/stock.ts`, formulaires Nouvel achat / Nouvel usage, Nouvelle campagne. La formule Airtable `Stock produit.Prix moyen pondéré` (moyenne sur la campagne) n'est plus la référence de l'app (gardée pour l'historique ; proposition de changement de structure à faire si besoin). Historique importé non recalculé. **À trancher** : que deviennent les sorties suivantes quand on modifie ou supprime un achat ou un usage passé.
- **Détails du rejeu** (agent, à valider) : le même jour, entrées avant sorties ; mouvement sans date à la fin, disponible « à vérifier » ; avoir ou coût sans quantité = change la valeur restante, pas la quantité (sans stock à ce moment : « coût sans stock », absorbé par l'entrée suivante) ; une sortie qui vide le stock emporte toute la valeur restante ; sortie au-delà du disponible signalée ; quantité reportée modifiée → valeur = quantité × (valeur restante ÷ quantité restante). **Règle proposée** pour un achat ou une sortie passés modifiés ou supprimés : rejouer le stock du produit, montrer « X sorties changent de valeur », puis réécrire leurs usages (chaque culture garde sa quantité, valeur au centime, reste sur la dernière) ; refusé si la campagne est close. L'historique importé (usages sans date ni quantité) ne peut pas être rejoué.
- **Remplace** : « Prix moyen pondéré = (stock reporté + achats) ÷ (quantités) » (04/12, réponses n° 1) et « un prix moyen unique par campagne » (27/11, Achats), pour l'app.
  → « À trancher » tranché le 14/12/2026 (voir « Achat / stock : correction d'un achat passé, nouvel import »)

### 10/12/2026 — Formulaire Achat : saisie d'une culture à la main
- **Décision** : décision du 27/11 confirmée : dès qu'une culture est saisie à la main, les autres cultures cochées passent à 0 ; « Reste à répartir » affiché. (L'aide PAC garde le prorata du reste, décision du 10/12.)
- **Par** : Nardis
- **Pourquoi** : l'agent calculs avait proposé le prorata du reste ; refusé.
- **Impact** : `src/lib/calculs/achats.ts` (`repartirAchat`), formulaires Nouvel / Modifier achat.

### 10/12/2026 — Clé des factures saisies dans l'app : `AANN-A001`
- **Décision** : une facture créée dans l'app reçoit la `Clé facture` `AANN-A` + numéro sur 3 chiffres (ex. `2627-A001`), suivant le plus grand numéro « A » de la campagne. Les clés `AANN-NNN` restent réservées à l'import.
- **Par** : Nardis (proposition de l'agent)
- **Pourquoi** : l'import continue ; un lot ne doit jamais écraser une facture saisie dans l'app.
- **Impact** : `src/lib/calculs/achats.ts` (`prochaineCleFacture`), formulaire Nouvel achat ; CLAUDE.md §4 (tableau des clés). `KEYS` de `import_lot.py` inchangé (même champ).

### 10/12/2026 — Écran Achats : règles d'affichage
- **Décision** :
  - Une facture = les lignes de même `Clé facture` (toutes les factures de l'historique ont une seule ligne) ; une ligne sans clé est sa propre facture.
  - Groupes : familles d'intrants (+ « Hors culture » seulement s'il y en a), Travaux, Frais généraux (par type), « À vérifier » si type ou famille incohérents. Filtre par défaut : Engrais.
  - **Report stock** : hors des montants « achetés » (gauche et « Tous les achats », décision du 04/12 ; la maquette les comptait) ; gardé dans la liste avec une pastille grise, sans menu ⋯ (ni modifiable ni supprimable ici).
  - « Reste à répartir » ≠ 0 affiché « à vérifier » en rouge pour travaux, frais généraux et intrants en usage immédiat ; jamais pour Mis en stock, Report stock, Bonus TSA, Hors culture. Pas de répartition par culture pour Bonus TSA et Hors culture.
  - Stock : campagne « Terminée » → `Stock au 30/06` de la base (« En stock au 30 juin ») ; sinon disponible (« Disponible »). « Acheté (€) » = ouverture + achats de la campagne.
  - Recherche sans accents ni majuscules (libellé, n° de facture, lignes), pendant la frappe ; filtre, recherche et tri recopiés dans l'URL (`famille`, `q`, `tri`) sans relire Airtable ; changer de campagne les remet à zéro. Compteur « N factures ».
  - Date vide « sans date » ; libellé du bouton ⋯ complété par la date et le total (beaucoup de factures ont le même nom).
- **Par** : agent (à valider)
- **Pourquoi** : maquette `Achats.dc.html` ; décisions du 04/12 (report) et du 10/12 (écrans validés).
- **Impact** : `src/lib/calculs/achats.ts`, `stock.ts`, `src/app/achats/`, `src/lib/donnees/achats.ts`, `tests/e2e/achats.spec.ts`.
→ en partie remplacée le 14/12/2026 (recherche « pendant la frappe » : voir « Recherche en menu déroulant (Achats, Usages) »)

### 10/12/2026 — Écran Ventes : règles d'affichage et de calcul
- **Décision** :
  - **Onglets** : une ligne Synthèse de la campagne a un onglet si elle a une surface PAC > 0, un tonnage livré ou au moins une vente (Jachère comprise). Ordre `Cultures.Ordre` puis nom. Vente sans lien Synthèse ou liée à une autre campagne : mise à part, « à vérifier ».
  - **Tri** : par type dans l'ordre du bloc Chiffre d'affaires (grain, paille / foin, aides PAC, grêle ; type inconnu en dernier), puis date croissante (sans date à la fin), puis N°.
  - **Cumul vente** et **part de la récolte vendue** : seulement sur les lignes de grain avec quantité (« — » pour ajustements import et ristournes). Récolte de référence = `Synthèse.Tonnage livré` ; vide ou 0 → part « — ». Au-delà de 100 % : la vraie valeur est affichée, seule la barre est plafonnée (la maquette plafonnait le texte et cachait l'anomalie).
  - **Prix moyen du résumé** = net de toutes les lignes de grain ÷ quantité vendue (règle du 27/11) ; il peut différer de `Synthèse.Prix unitaire` (÷ tonnage livré) : blé 24/25 160,10 contre 160,08 €/t.
  - **Montant net** : formule Airtable, sinon brut − taxes − cotisations. Brut vide ou 0 → « à vérifier ». Date vide → « sans date » (pas « à vérifier », règle « Pas de fausse date »). Aide PAC sans N° → « à vérifier ».
  - **Aide PAC (formulaire)** : calcul en centimes, prorata des surfaces sur les cultures non saisies, reste des arrondis sur la dernière culture non saisie dans l'ordre ; reste ≤ 0 → parts proposées à 0 ; surfaces toutes vides → tout sur la dernière culture. En modification : si les parts en base = le prorata, aucune saisie ; sinon toutes les parts sont reprises comme saisies (0 pour une culture sans part). N° d'une nouvelle aide : `PAC-<année de récolte>-<plus grand n + 1>`.
- **Par** : agent, validée par Nardis le 10/12
- **Pourquoi** : maquettes `Ventes`, `NouvelleVente`, `NouvelleAidePAC` ; ne rien cacher d'une anomalie ; contrôlé sur 24/25 (total par onglet = `Synthèse.Total CA`, 102 587,70 ; aide PAC 14 531,84 répartie exactement comme le FARM).
- **Impact** : `src/lib/calculs/ventes.ts`, écran `/ventes`, formulaires Vente et Aide PAC. Question client n° 28 (aide PAC 25/26 sans part soja).

### 10/12/2026 — Écran Ventes : navigation et composants communs
- **Décision** :
  - Ventes d'une campagne = celles liées à ses lignes Synthèse ; une vente sans lien Synthèse n'apparaît nulle part (comme une livraison orpheline). Les rendre visibles demanderait une règle de rattachement (pas par la date : la campagne est celle de la récolte).
  - Même navigation que Livraisons (onglets en liens `?campagne=…&culture=…`, même slug). Titre « Ventes — campagne 2024 / 2025 » comme la maquette.
  - Menu ⋯ d'une vente : Modifier / Supprimer ; d'une aide PAC : « Modifier l'aide PAC » seul. Libellé accessible du bouton complété par le type et le net (plusieurs ventes à la même date). Boutons « + Aides PAC », « + Nouvelle vente », Modifier, Supprimer inactifs jusqu'aux formulaires.
  - Date vide affichée « sans date » (la maquette met « — »).
  - Ligne d'ajustement d'import ou de ristourne : la colonne Type le précise, ex. « Vente de grain (ajustement import) » (décidé par Nardis le 10/12 : ces lignes, souvent négatives, se confondaient avec des ventes).
  - Composants communs aux écrans par culture : `src/components/OngletsCulture.tsx`, `MenuActions.tsx`, `onglets.ts`.
- **Par** : agent, validée par Nardis le 10/12
- **Pourquoi** : modèle Livraisons validé ; boutons distinguables pour un lecteur d'écran.
- **Impact** : `src/app/ventes/`, `src/lib/donnees/ventes.ts`, `src/components/`, `tests/e2e/ventes.spec.ts`.

### 10/12/2026 — Organisation du dev : un agent par rôle, page par page
- **Décision** : chaque écran est fait dans l'ordre calculs (`src/lib/calculs/<écran>.ts`, pur et testé) → front (reproduction fidèle de la maquette, vérifiée par captures d'écran) + tests (Vitest et Playwright), puis relu par l'agent principal (tests, typage, lint, captures) avant de passer à l'écran suivant. Seul l'agent principal écrit dans `decisions.md`.
- **Par** : Nardis (organisation) ; agent, validée par Nardis le 10/12, pour l'outillage : `@playwright/test` en devDependency, `scripts/capture.mjs` (capture d'une page connectée : `node --env-file=.env.local scripts/capture.mjs "<chemin>" <sortie.png>`), tests e2e en **lecture seule** sur la base de travail tant qu'il n'y a pas de base de test (aucun clic sur Nouvelle / Modifier / Supprimer). Playwright : `tests/e2e/`, `npm run test:e2e`, Chromium seul, `workers: 1` (limite Airtable de 5 requêtes/s), session dans `playwright/.auth/` et résultats dans `test-results/` (hors git) ; une erreur JS dans le navigateur fait échouer le test ; le test de sécurité cherche les secrets de `.env.local` dans le HTML et le JS envoyés au navigateur.
- **Pourquoi** : `support.js` (moteur des maquettes) n'est pas fourni, les maquettes ne s'ouvrent pas : la fidélité se vérifie par captures de l'app comparées au gabarit.
- **Impact** : `package.json`, `scripts/capture.mjs`, `tests/e2e/`.
→ point « tests e2e en lecture seule sur la base de travail » remplacé le 14/12/2026 (voir « Tests sur la base de test »).

### 10/12/2026 — Écran Livraisons : règles d'affichage
- **Décision** :
  - **Onglets** : une culture a un onglet si « Se livre » est cochée et qu'elle est dans l'assolement de la campagne (onglet vide possible), ou dès qu'elle a des livraisons. Ordre `Cultures.Ordre` puis nom. Pas d'onglet Jachère.
  - **Tableau** : tri date croissante puis n° de bon ; livraison sans date à la fin.
  - **Rendement par champ** : toutes les lignes d'Assolement de la culture, même sans livraison (« — »), triées par surface décroissante puis nom (même tri pour la liste « Champ » du formulaire) ; surface = `Assolement.Surface` de la ligne ; total = Σ surfaces de la culture et toutes ses livraisons, « Sans champ » compris (= `Synthèse.Rendement`).
  - **« Sans champ »** : livraisons sans lien Assolement, plus celles liées à un champ d'une autre culture ou à un enregistrement inconnu (comptées « à vérifier »).
  - **Livraison sans culture** (lien Synthèse vide ou culture inconnue) : mise à part, « à vérifier », comptée dans aucun onglet.
  - Poids net, poids brut ou surface vide ou à 0 : « à vérifier » (et les totaux qui en dépendent).
  - **Unités** : calcul en kg, affichage en t ; rendement en t/ha non arrondi dans le calcul. Décimales : onglets 1 ; tableau de rendement 2 ; kg et calibrage 0 ; autres % et poids spécifique 1 ; Ergot 2, Grêle 0 (hors maquette). Préremplissages (net, calibré, orgettes) arrondis au kg, impuretés vides = 0.
  - **« Voir le détail »** : champs de base + mesures cochées pour la culture ; une mesure non cochée mais remplie dans Airtable est montrée quand même. Variété, Ergot, Grêle inclus (décision du 02/12).
- **Par** : agent, validée par Nardis le 10/12
- **Pourquoi** : maquette `Livraisons.dc.html` ; ne rien cacher d'une base modifiée à la main ; total cohérent avec la Synthèse (24/25 : Blé 153,351 t / 7,106 t/ha, Orge 85,755 t, Colza 55,889 t vérifiés).
- **Impact** : `src/lib/calculs/livraisons.ts`, écran `/livraisons`, futur formulaire Livraison.

### 10/12/2026 — Écran Livraisons : navigation et cas limites
- **Décision** :
  - Onglet choisi dans l'URL : `?campagne=…&culture=<nom sans accents, minuscules, tirets>` (ex. `orge-d-hiver`) ; ID de la culture si son nom est « à vérifier ». Sans paramètre : premier onglet. Changer de campagne ramène au premier onglet.
  - Livraisons d'une campagne = celles liées à ses lignes Synthèse + celles liées à son Assolement.
  - Livraisons sans culture : onglet rouge « à vérifier » (`culture=a-verifier`), sans tableau de rendement, affiché seulement s'il y en a.
  - Titre « Livraisons <Année de récolte> ».
  - Tant que le formulaire n'existe pas : « + Nouvelle livraison », Modifier, Supprimer visibles mais inactifs (opacité 0,45), comme les onglets pas prêts.
  - Écarts voulus à la maquette : fenêtre détail en colonnes `max-content 1fr` (une observation longue recouvrait le libellé) ; fond de l'onglet actif = `color-mix` 15 % de `Cultures.Couleur` (la maquette avait une couleur pâle écrite en dur par culture).
- **Par** : agent, validée par Nardis le 10/12
- **Pourquoi** : pas d'état côté navigateur (lien partageable, bouton retour) ; ne rien cacher d'une base modifiée à la main.
- **Impact** : `src/app/livraisons/`, `src/lib/donnees/livraisons.ts`, `src/app/globals.css`, `src/components/BarreHaut.tsx`.

### 07/12/2026 — Chiffres des maquettes : indicatifs
- **Décision** : les chiffres écrits dans les maquettes ne font pas référence ; l'app affiche **les valeurs d'Airtable**. Un écart entre une maquette et Airtable n'est pas un bug de l'app.
- **Par** : Nardis
- **Pourquoi** : les maquettes ont été faites avant les imports (ex. signe du Bonus TSA dans `Main.dc.html`).
- **Impact** : tous les écrans ; les tests de calcul prennent leurs valeurs attendues dans Airtable / le FARM, pas dans les maquettes.

### 07/12/2026 — Écran Synthèse : signe du Bonus TSA, colonnes, campagne par défaut
- **Décision** :
  - **Bonus TSA** : la valeur affichée est `Campagnes.Bonus TSA non réparti`, telle quelle (positive = charge). Elle est portée dans la colonne Total sur la ligne « Autres travaux Bonus TSA », **ajoutée** au Total prestations et **retirée** du Résultat. La maquette `Main.dc.html` avait le signe inverse (TSA = −1 518,45, résultat 9 795) : **on suit la base et le FARM** (résultat 24/25 = 6 758,50).
  - **Colonnes** : une culture apparaît si elle a une surface ou au moins un montant (une culture sans surface mais avec des charges reste visible, pour que le Total reste juste). Ordre = champ `Cultures.Ordre`.
  - **Campagne par défaut** : la plus récente qui a un chiffre d'affaires, sinon celle « En cours ». Menu Campagne : celles qui ont des lignes Synthèse, plus celle « En cours ». La campagne choisie passe dans l'URL (`?campagne=2024-2025`).
  - **Données imparfaites** : une cellule dont la valeur Airtable ne colle pas au schéma affiche « à vérifier » en rouge ; le total de sa ligne aussi.
  - Le bouton « Compte d'exploitation prévisionnel » viendra avec les budgets (étape 3 des écrans). Les onglets pas encore construits sont grisés dans la barre du haut.
- **Par** : agent (à valider) ; point Bonus TSA validé par Nardis le 07/12 (voir « Chiffres des maquettes : indicatifs »)
- **Pourquoi** : CLAUDE.md (non-régression : résultat 24/25 = 6 758,50) ; ne rien perdre du total ; la campagne « En cours » (26/27) est vide.
- **Impact** : `src/lib/calculs/synthese.ts`, `src/lib/donnees/campagnes.ts`, `src/app/page.tsx`.
→ complétée le 15/12/2026 (voir « Campagne par défaut dans les formulaires »)

### 07/12/2026 — Lecture Airtable : outillage
- **Décision** : `src/lib/airtable/fields.ts` est généré par `npm run gen:fields` (clés camelCase sans accents ; champs « À SUPPRIMER – » ignorés). Lecture par ID (`returnFieldsByFieldId`), schémas Zod de lecture tolérants dans `src/lib/airtable/schemas/` (toutes les tables). Un test vérifie que chaque champ de `fields.ts` a son schéma. `npm run verifier:lecture` lit toute la base (lecture seule) et liste les données « à vérifier ». Tests : Vitest ; scripts : tsx ; `@types/node` passé en 22 (version de Node utilisée).
- **Par** : agent (à valider)
- **Pourquoi** : CLAUDE.md §5 ; détecter une base modifiée à la main.
- **Impact** : `src/lib/airtable/`, `scripts/airtable/`, `package.json`.

### 07/12/2026 — Import 25/26 (campagne en cours)
- **Lot** `lot_2526.json` (préparé avec `prep_commun.py` + `config_2526.py`, livraison `import_2526.zip`, version 18h), appliqué tel quel sur la base de travail le 07/12/2026 : 11 contrôles sur 11 OK. Rapport : `docs/import/2025-2026.md`. `prep_commun.py` reçoit 4 options rétrocompatibles : `CHAMPS_EXISTANTS`, `CHAMPS_UPD`, `SANS_AJUSTEMENT`, `VENTES_GRAIN_EXTRA`, fusionnées dans la version du repo (`IMPORT_DIR` gardé) ; `config_2526.py` ajouté (chemins `/home/claude/…` de la livraison remplacés par des chemins relatifs à `IMPORT_DIR`).
- **Sources** : Factures 25-26 (modifié le 02/12/2026), BL 2026, Prix Moyens Réalisés (récolte 2026, état du 24/11/2026), Surfaces 2026, FARM 25-26 (daté du 12/11/2026). Import = photo au 07/12/2026.
- **Ventes = contrats seuls, sans ligne d'ajustement à l'encaissé.** L'encaissé du FARM n'est pas définitif : 52,558 t de blé restent à vendre, des compléments coop peuvent arriver. La suite se saisira dans l'app.
- **Maïs 2026** : ni contrat ni bon de livraison. Vente reprise du FARM 25-26 (« MAÏS ENS. » 35,68 t × 150 €/t = 5 352 €), sans date.
- **Bonus TSA** : provision de −242,65 € reprise du FARM 25-26 (absente du fichier Factures), hors culture.
- **Champs et assolement 2026 déjà en base** (créés le 02/12/2026 d'après Surfaces 2026, 75,33 ha avec 11,35 ha de soja) : gardés tels quels ; `Clé import` « Nom-2026 » ajoutée aux 17 champs ; la répartition au prorata utilise ces surfaces (le FARM 25-26 utilise blé 15,76 ha et soja 10,60 ha).
- **Soja dans les prorata** : « à répartir » = toutes cultures hors jachère, soja compris (règle de l'app). Le FARM exclut le soja des travaux à répartir, mais lui ajoute une part des intrants à répartir sans la retirer des autres cultures.
- **Dates** : 4 achats datés du 30/11/2026 (Sluxx HP, Gondor, Blé Astérion, Minecto Gold), placés entre octobre et janvier, corrigés au 30/11/2025. Gardés tels quels : achats d'avant le 01/07/2025 (fientes janvier et février 2025, compost mai 2025, épandage et TSP juillet 2025) ; travaux et frais facturés après le 30/06/2026 (travaux de printemps, moisson, baux, MSA… jusqu'au 28/11/2026).
- **Catalogue** : 23 produits nouveaux. Familles choisies : Laidir = insecticide (comme le FARM) ; Metcoaxess = fongicide (note du fichier « Fongi », le FARM le met en insecticides) ; Propyzflo 400 SC = désherbant ; Valea Max (biostimulant) = oligos ; Adiakar = désherbant, à vérifier (tout en stock). Sulfonitrate « 26/0/0/31 » = Sulfonitrate 26/31. Packs comptés comme en 24/25.
- **Contrôle** : intrants 56 191,30 = FARM ; prestations 22 616,00 (+ Bonus TSA −242,65) = FARM ; frais généraux 19 721,52 = FARM ; report 24/25 → 25/26 vérifié produit par produit (33 produits, 5 695,28 €). CA 90 346,89 (contrats) contre 89 646,86 encaissés au FARM ; résultat −7 939,28 contre −8 639,31 au FARM (écart = +700,03 € de contrats non encore encaissés). Stock au 30/06/26 : 8 072,79 € rattachés à un produit + 15 € de sacs EVPP sans produit (8 087,79 € dans le fichier).
- **Par** : Nardis (préparation dans le projet « compta_airtable_2 », application demandée le 07/12).
- **Impact** : toutes les tables de la campagne 2025 / 2026 ; `scripts/import/prep_commun.py`, `config_2526.py`. Questions client n° 24, 25, 27 ; soja 2026 ajouté au n° 16.

### 07/12/2026 — Jalon « base confirmée » : passage en phase B
- **Décision** : le schéma de la base de travail Airtable est **confirmé** ; on entre en phase B (typage Zod + couche d'accès serveur), puis C. L'import 25/26 continue en parallèle ; tout changement de structure passe désormais par une issue GitHub + une décision.
- **Par** : Nardis
- **Pourquoi** : la base de travail est la bonne base ; l'historique 13/14 → 24/25 est importé.
- **Impact** : `lib/airtable/` (client, `fields.ts` généré, schémas Zod), écrans.

### 07/12/2026 — Ordre de développement de l'app
- **Décision** : ordre de travail : **1. typage Zod** (lecture tolérante, toutes les tables) → **2. front** (Synthèse d'abord, puis consultation, puis formulaires) → **3. calculs d'affichage** (`lib/calculs/`). Chaque calcul nécessaire à un écran est écrit (pur et testé) au moment de cet écran.
- **Par** : Nardis (ordre) ; agent (à valider) pour « calcul écrit avec son écran »
- **Pourquoi** : la Synthèse ne s'affiche pas comme la maquette sans sa colonne Total et ses % du CA.
- **Impact** : roadmap, `src/lib/airtable/`, `src/lib/calculs/`, `src/app/`.

### 07/12/2026 — Maquettes rangées dans `docs/maquettes/`
- **Décision** : les écrans de `docs/maquettes-v2.zip` (`project/*.dc.html`, `canvas.json`) sont extraits dans `docs/maquettes/`, le README dans `docs/maquettes/README-maquettes.md`. Le `decisions.md` et le `questions-client.md` du zip (version du 02/12) **ne sont pas repris** : ceux de `docs/` sont plus récents et font foi.
- **Par** : agent (à valider)
- **Pourquoi** : emplacement attendu par le CLAUDE.md ; éviter deux sources de vérité.
- **Impact** : `docs/maquettes/`.

### 07/12/2026 — Petites vérifications de l'historique tranchées sans le client
- **Décision** : les petites questions ouvertes sur l'historique (n° 17, 19, 22, 23 de `questions-client.md`) sont tranchées sans attendre le client :
  - **Tablo 700 (13/14)** : avoir de −246 € corrigé à **−4 l** (au prix de l'achat, 61,50 €/l) au lieu des « −20 l » du fichier ; note sur l'achat `1314-042`. Stock produit « Tablo 700-2014 » : disponible 6 l, prix moyen 61,50 €/l.
  - **3 frais généraux 21/22 datés hors de la campagne** (AFR Bouhans et Feurg 08/10/2023, Latitude 23/05/2023, AFR Auvet 22/12/2024 ; achats `2122-182` à `184`) : **gardés en 21/22, sans date**, date du fichier en note (option `DATES_HORS_CAMPAGNE` de `prep_commun.py`, règle « Pas de fausse date »). La MSA « 24/01/1900 » reste sans date (déjà le cas).
  - **AFR Bouhans et Feurg** : cotisation annuelle, **gardée en 21/22 et en 22/23** (pas de doublon).
  - **Urée 19/20** : répartie **comme le fichier Factures** (blé 149,21 € / tournesol 208,20 €) ; l'écart au FARM reste dans `ecarts.md`.
  - **Mandarin Pro** = **insecticide**.
  - **« PRIMES » −29,85 € (18/19)** : **gardée en vente blé**, comme le FARM.
  - **Chlorure 60 (21/22)** = **KCL** (chlorure de potassium).
  - **Ambition (21/22)** : **4,8 l en stock au 30/06/22**, comme le fichier.
- **Par** : Nardis
- **Pourquoi** : montants faibles, sans effet sur les totaux (sauf Tablo : stock négatif corrigé) ; pas la peine de solliciter le client.
- **Impact** : `scripts/import/prep_commun.py` (option `DATES_HORS_CAMPAGNE`, version 07/12/2026 16h), `config_1314.py` (Tablo −4 l, `NOTES[45]`), `config_2122.py` (`DATES_HORS_CAMPAGNE`). Base de travail : lot `lot_corrections_0712.json` appliqué le 07/12/2026 (4 achats mis à jour : `1314-042` Quantité −4 + note ; `2122-182` à `184` Date vidée + note ; journal `logs/import_corrections_0712_20261207-155142.json`). Résultats 13/14 (1 893,55 €) et 21/22 (42 853,50 €) inchangés. Questions n° 17, 19, 22, 23 passées dans « Tranchées ».

### 07/12/2026 — Import 13/14
- **Lot** `lot_1314.json` (préparé avec `prep_commun.py` + `config_1314.py`, livraison `import_1314.zip`), appliqué tel quel sur la base de travail après `lot_1415`. Rapport : `docs/import/2013-2014.md`. `prep_commun.py` reçoit 2 options rétrocompatibles : `COL_INTRANTS['report_end_lib']` (libellé qui marque la fin des reports sans ligne de total, ici « Achats ») et `COL_INTRANTS['stop_lib']` (libellé du total général où la lecture s'arrête, ici « TOTAL »), fusionnées dans la version du repo ; `config_1314.py` ajouté (chemins relatifs).
- **Repris du FARM 13-14** (absents du fichier Factures), comme l'assurance grêle des autres campagnes : **fermages** 10 856,21 € et **MSA** 13 658,00 € (absents de l'onglet Charges Diverses) ; **assurance grêle** 1 735,59 €, avec la répartition par culture du FARM ; **ristournes** −403,07 € (ligne « Divers à répartir / Ristournes » du FARM : −280,57 €, dont 122,50 € de divers du fichier), à répartir.
- **Maïs** (Charme St Foin, Faulot ; 7,60 ha) : aucun contrat dans Prix Moyens ; vente = encaissé du FARM (5 415,05 €), en ajustement. Blé : 43,4 t sans contrat (ajustement +6 447,02 €).
- **Nouveau champ « Pouilly s/Vingeanne »** (1,98 ha, blé) = parcelle A 01 du Parcellaire, sortie en 09/2014.
- **Produits rendus ou cédés** (Bofix au GAEC, Pyrimex ME, Primus, Nicanor) : achat et avoir sans répartition, **non importés**. Stabilan : achat réparti, donc achat et avoir importés, restes de ±28 € qui s'annulent.
- **GAEC du Maye 3 829,52 €** : travaux d'automne (même montant que la ligne TSA suivante), travail du sol comme le FARM. « Erreur facture 13 » (+457 €) et son « redressement » (−457 €) importés, ils s'annulent.
- **Complément TSA (ref 2013/2014)** (772,21 €) : Bonus TSA, hors culture.
- **Reports sans produit** : Isard, Acanto, Bromotril, Pyros, Pyrimex, Nemo, Diode, Ergon, comme leurs reports suivants.
- **Aucune date** dans Factures 13-14 : 132 achats sans date (règle « Pas de fausse date »). Contrat blé daté « 20/01/2005 » corrigé en 20/01/2015 (faute de frappe).
- **Tablo 700** : avoir « −20 l » pour −246 € (= 4 l au prix d'achat) importé tel quel ; disponible 2014 −10 l : question n° 22.
- **Résultat 13/14 = 1 893,55 €** (FARM 1 893,56) ; CA 93 387,21 ; intrants 41 846,20 ; prestations 20 853,39 + Bonus TSA 772,21 ; frais généraux 28 021,86 ; tonnage 443,511 t ; surface 75,55 ha. Stock d'ouverture 1 638,10 € (pris tel quel) ; stock au 30/06/14 = 1 551,07 € = ouverture 14/15 produit par produit, sans écart.
- **Par** : projet « compta_airtable_2 » (préparation), application demandée par Nardis le 07/12.
- **Impact** : toutes les tables de la campagne 2013 / 2014 ; `scripts/import/prep_commun.py`, `config_1314.py`.

→ point Tablo 700 remplacé le 07/12/2026 (voir « Petites vérifications de l'historique tranchées sans le client »).
### 07/12/2026 — Import 14/15
- **Lot** `lot_1415.json` **v2** (préparé avec `prep_commun.py` + `config_1415.py`, livraisons `import_1415.zip` puis `import_1415_v2.zip`), appliqué tel quel sur la base de travail après `lot_1516`. La v2 retire Chardex des nouveaux produits (déjà au catalogue ; la v1 lui écrivait une note inexacte) ; reste identique. Rapport : `docs/import/2014-2015.md`. `prep_commun.py` reçoit l'option rétrocompatible `TFAM_LINES` (`{n° de ligne: famille}` pour les travaux dont le libellé ne suffit pas), fusionnée dans la version du repo ; `config_1415.py` ajouté (chemins relatifs).
- **Complément TSA de 96,73 €, compté une seule fois.** La même facture figure dans Factures 15-16 (« complément ref 2015/2016 », `1516-122`) et dans Factures 14-15 (« complément solde 19/08/17 »). Le FARM 14-15 la compte, le FARM 15-16 non : elle est **rattachée à 14/15**. La ligne `1516-122` change de campagne (clé gardée) ; la ligne de Factures 14-15 n'est pas importée. 15/16 retombe exactement sur le FARM (−2 038,32 €).
- **Complément TSA (ref 2014/2015)** (1 206,20 €) : Bonus TSA, hors culture (le FARM le met en travail du sol). Bonus TSA 14/15 = 1 302,93 €.
- **Stock au 30/06/15** : pris dans la colonne titrée « Stock 31/12/15 » du fichier, qui retombe sur le report 15/16 ; la colonne « Stock 30/06/15 » contient des valeurs fausses sur 4 lignes (Acanto, Nebraska, Isard, Skaelim).
- **Facture Latitude manquante** : le FARM compte 1 201,20 € de centre comptable, le fichier 930,90 € (3 trimestres). Ligne « Latitude (4e trimestre) » de 270,30 € ajoutée d'après le FARM (`1415-142`), comme l'assurance grêle.
- **Paille** : le FARM 14-15 ne donne que le total (662,09 €) ; réparti au prorata des surfaces blé / orge (blé 470,78 ; orge 191,31).
- **Aucune date** dans Factures 14-15 : 126 achats importés sans date (règle « Pas de fausse date »).
- **Bromotril cédé au GAEC** : achat et avoir du même montant, sans répartition : non importés (règle des achats annulés par un avoir).
- **Travaux « SARL TSA » sans détail** : rangés comme le FARM (3 en travail du sol, 1 en autres travaux / antilimaces).
- **Acanto, Isard** (reports) : sans produit, divers à répartir comme le FARM. **Epso Top** : oligos comme le FARM 14-15. **Pearl Protech** insecticide ; **Elton**, **Antilope**, **Sunorg Pro** fongicides, d'après le FARM 14-15.
- **Résultat 14/15 = 9 297,08 €** (FARM 9 297,09) ; CA 91 817,63 ; intrants 36 735,45 ; prestations 19 932,52 + Bonus TSA 1 302,93 ; frais généraux 24 549,65 ; tonnage 443,523 t. Stock d'ouverture 1 551,07 € (pris tel quel) ; stock au 30/06/15 = 1 989,33 € = ouverture 15/16 produit par produit (Duo Unix + Cherokee : 0,6 u contre ouverture sans quantité, même valeur).
- **Par** : projet « compta_airtable_2 » (préparation), application de la v2 demandée par Nardis le 07/12.
- **Impact** : toutes les tables de la campagne 2014 / 2015 ; Achats `1516-122` (campagne) ; résultat 15/16 ; `scripts/import/prep_commun.py`, `config_1415.py`.
- **Remplace** le point « Complément TSA (ref 2015/2016) » de « Import 15/16 ».

### 07/12/2026 — Import 15/16
- **Lot** `lot_1516.json` (préparé avec `prep_commun.py`, inchangé, + `config_1516.py`, livraison `import_1516.zip`), appliqué tel quel sur la base de travail après `lot_1617`. Rapport : `docs/import/2015-2016.md`. `config_1516.py` ajouté dans `scripts/import/` (chemins relatifs).
- **Aucune date** dans les trois onglets de Factures 15-16 : 165 achats sur 184 importés sans date (règle « Pas de fausse date ») ; seuls les reports sont datés (01/07/2015).
- **Orge de printemps** (Pommier, 6,58 ha) : culture de la campagne. Aucun contrat dans Prix Moyens : vente = encaissé du FARM (3 162,04 €), en ajustement. Blé : 20,427 t sans contrat (ajustement +2 398,23 €).
- **« SARL TSA complément (ref 2015/2016) »** (96,73 €, sans répartition) : Bonus TSA de la campagne, hors culture (règle du 04/12). Le **FARM 15-16 ne le compte pas**, d'où l'écart de −96,73 € sur le résultat.
- **Vesce de printemps, avoine (GAEC Maye), Epso Top, Pyros, remboursement de taxe CVO** : famille « Divers », comme le FARM.
- **Compost** (157 t, 2 041 € + transport 471 €) : famille « Composts / fientes », à répartir (le FARM le compte en divers à répartir).
- **Colonne HC** des intrants (Abak, Absolu, Axéo, Primus achetés puis rendus ; cyanamide ; sel) : hors culture, comme le FARM ; les paires achat / avoir s'annulent.
- **Frais généraux** : colonne « Invests » (compresseur, tronçonneuse, remorque, Karcher : 687,24 €) et colonne HC (notaire, Juriconseils, location de camion : 2 881,27 €) hors culture, comme le FARM (question n° 18). Fermages en une seule ligne (11 934,01 €).
- **Quantités** : C5 Flex en stock au 30/06/16 reprise du report 16/17 (13 l) ; Madit 2 l (libellé « 3 l »), comme le report 16/17.
- **Résultat 15/16 = −2 135,05 €** (FARM −2 038,32 € ; écart −96,73 € = complément TSA) ; CA 80 237,33 ; intrants 42 153,33 ; prestations 20 217,11 ; frais généraux 19 905,21 ; tonnage 327,827 t (26 bons sur 26 rattachés). Stock d'ouverture 1 989,33 € (pris tel quel) ; stock au 30/06/16 = 3 000,23 € = ouverture 16/17 produit par produit, sans écart.
- **Par** : projet « compta_airtable_2 » (préparation), application demandée par Nardis le 07/12.
- **Impact** : toutes les tables de la campagne 2015 / 2016 ; `scripts/import/config_1516.py`.

→ point « Complément TSA (ref 2015/2016) » (et résultat 15/16) remplacé le 07/12/2026 (voir « Import 14/15 ») : `1516-122` est rattaché à 14/15 ; résultat 15/16 = −2 038,32 € (= FARM 15-16).

### 07/12/2026 — Pas de fausse date
- **Décision** : un achat ou une vente **sans date dans les sources reste sans date** ; on n'en invente pas. Le rattachement à la campagne passe par les liens Campagne et Synthèse, pas par la date. Les nouvelles saisies dans l'app ont toujours une date (date du jour par défaut). Les dates conventionnelles déjà en place restent : reports au 01/07, aides PAC / paille / grêle sans date au 30/06 (décision du 04/12, question n° 4).
- **Par** : Nardis (proposée avec la livraison 16/17)
- **Pourquoi** : « pas grave si y'a pas de date, y'a au moins la campagne, mais on va pas en inventer ».
- **Impact** : imports (16/17 : 79 achats et la vente d'orge sans date ; 17/18 : travaux, grêle, baux). **App (phases B/C)** : le schéma Zod de lecture et la validation serveur acceptent une date vide pour l'historique ; les listes affichent « sans date » ; tout calcul par mois (trésorerie…) indique le montant sans date de la campagne au lieu de l'ignorer.

### 07/12/2026 — Bons de colza 2018 rattachés à Combe Martin
- **Décision** : les 5 bons de colza 2018 (`1041356970`, `1041357000`, `1041357020`, `1041357050`, `1041357080`) sont rattachés à l'assolement `Combe Martin-2018-Colza`. Leurs lieux (« Dynastie/Montants », « Manzzana/80+0,4 Puisot »…) sont recopiés mot pour mot des bons de colza 2017 ; Surfaces 2018 met le colza sur Combe Martin. Observations complétées (« rattaché à Combe Martin : lieu recopié… »). Question client n° 21 retirée.
- **Par** : Nardis
- **Pourquoi** : copier-coller évident dans le fichier BL 2018 (constat de la préparation 16/17).
- **Impact** : Livraisons (5 mises à jour, `data/import/corr_colza2018.json`, journal `logs/import_corr_colza2018_20261207-142609.json`) ; rendement de Combe Martin 2018. Totaux inchangés.
- **Remplace** le point « Bons de colza 2018 » de « Import 17/18 ».

### 07/12/2026 — Import 16/17
- **Lot** `lot_1617.json` (préparé avec `prep_commun.py`, inchangé, + `config_1617.py`, livraison `import_1617.zip` 14h20), appliqué tel quel sur la base de travail après `lot_1718`. Rapport : `docs/import/2016-2017.md`. `config_1617.py` ajouté dans `scripts/import/` (chemins relatifs).
- **Pas de dates** dans les onglets Intrants et Travaux de Factures 16-17 : 79 achats sur 160 importés **sans date** (règle « Pas de fausse date ») ; reports au 01/07/2016 ; frais généraux datés. Vente d'orge (une seule ligne « moisson », 164,454 t à 135 €/t) sans date.
- **« SARL TSA complément (ref 2016/2017) »** (2 561,70 €) : **Bonus TSA de la campagne**, hors culture (règle du 04/12). Le FARM 16-17 le met dans les travaux divers à répartir : même total, répartition par culture différente.
- **Avoirs de retour de produits** (Input −15 l, Prosaro −10 l, Ardeur −3, Abak −1 pack, Pictor Pro −2,5 kg, DAP −620 kg) : lignes négatives, déduites du stock ou de la culture comme dans le fichier.
- **Remboursement de taxe CVO** (−132,30 €, famille « Divers ») : déduit des intrants (blé, orge) comme dans le fichier.
- **Reports sans produit** : Pyrimex, Nemo, Diode, Ogive, Ardeur ; semences de jachère et de prairie : sans produit au catalogue.
- **Colonne « Invests »** (Jardival Motoculture 2 999,17 €) et **colonne HC** (Éditions France Agricole 42,86 €) : hors culture, exclus comme le FARM (question n° 18).
- **Champs** : Surfaces 2017 donne les mêmes champs et surfaces qu'en 17/18 (autre assolement) ; champs et parcelles repris de 17/18.
- **Dates corrigées** : frais généraux de 10 à 12/2018 → 2017.
- **Résultat 16/17 = 24 927,61 €** (FARM 24 927,60, arrondi) ; CA 100 235,80 ; intrants 32 965,37 ; prestations 20 656,62 + Bonus TSA 2 561,70 ; frais généraux 19 124,50 ; tonnage 433,108 t. Stock d'ouverture 3 000,23 € (pris tel quel) ; stock au 30/06/17 = 2 731,56 € = ouverture 17/18 produit par produit (Chardol 600 : 3 l contre 1,5 l, même valeur). Kalenkoa `1617-052` : reste à répartir −0,01 € (arrondi du fichier).
- **Par** : projet « compta_airtable_2 » (préparation), application demandée par Nardis le 07/12.
- **Impact** : toutes les tables de la campagne 2016 / 2017 ; `scripts/import/config_1617.py`.

### 07/12/2026 — Import 17/18
- **Lot** `lot_1718.json` (préparé avec `prep_commun.py` + `config_1718.py`, livraison `import_1718.zip`), appliqué tel quel sur la base de travail après `lot_1819`. Rapport : `docs/import/2017-2018.md`. `prep_commun.py` reçoit 2 options rétrocompatibles : `COL_INTRANTS['nd']` (+ `nd_note`), colonne « N.D. » traitée comme « à répartir » ; `BL_BAD_DATES` (`{date du fichier: date corrigée}`) pour les bons de livraison. Fusionnées dans la version du repo (chemins relatifs à `IMPORT_DIR` gardés) ; `config_1718.py` ajouté avec des chemins relatifs.
- **Colonne N.D.** : en 17/18, la plupart des intrants (34 lignes, 21 510,83 € : engrais, fongicides et désherbants céréales, oligos) ne sont répartis par culture **ni dans le fichier ni dans le FARM 17-18**. Traités comme « à répartir » : **prorata des surfaces hors jachère**. Le total est celui du FARM ; les résultats par culture sont une estimation (question n° 20).
- **Assurance grêle** (1 529,67 €, colonne N.D. du fichier) : mise **sur le blé**, comme le FARM 17-18.
- **Baux** : une seule ligne « Baux » (11 340,56 €, sans détail ni date) dans le fichier ; importée telle quelle en fermages.
- **Ordinateur DELL** (814,68 €, colonne « Invests ») : hors culture, exclu des frais généraux comme le FARM 17-18 (question n° 18).
- **Bonus contrat TSA** (897,51 €, facture 17/18) : hors culture, comme les autres campagnes.
- **Parcellaire 17/18** : surfaces différentes des années suivantes. Parcelles déduites du Parcellaire : Courrières 13,40 ha avec ZC 46 (sortie 12/2018) ; Charme St Foin 3,00 ha en orge + 0,22 ha en jachère (champ « Charme St Foin (jachère) »), avec ZO 22 (sortie 12/2018) ; Cerisier 10,29 ha avec ZB 23 (Montsaulées) ; Vignes Blanches 0,42 ha = C 194 (sortie 10/2018). **À vérifier.**
- **Bons de colza 2018** : ils citent Montants, Cerisier, Pommier, Puisot et 80, champs en blé d'après Surfaces 2018 (colza = Combe Martin). **Non rattachés** à un champ (question n° 21).
- **Dates corrigées** : achats d'automne datés 08 à 11/2018 → 2017 ; Latitude et crédit agricole de 11/2019 → 2018 ; un bon de blé daté du 09/07/2019 → 2018. Crédit agricole et MSA du 26/12/2018, groupama du 27/11/2018 : gardés (date ambiguë).
- **Résultat 17/18 = 9 618,49 €** (= FARM 17-18) ; CA 90 945,79 ; intrants 39 843,17 ; prestations 19 935,22 + Bonus TSA 897,51 ; frais généraux 20 651,40 ; tonnage 376,497 t. Stock d'ouverture 2 731,56 € (pris tel quel) ; stock au 30/06/18 = 1 445,91 € = ouverture 18/19 produit par produit (Pack Aviator 325 : 2,7 l contre 3 l, même valeur).
- **Par** : projet « compta_airtable_2 » (préparation), application demandée par Nardis le 07/12.
- **Impact** : toutes les tables de la campagne 2017 / 2018 ; `scripts/import/prep_commun.py`, `config_1718.py`.

→ point « Bons de colza 2018 » remplacé le 07/12/2026 (voir « Bons de colza 2018 rattachés à Combe Martin ») : les 5 bons sont rattachés à Combe Martin.

### 07/12/2026 — Ristournes 18/19 : date corrigée une seule fois, lot corrigé dans le repo
- **Décision** : les ristournes engrais et phytos 18/19 (`1819-160`, `1819-161`) sont datées du **31/12/2019** (fichier : 31/12/2020, fausse d'un an). La 1re version du lot les datait du 31/12/2018 : la date avait été corrigée à la main dans `config_1819.py`, puis la règle `BAD_DATES` l'a recorrigée. Corrigé dans `config_1819.py` (on y met la date du fichier, `BAD_DATES` la corrige une fois) et **directement dans `lot_1819.json`** (date et note de ces 2 lignes ; original gardé dans `lot_1819.orig.json`), sans attendre `import_1819_v2.zip`.
- **Par** : Nardis (correction et application demandées le 07/12)
- **Pourquoi** : la v2 corrigée existe à la source mais n'a pas été transmise ; seules ces 2 lignes changent, montants et contrôles identiques.
- **Impact** : Achats `1819-160`, `1819-161` ; `scripts/import/config_1819.py`. Exception à la règle « on ne corrige pas un lot dans le repo » (CLAUDE.md §4), pour cette fois. À la réception de la v2 : vérifier qu'elle donne les mêmes valeurs.

### 07/12/2026 — Import 18/19
- **Lot** `lot_1819.json` (préparé avec `prep_commun.py` + `config_1819.py`, corrigé pour les ristournes, voir l'entrée ci-dessus), appliqué sur la base de travail **après** `lot_1920`. Rapport : `docs/import/2018-2019.md`.
- **Bonus TSA compté une seule fois, dans la campagne qu'il concerne.** La facture « SARL TSA complément (ref 18/19) » (1 749,03 €, 29/07/2019) est rangée dans Factures 19-20, et les FARM 18-19 et 19-20 la comptent tous les deux. Elle est rattachée à **18/19** : la ligne `1920-114` change de campagne, sa clé et sa date restent les mêmes. Règle générale : un complément ou une facture qui se rapporte explicitement à une autre campagne est rattaché à cette campagne. Les Bonus TSA des autres campagnes ne sont comptés qu'une fois (vérifié de 19/20 à 23/24).
- **Assurance grêle 18/19** (1 255,85 €, absente de Factures 18-19) : ligne créée d'après le FARM 18-19, avec sa répartition par culture (blé 351,84 ; orge 138,26 ; colza 751,99 ; maïs 13,76).
- **Ristournes** (engrais −62,18 ; phytos −90,44 ; semences −23,58 €), sans répartition dans le fichier : réparties au prorata des surfaces hors jachère. Le FARM les répartit lui aussi.
- **Petits investissements** (Jardival 359,25 €, colonne « Invests ») : en divers frais généraux, comme le FARM 18-19 (même traitement qu'en 20/21 ; question n° 18).
- **Colonne HC** (Sabre, Praixone M, Nettoyant, Garlon Star, Ardeur, 15/15/15, part de Chardol ; motoculture, Point P, batterie : 1 103,21 €) : hors culture comme le FARM.
- Charges : la ligne « crédit agricole intérêts PS » (−115,22 €), doublon de la ligne « intérêts parts sociales » du même jour, est ignorée.
- **Reports sans produit** : Nemo, Diode et Ogive restent sans produit au catalogue (désherbants), comme leurs reports 19/20 et 20/21.
- **Dates corrigées** (fausses d'un an) : achats de 11/2019 et 12/2019 → 2018 ; broyage Vésignié 20/11/2019 → 2018 ; moisson maïs 21/11/2020 → 2019 ; frais généraux de 08 à 12/2020 → 2019 ; groupama 23/11/2019 et crédit agricole 24/12/2019 → 2018 ; ristournes engrais et phytos 31/12/2020 → 2019.
- **Maïs** : ni BL ni contrat. Vente = encaissé du FARM (479,94 €), en ajustement (question n° 16).
- **Résultat 18/19 = 13 455,59 €** (FARM 13 396,53 € ; écart +59,06 € = Metcostar +74,03, frais généraux −14,99, arrondis). Stock au 30/06/19 = 3 355,66 € = ouverture 19/20, produit par produit (27 produits). **19/20 après déplacement** : Bonus TSA 0 ; résultat **15 639,12 €** (FARM 19-20 13 923,27 €, qui compte aussi ce bonus).
- **Par** : projet « compta_airtable_2 » (préparation), application demandée par Nardis le 07/12.
- **Impact** : toutes les tables de la campagne 2018 / 2019 ; Achats `1920-114` (campagne) ; résultat 19/20 ; `scripts/import/config_1819.py`.
- **Remplace** le point « Bonus TSA 19/20 » de « Import 19/20 » (04/12/2026).

### 04/12/2026 — Priaxor 20/21 et Mandarin Pro
- **Décision** : (1) la ligne de report Priaxor 20/21 (`2021-023`, « Pack Priaxor + Relmer 1,9 l ») reçoit la quantité 1,9 l, corrigée directement dans la base (un enregistrement, journal `logs/priaxor_2021-023_20261204.json`) et dans `config_2021.py` pour les prochaines générations. (2) **Mandarin Pro reste en insecticides** (Factures le note « insecticide », le FARM le range en insecticides) ; à vérifier avec l'urée dans une seule question au client (n° 19).
- **Par** : Nardis
- **Pourquoi** : le stock au 30/06/20 (1,9 l) doit se retrouver en quantité à l'ouverture 20/21 ; pour Mandarin Pro, aucune source ne contredit le fichier.
- **Impact** : Achats `2021-023`, Stock produit `Priaxor-2021` (ouverture 1,9 l, prix moyen 76,05 €/l) ; totaux inchangés.

### 04/12/2026 — Achats annulés par un avoir
- **Décision** : achat + avoir du même montant, tous deux sans répartition → **non importés** ; si l'achat est réparti, les deux sont importés et leurs restes s'annulent.
- **Par** : Nardis
- **Pourquoi** : un achat annulé sans répartition n'a aucun effet sur les comptes ; s'il est réparti, l'avoir doit rester visible pour expliquer le reste.
- **Impact** : préparation des lots (`SKIP_LINES` de la config). 19/20 : Primus WG, Arkem, Terpal non importés ; Pack Elatus + Arioste importé (`1920-072` +386,85 € et avoir `1920-073` −386,85 € de reste à répartir). Contrôle « Reste à répartir = 0 » : ces paires sont des exceptions admises.

### 04/12/2026 — Import 19/20
- **Lot** `lot_1920.json` (2e livraison : Boravi WG en insecticides, comme la base), préparé avec `prep_commun.py` + `config_1920.py`, appliqué sur la base de travail. Rapport : `docs/import/2019-2020.md`. Les lots 22/23 à 20/21 ne sont pas réappliqués (base déjà corrigée). `prep_commun.py` reçoit 2 options rétrocompatibles : `FAMX_FG` (famille forcée d'une ligne de frais généraux) et `CONTROLES_FIX` (valeur attendue corrigée à la main). `config_2223.py` (familles Boravi WG / Mandarin Gold corrigées dans son catalogue) ajouté dans `scripts/import/`, chemins relatifs à `IMPORT_DIR` (catalogue 24/25 : `sources/2425/produits_2425.json`).
- **Assurance grêle 19/20** (1 138,16 €, absente de Factures 19-20) : ligne créée d'après le FARM 19-20. Le FARM ne la répartit pas (colonne Divers) : répartie **au prorata des surfaces hors jachère**. Total = FARM, répartition par culture différente.
- **Bonus TSA 19/20** = facture « SARL TSA complément (ref 18/19) » (1 749,03 €), hors culture. Le FARM 19-20 compte 1 715,85 € en Total et 1 749,04 € sur les cultures : **la facture fait foi**.
- **Frais de transfert du siège social** (Latitude 636 €, greffes de Coutances 222,87 € et de Vesoul 91,43 €) : **hors culture**, exclus des frais généraux comme le FARM. Colonne HC (JS Fournitures, Jobard Motoculture, OCEP, Prolians : 370,05 €) : hors culture, comme en 22/23.
- **« Régularisation taxe CRIV »** (30,50 €) : pas de colonne dans le fichier ; usage mis sur le blé comme le FARM (`1920-107-Blé`).
- **Urée 1 030 kg** : le fichier la répartit blé 149,21 € / tournesol 208,20 € (note « sur blé à vérifier ») ; le FARM met tout sur le blé. **On suit le fichier** (question client n° 19).
- **BL 2020** : orge écrite « variété/lieu », autres cultures « lieu/variété ». Toute l'orge est rattachée à Combe Martin ; un bon d'orge sans lieu et deux bons de colza « Pommier+Puisot » non rattachés.
- **Dates corrigées** (fausses d'un an) : achats du 31/10/2020 et du 30/11/2020 → 2019 ; travaux TSA du 28/11/2020 → 2019 ; moisson tournesol 30/11/2021 → 2020 ; frais généraux de 09 à 12/2021 → 2020. SAUR 01/2021, Latitude T4 02/2021, greffe 01/2021 et transfert 04/2021 gardés.
- **Résultat 19/20 = 13 890,09 €** (FARM 13 923,27 € ; écart −33,18 € = Bonus TSA facture − FARM). Stock au 30/06/20 = 3 054,68 € = ouverture 20/21 (en €, produit par produit ; Priaxor sans quantité à l'ouverture 20/21, voir le rapport).
- **Par** : projet « compta_airtable_2 » (préparation), application demandée par Nardis le 04/12.
- **Impact** : toutes les tables de la campagne 2019 / 2020 ; `scripts/import/prep_commun.py`, `config_1920.py`, `config_2223.py`.

→ point « Bonus TSA 19/20 » (et résultat 19/20) remplacé le 07/12/2026 (voir « Import 18/19 ») : la facture `1920-114` est rattachée à 18/19 ; résultat 19/20 = 15 639,12 €.

### 04/12/2026 — Configs d'import versionnées
- **Décision** : configs d'import (`config_AANN.py`) versionnées dans `scripts/import/`, avec `prep_commun.py` ; sources et lots dans `data/import/` (hors git). Chemins des configs relatifs à `IMPORT_DIR` (variable d'environnement, défaut `data/import`) : `sources/AANN/` (fichiers), `sources/AANN/csv/` (conversions), `lots/` (lots produits). Lancement depuis la racine du repo : `python3 scripts/import/prep_commun.py config_AANN`. Les archives `*.zip` ne sont pas versionnées.
- **Par** : Nardis
- **Pourquoi** : pérennité : les règles propres à chaque campagne doivent pouvoir être relues et rejouées depuis le repo, pas seulement depuis le projet « compta_airtable_2 ».
- **Impact** : `scripts/import/` (`prep_commun.py`, `config_2021.py` ; `config_2122.py` et `config_2223.py` à ajouter, `config_2021` importe `config_2122` qui importe `config_2223`), `.gitignore`. Rien n'est régénéré pour l'instant : à la prochaine campagne, vérifier que les lots régénérés sont identiques octet pour octet aux lots appliqués. Les lots déjà appliqués restent à la racine de `data/import/` ; les nouveaux iront dans `data/import/lots/`.
- **Écarté** : configs hors git (« Emplacement du générateur commun et des configs », « Config 20/21 rangée avec les données »).

→ complétée le 07/12/2026 : `config_2122.py` versionné dans `scripts/import/` (chemins relatifs). La chaîne de configs 22/23 → 16/17 se charge (testée avec un catalogue 24/25 reconstruit depuis la table Produits ; les sources ne sont pas sur le poste).

### 04/12/2026 — Familles de Boravi WG et Mandarin Gold corrigées
- **Décision** : Boravi WG passe de « Désherbants » à **« Insecticides »** ; Mandarin Gold passe d'« Insecticides » à **« Désherbants »**. Changé partout : catalogue Produits (2), Achats (12 lignes, 20/21 à 24/25), Usages (11 lignes, ceux qui pilotent la Synthèse). Journal : `logs/familles_boravi_mandarin_20261204.json`.
- **Par** : Nardis (signalé par le projet « compta_airtable_2 » : le FARM 20-21 range Boravi en insecticides)
- **Pourquoi** : Boravi WG est un insecticide, Mandarin Gold un désherbant ; le catalogue 24/25 les avait inversés.
- **Impact** : lignes Désherbants / Insecticides de la Synthèse de 20/21 à 24/25. Totaux et résultats inchangés (relus : 20/21 25 233,35 ; 21/22 42 853,50 ; 22/23 13 328,98 ; 23/24 −1 516,32 ; 24/25 6 758,50).

### 04/12/2026 — Import 20/21
- **Lot** `lot_2021.json` (préparé avec `prep_commun.py` + `config_2021.py`), appliqué sur la base de travail tel qu'il a été livré (décision Nardis). Rapport : `docs/import/2020-2021.md`. `prep_commun.py` reçoit 3 options rétrocompatibles (`stock_txt_clean`, `skip_rows`, `BAD_DATES` en dict).
- **Assurance grêle 20/21** (1 351,52 €, absente de Factures 20-21) : ligne créée d'après le FARM 20-21, répartie par culture comme le FARM (blé 254,72 ; orge 203,85 ; colza 892,95).
- **Bonus TSA 20/21** (2 902,35 €, absent de Factures 20-21) : ligne créée d'après le FARM 20-21, **hors culture** (le FARM le répartit sur les cultures).
- **Colonne « Invests » des frais généraux 20/21** (605,88 € : Trading EU, Amazon EU, bétonnière, Gosto) : **répartie en « Divers frais généraux »** comme le FARM 20-21 (ligne « Petits investissements » des charges fixes), donc dans le résultat. **Différent de 22/23** (« Import 22/23 » : colonne « Invests » en « Hors culture », hors résultat) : pour l'historique, on suit le FARM de chaque campagne. La règle pour l'app (petit matériel : charge de la campagne ou hors résultat ?) est à trancher avec le client : question n° 18, qui conditionne la gestion de la famille « Hors culture » dans l'app.
- **Report revendu** (Nemo 30 €, Ogive 111,58 €, colonne HC) et 15-15-15 (13,30 €) : hors culture comme le FARM. Huile Adenda 20 l : part HC (35,05 €) sur une ligne séparée.
- **Dates corrigées** (fausses d'un an) : chaux et CAP 95 « 31/07/2019 » → 2020 (seul cas corrigé **vers l'avant**), analyses de terre 08/2021 → 2020, achats du 30/11/2021 → 2020, travaux TSA du 28/12/2021 → 2020, MSA / Crédit agricole 06 à 12/2022 → 2021, ristournes et intérêts Interval 31/12/2022 → 2021. Latitude T4 (02/2022) et complément (05/2022) gardés.
- Ligne « AFR Auvet 22/12/2024 » des charges (sans colonne, hors total) ignorée.
- **Résultat 20/21 = 25 233,35 €** (FARM 25 253,54 € ; écart −20,19 € dans `ecarts.md`). Stock au 30/06/21 = 2 551,95 € = ouverture 21/22, produit par produit (23 produits).
- **Par** : projet « compta_airtable_2 » (préparation), lot validé tel quel par Nardis le 04/12.
- **Impact** : toutes les tables de la campagne 2020 / 2021 ; `scripts/import/prep_commun.py`.

### 04/12/2026 — Config 20/21 rangée avec les données
- **Décision** : `config_2021.py`, livré dans `scripts/import/`, est rangé dans `data/import/` (non versionné), comme prévu par « Emplacement du générateur commun et des configs ». La note de livraison `changements_2021.md` est gardée à côté.
- **Par** : agent (à valider)
- **Pourquoi** : la config contient des montants (données client).
- **Impact** : `data/import/`. `config_2021.py` importe `config_2122` (absent de `data/import/`) : le lot 20/21 ne peut pas être régénéré depuis le repo.

→ remplacée le 04/12/2026 (voir « Configs d'import versionnées »)

### 04/12/2026 — Emplacement du générateur commun et des configs
- **Décision** : `prep_commun.py` (code seul, sans donnée client) est versionné dans `scripts/import/`. Les configs `config_AANN.py`, les sources et les lots (données client) restent dans `data/import/` (non versionné). Lancement : `PYTHONPATH=data/import python3 scripts/import/prep_commun.py config_AANN` (dépendances en plus de celles du chargeur : `pandas`, `odfpy`). `build_2223.py` est gardé dans `data/import/` pour mémoire (remplacé par `prep_commun.py` + `config_2223.py`). Complète « Lot et script de préparation hors du dépôt versionné » (même jour) pour le générateur commun.
- **Par** : agent (à valider)
- **Pourquoi** : le générateur contient les règles communes d'import : il doit survivre au projet « compta_airtable_2 » (pérennité) ; les configs contiennent des montants.
- **Impact** : `scripts/import/prep_commun.py`, `data/import/`. Les configs 21/22 et 22/23 et les fichiers sources ne sont pas encore dans `data/import/` : les lots ne peuvent pas être régénérés depuis le repo.

→ remplacée le 04/12/2026 (voir « Configs d'import versionnées ») pour l’emplacement des configs ; le versionnement de prep_commun.py reste valable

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

### 04/12/2026 — Import 21/22, générateur commun, packs
- **Packs (n° 9) validé** : dans l'app, une facture multiligne avec le montant de chaque produit (un produit par composant) ; l'historique importé garde les packs en un seul produit.
- **Préparation des lots : module commun `prep_commun.py` + une config par campagne (`config_AANN.py`)**. La config contient tout ce qui est propre à l'année (colonnes, correspondance lignes → produits, notes, chiffres du FARM, dates, corrections d'autres campagnes) ; le module, les règles communes (prorata, achats, usages, ventes, stock, contrôles). Vérifié : le lot 22/23 régénéré est identique. Une campagne trop atypique peut garder son propre script.
- **Contrôles de stock = lignes rattachées à un produit** (comme les rollups de Campagnes). Contrôle « Stock d'ouverture » 22/23 corrigé : 4 657,46 € (les 96 € de sacs TSA du report n'ont pas de produit).
- **Ligne en partie hors culture** (colonne HC partielle, ex. Input 21/22 : 427,04 € orge + 27,26 € HC) : coupée en deux lignes, la part HC en famille « Hors culture ».
- **Ristournes de la coopérative en recettes** (FARM 21-22, 882,62 €) : lignes « Vente de grain » sans quantité, une par culture, comme le FARM (comptées dans le prix unitaire).
- **BL 2022 : la section orge d'hiver contient les bons 2023** (mêmes numéros) : non importée. Orge 21/22 sans livraison (comme le maïs 2025) : prix unitaire sur les 112,88 t vendues.
- **21/22 : factures suivies plutôt que le FARM** (règle du 04/12) : le FARM compte 257,50 € de semences en moins (blé 55 €, orge 202,50 €), oublie un report de Slider (16,73 €) et compte 65,37 € de plus sur le colza. Résultat 21/22 = 42 853,50 € (FARM 43 062,37 €). Bonus TSA (« Complément additionnel », 5 562,60 €) hors culture.

### 04/12/2026 — Réponses aux questions client (1 à 14)
- **Prix moyen pondéré = (stock reporté + achats de la campagne) ÷ (quantité reportée + quantités achetées)** (n° 1). Formule `Stock produit.Prix moyen pondéré` mise à jour. Remplace « calculé sur la campagne courante seulement » (27/11, Achats).
  → remplacée le 10/12/2026 (voir « Prix moyen pondéré glissant ») pour la valorisation des sorties dans l'app ; reste vraie pour les campagnes importées.
- **Bonus TSA toujours hors culture** (colonne Total seulement), comme l'app, quelle que soit la façon dont le FARM le traite (n° 3). Remplace « traité comme le FARM de chaque campagne » (02/12, import 23/24) : 23/24 repassé hors culture (usages 2324-169-* mis à 0 €, à supprimer à la main) ; champ `Synthèse.Bonus TSA` → « À SUPPRIMER ».
- **Paille, aides PAC, grêle sans date dans le FARM → date de clôture de la campagne (30/06)** (n° 4), pour 22/23, 23/24 et 24/25.
- **Dates manifestement fausses d'un an → corrigées** (n° 12 et 14) quand la ligne compte dans le résultat de la campagne ; date du fichier gardée en note.
- **Packs** (n° 9, à valider) : produits séparés dans l'app ; un seul produit pour l'historique importé (pas de ventilation inventée). Petits écarts de stock des anciennes années acceptés (n° 8).
- **Champs** : pas de question client, ils seront modifiables dans l'app (n° 7). Maïs 2025 sans BL : anomalie notée (n° 6).
- **Écarts avec les FARM** : documentés dans `ecarts.md` ; question au client sur des lignes fictives **[ECARTS]** pour coller exactement au FARM (n° 5, 10, 13 regroupés).

### 04/12/2026 — Import 22/23
- **Lambdastar 23/24 : la séparation du 02/12 était fausse.** Factures 22-23 montre que les 0,85 l / 54,57 € viennent d'un achat de février 2023 encore en stock au 30/06/23 : la ligne de report 23/24 « Lambdastar 3,5 l » (223,13 €) était juste. La ligne 2324-018 redevient une ligne **Report stock** (0,85 l) ; le stock d'ouverture 23/24 passe de 5 342,59 € à **5 397,16 €** (= stock au 30/06/23 de Factures 22-23). Totaux et résultat 23/24 inchangés (ces 54,57 € étaient entièrement en stock). La correction 24/25 (2425-R31 + 2425-042) reste valable.
- **Répartition : les factures priment sur le FARM 22-23** (décision Nardis). Le FARM 22-23 décale Unibore d'une colonne (orge au lieu de colza / tournesol), compte 54,57 € au lieu de 73,83 € de Lambdastar sur le colza (compensé en divers à répartir), met les sacs TSA (96 €) entièrement sur le blé, et oublie la part tournesol de l'entretien jachère et chemins (27,65 €). Total intrants identique ; écarts par culture expliqués dans le rapport.
- **Clause gasoil 22/23 = facture seule** (912,79 €) ; le FARM compte 927,46 €. Résultat 22/23 = **13 328,98 €** (FARM 13 314,31 €, écart +14,67 € expliqué).
- **Champs 22/23** : noms gardés d'une année à l'autre, surface de la campagne (« Combe Martin 0,58 » = 0,45 ha en 22/23 d'après Surfaces 2023 / PAC 2020) ; **Courrières** = un seul champ de 7,85 ha en 22/23 (réunion des parcelles de « Courrières 5,74 » et « Courrières 2,09 »).
- **Bonus TSA 22/23** (1 788,66 €, absent de Factures) : hors culture comme le FARM 22-23. **Colonne « Invests » des frais généraux** (motoculture 310,43 €, pulvérisateur 209,60 €) : famille « Hors culture », exclue du résultat comme le FARM (des investissements relèvent de la compta officielle).
- Contrôle 22/23 vs FARM 22-23 : CA 110 044,14 ; intrants 55 572,36 ; prestations 20 837,44 (+ Bonus TSA 1 788,66) ; frais généraux 18 516,70 ; tonnage BL 374,034 t (colza 59,932 t contre 59,921 t dans le FARM : on suit le BL). Report 30/06/23 = ouverture 23/24 produit par produit (25 produits, 5 397,16 €).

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

### 02/12/2026 — Import 23/24 et import par script
- **Import des campagnes par script** (plus via le connecteur) : les sources de chaque campagne sont analysées et contrôlées contre le FARM, puis converties en un **lot JSON** (`data/import/lot_xxyy.json`, enregistrements désignés par **clé**, liens par clé). Le lot est chargé par `scripts/import/import_lot.py` (repo) : simulation par défaut, `--apply` pour écrire, mise à jour sans doublon (upsert par clé), relecture des totaux attendus après écriture. Champs « Clé import » ajoutés dans Champs, Usages, Ventes.
- → remplacée le 04/12/2026 (voir « Réponses aux questions client ») : **Bonus TSA : traité comme le FARM de chaque campagne**. 24/25 : hors culture (colonne Total). 23/24 : réparti par culture au prorata hors jachère (439,35 €, absent de Factures 23-24, ligne créée d'après le FARM). `Campagnes.Résultat avant impôts` = Résultat cultures − **Bonus TSA non réparti** (Σ Reste à répartir des achats Bonus TSA) ; ligne « Bonus TSA » ajoutée à la Synthèse.
- **Intrants hors culture** (colonne « HC » de Factures 23-24 : Praixone, Premazor Turbo, Nimrod, 610,14 €) : nouvelle famille d'intrants **« Hors culture »**, sans répartition, **exclue du résultat** comme le FARM ; leur « Reste à répartir » ≠ 0 est normal.
- **Lambdastar séparé** (question client n° 8) → **partie 23/24 remplacée le 04/12/2026 (voir « Import 22/23 »)** : 23/24 = report 2,7 l (168,56 €, = stock 30/06/23) + achat 0,8 l (54,57 €) au lieu d'une ligne de report à 223,13 € ; 24/25 = report 2 l (127,51 €, ligne 2425-R31) + achat 2 l (119,82 €) au lieu de « 2 + 2 = 4 l » à 247,33 €. Totaux inchangés ; report 23/24 → 24/25 vérifié produit par produit (5 081,45 €).
- **Ventes de grain 23/24** : contrats (Prix Moyens Réalisés, récolte 2024) + une ligne « AJUSTEMENT IMPORT » par culture pour retomber sur l'encaissé du FARM 23-24 (dont orge H −694,32 €, question client n° 10).
- **Orge de printemps** : mêmes mesures de livraison que l'orge d'hiver (comme les BL 2024).
- Contrôle 23/24 vs FARM 23-24 : CA 90 572,32 ; intrants 49 489,00 (FARM 49 489,01) ; prestations 21 892,65 ; frais généraux 20 706,99 ; résultat −1 516,32 (FARM −1 516,33). Écarts de familles d'intrants (le FARM 23-24 range Propyzaflash en désherbants, regroupe autres phytos / adjuvants / régulateurs) : la famille du catalogue produit prime, totaux par culture identiques.

### 02/12/2026 — Base v2 (import 24/25)
- **Un champ = une ligne par campagne** (surface PAC et parcelles propres à chaque campagne). L'assistant « Nouvelle campagne » duplique les champs de N-1. Remplace « un champ rattaché à une ou plusieurs campagnes ».
- **Livraisons : Variété, Ergot, Grêle deviennent de vraies mesures** (plus dans Observations). Ajoutées aux cases à cocher des mesures de livraison (Admin › Cultures, Nouvelle / Modifier culture). Blé : + Variété, Ergot ; Orge d'hiver : + Grêle ; Colza : + Grêle. **À reporter dans les maquettes** (formulaires livraison, « Voir le détail », Admin › Cultures).
- Principe de modélisation : **privilégier les solutions à une seule table** (ex. aides PAC = lignes de Ventes, une par culture, regroupées par n° d'aide).
- **Stockholm (178,50 €) gardé sur le blé**, comme la facture (le FARM 24-25 le met en fongicide maïs). Résultat 24/25 : blé −2 399,80 / maïs −3 258,93 (FARM −2 221,31 / −3 437,38), total inchangé.
- **Stock : catalogue `Produits` + table `Stock produit` (un produit × une campagne)**. Chaque ligne d'achat d'intrant et chaque ligne de report est rattachée à son Stock produit, avec quantité (unité du produit) et stock au 30/06 (quantité et €). Lignes sans quantité (avoirs, traitements de semence) = lignes de coût, hors prix moyen.
- **Report de stock à l'import** : on prend tel quel le stock d'ouverture (lignes « Report ») du fichier Factures de la campagne la plus ancienne importée. On ne le vérifie qu'en reculant d'une année : stock au 30/06 de N-1 = stock d'ouverture de N, produit par produit. 24/25 importé avec ses 30 lignes de report (4 953,94 €), sans 23/24.
- Stock au 30/06 en € = **valeurs du fichier, ligne par ligne** (import) ; la valorisation au prix moyen pondéré (règle de l'app) est calculée à côté pour contrôle.

### 27/11/2026 — Page Synthèse = compte d'exploitation
- La page Synthèse devient un **compte d'exploitation par culture**, calqué sur le fichier **FARM 24-25** du Drive (même structure, mêmes lignes, mêmes calculs).
- **Colonnes** = **Total** (1re colonne, ajoutée le 02/12) puis les cultures de la campagne (celles qui ont une surface).
- **Colonne Total** : sommes pour les montants, la surface et le tonnage ; « par ha » = total ÷ surface totale ; « % du chiffre d'affaires » = total ÷ CA total ; rendement et prix unitaire : « — » (pas de sens toutes cultures confondues). **Bonus TSA** porté seulement dans la colonne Total (comme le FARM) → inclus dans Total prestations et Résultat de la colonne Total, donc Total ≠ somme des cultures sur ces lignes.
- **Jachère** gardée en colonne.
- **Ventes de grain** = comme le FARM : sommes réellement encaissées (pas la valeur des contrats). Prix unitaire = ventes nettes de grain ÷ tonnage livré.
- **Écran unique abandonné** pour cette page : on défile comme dans le FARM (en-têtes de colonnes fixes).
- **7 blocs** : Infos, Chiffre d'affaires, Intrants, Marge brute, Prestations, Frais généraux (ex-« charges fixes »), Résultat avant impôts (lignes Total et Par ha).
- **Blocs dépliants** : Chiffre d'affaires, Intrants, Prestations, Frais généraux sont repliés par défaut (seuls leurs totaux visibles) ; clic sur le titre (flèche) pour déplier. Infos, Marge brute, Résultat toujours ouverts. Pas de bouton « tout déplier », pas de texte « voir / masquer le détail ».
- Lignes « /ha » reprises du FARM : Intrants/ha, Marge brute/ha, Résultat par ha.
- Le bas du FARM (« Approche du résultat comptable » : amortissements, reprise amortissements dérogatoires…) n'est **pas** repris : ça relève de la compta officielle.

### 27/11/2026 — Compte d'exploitation prévisionnel
- Bouton « Compte d'exploitation prévisionnel » à côté de « Compte réel » : même tableau, même blocs dépliants.
- **Plusieurs budgets prévisionnels** (beaucoup par an) → **onglets** au-dessus du tableau + onglet « + Nouveau budget ».
- Nom de l'onglet **automatique à la création** : « Budget du jj/mm/aaaa » ; **modifiable** (champ « Nom du budget »).
- Onglet **supprimable** (« Supprimer ce budget » + confirmation « Oui, supprimer / Non, garder ») ; impossible de supprimer le dernier.
- **Toutes les lignes de détail sont saisissables**, préremplies **en gris** ; une valeur tapée s'affiche en noir et remplace la grise. Totaux, marge brute, résultat, /ha = toujours calculés.
- Valeur grise de départ : celle de la campagne en cours ; s'il n'y en a pas, celle de la campagne précédente. Ensuite (côté appli) : valeurs du budget précédent.
  → remplacée le 15/12/2026 (voir « Budget prévisionnel : valeurs grises par hectare »)
- Bloc Infos : on saisit **rendement et prix unitaire** (la surface vient de l'assolement, non modifiable) ; **tonnage = surface × rendement** et **ventes nettes de grain = tonnage × prix** sont calculés.

### 27/11/2026 — Livraisons
- Page Livraisons : choix de la culture par gros onglets en haut (nb de bons + tonnage), tableau pleine largeur. **Plus de colonne « valeur estimée »**.
- Chaque ligne : **Modifier** (ouvre le formulaire prérempli, avec la date d'origine) et **Supprimer** (confirmation « Oui, supprimer / Non, garder »).
- Le tableau n'affiche que les **colonnes générales** (Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Observations). Les mesures propres à la culture (poids spécifique, protéines, germés, calibrage, variété, ergot, grêle…) sont dans **« Voir le détail »** (menu « ⋯ »), qui ouvre une fenêtre avec tous les champs de la livraison.
- Formulaire Nouvelle / Modifier livraison : champs **selon la culture**, dans cet ordre :

| Culture | Champs |
|---|---|
| Blé | Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Poids spécifique · Protéines · Germés · Variété · Ergot · Observations |
| Orge d'hiver | Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Poids spécifique · Protéines · Calibrage · Poids calibré · Orgettes · Grêle · Observations |
| Colza | Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Poids spécifique · Grêle · Observations |
| Maïs | Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Observations |

- **Poids net proposé par le calcul, champ modifiable** : poids brut × (1 − impuretés %). Même principe pour poids calibré (net × calibrage %) et orgettes (net − calibré). Formules vérifiées sur BL 2025.
- Autres cultures (orge de printemps, soja, maïs ensilage, luzerne…) : jeu de champs par défaut (Date · N° BL · Poids brut · Impuretés · Poids net · Humidité · Observations) + mesures cochées dans Admin › Cultures.
- Photo du bon retirée du formulaire.
- **02/12 — Champ facultatif** : une livraison peut être rattachée à **un champ** de l'assolement (liste = champs qui ont cette culture dans la campagne, + « Aucun champ »). Colonne Champ dans la liste.
- **Tableau « Rendement par champ »** sous les livraisons de chaque culture : Champ · Surface PAC · Livré net (t) · Rendement (t/ha) ; ligne « Sans champ » pour les livraisons non rattachées ; total de la culture (rendement = livré total ÷ surface totale).

### 27/11/2026 — Ventes
- Page Ventes : mêmes onglets culture que Livraisons (Jachère incluse : elle a des aides PAC et de la paille). Colonnes : Date · Type · Quantité nette · Montant brut · Taxes · Cotisations · Montant net · Total vendu (cumul t) · Part de la récolte vendue · menu « ⋯ » (Modifier / Supprimer avec confirmation). Résumé en haut : quantité vendue, prix moyen (net ÷ quantité), total net.
- Même menu « ⋯ » sur Livraisons (à la place des boutons Modifier / Supprimer).
- **Chaque vente a un type**, qui correspond à une ligne du bloc Chiffre d'affaires du compte d'exploitation : **Vente de grain · Paille / foin · Aides PAC · Indemnité grêle**. Choix par grandes cases à cocher (une seule possible) en haut du formulaire.
- **Une vente = quantité nette (t) + montant brut (€)** ; plus de prix unitaire saisi. Quantité seulement pour la vente de grain.
- **Taxes et cotisations** : 2 champs distincts (peuvent coexister), facultatifs, possibles sur tous les types.
- **Montant net = brut − taxes − cotisations** (calculé) → c'est le net qui alimente le bloc Chiffre d'affaires du compte d'exploitation.
- **Prix = résultat** (montant net ÷ quantité), restitué comme prix moyen (formulaire, page Ventes, ligne « Prix unitaire » du compte d'exploitation).
- Jachère non proposée pour la vente de grain.
- **02/12 — Aides PAC sorties des ventes** : plus de type « Aides PAC » dans Nouvelle vente (reste : Vente de grain · Paille / foin · Indemnité grêle). Bouton **« + Aides PAC »** à côté de « + Nouvelle vente ». Une aide PAC = date (facultative) + **montant**, **réparti par culture au prorata des surfaces PAC de la campagne** (jachère comprise), proposé en gris, **modifiable à la main** : les cultures non modifiées se partagent le reste au prorata ; « Reste à répartir » doit être à 0 ; bouton « Recalculer selon les surfaces ». Les parts apparaissent dans les onglets culture de Ventes (type Aides PAC) ; menu « ⋯ » → « Modifier l'aide PAC » (la suppression se fait dans l'écran de l'aide, avec confirmation). Vérifié : 14 531,84 € au prorata = exactement les montants du FARM 24-25.
- Colonne « Total vendu » renommée **« Cumul vente (t) »**.
- Une vente est comptée dans la campagne affichée (pas déduite de sa date : le grain de la récolte 2025 est souvent vendu après le 1er juillet).

### 27/11/2026 — Achats
- Page Achats : liste = **les lignes de Factures 24-25 telles qu'elles sont dans le fichier** (une ligne = un achat, dates et libellés d'origine). Exemples fictifs de factures multilignes / mixtes affichés **en rose avec [TEST]**, non comptés dans les totaux.
- Page Achats : à gauche « Achats d'intrants » (une ligne par famille, cliquable = filtre) + « Autres achats » (Travaux, Frais généraux) + « Tous les achats ». À droite : liste des factures (Date · Facture · Contenu · Total · menu « ⋯ » Modifier / Supprimer avec confirmation) ; sous la liste, le stock de la famille d'intrants choisie.
- **Facture multiproduit et mixte** : en-tête (date, fournisseur / libellé, n° facture facultatif) + lignes. Chaque ligne a son type **Intrants · Travaux · Frais généraux**, sa famille (liste déroulante), son produit ou libellé, sa quantité, son montant. Bouton « + Ajouter une ligne ». Total de la facture calculé.
- **Intrants** : le produit se **choisit dans une liste** (pas de saisie libre) filtrée par famille, avec recherche. Bouton **« + Nouveau produit »** si absent (nom ; famille et unité reprises de la ligne). Familles sans catalogue (Divers à répartir, Divers, Assurance grêle) → libellé libre.
- **Chaque ligne d'intrant : « Mis en stock » ou « Usage immédiat »**. Usage immédiat → répartition par culture sur la ligne (« Usage par culture ») = l'usage est créé directement. Travaux et frais généraux sont toujours répartis directement.
- Répartition par culture proposée au prorata des surfaces (hors jachère pour intrants/travaux, jachère comprise pour frais généraux), en gris, modifiable ; dès qu'une culture est saisie à la main, les autres passent à 0. « Reste à répartir » affiché.
- **02/12 — Lignes d'intrants : montant produit + taxes** (taxes facultatives) ; **montant total = produit + taxes** (calculé, affiché). C'est le montant total qui sert à la répartition par culture, au total de la facture et au prix moyen pondéré. Travaux et frais généraux : un seul montant.
- **Lignes de coût à quantité nulle** autorisées (quantité facultative). Rattachées à leur achat parent ; elles n'entrent pas dans le prix moyen du produit.
- **Valorisation du stock = prix moyen pondéré** : Σ montants (produit + presta) ÷ Σ quantités, pas de FIFO. **Pour l'instant : un prix moyen unique par campagne** (comme le FARM au 30/06), calculé sur la **campagne courante seulement**. Prise en compte du stock reporté : question ouverte (voir `questions-client.md`).
  → remplacée le 10/12/2026 (voir « Prix moyen pondéré glissant »).

### 27/11/2026 — Stock
- Tableau de stock (page Achats), version actuelle de la maquette : Produit · **Date achat** (ex-« dernier achat ») · Acheté (€) · En stock au 30 juin.
- **À faire plus tard** (retiré de la maquette pour l'instant) : deux colonnes Stock au 31/12 puis Stock au 30/06, et la saisie d'ajustement d'inventaire.
- **31/12 = arrêté comptable** : l'inventaire physique du local de stockage arrive vers le 15 janvier → **saisie d'ajustement d'inventaire** (+/− quantité par produit) pour caler le stock théorique sur le physique. L'ajustement se répercutera sur le stock au 30/06.
- **30/06 = fin de campagne** : le stock est **reporté ligne à ligne, produit par produit**, en stock d'ouverture de la campagne suivante. **Pas de report agrégé par famille** (une ligne unique « semences » est refusée).
- **Écran « Report de stock »** dédié : à concevoir plus tard.

### 27/11/2026 — Erreurs de saisie (tous les formulaires)
- Au clic sur « Enregistrer », si un champ obligatoire est **vide ou à 0** : rien n'est enregistré, le champ passe **en rouge** (bordure épaisse) avec un message dessous, et un bandeau rouge en haut indique le nombre d'erreurs.
- Champs obligatoires :
  - Livraison : date, n° BL, poids brut ≠ 0, poids net ≠ 0 (le poids net proposé par le calcul compte comme rempli).
  - Vente : date, montant brut ≠ 0 ; quantité nette ≠ 0 pour une vente de grain.
  - Achat : date, fournisseur / libellé ; par ligne : produit (intrants avec catalogue) ou libellé, montant ≠ 0 (un avoir négatif est accepté) ; la répartition par culture doit tomber juste (reste à répartir = 0).
- Champs facultatifs (jamais en rouge) : impuretés, qualité, variété, ergot, grêle, observations, taxes, cotisations, n° facture, quantité d'une ligne d'achat.

### 27/11/2026 — Usages (ex-« Travaux » / « Utilisations »)
- **Terminologie** : un **usage** = toute affectation d'un coût aux cultures. 3 sortes : **intrants** (sortis du stock ou usage immédiat à l'achat), **travaux agricoles**, **frais généraux** (= le bloc Frais généraux du compte d'exploitation). Menu « Usages », formulaire « Nouvel usage ». Dans Nouvel achat : destination « Mis en stock » / « Usage immédiat », bloc « Usage par culture ».
- **Page Usages** : onglets Tous · Intrants · Travaux agricoles · Frais généraux ; colonnes Date · Libellé · Origine (sortie de stock / saisi avec l'achat) · € par culture · Total · menu « ⋯ ». Ligne « Total par culture » en bas. Un usage saisi avec un achat se modifie depuis l'achat.
- **Nouvel usage = uniquement une sortie de stock** : on choisit un produit en stock (liste déroulante avec recherche, quantité disponible affichée), la quantité sortie (erreur si vide, 0 ou supérieure au stock), la valeur est calculée au prix moyen pondéré, puis l'usage par culture **comme dans la v1** : cultures à cocher, répartition **en %** ou **dans l'unité du produit** (l, kg…), % proposés au prorata des surfaces des cultures cochées, montant € affiché par culture, « Montant affecté » avec contrôle « tout est réparti ». Un achat utilisé tout de suite, un travail ou des frais passent par Nouvel achat.
- Maquette : vraies répartitions de Factures 24-25 (« à répartir » et frais généraux au prorata des surfaces) ; sorties de stock = exemples [TEST] en rose.

### 27/11/2026 — Admin
- Onglets dans l'ordre : **Parcellaire → Champs → Assolement → Cultures**.
- **Parcellaire** (informatif) : par lieu-dit ; colonnes Section · Commune · **Surface PAC** · **Surface cadastre** · Propriétaire · Fin de bail · Champ · menu « ⋯ ». **Suppression possible seulement si la parcelle n'est rattachée à aucun champ** (sinon « Supprimer » grisé, avec le champ concerné).
- **Surfaces** : une parcelle a une **surface PAC** et une **surface cadastre** (informative). Champs et assolement n'utilisent **que la surface PAC**. Le champ porte la surface PAC, préremplie en gris avec la somme des surfaces PAC de ses parcelles, modifiable. Une parcelle sur plusieurs champs : sa surface PAC est divisée par le nombre de champs (pour le préremplissage seulement). Maquette : surface PAC = ancienne colonne « cadastre » de la v1, surface cadastre = ancienne colonne « MSA ». **Tous les calculs (rendement, /ha, prorata) utilisent la surface PAC des champs.**
- **Champs** : liste **de la campagne affichée** ; un champ = une ou plusieurs parcelles, avec sa surface PAC pour cette campagne (02/12 : une ligne par campagne). Suppression impossible si le champ est utilisé dans l'assolement.
- **Assolement** : un champ ne peut recevoir une culture que s'il est déclaré sur la campagne ; un champ peut avoir plusieurs cultures (ex. Les Courrières colza + maïs en 24/25). Contrôles : total assolement = total des surfaces PAC des champs de la campagne, et par champ somme des cultures = surface du champ.
- **Cultures** : comme la v1 (Affichée / Masquée dans l'assolement, Nouvelle culture avec nom + couleur) **+ les champs de la livraison** : colonne qui liste les champs de livraison de chaque culture (Jachère : pas de livraison) ; pour une nouvelle culture, champs de base toujours demandés + cases à cocher pour les mesures en plus (**poids spécifique, protéines, germés, calibrage, poids calibré, orgettes, variété, ergot, grêle**).
- **Menus déroulants** (menu « ⋯ », listes de produits, détail du contrôle) : un clic ailleurs les ferme.
- **Règle d'interface (toutes pages)** : **pas de texte d'explication dans l'écran, ni de bouton d'aide « ? »** : l'interface doit être claire d'elle-même (libellés, valeurs proposées en gris, erreurs en rouge).

### 27/11/2026 — Nouvelle campagne, formulaires Admin
- **Nouvelle campagne** : dans le menu déroulant de choix de campagne (barre du haut), entrée « + Nouvelle campagne ». Campagne = 1er juillet → 30 juin. Assistant en 3 étapes :
  1. **Champs** : reprend les champs de la campagne précédente (cochés par défaut, décochables) ; **parcelles de chaque champ modifiables** (retirer ✕ / « + Parcelle » avec recherche) ; surface PAC préremplie (celle de N-1, ou somme des parcelles si elles ont changé), modifiable ; « + Nouveau champ ». (02/12 : les champs cochés sont dupliqués en nouvelles lignes pour la campagne.)
  2. **Cultures** : choix des cultures de la campagne (celles de N-1 cochées par défaut).
  3. **Report de stock** : stock restant au 30/06 de chaque produit proposé en gris, quantité reportée modifiable, valeur au prix moyen pondéré.
  Puis « Créer la campagne » → récapitulatif → « Faire l'assolement ».
- **Nouvelle parcelle** : lieu-dit (liste + « nouveau lieu-dit »), section, commune, surface PAC, surface cadastre, propriétaire, fin de bail (facultatif). Erreurs en rouge si vide / 0.
- **Nouveau champ** : nom, parcelles (liste avec recherche, mention « déjà dans : … » si la parcelle est sur un autre champ), surface PAC proposée en gris = somme des surfaces de parcelles (divisée si partagée), modifiable. Créé pour la campagne affichée.
→ « nouveau lieu-dit » remplacé le 14/12/2026 (voir « Lieu-dit et Commune restent des listes (v1) »)

### 27/11/2026 — Corrections ergonomie (relecture)
- **Campagne affichée** sous le titre de chaque formulaire de saisie (livraison, vente, achat, usage).
- **Calculs expliqués en petit** sous les valeurs calculées (ex. « = poids brut × (1 − impuretés) », « = montant brut − taxes − cotisations », « = quantité × prix moyen pondéré », « % proposés au prorata des surfaces »). Pas d'autre texte d'explication.
- **Bouton « Enregistrer »** sur le budget prévisionnel. Admin : **un champ ne se modifie que via « Modifier »** (surface en lecture seule dans la liste) ; pas de bouton Enregistrer sur l'assolement pour l'instant — **mode d'enregistrement de l'assolement à décider**.
- **Toute suppression demande « Oui, supprimer / Non, garder »** (y compris retrait d'une ligne d'assolement et d'une ligne de facture).
- **Nouvel achat en onglets** : un onglet par ligne de facture (libellé + montant, point rouge si erreur) + onglet « + Ajouter une ligne ». Champ **« Total de la facture »** (montant imprimé) obligatoire, contrôlé contre la somme des lignes (✓ égal / ✗ écart). **Usage par culture comme Nouvel usage** : cultures à cocher (par défaut toutes hors jachère pour intrants/travaux, toutes pour frais généraux), répartition en % ou en €.
- **Nouvel usage** : aucune culture cochée par défaut.
- **Dates** : calendrier (sélecteur de date) qui s'ouvre sur le mois en cours.
- **Listes longues (Achats, Usages)** : recherche + tri (date récent/ancien, montant grand/petit, libellé A→Z, famille / sorte).
- **Synthèse arrondie à l'euro** (plus de centimes).
- Écrans **Modifier une parcelle** et **Modifier un champ** (formulaires préremplis).

### 28/11/2026 — Retours Synthèse / Admin
- **Synthèse** : sous la marge brute et sous le résultat, ligne **« en % du chiffre d'affaires »** (= marge ou résultat ÷ total CA de la culture).
- **Prévisionnel** : la **surface PAC n'est pas saisissable** (elle vient de l'assolement) ; rendement et prix restent saisissables.
- **Admin › Cultures** : bouton **« Modifier »** sur chaque culture (sauf jachère) pour **changer les champs de la livraison** d'une culture existante (cases à cocher + Enregistrer / Annuler). **10 couleurs** proposées pour une nouvelle culture.

## Variables / catégories nécessaires

### Par culture × campagne
| Variable | Unité | Origine |
|---|---|---|
| Surface PAC | ha | saisie (assolement) |
| Tonnage livré | t | somme des livraisons |
| Rendement | t/ha | calcul : tonnage ÷ surface |
| Prix unitaire | €/t | calcul : ventes nettes grain ÷ tonnage |

### Chiffre d'affaires — catégories de recettes
1. Ventes nettes de grain (encaissements, plusieurs versements possibles par culture — FARM : RECETTES/1 à /6)
2. Paille / foin
3. Aides PAC (DPB + primes)
4. Indemnité assurance grêle
→ Total chiffre d'affaires

### Intrants — familles (validé 27/11, ordre de l'app)
Engrais · Composts / fientes · Semences · Désherbants · Fongicides · Insecticides · Antilimaces · Autres phytos · Adjuvants · Régulateurs · Glyphosate · Oligos · CaO-MgO / analyse terre · Divers à répartir · Divers · Assurance grêle
(+ « Hors culture » depuis l'import 23/24 : achats d'intrants hors exploitation des cultures, jamais répartis, hors résultat.)
→ Total intrants, Intrants/ha
- Le FARM regroupait « autres phytos / adjuvants / régulateurs » en une ligne : désormais 3 lignes, aussi dans le compte d'exploitation.

### Prestations (Travaux) — familles
Travail du sol · Autres travaux · Travaux divers à répartir · Bonus TSA · Clause gasoil · Récolte
→ Total prestations
- Bonus TSA : **toujours hors culture** (décision du 04/12, « Réponses aux questions client ») : aucun usage, seulement dans la colonne Total ; retiré du résultat via `Campagnes.Bonus TSA non réparti`.

### Frais généraux — familles (ex-« charges fixes »)
MSA · Fermages / baux · Assurances · Téléphone / internet · Centre comptable · Taxes / AFR · Impôts · Divers
→ Total frais généraux
- Bail et Fermages fusionnés en « Fermages / baux » ; « Taxes remembrement » = « Taxes / AFR ».

### Règles de calcul
- Marge brute = Total CA − Total intrants
- Résultat avant impôts = Marge brute − Total prestations − Total frais généraux
- « Par ha » = valeur ÷ surface PAC de la culture
- Prévisionnel : tonnage = surface × rendement ; ventes nettes de grain = tonnage × prix unitaire
- Prorata (repris du FARM) : intrants « à répartir » / glyphosate au prorata surface hors jachère ; frais généraux au prorata surface toutes cultures (jachère comprise).

### Livraison
| Variable | Unité | Cultures |
|---|---|---|
| Date | jj/mm/aaaa | toutes |
| N° BL | texte | toutes |
| Poids brut | kg | toutes |
| Impuretés | % | toutes |
| Poids net | kg (proposé = brut × (1 − impuretés), modifiable) | toutes |
| Humidité | % | toutes |
| Poids spécifique | kg/hl | blé, orge H, colza |
| Protéines | % | blé, orge H |
| Germés | % | blé |
| Calibrage | % | orge H |
| Poids calibré | kg (proposé = net × calibrage, modifiable) | orge H |
| Orgettes | kg (proposé = net − calibré, modifiable) | orge H |
| Variété | texte (ex. Luxeo, Unik) | blé |
| Ergot | % | blé |
| Grêle | % de dégâts noté sur le bon | orge H, colza |
| Champ | lien vers un champ de l'assolement (culture × campagne), facultatif | toutes |
| Observations | texte libre (lieu-dit…) | toutes |

### Vente
| Variable | Détail |
|---|---|
| Type | Vente de grain · Paille / foin · Indemnité grêle (lignes CA du compte d'exploitation ; les aides PAC ont leur propre saisie) |
| Date | jj/mm/aaaa |
| Culture | culture de la campagne (jachère possible sauf grain) |
| Campagne | campagne de rattachement (pas déduite de la date) |
| Quantité nette | t — grain seulement |
| Montant brut | € — saisi |
| Taxes | € — facultatif |
| Cotisations | € — facultatif |
| Montant net | € — calculé : brut − taxes − cotisations |
| Prix moyen | €/t — calculé : net ÷ quantité (affichage) |

### Aide PAC
| Variable | Détail |
|---|---|
| Date | jj/mm/aaaa, facultative |
| Campagne | campagne de rattachement |
| Montant | € |
| Répartition | € par culture ; proposé = montant × surface PAC culture ÷ surface PAC totale de la campagne, modifiable ; Σ = montant |

### Achat (facture)
| Variable | Détail |
|---|---|
| Date | jj/mm/aaaa |
| Fournisseur / libellé | texte |
| N° facture | texte, facultatif |
| Lignes | 1 à n |
| Total de la facture | € — saisi (montant imprimé), contrôlé = Σ montants des lignes |

### Ligne d'achat
| Variable | Détail |
|---|---|
| Type | Intrants · Travaux · Frais généraux |
| Famille | selon le type (listes ci-dessus) |
| Produit | intrants : lien vers le catalogue produits ; sinon libellé libre |
| Quantité | facultative (vide = ligne de coût) ; unité du produit |
| Montant produit | € (intrants) ; « Montant » pour travaux / frais généraux |
| Taxes | € — intrants seulement, facultatif |
| Montant total | € — calculé : produit + taxes (= montant pour travaux / frais) |
| Destination | intrants : Mis en stock / Usage immédiat |
| Répartition | € par culture (utilisé tout de suite, travaux, frais généraux) |

### Produit (catalogue)
| Variable | Détail |
|---|---|
| Nom | texte, unique dans la famille |
| Famille | famille d'intrants |
| Unité | kg, t, l, dose… |
| Prix moyen pondéré | calculé par campagne : Σ montants ÷ Σ quantités |

### Stock (par produit × campagne)
| Variable | Détail |
|---|---|
| Stock d'ouverture | qté + valeur, reportés du 30/06 de la campagne précédente, produit par produit |
| Stock au 31/12 | qté théorique (ouverture + achats − utilisations au 31/12) + ajustements d'inventaire |
| Ajustement d'inventaire | date (31/12), produit, ± quantité, motif facultatif |
| Stock au 30/06 | qté (après ajustements), valorisée au prix moyen pondéré → devient le stock d'ouverture N+1 |

### Usage
| Variable | Détail |
|---|---|
| Date | jj/mm/aaaa |
| Sorte | Intrants · Travaux agricoles · Frais généraux |
| Origine | Sortie de stock (Nouvel usage) ou ligne d'achat (usage immédiat, travaux, frais) |
| Produit | sortie de stock : produit du catalogue en stock |
| Quantité | sortie de stock : ≤ stock disponible |
| Valeur | € — sortie de stock : quantité × prix moyen pondéré ; sinon montant de la ligne d'achat |
| Répartition | € par culture (somme = valeur) |

### Parcelle
| Variable | Détail |
|---|---|
| Section | ex. ZC 22 |
| Lieu-dit, commune | texte |
| Surface PAC | ha (sert aux champs et à l'assolement) |
| Surface cadastre | ha (informative) |
| Propriétaire, fin de bail | texte, date |

### Champ (une ligne par campagne)
| Variable | Détail |
|---|---|
| Nom | texte, identique d'une campagne à l'autre pour le même champ |
| Campagne | 1 |
| Parcelles | 1 à n (une parcelle peut être sur plusieurs champs) |
| Surface PAC | ha — proposée = surface N-1, ou Σ surfaces PAC des parcelles (÷ nb de champs si partagée), modifiable ; référence des calculs |

### Assolement (champ × campagne × culture)
| Variable | Détail |
|---|---|
| Champ | ligne Champs de la campagne |
| Culture | culture affichée |
| Surface | ha ; Σ par champ = surface PAC du champ |
