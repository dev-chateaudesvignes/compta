# Version 07/12/2026
"""Config campagne 2013/2014 (récolte 2014) pour prep_commun.py."""
from config_1415 import CATALOGUE as CAT_PREC
from config_1718 import CHAMPS as CHAMPS_1718

LOT = '1314'
DESCRIPTION = 'Import campagne 2013/2014 (Factures 13-14, BL 2014, Prix moyens récolte 2014, Surfaces 2014, FARM 13-14).'
OUT = 'lots/lot_1314.json'
FACTURES = 'sources/1314/factures_1314.ods'
BL_CSV = 'sources/1314/csv/bl_2014-Feuille1.csv'
FARM_NOM = '13-14'
YEAR = 2014; CAMP = '2013 / 2014'
SURF = {'Blé': 26.78, "Orge d'hiver": 21.43, 'Colza': 14.01, 'Maïs': 7.60, 'Jachère': 5.73}
SURF_TOTAL = 75.55

# --- colonnes du fichier Factures 13-14 (aucune date ; pas de ligne de total après les reports : fin marquée par « Achats »)
COL_INTRANTS = dict(first_row=8, date=0, lib=2, montant=3,
                    cultures={5: 'Blé', 6: "Orge d'hiver", 7: 'Colza', 8: 'Maïs', 9: 'Luzerne', 10: 'Jachère'},
                    a_rep=12, hc=14, stock=15, stock_txt=16, ouv=3, notes=[17], report_total_min=99999, grand_total_min=99999,
                    report_end_lib='Achats', stop_lib='TOTAL')
COL_TRAVAUX = dict(first_row=5, date=9, lib=0, montant=1, a_rep=10,
                   cultures={3: 'Blé', 4: 'Maïs', 5: 'Colza', 6: "Orge d'hiver", 7: 'Luzerne', 8: 'Jachère'})
COL_CHARGES = dict(first_row=4, date=10, lib=0, montant=1,
                   cats={3: 'Assurances', 4: 'Taxes / AFR', 5: 'Impôts', 6: 'Centre comptable', 7: 'Divers frais généraux', 8: 'Hors culture'})

def check_lines(L):
    for l in L:
        assert not l['parts'].get('Luzerne'), l['libelle']

# --- catalogue
NEWP = {'Bora': ('Oligos', 'l'), 'First': ('Désherbants', 'l'), 'Belstar': ('Désherbants', 'l'), 'Constel': ('Fongicides', 'l'),
        'Lagon': ('Désherbants', 'l'), 'Maïs Millesium': ('Semences', 'dose'), '11/21/11': ('Engrais', 'kg'),
        'Banvel': ('Désherbants', 'l'), 'Trichotop Max': ('Insecticides', 'dose')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2014 : 75,55 ha ; Pouilly s/Vingeanne = parcelle A 01, sortie en 09/2014)
CHAMPS_NOTE = 'Import 13/14 : Surfaces 2014, parcelles reprises de 17/18.'
_S = {'Combe Martin': 20.94, 'Combe Martin 0,58': 0.49, 'Courrières': 13.41, 'Quatre Vingt': 3.73, 'Puisot': 1.10, 'Pommier': 6.56,
      'Voissière': 1.44, 'Montant': 2.34, 'Cerisier': 10.23, 'Charme St Foin': 3.19, 'Faulot': 4.41, 'Perrode': 0.54,
      'Verfontaine': 3.37, 'Village': 1.40, 'Vignes Blanches': 0.42}
_N = {'Combe Martin 0,58': 'Nom gardé pour suivre le champ d’une année à l’autre (0,49 ha en 2014).',
      'Courrières': 'Avec ZC 46 (sortie 12/2018). Parcelles à vérifier.',
      'Charme St Foin': 'Champ entier (Surfaces 2014), avec ZO 22 (sortie 12/2018). Parcelles à vérifier.',
      'Cerisier': 'Avec ZB 23 (Montsaulées). Parcelles à vérifier.', 'Montant': 'Nom du fichier : « Montants ».',
      'Perrode': 'Nom du fichier : « La Perrode ».', 'Vignes Blanches': 'Parcelle sortie en 10/2018 (fin de bail).'}
