<!-- Version : 07/12/2026 — tenu dans le repo (complété à chaque import) ; ne plus le remplacer en entier par une version du projet compta_airtable_2 : fusionner. -->
# Questions à poser au client

_Questions ouvertes sur l'app, à trancher avec le client. Mettre la réponse et la date une fois tranché, puis reporter dans `decisions.md`. Écarts avec les fichiers FARM et anomalies des données : `ecarts.md`._

## Ouvertes

11. **Achats « hors culture »** (02/12/2026, MAJ 04/12)
    Exclus du résultat dans le FARM. 23/24 : Praixone 47,61 €, Premazor Turbo 516,54 €, Nimrod 45,99 €. 22/23 : Garlon Star 125,03 €, Praixone 47,61 € ; frais généraux colonne « Invests » : motoculture 310,43 €, pulvérisateur dorsal 209,60 €. À quoi servent-ils (cour, bâtiments, autre activité, matériel) ? Faut-il les garder dans l'app ?
    Années plus anciennes (imports du 07/12/2026), aussi hors résultat comme le FARM : frais juridiques 15/16 (notaire 1 700 € puis −108,10 €, Juriconseils 1 230 €) ; Jardival Motoculture 2 999,17 € (16/17) ; ordinateur DELL 814,68 € (17/18) ; achats de phytos rendus (Abak, Absolu, Axéo, Primus 15/16), cyanamide, sel, Garlon, Agave.
    _Import : famille « Hors culture », jamais répartie, hors résultat. Le matériel (investissements) relève de la compta officielle (immobilisations)._

16. **Cultures vendues sans bons de livraison** (04/12/2026, reprend le n° 6)
    Quatre cultures n'ont aucun bon alors que la récolte a été vendue (et le maïs 2026, n° 25) :
    - **maïs 2025** : 45,763 t vendues, aucun bon dans « BL 2025 » ;
    - **maïs 2019** (ajouté le 07/12/2026, import 18/19) : 0,96 ha, 479,94 € encaissés d'après le FARM 18-19, ni bon ni contrat ;
    - **orge d'hiver 2022** : 112,88 t vendues et livrées d'après le FARM, mais la section orge de « BL 2022 » contient les bons de 2023 (mêmes numéros, juin 2023).
    - **soja 2026** (ajouté le 07/12/2026, import 25/26, ex-n° 26) : 11,023 t vendues (contrats), aucun bon dans « BL 2026 ».
    Conséquence : tonnage livré à 0, pas de rendement, prix unitaire calculé sur la quantité vendue, et le total livré de la campagne est faux.
    Les bons existent-ils ailleurs (papier, extranet de la coopérative) ? Sinon : saisir une livraison globale par culture, marquée [ECARTS], égale à la quantité vendue (ou au volume du FARM), pour avoir un tonnage et un rendement ?
    _En attendant : pas de livraison importée ; noté dans les anomalies (`ecarts.md`)._
    **Réponse du client (14/12/2026)** : n'a pas compris la question (« on a les volumes mais pas les BL ? ») ; veut un historique de rendements sans trous. → À reformuler en asynchrone : proposer une livraison globale par culture (quantité vendue ou volume du FARM), notée comme reconstituée.
    **Tranché par Nardis (14/12/2026)** : oui, une livraison reconstituée par culture, égale à la quantité vendue ; appliqué le 14/12/2026 (orge 2022, maïs 2025, soja 2026, maïs 2026). Voir `decisions.md` « Livraisons reconstituées pour les cultures vendues sans bon ». Reste ouvert : maïs 2019 (aucune quantité connue, seulement 479,94 €).

18. **Petit matériel (colonne « Invests ») : charge de la campagne ou hors résultat ?** (04/12/2026, import 20/21)
    Les FARM ne le traitent pas pareil : en 20/21, 605,88 € (Trading EU, Amazon EU, bétonnière, Gosto) sont dans les charges fixes (« Petits investissements »), donc dans le résultat ; en 22/23, 520,03 € (motoculture, pulvérisateur dorsal) sont hors résultat. Pour l'app : un achat de petit matériel compte-t-il dans le compte d'exploitation (réparti en divers frais généraux) ou reste-t-il hors culture ? Y a-t-il un seuil (au-delà : investissement, compta officielle) ?
    _Import : on suit le FARM de chaque campagne. La réponse décide si l'app garde une famille « Hors culture » pour le matériel et comment elle se saisit._

