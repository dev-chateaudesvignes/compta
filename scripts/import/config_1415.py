# Version 07/12/2026 14h45 (Chardex retiré des nouveaux produits : déjà au catalogue)
"""Config campagne 2014/2015 (récolte 2015) pour prep_commun.py."""
from config_1516 import CATALOGUE as CAT_PREC
from config_1718 import CHAMPS as CHAMPS_1718

LOT = '1415'
DESCRIPTION = 'Import campagne 2014/2015 (Factures 14-15, BL 2015, Prix moyens récolte 2015, Surfaces 2015, FARM 14-15).'
OUT = 'lots/lot_1415.json'
FACTURES = 'sources/1415/factures_1415.ods'
BL_CSV = 'sources/1415/csv/bl_2015-Feuille1.csv'
FARM_NOM = '14-15'
YEAR = 2015; CAMP = '2014 / 2015'
SURF = {'Blé': 33.00, "Orge d'hiver": 13.41, 'Colza': 21.43, 'Jachère': 5.73}
SURF_TOTAL = 73.57

# --- colonnes du fichier Factures 14-15 (aucune date ; le stock au 30/06/15 est dans la colonne titrée « Stock 31/12/15 »,
#     c'est elle qui retombe sur le report 15/16)
COL_INTRANTS = dict(first_row=8, date=0, lib=2, montant=3,
                    cultures={5: 'Blé', 6: "Orge d'hiver", 7: 'Colza', 8: 'Maïs', 9: 'Luzerne', 10: 'Jachère'},
                    a_rep=12, hc=14, stock=16, stock_txt=17, ouv=3, notes=[18], report_total_min=1500, grand_total_min=35000)
COL_TRAVAUX = dict(first_row=5, date=9, lib=0, montant=1, a_rep=10,
                   cultures={3: 'Blé', 4: 'Maïs', 5: 'Colza', 6: "Orge d'hiver", 7: 'Luzerne', 8: 'Jachère'})
COL_CHARGES = dict(first_row=4, date=10, lib=0, montant=1,
                   cats={3: 'Assurances', 4: 'Taxes / AFR', 5: 'Fermages / baux', 6: 'Centre comptable', 7: 'Divers frais généraux',
                         8: 'MSA', 9: 'Hors culture'})

def check_lines(L):
    for l in L:
        assert not any(l['parts'].get(c) for c in ('Maïs', 'Luzerne')), l['libelle']

# --- catalogue
NEWP = {'Actirob': ('Adjuvants', 'l'), 'Metarex': (CAT_PREC['Skaelim Maxi Plus'][0], 'kg'), 'Colza Attletik': ('Semences', 'dose'),
        'Colza Attenzo': ('Semences', 'dose'), 'Pearl Protech': ('Insecticides', 'l'), 'Elton': ('Fongicides', 'l'),
        'Blé Arezzo': ('Semences', 'kg'), 'Blé Sokal': ('Semences', 'kg'), 'Blé Cellule': ('Semences', 'kg'),
        'Antilope': ('Fongicides', 'l'), 'Sunorg Pro': ('Fongicides', 'l'), 'Nicanor': ('Désherbants', 'kg')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2015 : mêmes champs que 15/16 à 17/18, surfaces un peu différentes ; pas de partie jachère au Charme St Foin)
CHAMPS_NOTE = 'Import 14/15 : Surfaces 2015, parcelles reprises de 17/18.'
_S = {'Combe Martin': 20.94, 'Combe Martin 0,58': 0.49, 'Courrières': 13.41, 'Voissière': 1.44, 'Montant': 2.34, 'Cerisier': 10.23,
      'Quatre Vingt': 3.73, 'Puisot': 1.10, 'Pommier': 6.56, 'Charme St Foin': 3.19, 'Faulot': 4.41, 'Perrode': 0.54,
      'Verfontaine': 3.37, 'Village': 1.40, 'Vignes Blanches': 0.42}
