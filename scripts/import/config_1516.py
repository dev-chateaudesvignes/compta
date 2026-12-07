# Version 07/12/2026
"""Config campagne 2015/2016 (récolte 2016) pour prep_commun.py."""
from config_1617 import CATALOGUE as CAT_PREC, CHAMPS as CHAMPS_1617

LOT = '1516'
DESCRIPTION = 'Import campagne 2015/2016 (Factures 15-16, BL 2016, Prix moyens récolte 2016, Surfaces 2016, FARM 15-16).'
OUT = 'lots/lot_1516.json'
FACTURES = 'sources/1516/factures_1516.ods'
BL_CSV = 'sources/1516/csv/bl_2016-Feuille1.csv'
FARM_NOM = '15-16'
YEAR = 2016; CAMP = '2015 / 2016'
SURF = {'Blé': 21.49, "Orge d'hiver": 17.36, 'Colza': 22.22, 'Orge de printemps': 6.58, 'Jachère': 5.92}
SURF_TOTAL = 73.57

# --- colonnes du fichier Factures 15-16 (aucune date dans les 3 onglets ; pas de texte de stock)
COL_INTRANTS = dict(first_row=8, date=0, lib=2, montant=3,
                    cultures={5: 'Blé', 6: "Orge d'hiver", 7: 'Colza', 8: 'Orge de printemps', 9: 'Luzerne', 10: 'Jachère'},
                    a_rep=12, hc=14, stock=15, stock_txt=19, ouv=3, notes=[16], report_total_min=2000, grand_total_min=40000)
COL_TRAVAUX = dict(first_row=5, date=9, lib=0, montant=1, a_rep=10,
                   cultures={3: 'Blé', 4: 'Orge de printemps', 5: 'Colza', 6: "Orge d'hiver", 7: 'Luzerne', 8: 'Jachère'})
COL_CHARGES = dict(first_row=4, date=13, lib=0, montant=1,
                   cats={3: 'Assurances', 4: 'Taxes / AFR', 5: 'Impôts', 6: 'Centre comptable', 7: 'Divers frais généraux',
                         8: 'MSA', 9: 'Hors culture', 10: 'Hors culture', 11: 'Fermages / baux'})

def check_lines(L):
    for l in L:
        assert not l['parts'].get('Luzerne'), l['libelle']

# --- catalogue
NEWP = {'Colza Trezzor': ('Semences', 'dose'), 'Borefast': ('Oligos', 'l'), 'Duo Cumix Max + Cherokee': ('Fongicides', 'u'),
        'Bofix': ('Désherbants', 'l'), 'Primus WG': ('Désherbants', 'kg'), 'Orge Sebastian': ('Semences', 'kg'),
        'Cherokee': ('Fongicides', 'l'), 'Axial One': ('Désherbants', 'l'), 'Bravo Premium': ('Fongicides', 'l')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2016 = déclaration PAC 2015 : mêmes champs et surfaces qu'en 16/17)
CHAMPS_NOTE = 'Import 15/16 : Surfaces 2016 (PAC 2015), champs et parcelles repris de 17/18.'
CHAMPS = dict(CHAMPS_1617)
ASSOL = {'Blé': ['Combe Martin', 'Combe Martin 0,58'], 'Colza': ['Courrières', 'Charme St Foin', 'Voissière', 'Faulot'],
         "Orge d'hiver": ['Montant', 'Cerisier', 'Quatre Vingt', 'Puisot'], 'Orge de printemps': ['Pommier'],
         'Jachère': ['Perrode', 'Verfontaine', 'Village', 'Vignes Blanches', 'Charme St Foin (jachère)']}

# --- livraisons (BL 2016 : « variété/lieu » ; colza parfois « /lieu » sans variété)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé', 'ORGE Printemps': 'Orge de printemps'}
BL_ORDER = 'var/lieu'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Puisot'): 'Puisot', ("Orge d'hiver", 'Montants'): 'Montant', ("Orge d'hiver", 'Quatre Vingt'): 'Quatre Vingt',
            ("Orge d'hiver", 'Cerisier'): 'Cerisier', ('Colza', 'Voissière'): 'Voissière', ('Colza', 'Courrières'): 'Courrières',
            ('Colza', 'Charme St Foin'): 'Charme St Foin', ('Colza', 'Faulot'): 'Faulot', ('Blé', 'Combe Martin'): 'Combe Martin',
            ('Orge de printemps', 'Pommier'): 'Pommier'}
BL_ATTENDU = {"Orge d'hiver": 121806, 'Colza': 76205, 'Blé': 108127, 'Orge de printemps': 21689}

# --- ventes (Prix Moyens Réalisés récolte 2016 ; blé : 20,427 t sans contrat ; orge de printemps : aucun contrat)
CONTRATS = {'Blé': [('2016-05-13', 25, 133), ('2016-11-28', 26.421, 147.5), ('2017-01-30', 5.696, 150.5), ('2017-01-30', 30.583, 145.5)],
            'Colza': [('2016-05-11', 12.5, 361), ('2016-05-27', 12.5, 370), ('2016-09-19', 20, 380), ('2016-10-31', 10, 388),
                      ('2016-12-02', 10, 396), ('2016-12-16', 11.205, 405)],
            "Orge d'hiver": [('2016-07-30', 121.806, 140)], 'Orge de printemps': []}
