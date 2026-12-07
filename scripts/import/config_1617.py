# Version 07/12/2026
"""Config campagne 2016/2017 (récolte 2017) pour prep_commun.py."""
from config_1718 import CATALOGUE as CAT_PREC, CHAMPS as CHAMPS_1718

LOT = '1617'
DESCRIPTION = 'Import campagne 2016/2017 (Factures 16-17, BL 2017, Prix moyens récolte 2017, Surfaces 2017, FARM 16-17).'
OUT = 'lots/lot_1617.json'
FACTURES = 'sources/1617/factures_1617.ods'
BL_CSV = 'sources/1617/csv/bl_2017-Feuille1.csv'
FARM_NOM = '16-17'
YEAR = 2017; CAMP = '2016 / 2017'
SURF = {'Blé': 22.22, "Orge d'hiver": 21.49, 'Colza': 23.94, 'Jachère': 5.92}
SURF_TOTAL = 73.57

# --- colonnes du fichier Factures 16-17 (pas de colonne date dans les onglets Intrants et Travaux)
COL_INTRANTS = dict(first_row=8, date=0, lib=2, montant=3,
                    cultures={5: 'Blé', 6: "Orge d'hiver", 7: 'Colza', 8: 'Orge de printemps', 9: 'Luzerne', 10: 'Jachère'},
                    a_rep=12, hc=14, stock=17, stock_txt=18, ouv=15, notes=[19], report_total_min=2000, grand_total_min=30000)
COL_TRAVAUX = dict(first_row=5, date=9, lib=0, montant=1, a_rep=10,
                   cultures={3: 'Blé', 4: 'Orge de printemps', 5: 'Colza', 6: "Orge d'hiver", 7: 'Luzerne', 8: 'Jachère'})
COL_CHARGES = dict(first_row=4, date=0, lib=1, montant=2,
                   cats={4: 'Assurances', 5: 'Taxes / AFR', 6: 'Impôts', 7: 'Centre comptable', 8: 'Divers frais généraux',
                         9: 'MSA', 10: 'Fermages / baux', 11: 'Hors culture', 12: 'Hors culture'})

def check_lines(L):
    for l in L:
        assert not any(l['parts'].get(c) for c in ('Luzerne', 'Orge de printemps')), l['libelle']

# --- catalogue
NEWP = {'Colza Dynastie': ('Semences', 'dose'), 'Blé Syllon': ('Semences', 'kg'), 'Blé Compil': ('Semences', 'kg'),
        'Skaelim New': (CAT_PREC['Skaelim Maxi Plus'][0], 'kg'), 'Zintrac 700': ('Oligos', 'l')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2017 = déclaration PAC 2015 : mêmes champs et surfaces qu'en 17/18, autre assolement)
CHAMPS_NOTE = 'Import 16/17 : Surfaces 2017 (PAC 2015), champs et parcelles repris de 17/18.'
CHAMPS = dict(CHAMPS_1718)
ASSOL = {"Orge d'hiver": ['Combe Martin', 'Combe Martin 0,58'], 'Blé': ['Courrières', 'Charme St Foin', 'Voissière', 'Faulot'],
         'Colza': ['Montant', 'Cerisier', 'Quatre Vingt', 'Puisot', 'Pommier'],
         'Jachère': ['Perrode', 'Verfontaine', 'Village', 'Vignes Blanches', 'Charme St Foin (jachère)']}

# --- livraisons (BL 2017 : « variété/lieu »)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé'}
BL_ORDER = 'var/lieu'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Combe Martin'): 'Combe Martin', ('Colza', 'Montants'): 'Montant', ('Colza', 'Cerisier'): 'Cerisier',
            ('Colza', 'Pommier'): 'Pommier', ('Blé', 'Courrières'): 'Courrières', ('Blé', 'Voissière'): 'Voissière',
            ('Blé', 'Charme St Foin'): 'Charme St Foin', ('Blé', 'Faulot'): 'Faulot'}   # « 80+0,4 Puisot », « Pommier+0,69 Puisot » : deux champs
BL_ATTENDU = {"Orge d'hiver": 164454, 'Colza': 102848, 'Blé': 165806}