CHAMPS = {n: (s, CHAMPS_1718[n][1], _N.get(n)) for n, s in _S.items()}
CHAMPS['Pouilly s/Vingeanne'] = (1.98, ['A 01'], 'Nom du fichier : « Pouilly s/V ». Parcelle A 01 (Champ L’Hermite), sortie en 09/2014.')
ASSOL = {"Orge d'hiver": ['Combe Martin', 'Combe Martin 0,58'],
         'Blé': ['Courrières', 'Pouilly s/Vingeanne', 'Quatre Vingt', 'Puisot', 'Pommier'],
         'Colza': ['Voissière', 'Montant', 'Cerisier'], 'Maïs': ['Charme St Foin', 'Faulot'],
         'Jachère': ['Perrode', 'Verfontaine', 'Village', 'Vignes Blanches']}

# --- livraisons (BL 2014 : « variété/lieu »)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé', 'MAIS': 'Maïs'}
BL_ORDER = 'var/lieu'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Combe Martin'): 'Combe Martin', ('Colza', 'Voissière'): 'Voissière', ('Colza', 'Montants'): 'Montant',
            ('Colza', 'Cerisiers'): 'Cerisier', ('Blé', 'Quatre Vingt'): 'Quatre Vingt', ('Blé', 'Pommier'): 'Pommier',
            ('Blé', 'Courrières'): 'Courrières', ('Maïs', 'Faulot'): 'Faulot'}   # « Puisot Pouilly » : deux champs
BL_ATTENDU = {"Orge d'hiver": 146271, 'Colza': 55485, 'Blé': 185448, 'Maïs': 56307}

# --- ventes (Prix Moyens Réalisés récolte 2014 ; blé : 43,4 t sans contrat ; maïs : aucun contrat)
CONTRATS = {'Blé': [('2014-04-22', 25, 182), ('2014-11-25', 17.048, 128.5), ('2015-01-08', 25, 177), ('2015-01-20', 25, 177),
                    ('2005-01-20', 25, 160, '2015-01-20'), ('2015-02-26', 25, 149)],
            'Colza': [('2014-11-20', 10, 322), ('2015-01-08', 10, 344), ('2015-01-20', 10, 343), ('2015-02-12', 10, 343),
                      ('2015-02-19', 15.485, 345)],
            "Orge d'hiver": [('2014-07-31', 146.271, 140)], 'Maïs': []}
FARM_GRAIN = {'Blé': 29762.69, "Orge d'hiver": 19334.24, 'Colza': 18714.50, 'Maïs': 5415.05}
VENTES_EXTRA = []
PAILLE = {'Blé': 490.07, "Orge d'hiver": 392.17}
DPB = {'Blé': 6833.60, "Orge d'hiver": 5468.41, 'Colza': 3575.01, 'Maïs': 1939.33, 'Jachère': 1462.15}

# --- achats : n° de ligne -> (produit, qté, qté en stock au 30/06/14)
M = {3: ('Mavrick Smart', 7, 1.7), 4: ('Sticman', 3, 3), 5: ('Actirob', 10, 10), 6: ('Bora', 30, 0), 7: ('Chardol 600', 10, 0),
     8: ('Pearl Protech', 15, 0), 9: ('Huile Mix-In', 40, 0), 11: ('First', 3, 0), 12: ('Tomigan', 3, 3), 13: ('Madit', 2, 2),
     15: ('Belstar', 4, 0), 16: ('Pictor Pro', 1.5, 0), 22: ('Input', 3, 3), 23: ('Nebraska', 3, 3),
     26: ('CAP 95', 29.94, 0), 29: ('Colza Dynastie', 4, 0), 30: ('Devrinol', 25, 0), 31: ('Sultan', 15, 0), 32: ('Colza Attletik', 1, 0),
     33: ('Pearl Protech', 5, 0), 34: ('Metarex', 300, 0), 35: ('Borefast', 20, 0), 36: ('Colza Dynastie', -1, 0), 37: ('Constel', 90, 0),
     38: ('Antilope', 15, 0), 39: ('Tablo 700', 10, 0), 40: ('Metarex', 300, 0), 41: ('Chardol 600', 20, 0), 43: ('Kerb Flo', 20, 0),
     44: ('Kerb Flo', 5, 0), 45: ('Tablo 700', -4, 0), 46: ('Blé Sokal', 1200, 0), 47: ('Orge Etincel', 1200, 0),
     48: ('Orge Etincel', 1200, 0), 49: ('Orge Etincel', 600, 0), 50: ('Blé Sokal', 450, 0), 51: ('Blé Sokal', 50, 0),
     52: ('Blé Arezzo', 600, 0), 53: ('Blé Arezzo', 1200, 0), 54: ('Orge Etincel', -200, 0), 55: ('Metarex', 300, 220),
     56: ('Chardol 600', -5, 0), 57: ('Blé Sokal', -200, 0), 58: ('Constel', -90, 0), 59: ('Lagon', 5, 0), 60: ('Terpal', 50, 0),
     61: ('Viverda', 30, 0), 62: ('Oklar', 4, 0), 63: ('Actirob', 40, 0), 64: ('Pearl Protech', 10, 0), 66: ('Sunorg Pro', 10, 0),
     67: ('Pictor Pro', 2.5, 0), 68: ('Prosaro', 10, 2.5), 69: ('Abak', 3, 0), 72: ('Stabilan', 60, 12), 73: ('Input', 25, 0),
     74: ('Bumper P', 15, 0), 75: ('Axéo', 20, 0), 76: ('Duo Unix + Cherokee', 2, 0), 77: ('Pack Aviator 325', None, 0),
     79: ('Absolu', 9, 0), 80: ('Absolu', None, 0), 84: ('Antilope', -5, 0), 85: ('DAP 18/46', 9000, 0), 86: ('Maïs Millesium', 15, 0),
     87: ('Kiesérite', 750, 0), 88: ('Kiesérite', 1200, 0), 91: ('Stabilan', -20, 0), 92: ('Actirob', 5, 0), 96: ('Actirob', 10, 0),
     97: ('Axéo', 10, 0), 98: ('Kiesérite', 3000, 0), 99: ('DAP 18/46', 1860, 0), 100: ('Urée 46', 8180, 0), 101: ('Urée 46', 3990, 0),
     102: ('DAP 18/46', 600, 0), 103: ('DAP 18/46', 420, 0), 104: ('Urée 46', 5480, 0), 105: ('11/21/11', 340, 0),
     106: ('11/21/11', 1960, 0), 109: ('11/21/11', 120, 0), 110: ('Ammonitrate 33,5', 3360, 0), 111: ('Urée 46', 1370, 0),
     112: ('Mavrick Smart', 5, 0), 113: ('Urée 46', 370, 0), 114: ('Mavrick Smart', -5, 0), 115: ('Banvel', 1, 0),
     116: ('Trichotop Max', 7, 0)}