20. **17/18 : intrants non répartis** (07/12/2026, import 17/18)
    Environ 21 500 € d'intrants 17/18 (engrais, fongicides et désherbants céréales, oligos ; 34 lignes) n'ont pas de culture : colonne « N.D. » du fichier Factures, et non répartis non plus dans le FARM 17-18. Une meilleure clé existe-t-elle (par exemple, engrais et fongicides céréales sur blé + orge seulement) ?
    _Import : répartis au prorata des surfaces hors jachère ; résultats par culture 17/18 = estimation (totaux = FARM)._

24. **25/26 en cours : date de bascule fichiers → app** (07/12/2026, import 25/26)
    Le fichier Factures 25-26 est encore rempli (frais jusqu'au 28/11/2026) et 52,6 t de blé restent à vendre. À partir de quand la saisie se fait-elle dans l'app plutôt que dans les fichiers ?
    _D'ici là, chaque nouvelle ligne des fichiers devra être reprise à la main ou par un nouvel import (import = photo au 07/12/2026)._

25. **Maïs 2026** (07/12/2026, import 25/26)
    Le FARM écrit « MAÏS ENS. » (35,68 t à 150 €/t) ; Surfaces 2026 écrit « maïs ». Ensilage ou grain ? Acheteur et bons de livraison ?
    _Import : vente de 5 352 € reprise du FARM, sans date, sans livraison._

27. **Bonus TSA 25/26** (07/12/2026, import 25/26)
    −242,65 € dans le FARM 25-26 (provision ?), absent du fichier Factures. À confirmer à réception de la facture TSA.
    _Import : repris du FARM, hors culture (achat `2526-177`)._

28. **Aide PAC 25/26 : le soja n'en a aucune part** (10/12/2026, écran Ventes)
    `PAC-2026-1` (14 611,26 €, montants du FARM 25-26) n'est pas répartie au prorata des surfaces : le soja (11,35 ha) n'a rien. Le soja 2026 est-il vraiment exclu des aides PAC, ou faut-il répartir sur toutes les cultures ?
    _En attendant : parts gardées telles que dans la base ; l'écran « Modifier l'aide PAC » les montre comme saisies à la main._

29. **26/27 : incohérences dans Factures 26-27** (15/12/2026, import partiel dans la base de test)
    - Engrais reportés, stock au 30/06/26 (25/26) ≠ ouverture 26/27 : urée 1 810 kg / 907,71 € contre 1 740 kg / 942,51 € ; sulfonitrate 776,16 € contre 811,36 € ; ammonitrate 441,30 € contre 461,30 €.
    - Blé Karoque : 1 102,49 € achetés, 1 136,20 € portés sur le blé. Blé Conquistador : 297,30 € achetés, 296,40 € répartis.
    - Zwinny : 20 l achetés, 25 l en stock au 31/12.
    - Sacs EVPP : 3 sacs à 15 € en report, mais achat 25/26 passé à 5 € (« 5-2-2 = 1 U ») dans Factures 25-26 du 14/12.
    - Dates avant le 01/07/2026 : Groupama (30/01), fientes (30/05), reliquats (30/06) ; compost sans date lisible.
    _En attendant : importé tel quel dans « Farm TEST » ; le client peut corriger dans l'app pendant ses tests._
    _28/12/2026 : lot importé aussi dans la base de travail, tel quel._

30. **Rapport de tests de Guillaume (27/12/2026)** : règles à trancher (rapport « Gestion ferme — rapport de tests », 18 points)
    - **Campagne terminée** : un achat daté dedans est accepté (« Usage immédiat » change les intrants ; « Mis en stock » change le montant acheté mais pas le stock au 30/06). Le refuser, comme une sortie de stock, ou l'autoriser pour corriger ?
    - **Prix unitaire d'une récolte à moitié vendue** : blé 2026 = 97,51 €/t (ventes ÷ tonnage livré, règle du FARM) alors que le prix de vente est de 200 €/t. Diviser par la quantité vendue ?
    - **Grain non vendu** : seulement en tonnes (fait le 28/12), ou aussi compté en euros dans la marge ?
    - **Prévisionnel, culture absente l'an dernier** (orge fourragère) : part de zéro (règle du 15/12). Le signaler, ou reprendre une culture proche ?
    - **Livraison datée hors de sa campagne** : acceptée si la date tombe dans une campagne existante (15/01/2024 en 25/26). Demander confirmation ?
    - **Humidité** : aucune réfaction sur le poids net. En faut-il une au-dessus de la norme ?
    - **88,66 ha au parcellaire contre 75,33 ha de champs** : les 13,33 ha sont-ils bien hors exploitation ?

## Tranchées

5. **Écarts avec les FARM : les combler par des valeurs fictives [ECARTS] ?** (02/12/2026, MAJ 04/12 — regroupe les n° 5, 10 et 13)
   Détail chiffré par campagne dans `ecarts.md`. Trois sous-questions :
   - **Ventes de grain** : les contrats (Prix Moyens Réalisés) ne tombent pas sur l'encaissé du FARM (ex. 22/23 : blé −242,81 €, orge H −368,05 €). Que sont ces écarts (complément de prix, réfactions, séchage, frais coop) ?
   - **Ventes sans contrat dans « Prix Moyens Réalisés »** (MAJ 07/12/2026, imports 13/14 à 18/19) : blé 2014 (43,4 t, +6 447,02 €), blé 2016 (20,427 t, +2 398,23 €), orge de printemps 2016 (tout : 3 162,04 €), maïs 2014 (tout : 5 415,05 €), maïs 2019 (tout : 479,94 €). Contrats manquants dans le fichier, ou ventes hors contrat (marché, autre acheteur) ?
   - **Orge d'hiver 2024 : −694,32 €** (ex-n° 10) — contrats 13 801,30 € (24,728 t × 148 + 25 t × 180 + 31,342 t × 180) contre 13 106,98 € encaissés : vente manquante, prix faux, réfaction ?
   - **Factures 21-22 ≠ FARM 21-22** : semences (−257,50 € dans le FARM), report Slider oublié, +65,37 € sur le colza.
   - **Factures 22-23 ≠ FARM 22-23** (ex-n° 13) : Unibore compté sur l'orge, Lambdastar colza 54,57 au lieu de 73,83, sacs TSA sur le blé, part tournesol de l'entretien jachère oubliée, clause gasoil 927,46 € au lieu de 912,79 € (+14,67 €). La facture fait-elle foi ?
   - **Autres années** (détail dans `ecarts.md`) : 20/21 divers à répartir +20,20 € non expliqué ; 18/19 Metcostar (le FARM compte toute la facture alors que 2,5 l restent en stock) ; 15/16 et 14/15 : complément TSA de 96,73 € présent dans deux fichiers (compté une fois, en 14/15).
   - **Et surtout** : veut-on des lignes fictives marquées **[ECARTS]** pour que la base retombe exactement sur chaque FARM, culture par culture ?
   _Import : ventes recalées par des lignes « AJUSTEMENT IMPORT » ; pour le reste, la facture fait foi et l'écart est documenté._
   — **tranché le 14/12/2026 (client)** : pas besoin de combler des écarts de quelques dizaines d'euros ; pas de lignes [ECARTS], écarts gardés dans `ecarts.md` (voir `decisions.md`, « Historique arrêté à 13/14 ; petits écarts au FARM non comblés »).

2. **Prix moyen : unique par campagne ou glissant ?** (27/11/2026) — **tranché le 10/12/2026 (Nardis)** : glissant, coût moyen pondéré recalculé après chaque achat, chaque utilisation valorisée au prix moyen du moment (voir `decisions.md`, « Prix moyen pondéré glissant »).

1. **Prix moyen pondéré et stock reporté** (27/11/2026) — **tranché le 04/12/2026** : le stock reporté entre dans le prix moyen : (valeur du stock reporté + achats de la campagne) ÷ (quantité reportée + quantités achetées). Formule `Stock produit.Prix moyen pondéré` mise à jour.

3. **Bonus TSA** (27/11/2026) — **tranché le 04/12/2026** : comme l'app, toujours hors culture (colonne Total seulement), quelle que soit la façon dont le FARM le traite. 23/24 repassé hors culture.

4. **Dates des aides PAC, paille et indemnités grêle** (27/11/2026) — **tranché le 04/12/2026** : quand le FARM ne donne pas de date, date de clôture de la campagne (30/06).

6. **Maïs 2025 sans bon de livraison** (02/12/2026) — **04/12/2026** : noté dans les anomalies (`ecarts.md`) → **rouvert dans le n° 16** (cultures vendues sans bons).

7. **Champs à confirmer** (02/12/2026) — **04/12/2026** : pas de question ; les champs (parcelles, surfaces) seront modifiables dans l'app.

8. **Lambdastar : report fusionné dans un achat 24/25** (02/12/2026) — **04/12/2026** : correction acceptée ; les petits écarts de stock des anciennes années ne sont pas un problème. (Le report 23/24 « 3,5 l » à 223,13 € était juste : vérifié avec Factures 22-23.)

9. **Packs de produits** (02/12/2026) — **tranché le 04/12/2026** : dans l'app, facture multiligne avec le montant de chaque produit (produits séparés). Pour l'historique importé, les packs restent un seul produit (les factures ne donnent pas le prix de chaque composant ; petits écarts de stock acceptés, n° 8).

12. **Dates en 2025 dans Factures 23-24** (02/12/2026) — **tranché le 04/12/2026** : erreur sur l'année ; dates corrigées d'un an (2324-094, 164, 166, 167, 168).

14. **Dates douteuses dans Factures 22-23** (04/12/2026) — **tranché le 04/12/2026** : corrigées d'un an pour retomber dans les dates de 22/23 (KERB Flo, Orge KWS Faro 125 kg, travaux de printemps, crédit agricole ×2, Orange, Latitude ×2).

21. **17/18 : bons de livraison de colza** (07/12/2026, import 17/18) — **retirée le 07/12/2026 (Nardis)** : les 5 bons de colza 2018 reprennent mot pour mot les lieux des bons de colza 2017 (copier-coller) ; le colza 2018 était sur Combe Martin (Surfaces 2018). Bons rattachés à Combe Martin.

17. **Frais généraux 21/22 datés hors de la campagne** (04/12/2026, import 21/22) — **tranché le 07/12/2026 (Nardis, sans le client)** : les 3 lignes (AFR Bouhans et Feurg, Latitude, AFR Auvet ; achats `2122-182` à `184`) sont gardées en 21/22, **sans date**, date du fichier en note. AFR Bouhans et Feurg : cotisation annuelle, gardée en 21/22 et en 22/23. MSA « 24/01/1900 » : sans date (déjà le cas).

19. **Deux vérifications sur des intrants 19/20** (04/12/2026, import 19/20) — **tranché le 07/12/2026 (Nardis, sans le client)** : urée répartie comme le fichier Factures (écart au FARM dans `ecarts.md`) ; Mandarin Pro = insecticide.

22. **13/14 : avoir de Tablo 700** (07/12/2026, import 13/14) — **tranché le 07/12/2026 (Nardis, sans le client)** : 4 l rendus (246 € au prix de l'achat) ; achat `1314-042` corrigé à −4 l. Stock produit Tablo 700 2014 : disponible 6 l, prix moyen 61,50 €/l.

23. **Petites vérifications sur l'historique** (07/12/2026, imports 21/22 et 18/19) — **tranché le 07/12/2026 (Nardis, sans le client)** : PRIMES −29,85 € gardée en vente blé, comme le FARM ; Chlorure 60 = KCL ; Ambition : 4,8 l en stock au 30/06/22, comme le fichier.

_(n° 10 et 13 regroupés dans le n° 5 ; n° 26, soja 2026 sans bon, regroupé dans le n° 16.)_