# --- ventes (Prix Moyens Réalisés récolte 2017 ; orge : une seule ligne « moisson », sans date)
CONTRATS = {'Blé': [('2017-03-03', 25, 157), ('2017-06-26', 25, 150), ('2018-01-31', 25, 132.5), ('2018-02-09', 50, 132),
                    ('2018-03-02', 20, 136.5), ('2018-03-26', 20.806, 129.5)],
            'Colza': [('2016-12-16', 12.5, 390), ('2017-01-23', 25, 388), ('2017-01-30', 12.5, 388), ('2017-11-08', 10, 370),
                      ('2018-02-09', 20, 335), ('2018-03-26', 22.848, 335)],
            "Orge d'hiver": [(None, 164.454, 135)]}
FARM_GRAIN = {'Blé': 23352.22, "Orge d'hiver": 21302.87, 'Colza': 37124.25}
VENTES_EXTRA = []
PAILLE = {'Blé': 406.63, "Orge d'hiver": 393.27}
DPB = {'Blé': 5332.73, "Orge d'hiver": 5157.53, 'Colza': 5745.52, 'Jachère': 1420.78}

# --- achats : n° de ligne -> (produit, qté, qté en stock au 30/06/17)
M = {2: ('Mavrick Smart', 6, 6), 3: ('Sticman', 3, 3), 4: ('Tomigan', 3, 3), 5: ('Madit', 2, 2), 9: ('Nebraska', 2, 2),
     10: ('Fianaky', 7, 0), 11: ('Tablo 700', 3, 0), 12: ('Ducat', 3, 3), 13: ('Absolu', 2.8, 2.1), 14: ('C5 Flex', 13, 9.5),
     15: ('Bumper P', 10, 0), 16: ('Agave', 220, 158), 17: ('Skaelim Maxi Plus', 120, 0), 19: ('Metcostar', 2, 0),
     20: ('Pack Aviator 325', 3, 2.7), 21: ('Huile Adenda', 3, 0), 24: ('Axéo', 3, 0), 27: ('Gondor', 2, 2),
     30: ('Unibore', 100, 0), 31: ('Chardol 600', 20, 3), 32: ('Colza Manzzana', 4, 0), 33: ('Devrinol', 35, 0), 34: ('Sultan', 40, 0),
     35: ('Lambdastar', 3, 1.5), 36: ('Colza Dynastie', 4, 0), 37: ('Skaelim Maxi Plus', 300, 0), 38: ('Fianaky', 10, 2),
     40: ('Kerb Flo', 40, 0), 41: ('Huile Adenda', 20, 0), 42: ('Ambition', 10, 4), 43: ('Blé Syllon', 600, 0), 44: ('Blé Compil', 1200, 0),
     45: ('Orge Bagatel', 2400, 0), 46: ('Blé Compil', 75, 0), 47: ('Blé Compil', 100, 0), 48: ('Skaelim New', 90, 0),
     49: ('Fosburi', 10, 0), 50: ('Fosburi', 10, 0), 51: ('Eliptone', 5, 0), 52: ('Eliptone', 115, 0), 53: ('Skaelim New', 45, 0),
     54: ('Skaelim New', 45, 0), 55: ('Skaelim New', 30, 0), 56: ('Skaelim New', 15, 0), 57: ('Blé Syllon', 350, 0),
     58: ('Kalenkoa', 5, 1.5), 59: ('Equation Zinc', 100, 0), 60: ('Lambdastar', 3, 1.2), 61: ('Metcostar', 10, 0),
     62: ('Pictor Pro', 7.5, 0), 63: ('Prosaro', 15, 10), 64: ('Duo Unix + Cherokee', 2, 0), 65: ('Pack Aviator 325', None, 0),
     66: ('Terpal', 45, 0), 67: ('Stabilan', 40, 0), 68: ('Viverda', 30, 0), 69: ('Input', 20, 16), 70: ('Abak', 5, .9),
     72: ('Huile Adenda', 40, 9.5), 73: ('Axéo', 20, 0), 74: ('Bumper P', 5, 1), 75: ('Urée 46', 2460, 0), 76: ('DAP 18/46', 13800, 0),
     77: ('DAP 18/46', -620, 0), 78: ('Urée 46', 8820, 0), 79: ('Ammonitrate 33,5', 2520, 0), 80: ('Basammon / Sulfo', 5000, 0),
     81: ('Zintrac 700', 10, 0), 82: ('Basammon / Sulfo', 140, 0), 83: ('Abak', -2.5, 0), 85: ('Oklar', 1, 1), 86: ('Axéo', 5, 1),
     88: ('Urée 46', 4200, 0), 89: ('Pictor Pro', -2.5, 0), 92: ('Ammonitrate 33,5', 2140, 0), 93: ('Input', -15, -15),
     94: ('Prosaro', -10, -10)}