FAMX = {2: 'Divers à répartir', 10: 'Glyphosate', 14: 'Divers', 17: 'Divers à répartir', 19: 'Désherbants', 20: 'Désherbants',
        21: 'Désherbants', 24: 'Divers à répartir', 27: 'CaO-MgO / analyse terre', 28: 'Hors culture', 42: 'Hors culture',
        78: 'Désherbants', 81: 'Désherbants', 82: 'Désherbants', 83: 'Désherbants', 95: 'Oligos', 107: 'Divers à répartir',
        108: 'Divers à répartir', 117: 'Divers', 118: 'Divers à répartir'}
SKIP_LINES = {18, 25,       # Bofix cédé au GAEC : achat et avoir, sans répartition
              65, 94,       # Pyrimex ME rendu
              70, 90, 93,   # Primus rendu
              71, 89}       # Nicanor rendu
_SP = 'sans produit au catalogue, comme ses reports suivants.'
_HC = 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.'
NOTES = {2: 'Acanto : ' + _SP + ' 0,8 l cédé au GAEC (ligne suivante).', 3: '« Mavrick » rattaché au produit Mavrick Smart.',
         5: 'Note du fichier : « à vérifier ».', 8: '« Pearl Protek » rattaché au produit Pearl Protech.', 10: 'Glyphosate : à répartir comme le FARM.',
         13: 'Libellé « 3 l » ; 2 l retenus comme les reports suivants.', 14: 'Pyros : sans produit au catalogue.',
         17: 'Pyrimex : ' + _SP, 19: 'Nemo : ' + _SP, 20: 'Diode : ' + _SP, 21: 'Bromotril : ' + _SP + ' Cédé au GAEC en 14/15.',
         22: 'Note du fichier : « à vérifier ».', 24: 'Cession de 0,8 l d’Acanto au GAEC.',
         27: 'Épandage : CaO-MgO / analyse terre, à répartir comme le FARM.', 28: _HC + ' Note du fichier : « à vérifier ».', 42: _HC,
         30: '« Devrinol F » rattaché au produit Devrinol.', 62: 'Oklar : 400 g = 4 unités de 100 g.',
         63: '« Huile Actirob B » rattaché au produit Actirob.', 72: '20 l rendus (28,00 €, avoir non réparti ligne « Stabilan - 20 l ») : '
         '28,00 € non répartis ici, compensés par l’avoir.', 91: 'Avoir de 20 l de Stabilan, non réparti dans le fichier : compense les 28,00 € non répartis de l’achat.',
         76: '« 2Duo Unix 10 l + Cherokke 10 l » : 2 unités.', 77: 'Pack Aviator 325 XPRO : 3 unités, quantité en litres non indiquée.',
         78: 'Isard : sans produit au catalogue, comme son report 14/15.', 82: 'Isard : sans produit au catalogue, comme son report 14/15.',
         83: 'Isard (avoir) : sans produit au catalogue.', 80: 'Libellé « Absolu la dose 2 x 6000 gr » : quantité non retenue (prix incohérent avec la ligne précédente).',
         81: 'Ergon : ' + _SP, 95: 'Epso Top : oligos comme le FARM 13-14.', 112: '« Mavrick Flo » rattaché au produit Mavrick Smart.',
         114: 'Avoir Mavrick Flo.', 117: 'Remboursement de taxe CVO, déduit des intrants comme dans le fichier.',
         118: 'Achat au GAEC (Epso Top 75 kg + Axéo 1 l) : à répartir comme dans le fichier.',
         55: 'Fichier : 339,47 € sur le blé + 933,56 € en stock = 1 273,03 € pour une facture de 1 272,03 € : reste à répartir de −1,00 €.',
         107: 'Reliquats azote : divers à répartir comme le FARM.', 108: 'Reliquats azote : divers à répartir comme le FARM.'}
