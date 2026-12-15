<!-- Version : 04/12/2026 12:40 (préparé dans le projet compta_airtable_2 ; remplacer le fichier entier, ne pas fusionner) -->
# Écarts entre la base et les fichiers de synthèse (FARM) — et anomalies des données

_Liste tenue à chaque import de campagne (MAJ 07/12/2026 : 18/19 à 13/14, puis 25/26). « Base » = ce que calcule Airtable (Synthèse / Campagnes) ; « FARM » = fichier FARM de la campagne. Écart = base − FARM. MAJ 04/12/2026._

**Question close le 14/12/2026 (client : pas besoin de combler quelques dizaines d'euros ; aucune ligne [ECARTS])** — ancienne question : faut-il combler les écarts par des lignes fictives marquées **[ECARTS]** pour que la base retombe exactement sur chaque FARM, culture par culture ? Aujourd'hui, seules les ventes de grain sont recalées (lignes « AJUSTEMENT IMPORT »). Si oui : les lignes AJUSTEMENT IMPORT deviennent des lignes [ECARTS], et on en ajoute pour les autres écarts ci-dessous ; si non : les écarts restent documentés ici.

## 1. Écarts de montants

### Ventes de grain : contrats (Prix Moyens Réalisés) ≠ encaissé (FARM) — recalées par « AJUSTEMENT IMPORT »

Une ligne par culture et par campagne, sans quantité, montant = encaissé FARM − contrats. Le CA de la base = FARM, mais ces montants ne viennent d'aucune pièce.

| Campagne | Blé | Orge d'hiver | Colza | Orge de printemps | Maïs | Tournesol |
|---|---|---|---|---|---|---|
| 24/25 | +97,35 | −165,51 | −217,97 | | −1 159,38 | |
| 23/24 | +58,09 | **−694,32** | −303,15 | −56,10 | | |
| 22/23 | −242,81 | −368,05 | −214,47 | | | −40,69 |
| 21/22 | −168,64 | −473,60 | −196,67 | | | |

L'écart orge d'hiver 23/24 est beaucoup plus gros que les autres (vente manquante, prix d'un contrat faux, réfaction ?).

### 25/26 — campagne en cours (résultat base −7 939,28 / FARM 25-26 du 12/11/2026 −8 639,31, +700,03)

| Écart | Montant | Cause |
|---|---|---|
| Ventes : contrats − encaissé FARM (pas d'ajustement, campagne en cours) | blé +109,89 ; orge d'hiver +321,69 ; colza +225,47 ; soja +42,99 → **+700,03** | contrats pas encore encaissés au 12/11/2026. |
| Blé : 52,558 t pas encore vendues | rien d'importé | résultat blé très négatif (−8 473 €), comme le FARM. |
| Surfaces par culture | totaux identiques | base : surfaces PAC 2026 (blé 15,81, soja 11,35) ; FARM : blé 15,76, soja 10,60 → frais généraux et « à répartir » répartis un peu différemment. |
| Intrants à répartir du FARM | — | le FARM ajoute une part soja (73,55 € de divers, 88,81 € de glyphosate) sans la retirer des autres cultures (somme des colonnes 56 353,65 € pour un total de 56 191,30 €). |
| Familles | — | Propyzaflash (115,76 €, colza) : autres phytos dans la base (catalogue), désherbants au FARM ; Metcoaxess (172,86 €, colza) : fongicides dans la base, insecticides au FARM. |

### 24/25 (résultat base 6 758,50 / FARM 6 758,48)

| Écart | Montant | Cause |
|---|---|---|
| Stockholm (fongicide) | blé +178,50 de charges, maïs −178,50 | facture : blé ; FARM : maïs. Décision 02/12 : on garde la facture. |
| Arrondis de prorata | quelques centimes par culture, +0,02 au total | base : arrondi au centime par ligne ; FARM : toutes décimales. |

### 23/24 (résultat base −1 516,32 / FARM −1 516,33)

| Écart | Montant | Cause |
|---|---|---|
| Bonus TSA | blé −117,09, orge H −108,79, colza −161,24, orge P −52,23 de charges ; total identique | FARM 23-24 : réparti par culture ; base : hors culture (colonne Total), comme l'app (décision 04/12). |
| Arrondis de prorata | ≤ 0,06 € par culture, +0,01 au total | idem 24/25. |
| Familles d'intrants | Propyzaflash : autres phytos (base) / désherbants (FARM) | famille du catalogue produit ; totaux par culture identiques. |

### 22/23 (résultat base 13 328,98 / FARM 13 314,31, +14,67)

| Écart | Base − FARM | Cause |
|---|---|---|
| Clause gasoil | +14,67 au total (blé 4,17, orge H 5,60, colza 3,92, tournesol 0,98 de charges en moins dans la base) | facture 912,79 € ; FARM 927,46 €. Décision 04/12 : facture seule. |
| Unibore (bore) | orge H −134,50 / colza +80,70 / tournesol +53,80 de charges | FARM décalé d'une colonne. Facture suivie. |
| Lambdastar colza | colza +19,26 de charges | FARM compte 54,57 € (valeur du stock) au lieu de 73,83 € utilisés, et compense +19,26 en divers à répartir. Facture suivie. |
| Sacs TSA (45 + 51 €) | blé −68,75, orge H +36,60, colza +25,67, tournesol +6,47 de charges | facture : à répartir ; FARM : tout sur le blé. Facture suivie. |
| Entretien jachère et chemins (410 €) | tournesol +27,65 de charges | FARM oublie la part tournesol du prorata (son total reste 410 €). |
| Arrondis de prorata | quelques centimes | idem. |

Résultat par culture 22/23 (base / FARM) : blé 7 756,81 / 7 678,42 ; orge H 355,63 / 244,81 ; colza 8 587,89 / 8 704,47 ; tournesol −1 424,22 / −1 338,60 ; jachère −158,47 / −158,48.

### 21/22 (résultat base 42 853,50 / FARM 43 062,37, −208,87)

| Écart | Base − FARM (charges) | Cause |
|---|---|---|
| Semences | blé +55,00, orge H +202,50 | le FARM compte 257,50 € de moins que les factures (Fructidor / Astérion, Joyau + TSA Orge Joyau 100 €) ; aucune pièce ne l'explique. Facture suivie. |
| Report Slider | blé +16,73 | ligne de report utilisée sur le blé, absente du FARM. |
| Colza | −65,37 au total (désherbants +194,83, fongicides −238,01, insecticides −22,19) | le FARM range Boravi / Ambition autrement et compte 65,37 € de plus (fongicides, insecticides) sans pièce correspondante. |
| Bonus TSA (« Complément additionnel ») | blé −2 496,16, orge H −1 487,28, colza −1 579,16 de charges ; total identique | FARM : réparti par culture ; base : hors culture (décision 04/12). |
| Clause gasoil | −0,01 non réparti | arrondi des parts (754,2945 € sur 754,29 €). |
| Arrondis de prorata | quelques centimes | idem. |

### 19/20 (résultat base 13 890,09 / FARM 13 923,27, −33,18)

**MAJ 07/12/2026 (import 18/19)** : le Bonus TSA `1920-114` est rattaché à 18/19. Résultat base 19/20 = **15 639,12** (FARM 13 923,27, +1 715,85 : le FARM 19-20 recompte le bonus 18/19) ; la ligne Bonus TSA ci-dessous et la ligne « Bonus TSA hors culture » du résultat par culture ne valent plus pour 19/20.

| Poste | Import | FARM 19-20 | Écart | Explication |
|---|---|---|---|---|
| Bonus TSA | 1 749,03 | 1 715,85 (Total) / 1 749,04 (cultures) | +33,18 | On suit la facture. Seul écart de résultat. |
| Urée 1 030 kg | blé 149,21 ; tournesol 208,20 | blé 357,41 | ±208,20 | On suit le fichier (note « sur blé à vérifier », question n° 19). |
| Assurance grêle | répartie au prorata hors jachère | colonne Divers (non répartie) | 0 au total | Résultats par culture différents du FARM. |
| Frais généraux par culture | prorata des surfaces | Centre comptable du blé saisi à 286,20 € (au lieu du prorata) | ±132,22 | Erreur du FARM : sa somme des cultures (20 100,93 €) ≠ son total (20 233,15 €). |
| Livraisons colza | 46,342 t (BL) | 46,298 t | +0,044 t | On suit les BL. |
| Ajustements ventes | blé −280,49 ; orge −486,87 ; colza −142,64 ; tournesol −107,26 | | | Encaissé FARM − contrats (Prix Moyens Réalisés, récolte 2020). |

Résultat par culture 19/20 (base) : blé 9 407,13 ; orge H 4 369,95 ; colza 2 998,84 ; tournesol −450,83 ; jachère −685,97 ; Bonus TSA hors culture −1 749,03.

### 20/21 (résultat base 25 233,35 / FARM 25 253,54, −20,19)

| Poste | Factures (import) | FARM 20-21 | Écart | Explication |
|---|---|---|---|---|
| Divers à répartir + ristournes | 353,27 | 333,07 | +20,20 | Analyses 247,40 + reliquats 244 + Epso 207 − ristournes 345,13 ; écart non expliqué. |
| Ambition 4 l (report) | colza 123,52 | orge | ±123,52 | Fichier sur le colza, le FARM sur l'orge. On suit le fichier. |
| Fianaky 2 l (report) | colza 23,27 | orge | ±23,27 | Idem. |
| Total intrants | 37 975,11 | 37 954,91 | +20,20 | Divers à répartir. Assurance grêle reprise du FARM (pas de facture). |
| Résultat | 25 233,35 | 25 253,54 | −20,19 | Divers à répartir (+0,01 d'arrondi). Bonus TSA : même total, colonne Total chez nous. |
| Ajustements ventes | blé −322,17 ; orge −210,16 ; colza −341,30 | | | Encaissé FARM − contrats (Prix Moyens Réalisés récolte 2021). |

Hors écart : le FARM met 5 400 € de « Récolte » dans la colonne DIVERS, hors total : ignoré.

Résultat par culture 20/21 (base) : blé 8 820,99 ; orge H 14 985,30 ; colza 4 452,82 ; jachère −123,41 ; Bonus TSA hors culture −2 902,35.

### 13/14 (résultat base 1 893,55 / FARM 1 893,56, −0,01)

Aucun écart de total (CA, intrants, prestations + complément TSA, frais généraux, tonnage ; résultat à 0,01 près). Répartitions par culture différentes du FARM : Bonus TSA hors culture ; ristournes et divers au prorata hors jachère ; fermages au prorata sur toutes les cultures (le FARM met 0 € de fermages sur le maïs).

| Poste | Import | Explication |
|---|---|---|
| Ajustements ventes | blé +6 447,02 (43,4 t sans contrat) ; orge −1 143,70 ; colza −147,83 ; maïs +5 415,05 (aucun contrat) | encaissé FARM − contrats |
| Repris du FARM (absents de Factures) | fermages 10 856,21 ; MSA 13 658,00 ; grêle 1 735,59 ; ristournes −403,07 | comme la grêle des autres campagnes |
| Metarex (`1314-052`) | reste à répartir −1,00 € | fichier : 339,47 + 933,56 = 1 273,03 € pour une facture de 1 272,03 € |
| Contrat blé daté « 20/01/2005 » | 20/01/2015 | faute de frappe, date corrigée |

Résultat par culture 13/14 (base) : blé 2 799,07 ; orge H −169,25 ; colza 3 052,49 ; maïs −2 245,02 ; jachère −771,53 ; Bonus TSA hors culture −772,21.

**Anomalies** : **Tablo 700** : avoir « −20 l » pour −246 € (= 4 l au prix d'achat de 61,50 €/l) ; disponible 2014 −10 l, prix moyen négatif (question n° 22). → corrigé le 07/12/2026 : avoir à −4 l, disponible 6 l, prix moyen 61,50 €/l. Absolu « la dose 2 x 6000 gr » (149,41 €) : quantité non retenue. Pack Aviator 325 XPRO (3 u) sans quantité en litres. 1 bon de blé « Puisot Pouilly » non rattaché. 132 achats sans date.

### 14/15 (résultat base 9 297,08 / FARM 9 297,09, −0,01)

Aucun écart de total (CA, intrants, prestations + compléments TSA, frais généraux, tonnage ; résultat à 0,01 près). Répartitions par culture différentes du FARM :

| Poste | Import | FARM 14-15 |
|---|---|---|
| Compléments TSA (1 206,20 + 96,73) | Bonus TSA hors culture | travail du sol, sur les cultures |
| Divers à répartir et glyphosate | prorata hors jachère | jachère comprise (19,24 € de divers sur la jachère) |
| Paille (662,09) | prorata des surfaces blé / orge (470,78 / 191,31) | total seulement |
| Ajustements ventes | blé −418,08 ; orge −310,29 ; colza −223,74 | encaissé FARM − contrats (Prix Moyens Réalisés récolte 2015) |

Résultat par culture 14/15 (base) : blé 2 264,96 ; orge H 4 678,58 ; colza 4 383,66 ; jachère −727,19 ; Bonus TSA hors culture −1 302,93.

**Anomalies** : facture Latitude du 4e trimestre absente (270,30 €, reprise du FARM) ; colonne « Stock 30/06/15 » fausse sur 4 lignes (stock pris dans « Stock 31/12/15 ») ; packs sans quantité en litres (Pack Aviator 2 u ; Duo Unix + Cherokee 2 u, 0,6 u en stock, ouverture 15/16 sans quantité, même valeur 209,35 €) ; Madit « 3 l » → 2 l ; 1 bon de blé « Sokal/Quatre Vingt/Puisot » non rattaché ; 126 achats sans date.

### 15/16 (résultat base −2 135,05 / FARM −2 038,32, −96,73)

**MAJ 07/12/2026 (import 14/15)** : le complément TSA `1516-122` (96,73 €) est rattaché à 14/15. Résultat base 15/16 = **−2 038,32 = FARM 15-16** ; la ligne « Complément TSA » ci-dessous et le Bonus TSA du résultat par culture ne valent plus pour 15/16.

CA, intrants, prestations, frais généraux et tonnage égaux au FARM. Seul écart de résultat : le complément TSA.

| Poste | Import | FARM 15-16 | Écart | Explication |
|---|---|---|---|---|
| Complément TSA (ref 2015/2016) | 96,73 (Bonus TSA) | 0 | −96,73 sur le résultat | Le FARM l'omet. |
| Divers à répartir, glyphosate, CaO, fauchage | prorata hors jachère | prorata jachère comprise | 0 au total | Jachère : intrants 518,65 et travaux 3,24 dans le FARM. |
| Ajustements ventes | blé +2 398,23 (20,427 t sans contrat) ; orge H −2 137,70 ; colza −247,65 ; orge P +3 162,04 (aucun contrat) | | | Encaissé FARM − contrats. |

Résultat par culture 15/16 (base) : blé −5 633,41 ; orge H −1 988,53 ; colza 8 661,05 ; orge P −2 756,79 ; jachère −320,64 ; Bonus TSA hors culture −96,73.

**Anomalies** : C5 Flex (15 l pour 26,25 €, 17,50 € en stock au 30/06/16 ; quantité en stock reprise du report 16/17, 13 l) ; Madit (libellé « 3 l », 2 l retenus comme le report 16/17) ; packs sans quantité en litres (Pack Aviator 325, Duo Unix + Cherokee « 6+6 l »). 165 achats sur 184 sans date (aucune date dans Factures 15-16).

### 16/17 (résultat base 24 927,61 / FARM 24 927,60, +0,01)

Aucun écart de total (CA +0,01 d'arrondi ; intrants, prestations + complément TSA, frais généraux, tonnage égaux). Répartitions par culture différentes du FARM :

| Poste | Import | FARM 16-17 |
|---|---|---|
| Complément TSA (2 561,70) | Bonus TSA hors culture | travaux divers à répartir, toutes cultures |
| Divers à répartir et glyphosate | prorata hors jachère | prorata jachère comprise (jachère 73,97, hors de sa colonne Total) |
| Ajustements ventes | blé +340,34 ; orge −898,42 ; colza −354,83 | encaissé FARM − contrats (orge : une seule ligne « moisson » à 135 €/t) |

Résultat par culture 16/17 (base) : blé 6 366,37 ; orge H 4 410,47 ; colza 17 409,74 ; jachère −697,27 ; Bonus TSA hors culture −2 561,70.

**Anomalies** : Chardol 600 au 30/06/17 : 3 l d'après Factures 16-17, 1,5 l d'après le report de Factures 17-18 (même valeur, 26,70 €) ; même cas que Pack Aviator 325 en 17/18. Kalenkoa (`1617-052`) : reste à répartir −0,01 € (arrondi du fichier : 233,485 €). 79 achats sans date (onglets Intrants et Travaux sans dates), importés sans date.

### 17/18 (résultat base 9 618,49 / FARM 9 618,49, 0)

Aucun écart de total (CA, intrants, prestations + Bonus TSA, frais généraux, résultat, tonnage). Seules les répartitions par culture diffèrent du FARM, qui laisse 22 647,19 € d'intrants en colonne ND.

| Poste | Import | FARM 17-18 |
|---|---|---|
| Intrants N.D. (21 510,83 €) | prorata des surfaces hors jachère | non répartis (colonne ND) ; question n° 20 |
| Glyphosate | prorata hors jachère | prorata jachère comprise (jachère 51,82) |
| Bonus TSA (897,51) | hors culture | réparti sur les cultures |
| Frais généraux par culture | blé 7 955,16 ; orge 5 002,17 ; colza 6 032,41 ; jachère 1 661,66 | 7 955,15 ; 5 002,15 ; 6 032,33 ; 1 661,77 (arrondis) |
| Ajustements ventes | blé −67,50 ; orge −232,79 ; colza −239,81 | encaissé FARM − contrats (Prix Moyens Réalisés récolte 2018) |

Résultat par culture 17/18 (base, estimation) : blé 4 111,90 ; orge H 3 799,73 ; colza 2 907,90 ; jachère −303,53 ; Bonus TSA hors culture −897,51.

**Anomalie de stock** : Pack Aviator 325 au 30/06/18 : 2,7 l d'après Factures 17-18, 3 l d'après le report de Factures 18-19 (même valeur, 181,87 €). Chaque fichier suivi ; écart de 0,3 l entre la clôture 17/18 et l'ouverture 18/19.

### 18/19 (résultat base 13 455,59 / FARM 13 396,53, +59,06)

| Poste | Import | FARM 18-19 | Écart | Explication |
|---|---|---|---|---|
| Metcostar 90 (colza) | 222,07 (74,03 en stock) | 296,10 | −74,03 | Le FARM compte toute la facture alors que 2,5 l restent en stock (consommés en 19/20). |
| Divers à répartir jachère | 0 | 73,05 | −73,05 | Le FARM répartit les divers sur la jachère dans ses colonnes, mais pas dans sa colonne Total (31 612 €). |
| Total intrants | 31 537,97 | 31 612,00 (Total) | −74,03 | = Metcostar. |
| Frais généraux | 19 396,48 | 19 381,49 | +14,99 | Le FARM s'arrête avant la dernière ligne « crédit agricole » (12/2019). |
| Ajustements ventes | blé +122,20 ; orge −154,07 ; colza −211,27 ; maïs +479,94 | | | Encaissé FARM − contrats (Prix Moyens Réalisés récolte 2019). Maïs : aucun contrat ni bon (question n° 16). |
| Bonus TSA 19/20 | 0 (rattaché à 18/19) | 1 715,85 | +1 715,85 sur le résultat 19/20 | Le FARM 19-20 recompte le bonus 18/19. |
| PRIMES | −29,85 (blé) | −29,85 | 0 | Ligne négative du FARM, nature inconnue : reprise en vente. |

Résultat par culture 18/19 (base) : blé 8 129,59 ; orge H 1 962,25 ; colza 5 865,29 ; maïs −234,16 ; jachère −518,35 ; Bonus TSA hors culture −1 749,03.

**Familles (04/12)** : Boravi WG passé en insecticides et Mandarin Gold en désherbants, dans toutes les campagnes. La ventilation désherbants / insecticides des écarts par famille ci-dessus (ex. colza 21/22) peut donc différer ; les totaux ne changent pas.

## 2. Anomalies des données (sans effet sur les totaux, ou acceptées)

| Campagne | Anomalie | Traitement |
|---|---|---|
| 25/26 | Maïs et soja : aucun bon de livraison | livraisons reconstituées le 14/12/2026 (`RECONST-2026-Maïs` 35,68 t, `RECONST-2026-Soja` 11,023 t = quantités vendues). Questions n° 16 et 25. |
| 25/26 | 2 bons de colza « Quatre Vingt + Puisot » | non rattachés à un champ (deux champs). |
| 25/26 | Soja : aucune part d'aide PAC (DPB) dans le FARM 25-26 | importé ainsi ; à confirmer. |
| 24/25 | Maïs : 45,763 t vendues, aucun bon dans « BL 2025 » | livraison reconstituée le 14/12/2026 (`RECONST-2025-Maïs`, 45,763 t = quantité vendue) ; prix unitaire inchangé (143,12 €/t comme le FARM). |
| 24/25 | Lambdastar : 2 l de stock 23/24 fusionnés dans l'achat « 2 + 2 = 4 l » | séparé en report 2425-R31 + achat 2425-042. |
| 24/25 | Packs (Kardix + Quibilium…) : stock valorisé ligne par ligne dans le fichier ≠ prix moyen du pack | accepté (petits écarts de stock sur les anciennes années, décision 04/12). |
| 23/24 | C3 Sun : quantité absente du libellé, 7 l déduits du stock | note sur la ligne. |
| 23/24 | Helsinki « 2,2 l » en stock à 0 € | stock non retenu. |
| 23/24 | 2 BL blé « Puisot-Quatre Vingt » (deux champs) | pas de champ rattaché. |
| 23/24 | 5 dates en 2025 | corrigées d'un an (décision 04/12) : 2324-094, 164, 166, 167, 168. |
| 19/20 | BL « 104138690 » : un chiffre de moins que les autres | gardé tel quel. |
| 19/20 | BL 2020 : orge « variété/lieu », un bon d'orge sans lieu, deux bons colza « Pommier+Puisot » | 3 bons non rattachés. |
| 19/20 | Achats annulés par un avoir (Primus WG, Arkem, Terpal) | non importés (décision du 04/12) ; Pack Elatus + Arioste : achat et avoir importés, restes ±386,85 €. |
| 19/20 → 20/21 | Priaxor : 1,9 l / 144,50 € en stock au 30/06/20 ; ligne de report 20/21 `2021-023` sans quantité (fichier) | quantité 1,9 l ajoutée le 04/12 ; report juste en quantité et en €. |
| 20/21 | BL 1393120 blé « Puisot+80 » (deux champs) | pas de champ rattaché. |
| 20/21 | Frais généraux colonne « Invests » (605,88 €) en divers frais généraux, alors qu'en 22/23 la même colonne est hors culture | on suit le FARM de chaque année ; question n° 18. |
| 20/21 | Chaux et CAP 95 datés du 31/07/2019 | corrigés d'un an vers l'avant (2020). |
| 22/23 | Colza livré : BL 59,932 t / FARM 59,921 t | on suit les BL (11 kg). |
| 22/23 | Unix Max « 2,1 l » et Priaxor « 1,9 l » en stock à 0 € | stock non retenu. |
| 22/23 | Orge d'hiver de la moisson dans la colonne « Orge P » des factures | lue comme orge d'hiver. |
| 22/23 | 7 dates d'un an trop tard (intrants, travaux, frais généraux) | corrigées d'un an (décision 04/12). |
| 22/23 | BL colza : variété seule, pas de champ | pas de champ rattaché. |
| 21/22 | « BL 2022 » : la section orge d'hiver contient les bons de 2023 (mêmes n°, juin 2023) | non importée ; orge 21/22 sans livraison, prix unitaire sur les 112,88 t vendues (FARM : 112,88 t livrées). Les vrais bons 2022 manquent. |
| 21/22 | Ristournes de la coopérative (882,62 €) en recettes dans le FARM | lignes de vente de grain sans quantité, date de clôture. |
| 21/22 | Ventes blé et colza datées 31/10/2023 | corrigées en 31/10/2022. |
| 21/22 | 5 frais généraux de décembre 2023 et Ristournes appro 31/12/2023 | corrigés d'un an. |
| 21/22 | MSA à date illisible (« 24/01/1900 ») ; AFR Bouhans 39,30 € (08/10/2023, montant identique en 22/23), Latitude 212 € (23/05/2023), AFR Auvet (22/12/2024) | importés sans correction, note « à vérifier » (possible doublon AFR entre 21/22 et 22/23). |
| 21/22 | Ducat (interdit) : « 3,5 l » en stock à 0 € | stock non retenu. |
| 21/22 | « TSA mise en sac engrais » (45 €) en stock sans produit | reporté en 22/23 (sans produit, hors contrôle de stock). |
| Toutes | Paille, aides PAC, grêle sans date dans le FARM | date = clôture de la campagne (30/06), décision 04/12. |
| Toutes | Champs : surfaces PAC qui varient d'une année à l'autre, Courrières en un seul champ en 22/23 | modifiables dans l'app ; pas de question client. |


### 15/12/2026 — 26/27, import partiel (« Farm TEST » seulement)
Ouverture 26/27 8 162,79 € contre stock au 30/06/26 8 072,79 € (+90,00) : urée +34,80 (et −70 kg), sulfonitrate +35,20, ammonitrate +20,00 ; les 34 autres produits sont égaux. Autres incohérences du fichier : question client n° 29.

### 14/12/2026 — Livraisons reconstituées (lot `reconst_1412`)
Une livraison par culture vendue sans aucun bon, poids net = quantité vendue, Observations « [ECARTS] livraison reconstituée » : orge d'hiver 2022 (112,88 t), maïs 2025 (45,763 t), soja 2026 (11,023 t), maïs 2026 (35,68 t). Maïs 2019 : aucune quantité connue, pas de livraison. Contrôles relus : tonnages OK ; 24/25 CA 102 587,70 et résultat 6 758,48 inchangés.
