<!-- Version : 04/12/2026 12:40 (projet compta_airtable_2), + 2 corrections dans le repo le 04/12/2026 (Bonus TSA non réparti, stock d'ouverture). -->
# Schéma Airtable v2 (base « Farm pour mokcup », appI9fdIVEe0h0iaN)

_Construit à partir des maquettes v2 et de `decisions.md`, table par table dans l'ordre des écrans : Admin → Synthèse → Livraisons → Ventes → Achats → Usages. **Campagne pilote : 24/25 uniquement**, contrôlée contre le Google Sheet **« FARM 24-25 »** (27/05/2026 ; les .ods « FARM2425 » sont d'anciennes versions) avant toute autre campagne (25/26 et 26/27 Admin déjà importés, conservés). Principe : privilégier les solutions à une seule table. Coder par ID (les noms peuvent changer). MAJ 02/12/2026._

À faire à la main dans Airtable : supprimer les champs préfixés « À SUPPRIMER – » (Parcellaire, Champs ×3, Achats, Livraisons) ; régler l'affichage (décimales, €, %) des formules / rollups (l'API les crée à 0 décimale, la valeur stockée est exacte).

## Calculs côté app (02/12)

Règle : **pas de champ Airtable pour un calcul simple que l'app fait à l'affichage** (sommes de colonnes, regroupements, ratios d'affichage). Airtable garde les données saisies et les calculs métier déjà en place (rollups Synthèse, Stock produit, contrôles). Calculs faits par l'app :
- Synthèse : **colonne Total ligne par ligne** = somme des cultures (+ Bonus TSA sur Total prestations et Résultat) ; « % du CA » ; arrondi à l'euro.
- Synthèse : **Grain non vendu (t)** = Tonnage livré − Quantité vendue. **Historique** : totaux de la Synthèse, campagne par campagne.
- Livraisons : **Rendement par champ** = Σ poids nets des livraisons d'une ligne d'Assolement ÷ surface de cette ligne ; ligne « Sans champ » ; Cumul vente et part vendue dans Ventes.
- Achats : **montant acheté par famille / Autres achats** de la campagne = Σ `Achats.Montant total` filtrés ; contenu et total d'une facture = lignes de même Clé facture.
- Stock : **stock disponible en cours de campagne** = Ouverture (qté) + quantités des achats « Mis en stock » − Σ `Usages.Quantité` des sorties liées au Stock produit ; valeur d'une sortie = quantité × prix moyen pondéré. Campagne close : `Stock au 30/06`.
- Usages : origine (lien Achat → « saisi avec l'achat » ; lien Stock produit → « sortie de stock ») ; une ligne d'écran = un Achat ou un N° sortie, € par culture en colonnes.
- Budgets : valeurs grises (campagne précédente : montants ÷ surface × surface de cette année, rendement et prix tels quels ; prix = ventes ÷ quantité vendue ; un nouveau budget copie les valeurs tapées du précédent), tonnage = surface × rendement, ventes de grain = tonnage × prix, totaux, marge, résultat, /ha.

## Décision 02/12 : un champ = une ligne par campagne

La surface PAC et les parcelles d'un champ changent d'une campagne à l'autre (petits écarts PAC chaque année, redécoupages : Combe Martin 4 morceaux jusqu'en 2018 puis 21,00 + 0,58 ; Courrières 13,40 → 5,74 + 2,09). Donc la table **Champs a une ligne par champ ET par campagne** (lien Campagne unique). Le **Nom** identifie le même champ d'une année à l'autre (unique au sein d'une campagne). L'assistant « Nouvelle campagne » duplique les lignes de N-1 (surface et parcelles modifiables). Tant qu'il n'a pas fini d'écrire, la campagne a le statut « À venir » et l'app ne la propose pas ; ses lignes de report ont la clé `AANN-Rnn` (decisions.md, 15/12/2026). Noms = ceux des fichiers « Surfaces yyyy » (Combe Martin, Courrières 5,74, Quatre Vingt…).

## Admin

### Campagnes `tblGO9abhrUuxoMRk`
| Champ | ID | Type | Note |
|---|---|---|---|
| Nom | fldeG08gbP0hfjQDQ | texte (primaire) | « 2024 / 2025 » |
| Date de début | fldWhjJFlBJpvEmsx | date | 1er juillet |
| Date de fin | fldqnTOqzKWaWqXlN | date | 30 juin |
| Statut | fld8kBSW90iE54FWd | select : Terminée / En cours / À venir | |
| Année de récolte | fldzDtPUxEgJ77HbD | formule YEAR(Date de fin) | |
| Champs | fldHl6d7zVXajAhgm | lien (inverse Champs.Campagne) | |
| Assolement | fldHxrhk4oWOfdW80 | lien (inverse) | |
| Synthèse | fldKfy92xOrNyZInE | lien (inverse) | colonnes cultures |
| Surface champs (ha) | fldvPFb9LL8Ma9op2 | rollup Σ Champs.Surface PAC | |
| Surface assolée (ha) | fld09FWhSYl77pljS | rollup Σ Assolement.Surface | colonne Total « Surface » ; base du prorata « toutes cultures » |
| Écart assolement (ha) | fldqj2YT7oR8WIB62 | formule | contrôle, doit = 0 |
| Tonnage livré (t) | fld0gCQ2dlE6o6vOE | rollup Σ Synthèse.Tonnage livré | colonne Total |
| Total chiffre d'affaires (€) | fld6K70tekrm7YNtv | rollup Σ Synthèse.Total CA | colonne Total |

Données : 24 campagnes 2003/2004 → 2026/2027 ; 2026/2027 « En cours », les autres « Terminée ». Champs de charges / résultat : voir « Campagnes — colonne Total » plus bas.

### Cultures `tblGq12aSuXEuW6C5`
| Champ | ID | Type | Note |
|---|---|---|---|
| Nom | fld8E4vnRTtViCefU | texte (primaire) | |
| Couleur | fldxTY0nHEcVVnKtk | texte hex | |
| Ordre | fldV7eUUlSjnUH8CG | nombre | Jachère = 99 |
| Affichée | fldUJj2veHXio3MX9 | case | proposée dans l'assolement |
| Se livre | fldaiGSaG5XG09iAX | case | décochée = Jachère |
| Mesures de livraison | fldqPqUY6YFFfXLj1 | multi-select : Poids spécifique, Protéines, Germés, Calibrage, Poids calibré, Orgettes, Variété, Ergot, Grêle | en plus des champs de base |
| Assolement | fldwT6Bg8lvdvOm2q | lien (inverse) | |
| Synthèse | fldh8GGzmX7lucDnO | lien (inverse) | |

Données : Blé (PS, Protéines, Germés, Variété, Ergot), Orge d'hiver (PS, Protéines, Calibrage, Poids calibré, Orgettes, Grêle), Orge de printemps, Colza (PS, Grêle), Maïs, Tournesol, Soja, Luzerne, Jachère. Mesures des cultures hors maquette (orge P, tournesol, soja, luzerne) à préciser.

### Parcellaire `tblBMlJ5nZ6x8ir4R`
| Champ | ID | Type | Note |
|---|---|---|---|
| Section | fldjYEgzf8Z0oObZv | texte (primaire) | « ZC 22 » |
| Lieu-dit | fldfzh8p05uY0RMLW | select | regroupement de l'onglet |
| Commune | fldfbDU4vdgaTEJKq | select | |
| Surface PAC (ha) | fld6mdpxZq0h7i0TC | nombre 4 déc. | = ancienne colonne « cadastre » |
| Surface cadastre (ha) | fldyITZ7fx29UYvLT | nombre 4 déc. | informative, = ancienne colonne « MSA » |
| Propriétaire | fldPPO2YGk7s7rW2z | texte | |
| Fin de bail | fldDLQ0I3ON9PLjhP | date | facultatif |
| Note | fldN0QNSmjuZcbnj1 | texte long | trace d'import |
| Champs | fld0ixdKn57Klt5hy | lien (inverse) | |
| Nb champs | fldDvAcYOCh92SJEY | count (toutes campagnes) | 0 = suppression possible |
| ~~À SUPPRIMER – Part PAC par champ~~ | fldxgWLZNHkxcoUGJ | | obsolète |

Données (39 parcelles) : ancienne base « Gestion ferme » recoupée avec PARCELLAIRE Exploitation. Corrections : ZC 40 MSA 0,108 ; ZB 35 / ZB 36 / ZC 45 → GFA (31/07/24) ; fins de bail ZO 22, C 194, C 199, A 01 ; 4 parcelles Bolopion (bail 2026-2034) ; « Échange Guyard » (section inconnue). À vérifier (Note) : ZA 04 et ZC 46 « sorties 12/18 » mais Montant / Courrières cultivés ; La Perrode 0,54 vs 0,64 vs 0,56 ; ZB 23 dans aucun champ.

### Champs `tbltXrxdxsukJnY1X` — une ligne par champ × campagne
| Champ | ID | Type | Note |
|---|---|---|---|
| Nom | fldJLtRqxHCfBOt3g | texte (primaire) | unique dans la campagne |
| Clé import | fldW941HvZ8PTj9WB | texte | « Nom-Année de récolte », écrite par le script d'import (vide si saisi dans l'app) |
| Campagne | fldFtodqXkL5PV0XV | lien → Campagnes | une seule |
| Parcelles | fldxpcoC2Duj4aenE | lien → Parcellaire | de cette campagne |
| Surface PAC (ha) | fldZ7YBXgUbpWMIp5 | nombre 4 déc. | **référence des calculs** (Surfaces yyyy) |
| Note | fldPl9lrYNaRvctub | texte long | source |
| Assolement | fldR4bDFwmTZ6aXcG | lien (inverse) | |
| Nb assolements | fld9lAFwvXb2hgmZO | count | > 0 = suppression impossible |
| Surface assolée (ha) | fldVjNYOrYjqJWvhh | rollup Σ Assolement.Surface | |
| Écart assolement (ha) | fldpJ9kUhhXaci9wK | formule | contrôle, doit = 0 |
| Livraisons | fld7B64rITR2xUXIC | lien (inverse) | |
| ~~À SUPPRIMER – Livré net (t)~~ | fldJPTBbmXJdgsvXH | | rendement par champ calculé par l'app via Livraisons.Assolement |
| ~~À SUPPRIMER – Rendement (t/ha)~~ | fldcbHSNC1z0qU9R5 | | idem |
| ~~À SUPPRIMER – Surface PAC proposée~~ | fld1P9nAfVqxI7M08 | | obsolète (préremplissage côté serveur) |

### Assolement `tbllGgoWcxiRNeZqU`
| Champ | ID | Type | Note |
|---|---|---|---|
| Clé | fldequDa0MPJvAGLZ | texte (primaire) | « Champ-Année-Culture », écrite par app / import |
| Champ | fldnvx7KCZdMVXt33 | lien | ligne Champs de la même campagne |
| Campagne | fldgPnqZPfSgCce5A | lien | 1 seule |
| Culture | fldMImYZJiVhG64mU | lien | 1 seule |
| Surface (ha) | fldbzM4jqrglkGqyY | nombre 4 déc. | ≠ 0 |
| Note | fldzCrNzB8avzaAB0 | texte long | |
| Année de récolte | fldfFKRWv6fdWynJj | lookup Campagne | |
| Surface PAC du champ (ha) | fldFc6XRmtb5Oii4U | lookup Champ | |
| Synthèse | fldANkch6dUCfm5rJ | lien → Synthèse | **écrit par l'app / l'import** à la création (culture × campagne) |
| Livraisons | fld2NRSXIg2QtUJw1 | lien (inverse Livraisons.Assolement) | tableau « Rendement par champ » |

## Synthèse `tbl4gqA9wZ88pXOrT` — compte d'exploitation, une ligne par culture × campagne

Colonne de l'écran = une ligne ; colonne Total = champs de Campagnes. Charges et résultat : voir « Synthèse — charges et résultat » plus bas.

| Champ | ID | Type | Note |
|---|---|---|---|
| Clé | fldkczl5SR8fdiCkp | texte (primaire) | « Blé-2025 », unique |
| Culture | fld3RV1rbkbC9PRZO | lien | 1 seule |
| Campagne | fld43gF4rn5KyHXsK | lien | 1 seule |
| Assolement | fldLs8KhfH3IyjMGw | lien | |
| Nom culture / Couleur / Ordre / Se livre | fld2EnFtkpGjB52ZP / fldBPE0nAtHiJve9d / fldEqmfhCTLNJa45r / fldYSJGuMob8mvCEj | lookups Cultures | en-têtes, tri, filtre |
| **Infos** | | | |
| Surface PAC (ha) | fldoSKJHRFBrdiiCT | rollup Σ Assolement.Surface | |
| Livraisons | fldWRJuYwfG15WC7j | lien (inverse) | |
| Nb livraisons | fldQaKRdh3GDffWKt | count | onglets Livraisons |
| Tonnage livré (t) | fld8b1l5jSXmF69X6 | rollup Σ poids nets ÷ 1000 | |
| Rendement (t/ha) | fldwf8cPfDp6x2YXh | formule | vide si pas de livraison |
| Prix unitaire (€/t) | fldkGOXQlvdD4Dtv9 | formule | ventes nettes grain ÷ tonnage livré (sinon ÷ quantité vendue) |
| **Chiffre d'affaires** | | | |
| Ventes | fld349U6K15v950bq | lien (inverse) | |
| Ventes nettes de grain (€) | fldpaB5DJEMbvjLMt | rollup Σ net, type grain | |
| Paille / foin (€) | fldXYDzlcxVGwYmsd | rollup Σ net, type paille | |
| Aides PAC (€) | fldC4JKzBBz5B1BUh | rollup Σ net, type aides PAC | |
| Indemnité grêle (€) | fldMFx85UdQpad8DZ | rollup Σ net, type grêle | |
| Total chiffre d'affaires (€) | fldsDxtuxIznGtblk | formule | = TOTAL VENTES du FARM |
| **Écran Ventes** | | | |
| Quantité vendue (t) | fldxBaSpWLxVABDMH | rollup Σ quantités, type grain | résumé |
| Part de la récolte vendue | fldG4FflxY0kb7Hbc | formule ratio | vendue ÷ livré |

Écran Ventes : colonne « Cumul vente (t) » et part par ligne = calcul d'affichage côté app (cumul progressif impossible dans Airtable).

### Synthèse — charges et résultat (ajout 02/12)

Toutes les charges viennent de **Usages** (lien inverse `fldaqnHICR616zqbW`), rollups Σ Usages.Montant filtrés sur Usages.Sorte (totaux) ou Usages.Famille (lignes de l'écran).

| Champ | ID | Type | Note |
|---|---|---|---|
| Total intrants | fldqhjIDzpJkLaD5G | rollup, Sorte = Intrants | |
| Total prestations | fldjGIakUCobjtEl6 | rollup, Sorte = Travaux agricoles | |
| Total frais généraux | fldEDDWStLaNhbzjI | rollup, Sorte = Frais généraux | |
| Marge brute | fldHPIm2dMLpUx5NN | formule Total CA − Total intrants | |
| Intrants par ha | fldkyJyS42454VqCI | formule | |
| Budget valeurs | fldZttkKVeyUrROAG | lien (inverse Budget valeurs.Synthèse) | |
| Marge brute par ha | fldzQFr76xi7XE1eZ | formule | |
| Résultat avant impôts | fldk12FClE03DvRir | formule CA − intrants − prestations − FG | |
| Résultat par ha | fldZq5MPsJEfIXlu9 | formule | |
| Intrants par famille | Engrais fld55OQAC4p0jjdmL · Composts / fientes fld56DxXMRYfWadOF · Semences fldxHuokX8i67u9F8 · Désherbants fldFzbrEOvJSh7U2T · Fongicides fldNUjQhKFsByCNfC · Insecticides fld7nOau7C7WAZhIH · Antilimaces fldL7pO4CunmlgLNd · Autres phytos fldkF9PSUu70hImJ8 · Adjuvants fldzTcwSUvffmSLkY · Régulateurs fld5WERLzxaFJyBgs · Glyphosate fldQ0GtERQCOhbe9G · Oligos fldtUVdz7OJMxPpUg · CaO-MgO / analyse terre fldOiSMukPeQSqiX0 · Divers à répartir fld2qneFFdz6blwfe · Divers intrants (famille « Divers ») fldS4Kw0YYxPpeY2W · Assurance grêle fldTDzEQTOF0loRux | rollups par famille | |
| Prestations par famille | Travail du sol fldV0E1KkkyG6l2Cf · Autres travaux fldG4uNNcK4mOzzKh · Travaux divers à répartir fldjX5brT9Xrus57l · ~~À SUPPRIMER – Bonus TSA~~ fldtnwSyCH5EmoswR · Clause gasoil fld1ifAh8cShjw4Hs · Récolte fld2VdwvGAuyUs6HV | rollups par famille | Bonus TSA toujours hors culture (décision 04/12) : colonne Total seulement, `Campagnes.Bonus TSA non réparti` |
| Frais généraux par famille | MSA fldLPVJlJdZykv3Fs · Fermages / baux fldpNJwmHG76ObDvH · Assurances fldObUo6nonwTJrTi · Téléphone / internet fld9Nldkk6v8zYEdk · Centre comptable fldC5VVSVb4VLz90o · Taxes / AFR fldUpSgPlANeuAfyf · Impôts fld9o3NTRhChY5vCA · Divers frais généraux fldi6OMXaVywXn5lk | rollups par famille | |

% CA : calcul d'affichage côté app (= ligne ÷ Total CA).

### Campagnes — colonne Total (ajout 02/12)

| Champ | ID | Type | Note |
|---|---|---|---|
| Achats | fldOUtPm0OGjQgQCr | lien (inverse Achats.Campagne) | |
| Total intrants | fldVq9g1bif2FArHC | rollup Σ Synthèse | |
| Total prestations cultures | fld83X7fXzHt1XzOI | rollup Σ Synthèse | hors Bonus TSA |
| Total frais généraux | fld1lBhQppFlfuIDI | rollup Σ Synthèse | |
| Bonus TSA (montant total) | fld8oR1Ff9mRM41Qa | rollup Σ Achats.Montant produit, Famille = Bonus TSA | info (réparti ou non) |
| Résultat cultures | fldUfPoXmxHHMIbNP | rollup Σ Synthèse.Résultat | |
| Bonus TSA non réparti | fldL1DPaxFJjDjymd | rollup Σ Achats.Reste à répartir, Famille = Bonus TSA | part hors culture = tout le Bonus TSA, toutes campagnes (décision du 04/12) |
| Résultat avant impôts | fldcbmBU6RGzReaLX | formule Résultat cultures − Bonus TSA non réparti | = « Total » du FARM |


## Produits `tbliwVy0B59PsIgWI` — catalogue des intrants (toutes campagnes)

| Champ | ID | Type | Note |
|---|---|---|---|
| Nom | fldkKUdvtZKTOxLQk | texte (primaire) | nom commercial sans conditionnement, unique dans la famille |
| Famille | fldKrDR3abmvc4tTq | select : 13 familles d'intrants avec catalogue | pas de produit pour Divers à répartir, Divers, Assurance grêle |
| Unité | fldeLksm8502awmBU | select : kg / t / l / dose / u | les quantités d'achat et de stock sont dans cette unité |
| Note | fldIt4JHQsjCQsHI0 | texte long | conventions (packs…) |
| Stock produit | fld95mJZOzbtdhHi7 | lien (inverse) | une ligne par campagne |

Données : 68 produits créés depuis les libellés 24/25. Packs = un produit, quantité = 1er produit (question client n° 9). « Avadex 50 litres » = Avadex 480.

## Stock produit `tbld9pP5QA7hf9ZMr` — un produit × une campagne

Créée par l'app au premier achat (ou report) du produit dans la campagne ; `Achats.Stock produit` est écrit par l'app (le produit de la ligne d'achat se lit par lookup).

| Champ | ID | Type | Note |
|---|---|---|---|
| Clé | fldcqjRTBQ4XCCvKE | texte (primaire) | « Produit-Année de récolte » |
| Produit | fldnyQXWq3DYPzx7u | lien | 1 seul |
| Campagne | fldyj3d4YlySx1M4B | lien | 1 seule |
| Achats | fldoSPlLa9cl0iOKn | lien (inverse Achats.Stock produit) | lignes d'achat + lignes Report stock |
| Famille / Unité | fldHXDewiXPjZvU6P / fldaJAPNSSp54lkp8 | lookups Produit | |
| Ouverture (qté) / (€) | fldpdFSwwzDfZ6rjg / fldDYJeTESexBij3M | rollups Achats Type = Report stock | stock d'ouverture |
| Acheté (qté) / (€) | fldcNr0Npp0lMdIUE / fldhEKpIVD3jqdJsU | rollups Type = Intrants | (€) inclut les lignes de coût sans quantité |
| Acheté avec quantité (€) | fldwKiLPv6nRoIszN | rollup Type = Intrants et Quantité non vide | base du prix moyen |
| Prix moyen pondéré (€/unité) | flddY5Bvw1onkQu0i | formule | (ouverture € + acheté avec qté €) ÷ (ouverture qté + acheté qté) : stock reporté compris (décision 04/12, question client n° 1) |
| Disponible (qté) / (€) | fldALe7qWSQipdTwV / fldGDWIlND83p0ZJb | formules ouverture + acheté | |
| Stock au 30/06 (qté) / (€) | fldfqggwWgVllLdhX / fldKdqvNCz55TTBMo | rollups Σ Achats.Stock au 30/06 | (€) = valeurs saisies ligne par ligne, comme le fichier Factures |
| Stock au 30/06 au PMP (€) | fldUi7sag0RDjfnRo | formule qté × prix moyen | règle de l'app ; info / contrôle |
| Utilisé (qté) / (€) | fldju6BBMwCdpP4ib / fldP3f8zOWx2S3066 | formules disponible − stock | |
| Dernier achat | fldsQAThFDl0cvS71 | rollup MAX Date, Type = Intrants | vide = seulement du report |
| En stock | fldG22khGdudWlADJ | formule 1/0 | stock au 30/06 > 0 |

Campagnes : `Stock d'ouverture (€)` fldC4O6fYLQ6Pci34, `Stock au 30/06 (€)` fldUnYfAvImShc6W9, `Nb produits en stock au 30/06` fldSOXHemJF9faJtN, lien `Stock produit` fldJg1OT3uSncVkS4. **Contrôle du report** quand on importe une campagne plus ancienne : `Stock au 30/06 (€)` de N-1 = `Stock d'ouverture (€)` de N (et produit par produit). `Stock d'ouverture (€)` et `Stock au 30/06 (€)` ne comptent que les lignes rattachées à un Stock produit : un coût reporté sans produit (ex. sacs TSA 22/23) reste en Report stock, réparti sur les cultures, hors stock d'ouverture (décision du 04/12).

Contrôle 24/25 (02/12) : ouverture 4 953,94 € (30 lignes de report) ; acheté 48 635,31 € ; stock au 30/06/25 5 695,28 € = fichier ; utilisé 47 893,97 € ; 33 produits en stock. Avec la règle de l'app (qté × PMP), écarts surtout sur Kardix + Quibilium (pack) et Agave (stock 17 l + 20 l valorisés ligne par ligne dans le fichier).

## Achats `tbl13No7zhEgrJcNL` — une ligne = une ligne de facture (en-tête répété)

| Champ | ID | Type | Note |
|---|---|---|---|
| Libellé | fldrmiuHyW5PqSpYX | texte (primaire) | |
| Clé facture | fldA8hIkiaA0VvTuC | texte | regroupe les lignes d'une facture ; import « 2425-NNN » |
| Campagne | fldBexOpZEOFSi2RN | lien | |
| Date | fldmxhOIr70EcVxCq | date | |
| Fournisseur | fld2hTz7iYlk2Yn59 | texte | |
| N° facture | fldF2su1ZJo0mjVjN | texte | |
| Total facture | fldKFRN1naNKZ2q7X | € | |
| Type | fldPyCbjF91QZsG8n | select : Intrants / Travaux / Frais généraux / Report stock | |
| Famille | fldE9ZB9jtO5qsack | select (30 familles, mêmes noms que Usages.Famille) + « Hors culture » (intrants jamais répartis, hors résultat) | |
| Stock produit | fldSEU6pRzmNbueKS | lien → Stock produit | intrants avec catalogue et Report stock ; écrit par l'app |
| Quantité | fldYheZmmpEyzvtJE | nombre 3 déc. | unité du produit ; vide = ligne de coût (n'entre pas dans le prix moyen) |
| Stock au 30/06 (qté) | fldA7I8imcKO95nnF | nombre 3 déc. | |
| ~~À SUPPRIMER – Unité~~ | fldehJT0Dow1wJF0f | | remplacé par Produits.Unité |
| Montant produit | fldmgI6TrPgGiVhLD | € | HT |
| Taxes | fldwRMB6Ez8IfPCja | € | |
| Montant total | fldaC5JwWiJbf31Vj | formule produit + taxes | répartition, prix moyen |
| Destination | fldsx5J1GPlVLJzTx | | |
| Stock au 30/06 (€) / Stock texte | fldR7Mj49ScRVxFSq / fldQpirfF7AOANlbz | | |
| Note | fldCzSQuIGwyoLmJq | texte long | traces d'import |
| Usages | fld1jLAwLIqvE4bPq | lien (inverse) | |
| Réparti | fld8VDnxUYFx7sSrp | rollup Σ Usages.Montant | |
| Reste à répartir | fldYtgQ5BgAWnhO3X | formule produit + taxes − réparti − stock | contrôle ; ≠ 0 = à compléter (sauf Bonus TSA) |

## Usages `tblLNPqgxxn627qMD` — une ligne = la part d'un achat affectée à UNE culture

| Champ | ID | Type | Note |
|---|---|---|---|
| N° | fldrBgF1arhh4joUo | autonumber (primaire) | |
| Clé import | fldLfmrRFxg1vT2hY | texte | « Clé facture-Culture », script d'import |
| Achat | fld7MxebGqPWQL4c3 | lien | usage saisi avec un achat (usage immédiat, travaux, frais) |
| Stock produit | fldJSHjxUg79auBtv | lien → Stock produit | sortie de stock (Nouvel usage) ; inverse Stock produit.Usages fldYddcpjS5d82cPJ |
| N° sortie | fldDZjZyXijEcJUd3 | texte | regroupe les lignes d'une même sortie (« S-2026-0001 »), écrit par l'app |
| Synthèse | fldV6s1FizBOvd8gJ | lien | culture × campagne |
| Sorte | fldsXg0FOIIEKnUcO | select : Intrants (selokhmLTRFPc53nk) · Travaux agricoles (sel633qrrt1e0g20D) · Frais généraux (sel53P4W8w2H00U86) | |
| Famille | fldkAKlPP9ixbXxqL | select 30 familles | pilote les lignes de la Synthèse |
| Date / Quantité | fldx11Fjd9ngpcoIa / fldB1xDXO88ERUpdb | | quantité : sortie de stock, part de la culture dans l'unité du produit |
| Montant | fldjem1qczny7DeMr | € | |
| Mode | fldUo0C8TRTC4uzi4 | select : Saisi / Prorata surfaces | |
| Note | fldUZkViIZc9Y8RCV | texte long | |

Règles de prorata : intrants « à répartir » → surfaces hors jachère (58,80 ha) ; frais généraux → toutes cultures dont jachère (63,98 ha) ; arrondi au centime, reste sur la dernière culture.

## Contrôle 24/25 charges & résultat vs « FARM 24-25 » (02/12)

Import : 167 achats (2425-001 → 167), 455 usages.

| | Blé | Orge H | Colza | Maïs | Jachère | Total |
|---|---|---|---|---|---|---|
| Intrants | 17 261,87 | 11 569,33 | 15 644,79 | 5 991,20 | 161,29 | 50 628,48 ✔ |
| Prestations | 8 385,06 | 6 060,33 | 6 245,85 | 3 292,16 | 137,50 | 24 120,90 + Bonus TSA 1 518,45 ✔ (24 120,88 avant le 10/12) |
| Frais généraux | 6 597,92 | 4 790,97 | 4 546,40 | 2 042,38 | 1 583,72 | 19 561,39 ✔ |
| Résultat | −2 399,80 | 7 054,08 | 7 423,76 | −3 258,94 | −542,17 | **6 758,48** (= FARM ; 6 758,50 avant la correction des centimes du 10/12/2026) |

Écarts : Stockholm 178,50 € porté sur blé (facture, **gardé sur le blé — décision 02/12**) alors que le FARM le met sur maïs → blé −178,49 / maïs +178,45 vs FARM ; quelques centimes d'arrondi de prorata (Clause gasoil, Quad antilimace : 0,01 € non réparti, comme le FARM → corrigé le 10/12/2026 : centime mis sur la dernière culture, Maïs et Colza).

## Budgets `tblZEM9YLqhscQddg` — un budget prévisionnel = un onglet

| Champ | ID | Type | Note |
|---|---|---|---|
| Nom | fldt2uOxZXwPvKH8c | texte (primaire) | « Budget du jj/mm/aaaa » à la création, modifiable |
| Campagne | fldvZoWeWf1yuQUFK | lien | 1 seule |
| Date de création | fldNH2efGqnOt4yG5 | date | écrite par l'app |
| Budget valeurs | fldUbyrplelBFqflw | lien (inverse) | |

Campagnes : lien inverse `Budgets` fldWsMYNKBX1m1dgS.

## Budget valeurs `tbl7KoBzqRcqRaybw` — une valeur tapée (budget × culture × poste)

Valeurs saisies (en noir) : supprimer la ligne = revenir à la valeur grise. Budget enregistré : ses valeurs grises et ses surfaces sont gardées aussi, avec une Clé finissant par `-figé` (surface : `…-Surface-figé`, Poste vide) ; ne pas les modifier à la main.

| Champ | ID | Type | Note |
|---|---|---|---|
| Clé | fldEbE5VmMpUViW8z | texte (primaire) | `<ID du budget>-<ID Synthèse ou Total>-<Poste>`, unique (écrite par l'app) |
| Budget | fldGY64U0dggQh9ef | lien | 1 seul |
| Synthèse | fldCNDJDRcBeAPHom | lien | culture × campagne ; vide pour Bonus TSA (colonne Total) |
| Poste | fldYyUqm2QhUPaVGY | select : Rendement (t/ha), Prix unitaire (€/t), Paille / foin, Aides PAC, Indemnité grêle, 16 familles d'intrants, 6 de prestations, 8 de frais généraux | surface non saisissable |
| Valeur | fldpJaRTdbmbOKfmw | nombre 2 déc. | |

## Import par script (02/12)

Lots JSON `data/import/lot_xxyy.json` chargés par `scripts/import/import_lot.py` (repo). Clé d'upsert par table (dans le script, `KEYS`) : Campagnes.Nom · Cultures.Nom · Parcellaire.Section · Champs.Clé import · Synthèse.Clé · Assolement.Clé · Livraisons.N° BL · Ventes.Clé import · Produits.Nom · Stock produit.Clé · Achats.Clé facture · Usages.Clé import. Champs écrits par **nom** (vérifiés contre le schéma avant écriture : un renommage arrête l'import). Contrôles après écriture = totaux attendus du FARM (`controles` du lot).

Lot 19/20 (04/12) : 14 champs, 14 assolements, 5 Synthèse, 24 BL, 31 ventes, 19 nouveaux produits, 62 Stock produit, 175 achats, 405 usages.

Lot 20/21 (04/12) : 14 champs, 14 assolements, 4 Synthèse, 22 BL, 27 ventes, 12 nouveaux produits, 59 Stock produit, 170 achats, 398 usages.

Lot 23/24 : 15 champs, 15 assolements, 5 Synthèse, 20 BL, 27 ventes, 14 nouveaux produits, 58 Stock produit, 169 achats + correction Lambdastar 24/25 (2425-042 modifiée, 2425-R31 créée, usage colza rattaché au report), 477 usages.

## Livraisons `tblaa8C7XfuJ55PtX` — une ligne = un bon

| Champ | ID | Type | Note |
|---|---|---|---|
| N° BL | fldFDFU2UCbeTMtD0 | texte (primaire) | obligatoire |
| Synthèse | fldDucyQuASD1gHnM | lien | culture × campagne, obligatoire |
| Date | fldCFgxCKqu2ap5BP | date | obligatoire |
| Assolement | fldV3WFY5F5AHcMPA | lien → Assolement | facultatif : champ × culture de la campagne (« Aucun champ » = vide) |
| ~~À SUPPRIMER – Champ~~ | fldXTdO1k0OMMGZlv | | remplacé par Assolement |
| Poids brut (kg) | fld8aSYTJGeygJ3kY | nombre | obligatoire ≠ 0 |
| Impuretés (%) | fld0DUeN7he7adPOL | nombre (en %) | |
| Poids net (kg) | fldjqKApxolIzOxYT | nombre | obligatoire ≠ 0 ; proposé = brut × (1 − imp.) |
| Humidité (%) | fldNwfn1TmfOnZpja | nombre | |
| Poids spécifique (kg/hl) | fldopEqWdammOUktM | nombre | |
| Protéines (%) | fldZSsvTUFhg4WTwi | nombre | |
| Germés (%) | fldzhNj6SqHDqH7FQ | nombre | |
| Calibrage (%) | fldSA5lqvdNSUwFZS | nombre | |
| Poids calibré (kg) | fldL5GuoMOcxI7uw6 | nombre | proposé = net × calibrage |
| Orgettes (kg) | fldZwFlERVR87waRR | nombre | proposé = net − calibré |
| Variété | fld3EwM69bC5zW9P3 | texte | mesure « Variété » |
| Ergot (%) | fldLcHWgshtfcMtnw | nombre | mesure « Ergot » |
| Grêle (%) | flda4zyzmqKlFVQyQ | nombre | mesure « Grêle » (dégâts notés sur le bon) |
| Observations | fldfB58Xnv6Bnf3fG | texte long | lieu-dit, remarques |

Mesures de livraison : complétées au fil de l'eau si on en découvre d'autres dans les BL (nouveau champ ici + nouvelle option dans Cultures.Mesures de livraison).

## Ventes `tblPXiSnWMLyC1asi` — une ligne = une vente ou la part d'une aide PAC pour une culture

| Champ | ID | Type | Note |
|---|---|---|---|
| N° | fldd3szi5vwUFBRtJ | autonumber (primaire) | |
| Clé import | fldfzVoHDr0lnXRSF | texte | ex. « V2024-Blé-01 », script d'import |
| Synthèse | flde33a6MbRa9WtlI | lien | culture × campagne, obligatoire |
| Type | fldGMAAmmwFdvpZ6q | select : Vente de grain (sel1xQ1x8v090Ki1N) · Paille / foin (selFPnmUZLX1eUmrq) · Indemnité grêle (seljMYsAVN5Gcc3kq) · Aides PAC (selboILArn0LAfxed) | |
| Date | fld8Gfpl827XCSCcu | date | |
| Quantité nette (t) | fldRyn0z2E0tXkhsp | nombre 3 déc. | grain seulement |
| Montant brut (€) | fld5vobUV1yuoDuic | € | ≠ 0 |
| Taxes (€) | fldxbjfvCSJu01yfk | € | facultatif |
| Cotisations (€) | fld5TciVbTFzOW1fb | € | facultatif |
| Montant net (€) | fldSCv8AFwnk4k1NW | formule brut − taxes − cotisations | alimente le CA |
| Prix (€/t) | flde7DJr5vtg9eTmc | formule net ÷ quantité | affichage |
| N° aide PAC | fldIdLHWJ03q3QoHC | texte | regroupe les parts d'une aide (« PAC-2025-1 ») ; montant total de l'aide = Σ des parts (app) |
| Note | fldJhkXqI0jEjSi6K | texte long | |

## État des données 24/25 (02/12) — contrôle CA vs « FARM 24-25 »

| | Blé | Orge H | Colza | Maïs | Jachère | Total |
|---|---|---|---|---|---|---|
| Surface (ha) | 21,58 | 15,67 | 14,87 | 6,68 | 5,18 | 63,98 ✔ |
| Livré (t) | 153,351 | 85,755 | 55,889 | — (pas de BL) | — | 294,995 ✔ BL 2025 |
| Prix unitaire (€/t) | 160,08 | 156,28 | 482,53 | 143,12 | | ✔ |
| Ventes nettes grain | 24 548,65 | 13 401,56 | 26 968,36 | 6 549,57 | | ✔ |
| Paille / foin | 394,91 | 286,76 | | | 163,80 | 845,47 ✔ |
| Aides PAC (DPB) | 4 901,49 | 3 559,14 | 3 377,44 | 1 517,23 | 1 176,54 | 14 531,84 ✔ |
| Indemnité grêle | | 12 227,25 | 3 515,00 | | | 15 742,25 ✔ |
| **Total CA** | **29 845,05** | **29 474,71** | **33 860,80** | **8 066,80** | **1 340,34** | **102 587,70** ✔ |

Ventes de grain = contrats de « Prix Moyens Réalisés » (date, quantité, brut = quantité × prix) + **une ligne « AJUSTEMENT IMPORT » par culture** (sans quantité) = encaissé FARM − contrats : blé +97,35 ; colza −217,97 ; orge H −165,51 ; maïs −1 159,38 (question client n° 5). Paille, grêle, aides PAC : sans date (FARM).

Autres campagnes : Admin seul (25/26 : 17 champs, 75,33 ha, « Autre 1,00 ha » soja à identifier ; 26/27 : 16 champs, 74,32 ha). 2004 → 2024 à faire après validation 24/25.

Livraisons 2025 sans champ (observations ambiguës) : « Puisot/Quatre Vingt » (orge), 2 × « Montant/Courrières » (colza). Blé rattaché à « Combe Martin » (21 ha). Grêle « 57/52 % » du bon Puisot/Quatre Vingt laissé en observation.

Parcelles des champs à vérifier : Montant (2,34 ha de parcelles connues pour 3,96 déclarés), Cerisier (8,32 pour 7,40), Courrières 5,74 (ZC 45 + ZC 44 déduits).