FAMX = {6: 'Divers à répartir', 7: 'Désherbants', 8: 'Désherbants', 22: 'Désherbants', 29: 'Semences', 39: 'Désherbants',
        71: 'Désherbants', 84: 'Désherbants', 87: 'Divers à répartir', 90: 'Semences', 91: 'Divers à répartir', 95: 'Divers à répartir',
        96: 'Divers', 97: 'Assurance grêle'}
_SP = 'sans produit au catalogue, comme ses reports suivants.'
NOTES = {2: '« Mavrik » rattaché au produit Mavrick Smart.', 5: 'Note du fichier : « 2 l au lieu de 3, prix idem ».',
         6: 'Pyrimex : ' + _SP, 7: 'Nemo : ' + _SP, 8: 'Diode : ' + _SP, 22: 'Ardeur : ' + _SP, 39: 'Ogive : ' + _SP,
         16: 'Libellé « 20 + 200 l » ; part glyphosate à répartir comme le FARM ; 158 l en stock au 30/06/17.',
         20: 'Pack : quantité = 3 l (0,57 u) ; 2,7 l en stock au 30/06/17.',
         29: 'Semences de jachère, sans produit au catalogue.', 90: 'Semences de prairie (jachère), sans produit au catalogue.',
         31: 'Stock au 30/06/17 : 3 l (26,70 €) d’après ce fichier ; le report de Factures 17-18 dit 1,5 l pour la même valeur.',
         35: '« Lambastar » rattaché au produit Lambdastar.', 60: '« Lambastar » rattaché au produit Lambdastar.',
         58: 'Libellé « 5 l (3,5 l en blé) ».', 64: '« Duo Unix/Cherokke » rattaché au produit Duo Unix + Cherokee.',
         65: 'Pack : 3 unités, quantité en litres non indiquée.', 69: '16 l « à redonner » au 30/06/17 : rendus (avoir de 15 l).',
         70: '« BTS Abak/Sterco » : 2 packs de 2,5 kg.', 71: 'Ardeur rendu (avoir suivant) : ' + _SP, 83: 'Avoir d’un pack (2,5 kg).',
         84: 'Avoir de l’Ardeur rendu.', 87: 'Epso Top : divers à répartir comme le FARM.', 95: 'Epso Top : divers à répartir comme le FARM.',
         91: 'Reliquats azote : divers à répartir comme le FARM.', 93: 'Avoir : retour de 15 l d’Input.', 94: 'Avoir : retour de 10 l de Prosaro.',
         96: 'Remboursement de taxe CVO, déduit des intrants comme dans le fichier.', 81: '« Zintrac700 » : oligo à répartir comme le FARM.',
         80: '« Basammon » rattaché au produit Basammon / Sulfo.', 82: '« Basammon » rattaché au produit Basammon / Sulfo.'}
BAD_DATES = {d: '2017' + d[4:] for d in ['2018-10-23', '2018-11-13', '2018-11-27', '2018-10-30', '2018-11-30', '2018-11-23',
                                          '2018-12-28', '2018-11-24', '2018-12-26']}
DATES_A_VERIFIER = set()
TFAM = [('SARL TSA automne', 'Travail du sol'), ('SARL TSA printemps', 'Travail du sol'), ('SARL TSA épandage antilimace', 'Autres travaux'),
        ('SARL TSA Fauchage', 'Travaux divers à répartir'), ('SARL TSA Semis Prairie', 'Autres travaux'),
        ('SARL TSA broyage', 'Travaux divers à répartir'), ('SARL TSA entretien jachères', 'Autres travaux'),
        ('SARL TSA complément', 'Bonus TSA'), ('Yves RENAUD', 'Récolte')]
NOTES[106] = ('« Complément (ref 2016/2017) » = Bonus TSA de la campagne : hors culture (décision 04/12/2026). '
              'Le FARM 16-17 le compte dans les travaux divers à répartir.')
ACHATS_EXTRA = []

# --- contrôles (FARM 16-17 ; travaux : le FARM répartit le complément TSA en divers à répartir)
FARM = {'Intrants': {'Blé': 10259.16, "Orge d'hiver": 10428.97, 'Colza': 11919.59, 'Jachère': 431.62},
        'Travaux agricoles': {'Blé': 7531.35, "Orge d'hiver": 7241.70, 'Colza': 8223.75, 'Jachère': 221.52},
        'Frais généraux': {'Blé': 5776.08, "Orge d'hiver": 5586.32, 'Colza': 6223.20, 'Jachère': 1538.90}}
CONTROLES_AUTRES = []