_N = {'Combe Martin 0,58': 'Nom gardé pour suivre le champ d’une année à l’autre (0,49 ha en 2015).',
      'Courrières': 'Avec ZC 46 (sortie 12/2018). Parcelles à vérifier.',
      'Charme St Foin': 'Champ entier en blé (Surfaces 2015), avec ZO 22 (sortie 12/2018). Parcelles à vérifier.',
      'Cerisier': 'Avec ZB 23 (Montsaulées). Parcelles à vérifier.', 'Montant': 'Nom du fichier : « Montants ».',
      'Perrode': 'Nom du fichier : « La Perrode ».', 'Vignes Blanches': 'Parcelle sortie en 10/2018 (fin de bail).'}
CHAMPS = {n: (s, CHAMPS_1718[n][1], _N.get(n)) for n, s in _S.items()}
ASSOL = {'Colza': ['Combe Martin', 'Combe Martin 0,58'], "Orge d'hiver": ['Courrières'],
         'Blé': ['Voissière', 'Montant', 'Cerisier', 'Quatre Vingt', 'Puisot', 'Pommier', 'Charme St Foin', 'Faulot'],
         'Jachère': ['Perrode', 'Verfontaine', 'Village', 'Vignes Blanches']}

# --- livraisons (BL 2015 : « variété/lieu »)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé'}
BL_ORDER = 'var/lieu'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Courrières'): 'Courrières', ('Colza', 'Combe Martin'): 'Combe Martin',
            ('Blé', 'Quatre Vingt'): 'Quatre Vingt', ('Blé', 'Pommier'): 'Pommier', ('Blé', 'Faulot'): 'Faulot',
            ('Blé', 'Voissière'): 'Voissière', ('Blé', 'Montants'): 'Montant', ('Blé', 'Cerisiers'): 'Cerisier',
            ('Blé', 'Charme St Foin'): 'Charme St Foin'}   # « Quatre Vingt/Puisot » : deux champs
BL_ATTENDU = {"Orge d'hiver": 116663, 'Colza': 68840, 'Blé': 258020}

# --- ventes (Prix Moyens Réalisés récolte 2015)
CONTRATS = {'Blé': [('2014-12-18', 25, 181), ('2015-04-30', 25, 160), ('2016-02-19', 25, 118), ('2016-04-06', 25, 113),
                    ('2016-04-15', 25, 113), ('2016-04-20', 25, 114), ('2016-04-22', 108.02, 115)],
            'Colza': [('2015-04-28', 12.5, 349), ('2015-06-02', 12.5, 363), ('2015-06-19', 12.5, 370), ('2016-03-23', 10, 349),
                      ('2016-04-06', 10, 352), ('2016-04-20', 11.34, 359)],
            "Orge d'hiver": [('2015-07-24', 116, 150)]}
FARM_GRAIN = {'Blé': 31979.22, "Orge d'hiver": 17089.71, 'Colza': 24382.32}
VENTES_EXTRA = []
# paille : le FARM 14-15 ne donne que le total (662,09 €) -> réparti au prorata des surfaces blé + orge
PAILLE = {'Blé': 470.78, "Orge d'hiver": 191.31}
DPB = {'Blé': 7941.30, "Orge d'hiver": 3227.06, 'Colza': 5157.03, 'Jachère': 1378.90}