FARM_GRAIN = {'Blé': 14927.40, "Orge d'hiver": 14915.14, 'Colza': 28867.88, 'Orge de printemps': 3162.04}
VENTES_EXTRA = []
PAILLE = {'Blé': 306.70, "Orge d'hiver": 247.76, 'Orge de printemps': 93.91}
DPB = {'Blé': 5175.04, "Orge d'hiver": 4180.49, 'Colza': 5350.83, 'Orge de printemps': 1584.54, 'Jachère': 1425.60}

# --- achats : n° de ligne -> (produit, qté, qté en stock au 30/06/16)
M = {2: ('Mavrick Smart', 6, 6), 3: ('Sticman', 3, 3), 4: ('Tomigan', 3, 3), 5: ('Madit', 2, 2), 10: ('Nebraska', 2, 2),
     11: ('Skaelim Maxi Plus', 90, 0), 12: ('Fianaky', 5, 0), 13: ('Tablo 700', 3, 3), 14: ('Viverda', 2, 0), 15: ('Ducat', 3, 3),
     16: ('Pictor Pro', .75, 0), 17: ('Absolu', 2.8, 2.8), 18: ('C5 Flex', 15, 13), 19: ('Bumper P', 20, 10),
     20: ('Duo Unix + Cherokee', None, 0),
     22: ('CAP 95', 29.94, 0), 27: ('Colza Trezzor', 4, 0), 28: ('Colza Dynastie', 3, 0), 29: ('Devrinol', 35, 0), 30: ('Sultan', 40, 0),
     31: ('Agave', 120, 20), 32: ('Borefast', 110, 0), 33: ('Skaelim Maxi Plus', 300, 120), 34: ('Lambdastar', 3, 0),
     35: ('Fianaky', 20, 7), 36: ('Gondor', 5, 2), 37: ('Chardol 600', 20, 0), 38: ('Orge Etincel', 1800, 0), 39: ('Orge Etincel', 500, 0),
     40: ('Blé Syllon', 1200, 0), 41: ('Blé Compil', 1200, 0), 42: ('Blé Syllon', 200, 0), 43: ('Blé Compil', 50, 0),
     44: ('Blé Compil', 100, 0), 45: ('Orge Etincel', -250, 0), 46: ('Blé Syllon', 25, 0), 47: ('Varia', 170, 0), 48: ('Kerb Flo', 40, 0),
     52: ('Urée 46', 3460, 0), 53: ('Ammonitrate 33,5', 5690, 0), 54: ('DAP 18/46', 5980, 0), 55: ('DAP 18/46', 2970, 0),
     56: ('Abak', 2.5, 0), 57: ('Abak', 2.5, 0), 58: ('Huile Adenda', 20, 0), 59: ('Oklar', 2, 0), 60: ('Axéo', 20, 0),
     61: ('Pictor Pro', 5, 0), 62: ('Metcostar', 15, 2), 63: ('Mandarin Pro', 6, 0), 64: ('Prosaro', 10, 0),
     65: ('Duo Cumix Max + Cherokee', 1, 0), 66: ('Terpal', 45, 0), 67: ('Pack Aviator 325', None, 3), 68: ('Stabilan', 40, 0),
     69: ('Viverda', 25, 0), 70: ('Input', 20, 0), 73: ('Huile Adenda', 20, 3), 75: ('Bofix', 20, 0), 76: ('Primus WG', .1, .1),
     80: ('Orge Sebastian', 600, 0), 81: ('Orge Sebastian', 300, 0), 82: ('Urée 46', 4430, 0), 83: ('Basammon / Sulfo', 4460, 0),
     84: ('DAP 18/46', 1050, 0), 88: ('Cherokee', 5, 0), 89: ('Unix Max', 5, 0), 91: ('Orge Sebastian', 300, 0),
     92: ('Kiesérite', 1240, 0), 95: ('Orge Sebastian', -125, 0), 96: ('Urée 46', 1220, 0), 97: ('Urée 46', 4000, 0),
     98: ('Terpal', -5, 0), 99: ('Axéo', 5, 3), 100: ('Axial One', 5, 0), 103: ('Bravo Premium', 25, 0), 104: ('Nebraska', 20, 0),
     105: ('Nebraska', 5, 0), 106: ('Ammonitrate 33,5', 2450, 0), 108: ('Prosaro', 1.2, 0), 109: ('Pack Aviator 325', None, 0),
     110: ('Agave', 200, 200), 111: ('Primus WG', -.1, -.1)}