BAD_DATES = {}
DATES_A_VERIFIER = set()
TFAM = [('GAEC du Maye', 'Travail du sol'), ('Id Epandage anti-limace', 'Autres travaux'), ('Erreur facture', 'Travaux divers à répartir'),
        ('Redressement facture', 'Travaux divers à répartir'), ('Sarl TSA Complément', 'Bonus TSA'), ('SARL TSA', 'Travail du sol'),
        ('Entretien Jachères', 'Autres travaux'), ('Yves RENAUD', 'Récolte')]
NOTES[119] = 'Travaux d’automne facturés par le GAEC du Maye (même montant que la ligne TSA suivante) : travail du sol comme le FARM.'
NOTES[121] = 'Annulé par le « redressement facture 13 » (−457 €) : les deux lignes s’annulent.'
NOTES[125] = 'Redressement de la facture 13 (note du fichier : −457 € de travaux et −43 € d’achat de phytos par le GAEC).'
NOTES[126] = 'Complément TSA de la campagne : Bonus TSA, hors culture (décision 04/12/2026) ; le FARM 13-14 le répartit en travail du sol.'
ACHATS_EXTRA = [dict(lib='Assurance grêle', typ='Intrants', fam='Assurance grêle', montant=1735.59, date=None,
                     parts={'Blé': 412.59, "Orge d'hiver": 331.43, 'Colza': 838.46, 'Maïs': 153.11},
                     note='Repris du FARM 13-14 (absent du fichier Factures), répartition par culture du FARM (décision 04/12/2026).'),
                dict(lib='Ristournes', typ='Intrants', fam='Divers à répartir', montant=-403.07, date=None, a_rep=-403.07,
                     note='Repris du FARM 13-14 (ligne « Divers à répartir / Ristournes » : −280,57 €, dont 122,50 € de divers du fichier) ; '
                          'absentes du fichier Factures ; à répartir.'),
                dict(lib='Fermages', typ='Frais généraux', fam='Fermages / baux', montant=10856.21, date=None,
                     note='Repris du FARM 13-14 : l’onglet Charges Diverses du fichier ne contient pas les fermages.'),
                dict(lib='MSA', typ='Frais généraux', fam='MSA', montant=13658.00, date=None,
                     note='Repris du FARM 13-14 : l’onglet Charges Diverses du fichier ne contient pas la MSA.')]

# --- contrôles (FARM 13-14 ; travaux : le FARM répartit le complément TSA en travail du sol)
FARM = {'Intrants': {'Blé': 16045.58, "Orge d'hiver": 11503.48, 'Colza': 9808.29, 'Maïs': 4510.13, 'Jachère': -21.28},
        'Travaux agricoles': {'Blé': 8273.82, "Orge d'hiver": 6495.11, 'Colza': 4391.55, 'Maïs': 2356.73, 'Jachère': 108.39},
        'Frais généraux': {'Blé': 9932.83, "Orge d'hiver": 7948.49, 'Colza': 5196.38, 'Maïs': 1726.79, 'Jachère': 2125.28}}
CONTROLES_AUTRES = []
NOTES[45] = 'Avoir de 246 € : le fichier indique « −20 l », mais au prix de l’achat (61,50 €/l) cela fait 4 l ; quantité corrigée à −4 l (décision 07/12/2026).'