# --- achats : n° de ligne -> (produit, qté, qté en stock au 30/06/15)
M = {3: ('Mavrick Smart', 1.7, 1), 4: ('Sticman', 3, 3), 5: ('Actirob', 10, 0), 6: ('Tomigan', 3, 3), 7: ('Madit', 2, 2),
     14: ('Input', 3, 0), 16: ('Nebraska', 3, 2), 17: ('Metarex', 220, 0), 20: ('Prosaro', 2.5, 0), 21: ('Stabilan', 12, 0),
     24: ('Agave', 100, 0), 25: ('Colza Attletik', 4, 0), 26: ('Colza Attenzo', 3, 0), 27: ('Devrinol', 30, 0), 28: ('Sultan', 30, 0),
     29: ('Pearl Protech', 20, 0), 30: ('Unibore', 100, 0), 31: ('Sultan', 10, 0), 32: ('Skaelim Maxi Plus', 300, 90),
     33: ('Chardol 600', 15, 0), 34: ('Avadex 480', 40, 0), 35: ('Fianaky', 10, 5), 36: ('Elton', 10, 0), 37: ('Blé Arezzo', 1800, 0),
     38: ('Blé Arezzo', 150, 0), 39: ('Orge Etincel', 1800, 0), 40: ('Blé Sokal', 1600, 0), 41: ('Blé Cellule', 1200, 0),
     42: ('Blé Cellule', 200, 0), 43: ('Blé Sokal', 200, 0), 44: ('Blé Sokal', -400, 0), 45: ('Blé Sokal', -100, 0),
     46: ('Blé Arezzo', -600, 0), 47: ('Blé Arezzo', 25, 0), 48: ('Tablo 700', 30, 3), 49: ('Antilope', 5, 0), 50: ('Kerb Flo', 40, 0),
     51: ('Blé Cellule', -200, 0), 52: ('C5 Flex', 40, 0), 53: ('Input', 30, 0), 54: ('Viverda', 40, 2), 55: ('Pack Aviator 325', None, 0),
     56: ('Ducat', 10, 3), 58: ('Sunorg Pro', 20, 0), 59: ('Pictor Pro', 7.5, .75), 60: ('Prosaro', 5, 0), 61: ('Abak', 3, 0),
     62: ('Absolu', 6, 2.8), 63: ('Huile Mix-In', 20, 0), 64: ('Primus WG', .2, 0), 65: ('Nicanor', .3, 0), 66: ('C5 Flex', 20, 15),
     67: ('Input', 10, 0), 68: ('Bumper P', 20, 20), 69: ('Terpal', 25, 0), 70: ('Duo Unix + Cherokee', 2, .6), 71: ('DAP 18/46', 4700, 0),
     72: ('DAP 18/46', 1850, 0), 73: ('Ammonitrate 33,5', 3760, 0), 76: ('Abak', 3, 0), 77: ('Huile Mix-In', 20, 0), 78: ('Axéo', 20, 0),
     79: ('Oklar', 2, 0), 80: ('Huile Mix-In', 20, 0), 81: ('Basammon / Sulfo', 80, 0), 83: ('Ammonitrate 33,5', 2160, 0),
     84: ('Ammonitrate 33,5', 8180, 0), 85: ('Urée 46', 2070, 0), 86: ('Basammon / Sulfo', 4500, 0), 87: ('Urée 46', 2250, 0),
     88: ('Axéo', 10, 0), 89: ('Nicanor', -.2, 0), 91: ('Input', -10, 0), 93: ('Urée 46', 3520, 0), 94: ('Urée 46', 3810, 0),
     95: ('Mavrick Smart', 5, 5), 97: ('Chardex', 5, 0)}
FAMX = {2: 'Divers à répartir', 8: 'Divers', 9: 'Divers à répartir', 10: 'Désherbants', 11: 'Désherbants', 22: 'Divers à répartir',
        57: 'Divers à répartir', 74: 'Divers à répartir', 75: 'Divers à répartir', 82: 'Hors culture', 90: 'Oligos', 92: 'Semences',
        96: 'Oligos', 98: 'Divers', 99: 'Assurance grêle'}
SKIP_LINES = {12, 13,   # Bromotril cédé au GAEC : achat et avoir du même montant, sans répartition
              106}      # « Complément (solde 19/08/17) » 96,73 € = ligne 1516-122 du fichier 15-16, rattachée ici par FIXES