FAMX = {6: 'Divers', 7: 'Divers à répartir', 8: 'Désherbants', 9: 'Désherbants', 23: 'CaO-MgO / analyse terre', 24: 'Divers',
        25: 'Divers', 26: 'Divers', 49: 'Divers à répartir', 50: 'Composts / fientes', 51: 'Composts / fientes', 71: 'Hors culture',
        72: 'Hors culture', 74: 'Désherbants', 77: 'Hors culture', 78: 'Hors culture', 79: 'Hors culture', 85: 'Divers à répartir',
        86: 'Divers à répartir', 87: 'Hors culture', 90: 'Divers', 93: 'Hors culture', 94: 'Hors culture', 101: 'Hors culture',
        102: 'Divers', 107: 'Divers à répartir', 112: 'Désherbants', 113: 'Divers', 114: 'Assurance grêle'}
_SP = 'sans produit au catalogue, comme ses reports suivants.'
_HC = 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.'
NOTES = {2: '« Mavrik » rattaché au produit Mavrick Smart.', 5: 'Libellé « 3 l » ; le report 16/17 précise « 2 l au lieu de 3, prix idem ».',
         6: 'Pyros : sans produit au catalogue.', 7: 'Pyrimex : ' + _SP, 8: 'Nemo : ' + _SP, 9: 'Diode : ' + _SP,
         10: 'Note du fichier : « à voir ».', 16: '« Picor Pro » rattaché au produit Pictor Pro.',
         18: 'Stock au 30/06/16 : 13 l d’après le report 16/17 (17,50 €).', 20: 'Duo « 6+6 l » : quantité en unités non indiquée.',
         23: 'Épandage : CaO-MgO / analyse terre, à répartir comme le FARM.', 24: 'Vesce (orge de printemps / interculture) : rangée en divers comme le FARM.',
         25: 'Vesce : rangée en divers comme le FARM.', 26: 'Avoine (cession) : rangée en divers comme le FARM.',
         31: 'Part glyphosate (100 l) à répartir comme le FARM ; 20 l en stock au 30/06/16.',
         49: 'Analyses de terre : divers à répartir comme le FARM.', 50: 'Compost : à répartir (le FARM le range en divers à répartir).',
         51: 'Transport du compost : à répartir comme le FARM.', 56: 'Pack BTS Abak + Sterco : 2,5 kg d’Abak. Note du fichier : « voir pb prix avec interval ».',
         57: 'Pack BTS Abak + Sterco : 2,5 kg d’Abak.', 67: 'Pack : 3 unités, quantité en litres non indiquée ; 3 l en stock au 30/06/16 (report 16/17).',
         71: _HC, 72: _HC, 77: _HC, 78: _HC + ' Avoir.', 79: _HC + ' Avoir.', 87: _HC + ' Avoir.', 93: _HC + ' Avoir.', 94: _HC, 101: _HC,
         74: 'Ardeur : ' + _SP, 112: 'Avoir d’Ardeur : ' + _SP, 76: 'Part hors culture du fichier (85,10 €) sur une ligne séparée.',
         85: 'Reliquats azote : divers à répartir comme le FARM.', 86: 'Reliquats azote : divers à répartir comme le FARM.',
         90: 'Epso Top : rangé en divers comme le FARM.', 102: 'Epso Top : rangé en divers comme le FARM.',
         107: 'Cession au GAEC Maye : à répartir comme le FARM.', 108: 'Achat au GAEC Maye.', 109: 'Pack Aviator, orge de printemps : quantité non indiquée.',
         110: 'Agave 200 l acheté en fin de campagne, tout en stock au 30/06/16.', 111: 'Avoir Primus WG (100 g) : déduit du stock.',
         113: 'Remboursement de taxe CVO, déduit des intrants comme dans le fichier.'}
BAD_DATES = {}
DATES_A_VERIFIER = set()
TFAM = [('SARL TSA automne', 'Travail du sol'), ('SARL TSA printemps', 'Travail du sol'), ('SARL TSA semis interculture', 'Autres travaux'),
        ('SARL TSA broyage interculture', 'Autres travaux'), ('SARL TSA antilimaces', 'Autres travaux'),
        ('SARL TSA Fauchage', 'Travaux divers à répartir'), ('SARL TSA entretien jachères', 'Autres travaux'),
        ('SARL TSA complément', 'Bonus TSA'), ('Yves RENAUD', 'Récolte')]
ACHATS_EXTRA = []

# --- contrôles (FARM 15-16)
FARM = {'Intrants': {'Blé': 13873.77, "Orge d'hiver": 11642.23, 'Colza': 13178.68, 'Orge de printemps': 3458.66, 'Jachère': 518.65},
        'Travaux agricoles': {'Blé': 6354.40, "Orge d'hiver": 4992.73, 'Colza': 6367.07, 'Orge de printemps': 2358.38, 'Jachère': 147.76},
        'Frais généraux': {'Blé': 5814.37, "Orge d'hiver": 4696.95, 'Colza': 6011.88, 'Orge de printemps': 1780.29, 'Jachère': 1601.72}}
CONTROLES_AUTRES = []
