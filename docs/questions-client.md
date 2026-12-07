<!-- Version : 04/12/2026 12:40 (préparé dans le projet compta_airtable_2 ; remplacer le fichier entier, ne pas fusionner) -->
# Questions à poser au client

_Questions ouvertes sur l'app, à trancher avec le client. Mettre la réponse et la date une fois tranché, puis reporter dans `decisions.md`. Écarts avec les fichiers FARM et anomalies des données : `ecarts.md`._

## Ouvertes

2. **Prix moyen : unique par campagne ou glissant ?** (27/11/2026, posée au client pour l'app à venir)
   (a) un prix unique pour la campagne (toutes les utilisations au même prix, recalculé à chaque achat) ; (b) glissant (chaque utilisation garde le prix du jour de saisie).
   _En attendant : (a), pour coller au FARM._

5. **Écarts avec les FARM : les combler par des valeurs fictives [ECARTS] ?** (02/12/2026, MAJ 04/12 — regroupe les n° 5, 10 et 13)
   Détail chiffré par campagne dans `ecarts.md`. Trois sous-questions :
   - **Ventes de grain** : les contrats (Prix Moyens Réalisés) ne tombent pas sur l'encaissé du FARM (ex. 22/23 : blé −242,81 €, orge H −368,05 €). Que sont ces écarts (complément de prix, réfactions, séchage, frais coop) ?
   - **Orge d'hiver 2024 : −694,32 €** (ex-n° 10) — contrats 13 801,30 € (24,728 t × 148 + 25 t × 180 + 31,342 t × 180) contre 13 106,98 € encaissés : vente manquante, prix faux, réfaction ?
   - **Factures 21-22 ≠ FARM 21-22** : semences (−257,50 € dans le FARM), report Slider oublié, +65,37 € sur le colza.
   - **Factures 22-23 ≠ FARM 22-23** (ex-n° 13) : Unibore compté sur l'orge, Lambdastar colza 54,57 au lieu de 73,83, sacs TSA sur le blé, part tournesol de l'entretien jachère oubliée, clause gasoil 927,46 € au lieu de 912,79 € (+14,67 €). La facture fait-elle foi ?
   - **Et surtout** : veut-on des lignes fictives marquées **[ECARTS]** pour que la base retombe exactement sur chaque FARM, culture par culture ?
   _Import : ventes recalées par des lignes « AJUSTEMENT IMPORT » ; pour le reste, la facture fait foi et l'écart est documenté._

11. **Achats « hors culture »** (02/12/2026, MAJ 04/12)
    Exclus du résultat dans le FARM. 23/24 : Praixone 47,61 €, Premazor Turbo 516,54 €, Nimrod 45,99 €. 22/23 : Garlon Star 125,03 €, Praixone 47,61 € ; frais généraux colonne « Invests » : motoculture 310,43 €, pulvérisateur dorsal 209,60 €. À quoi servent-ils (cour, bâtiments, autre activité, matériel) ? Faut-il les garder dans l'app ?
    _Import : famille « Hors culture », jamais répartie, hors résultat. Le matériel (investissements) relève de la compta officielle (immobilisations)._

16. **Cultures vendues sans bons de livraison** (04/12/2026, reprend le n° 6)
    Trois cultures n'ont aucun bon alors que la récolte a été vendue :
    - **maïs 2025** : 45,763 t vendues, aucun bon dans « BL 2025 » ;
    - **maïs 2019** (ajouté le 07/12/2026, import 18/19) : 0,96 ha, 479,94 € encaissés d'après le FARM 18-19, ni bon ni contrat ;
    - **orge d'hiver 2022** : 112,88 t vendues et livrées d'après le FARM, mais la section orge de « BL 2022 » contient les bons de 2023 (mêmes numéros, juin 2023).
    Conséquence : tonnage livré à 0, pas de rendement, prix unitaire calculé sur la quantité vendue, et le total livré de la campagne est faux.
    Les bons existent-ils ailleurs (papier, extranet de la coopérative) ? Sinon : saisir une livraison globale par culture, marquée [ECARTS], égale à la quantité vendue (ou au volume du FARM), pour avoir un tonnage et un rendement ?
    _En attendant : pas de livraison importée ; noté dans les anomalies (`ecarts.md`)._

17. **Frais généraux 21/22 datés hors de la campagne** (04/12/2026, import 21/22)
    Dans Factures 21-22 : AFR Bouhans et Feurg 39,30 € daté du 08/10/2023 (même montant en 22/23 : la même cotisation comptée deux fois ?), Latitude 212 € daté du 23/05/2023, AFR Auvet daté du 22/12/2024. Ces lignes sont-elles bien des frais de 21/22 ?
    _Import : gardées en 21/22 avec la date du fichier, note « à vérifier » (achats 2122-182, 183, 184)._

18. **Petit matériel (colonne « Invests ») : charge de la campagne ou hors résultat ?** (04/12/2026, import 20/21)
    Les FARM ne le traitent pas pareil : en 20/21, 605,88 € (Trading EU, Amazon EU, bétonnière, Gosto) sont dans les charges fixes (« Petits investissements »), donc dans le résultat ; en 22/23, 520,03 € (motoculture, pulvérisateur dorsal) sont hors résultat. Pour l'app : un achat de petit matériel compte-t-il dans le compte d'exploitation (réparti en divers frais généraux) ou reste-t-il hors culture ? Y a-t-il un seuil (au-delà : investissement, compta officielle) ?
    _Import : on suit le FARM de chaque campagne. La réponse décide si l'app garde une famille « Hors culture » pour le matériel et comment elle se saisit._

19. **Deux vérifications sur des intrants 19/20 (une seule question au client)** (04/12/2026, import 19/20)
    - **Urée 1 030 kg : blé seul, ou blé + tournesol ?** Factures 19-20 la répartit blé 149,21 € / tournesol 208,20 €, avec la note « sur blé à vérifier » ; le FARM 19-20 met tout sur le blé (357,41 €).
    - **Mandarin Pro : insecticide ?** Noté « insecticide » dans Factures et rangé en insecticides dans le FARM, utilisé sur le colza (18/19, 19/20) ; personne ne le sait vraiment de notre côté (Mandarin Gold, lui, est un désherbant).
    _Import : urée comme le fichier (factures prioritaires), écart dans `ecarts.md` ; Mandarin Pro en insecticides._

20. **17/18 : intrants non répartis** (07/12/2026, import 17/18)
    Environ 21 500 € d'intrants 17/18 (engrais, fongicides et désherbants céréales, oligos ; 34 lignes) n'ont pas de culture : colonne « N.D. » du fichier Factures, et non répartis non plus dans le FARM 17-18. Une meilleure clé existe-t-elle (par exemple, engrais et fongicides céréales sur blé + orge seulement) ?
    _Import : répartis au prorata des surfaces hors jachère ; résultats par culture 17/18 = estimation (totaux = FARM)._

21. **17/18 : bons de livraison de colza** (07/12/2026, import 17/18)
    Les 5 bons de colza 2018 citent Montants, Cerisier, Pommier, Puisot et 80, champs en blé d'après « Surfaces 2018 », qui met le colza sur Combe Martin. Lequel est juste ?
    _Import : bons non rattachés à un champ, observations gardées._

## Tranchées

1. **Prix moyen pondéré et stock reporté** (27/11/2026) — **tranché le 04/12/2026** : le stock reporté entre dans le prix moyen : (valeur du stock reporté + achats de la campagne) ÷ (quantité reportée + quantités achetées). Formule `Stock produit.Prix moyen pondéré` mise à jour.

3. **Bonus TSA** (27/11/2026) — **tranché le 04/12/2026** : comme l'app, toujours hors culture (colonne Total seulement), quelle que soit la façon dont le FARM le traite. 23/24 repassé hors culture.

4. **Dates des aides PAC, paille et indemnités grêle** (27/11/2026) — **tranché le 04/12/2026** : quand le FARM ne donne pas de date, date de clôture de la campagne (30/06).

6. **Maïs 2025 sans bon de livraison** (02/12/2026) — **04/12/2026** : noté dans les anomalies (`ecarts.md`) → **rouvert dans le n° 16** (cultures vendues sans bons).

7. **Champs à confirmer** (02/12/2026) — **04/12/2026** : pas de question ; les champs (parcelles, surfaces) seront modifiables dans l'app.

8. **Lambdastar : report fusionné dans un achat 24/25** (02/12/2026) — **04/12/2026** : correction acceptée ; les petits écarts de stock des anciennes années ne sont pas un problème. (Le report 23/24 « 3,5 l » à 223,13 € était juste : vérifié avec Factures 22-23.)

9. **Packs de produits** (02/12/2026) — **tranché le 04/12/2026** : dans l'app, facture multiligne avec le montant de chaque produit (produits séparés). Pour l'historique importé, les packs restent un seul produit (les factures ne donnent pas le prix de chaque composant ; petits écarts de stock acceptés, n° 8).

12. **Dates en 2025 dans Factures 23-24** (02/12/2026) — **tranché le 04/12/2026** : erreur sur l'année ; dates corrigées d'un an (2324-094, 164, 166, 167, 168).

14. **Dates douteuses dans Factures 22-23** (04/12/2026) — **tranché le 04/12/2026** : corrigées d'un an pour retomber dans les dates de 22/23 (KERB Flo, Orge KWS Faro 125 kg, travaux de printemps, crédit agricole ×2, Orange, Latitude ×2).

_(n° 10 et 13 regroupés dans le n° 5.)_