_SP = 'sans produit au catalogue, comme ses reports suivants.'
NOTES = {2: 'Acanto : sans produit au catalogue ; à répartir comme le FARM (divers à répartir).',
         3: '« Mavrick » rattaché au produit Mavrick Smart.', 7: 'Libellé « 3 l » ; 2 l retenus comme le report 16/17.',
         8: 'Pyros : sans produit au catalogue.', 9: 'Pyrimex : ' + _SP, 10: 'Nemo : ' + _SP, 11: 'Diode : ' + _SP,
         14: 'Note du fichier : « à vérifier ».', 16: '1 l consommé (à répartir comme le FARM), 2 l en stock au 30/06/15.',
         22: 'Isard : sans produit au catalogue ; à répartir comme le FARM (divers à répartir).',
         17: 'Antilimaces.', 24: 'Glyphosate : à répartir comme le FARM.', 55: 'Pack Aviator : 2 unités, quantité en litres non indiquée.',
         57: 'Pyrimex ME : ' + _SP + ' Tout en stock au 30/06/15.', 65: 'Part hors culture du fichier (35,14 €, produit rendu) sur une ligne séparée.',
         70: 'Duo Unix + Cherokee : 2 unités (10 + 10 l), stock « 6+6 l » au 30/06/15, soit 0,6 unité.',
         74: 'Reliquats azote : divers à répartir comme le FARM.', 75: 'Reliquats azote : divers à répartir comme le FARM.',
         82: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.', 89: 'Avoir.', 91: 'Avoir : retour de 10 l d’Input.',
         90: 'Epso Top : oligos comme le FARM 14-15.', 96: 'Avoir Epso Top : oligos comme le FARM 14-15.',
         92: 'Ray-grass anglais (jachère), sans produit au catalogue.', 95: 'Libellé « 5 l à redonner » : tout en stock au 30/06/15.',
         98: 'Remboursement de taxe CVO, déduit des intrants comme dans le fichier.'}
BAD_DATES = {}
DATES_A_VERIFIER = set()
TFAM = [('Sarl TSA Entretien Jachères', 'Autres travaux'), ('Yves RENAUD', 'Récolte')]
TFAM_LINES = {100: 'Travail du sol', 101: 'Autres travaux', 102: 'Travail du sol', 103: 'Travail du sol', 104: 'Bonus TSA'}
NOTES[101] = 'Libellé « SARL TSA » seul ; montant rangé en autres travaux comme le FARM 14-15 (antilimaces).'
NOTES[100] = NOTES[102] = NOTES[103] = 'Libellé « SARL TSA » seul ; travail du sol comme le FARM 14-15.'
NOTES[104] = 'Complément TSA de la campagne : Bonus TSA, hors culture (décision 04/12/2026) ; le FARM 14-15 le répartit en travail du sol.'
ACHATS_EXTRA = [dict(lib='Latitude (4e trimestre)', typ='Frais généraux', fam='Centre comptable', montant=270.30, date=None,
                     note='Repris du FARM 14-15 (centre comptable 1 201,20 € contre 930,90 € dans le fichier Factures : il manque une facture '
                          'trimestrielle Latitude de 270,30 €), comme l’assurance grêle (décision 04/12/2026).')]

# --- le complément TSA de 96,73 € est compté une seule fois : dans 14/15, comme les deux FARM (le FARM 14-15 le compte,
#     « solde 19/08/17 » ; le FARM 15-16 ne le compte pas). La ligne 1516-122 du fichier 15-16 change de campagne.
FIXES = {'Achats': [dict(key='1516-122', fields={'Campagne': [{'$ref': 'Campagnes', 'key': CAMP}],
         'Note': 'Facture du fichier Factures 15-16 (« ref 2015/2016 »), aussi présente dans Factures 14-15 (« solde 19/08/17 »). '
                 'Comptée une seule fois, en 14/15 comme les FARM 14-15 et 15-16 (décision du 07/12/2026). Bonus TSA, hors culture.'})]}
CONTROLES_FIX = {'Bonus TSA non réparti': 1302.93, 'Résultat avant impôts': 9297.08}
CONTROLES_AUTRES = [('2015 / 2016', 'Bonus TSA non réparti', 0), ('2015 / 2016', 'Résultat avant impôts', -2038.32)]

# --- contrôles (FARM 14-15 ; travaux : le FARM répartit les compléments TSA en travail du sol)
FARM = {'Intrants': {'Blé': 17445.16, "Orge d'hiver": 7425.87, 'Colza': 11795.67, 'Jachère': 68.74},
        'Travaux agricoles': {'Blé': 10293.85, "Orge d'hiver": 4182.55, 'Colza': 6614.53, 'Jachère': 144.52},
        'Frais généraux': {'Blé': 11011.80, "Orge d'hiver": 4474.80, 'Colza': 7151.00, 'Jachère': 1912.05}}
