# Version 04/12/2026
"""Config campagne 2018/2019 (récolte 2019) pour prep_commun.py."""
from config_1920 import CATALOGUE as CAT_PREC
from config_2122 import CHAMPS as CHAMPS_2122

LOT = '1819'
DESCRIPTION = 'Import campagne 2018/2019 (Factures 18-19, BL 2019, Prix moyens récolte 2019, Surfaces 2019, FARM 18-19).'
OUT = 'lots/lot_1819.json'
FACTURES = 'sources/1819/factures_1819.ods'
BL_CSV = 'sources/1819/csv/bl_2019-Feuille1.csv'
FARM_NOM = '18-19'
YEAR = 2019; CAMP = '2018 / 2019'
SURF = {'Blé': 29.80, "Orge d'hiver": 11.31, 'Colza': 16.63, 'Maïs': 0.96, 'Jachère': 5.22}
SURF_TOTAL = 63.92

# --- colonnes du fichier Factures 18-19 (stock d'ouverture col. 16, stock au 30/06/19 col. 19)
COL_INTRANTS = dict(first_row=8, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 9: 'Tournesol', 10: 'Maïs', 11: 'Jachère'},
                    a_rep=13, hc=15, stock=19, stock_txt=20, ouv=16, notes=[21, 22], report_total_min=1500, grand_total_min=30000)
COL_TRAVAUX = dict(first_row=5, date=0, lib=1, montant=2, a_rep=11,
                   cultures={4: 'Blé', 5: 'Orge de printemps', 6: 'Colza', 7: "Orge d'hiver", 8: 'Maïs', 9: 'Jachère'})
COL_CHARGES = dict(first_row=4, date=0, lib=1, montant=2, skip_rows={69},   # ligne 69 : doublon des intérêts de parts sociales (ligne 67)
                   cats={4: 'Assurances', 5: 'Taxes / AFR', 6: 'Impôts', 7: 'Centre comptable', 8: 'Divers frais généraux',
                         9: 'MSA', 10: 'Fermages / baux', 11: 'Hors culture', 12: 'Divers frais généraux'})

def check_lines(L):
    for l in L:   # ni tournesol, ni orge de printemps en 18/19
        assert not any(l['parts'].get(c) for c in ('Tournesol', 'Orge de printemps')), l['libelle']

# --- catalogue
NEWP = {'Kalenkoa': ('Désherbants', 'l'), 'Stabilan': ('Régulateurs', 'l'), 'Colza Delphi': ('Semences', 'dose'),
        'Flexcard': ('Désherbants', 'l'), 'Surf 2000': ('Adjuvants', 'l'), 'Maïs semence': ('Semences', 'dose')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2019, PAC 2019 « annule et remplace » : Courrières 7,81 ha, Charme St Foin 0,96 ha)
CHAMPS_NOTE = 'Import 18/19 : Surfaces 2019 (PAC 2019), parcelles reprises de 21/22.'
CHAMPS = dict(CHAMPS_2122)
CHAMPS['Courrières'] = (7.81, CHAMPS_2122['Courrières'][1], 'Surfaces 2019 : 7,81 ha (7,85 ha à partir de 19/20).')
CHAMPS['Charme St Foin'] = (0.96, CHAMPS_2122['Charme St Foin'][1], 'Surfaces 2019 : 0,96 ha (0,94 ha à partir de 19/20).')
ASSOL = {'Blé': ['Combe Martin', 'Combe Martin 0,58', 'Montant', 'Faulot'], 'Colza': ['Courrières', 'Voissière', 'Cerisier'],
         'Maïs': ['Charme St Foin'], "Orge d'hiver": ['Quatre Vingt', 'Puisot', 'Pommier'], 'Jachère': ['Perrode', 'Verfontaine', 'Village']}

# --- livraisons (BL 2019 : « variété/lieu » ; pas de BL pour le maïs)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé'}
BL_ORDER = 'var/lieu'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Quatre Vingt'): 'Quatre Vingt', ("Orge d'hiver", 'Pommier'): 'Pommier',
            ('Colza', 'Courrières'): 'Courrières', ('Colza', 'Cerisiers'): 'Cerisier', ('Colza', 'Voissière'): 'Voissière',
            ('Blé', 'Montants'): 'Montant', ('Blé', 'Combe Martin'): 'Combe Martin', ('Blé', 'Faulot'): 'Faulot'}
BL_ATTENDU = {"Orge d'hiver": 95107, 'Colza': 61236, 'Blé': 222196}   # « Quatre Vingt Puisot » : deux champs, non rattaché

# --- ventes (Prix Moyens Réalisés récolte 2019 ; maïs sans contrat : tout en ajustement)
CONTRATS = {'Blé': [('2019-01-25', 25, 165), ('2019-05-31', 25, 163), ('2019-06-05', 50, 160), ('2020-01-22', 25, 160),
                    ('2020-01-27', 50, 156), ('2020-03-06', 47.196, 142.5)],
            'Colza': [('2019-07-12', 50, 360), (None, 11.236, 370)],
            "Orge d'hiver": [('2019-07-01', 25, 152), ('2019-07-01', 27.302, 127), ('2020-01-21', 25, 132), ('2020-03-06', 17.805, 120.5)],
            'Maïs': []}
FARM_GRAIN = {'Blé': 34847.63, "Orge d'hiver": 12558.79, 'Colza': 21946.05, 'Maïs': 479.94}
VENTES_EXTRA = [('CVO', c, v, 'Remboursement de CVO, ligne « Rembt CVO » des recettes du FARM 18-19 ; date = clôture de la campagne.')
                for c, v in [('Blé', 104.30), ("Orge d'hiver", 37.80)]]
VENTES_EXTRA += [('PRIMES', 'Blé', -29.85, 'Ligne « PRIMES » des recettes du FARM 18-19 (négative, nature non précisée) ; date = clôture de la campagne.')]
PAILLE = {'Blé': 545.34, "Orge d'hiver": 206.96}
DPB = {'Blé': 6965.27, "Orge d'hiver": 2643.53, 'Colza': 3886.99, 'Maïs': 224.39, 'Jachère': 1220.09}

# --- achats : n° de ligne -> (produit, qté, qté en stock au 30/06/19)
M = {1: ('Mavrick Smart', 6, 4), 2: ('Sticman', 3, 2), 3: ('Tomigan', 3, 3), 7: ('Ducat', 3, 3), 8: ('Agave', 30, 30),
     9: ('Pack Aviator 325', 3, 3), 10: ('Lambdastar', 2, .8), 11: ('Fianaky', 2, 2), 13: ('Ambition', 4, 4), 14: ('Kalenkoa', 1.5, 0),
     15: ('Axéo', 1.8, 0), 16: ('Mandarin Pro', 3, 3), 17: ('Stabilan', 13, 0),
     19: ('Glycoflash', 100, 68), 20: ('Chardol 600', 20, 15), 21: ('Equation Bore', 100, 10), 22: ('Equation Zinc', 500, 70),
     23: ('Urée 46', 15000, 1500), 24: ('Colza Delphi', 3, 0), 25: ('Skaelim Maxi Plus', 300, 240), 26: ('Pack Alabama + Successor', 4, .5),
     27: ('Devrinol', 15, 0), 28: ('Colza Temptation', 3, 0), 29: ('Colza Delphi', 1, 0), 30: ('Colza Temptation', -1, 0),
     31: ('Orge Etincel', 1200, 0), 32: ('Blé LG Absalon', 2400, 0), 33: ('Blé Fructidor', 1200, 0), 34: ('Blé Fructidor', 125, 0),
     35: ('Colza Delphi', -1, 0), 36: ('Orge Etincel', 150, 0), 37: ('Avadex 480', 30, 0), 38: ('Trooper', 40, .8),
     39: ('Flexcard', 3, 0), 40: ('Kerb Flo', 20, 0), 41: ('Kerb Flo', 10, 0), 45: ('Urée 46', 360, 0), 46: ('DAP 18/46', 11280, 0),
     47: ('Axéo', 5, 0), 48: ('Levto', 6, 0), 50: ('Slider', 20, 0), 51: ('Huile Adenda', 20, 0), 52: ('Surf 2000', 1, 0),
     55: ('Metcostar', 10, 2.5), 56: ('Pictor Pro', 5, 0), 57: ('Prosaro', 10, 1.8), 58: ('Terpal', 25, 0), 59: ('Jadex', 60, 24),
     60: ('Input', 30, 2), 61: ('Pack Elatus + Arioste', 15, 0), 62: ('Priaxor', 10, .9), 63: ('Levto', 9, .9), 64: ('Florasustar', 4, .2),
     65: ('Huile Adenda', 20, 2.5), 67: ('Slider', 20, 0), 68: ('Surf 2000', 2, 0), 69: ('Axéo', 10, 3.3), 70: ('Urée 46', 420, 0),
     71: ('Urée 46', 320, 0), 72: ('Kiesérite', 2450, 0), 73: ('Kiesérite', 3340, 0), 76: ('Jadex', -20, -20), 77: ('Urée 46', 260, 0),
     78: ('Urée 46', 200, 0), 80: ('Axéo', 10, 0), 82: ('DAP 18/46', 100, 0), 83: ('Ammonitrate 33,5', 4960, 0),
     84: ('Maïs semence', 2, 0), 86: ('Ammonitrate 33,5', 520, 0), 87: ('Urée 46', 190, 0)}
FAMX = {5: 'Désherbants', 6: 'Désherbants', 12: 'Désherbants', 42: 'Hors culture', 43: 'Hors culture', 44: 'Hors culture',
        49: 'Désherbants', 53: 'Hors culture', 54: 'Hors culture', 66: 'Hors culture', 74: 'Divers à répartir',
        75: 'Divers à répartir', 79: 'Divers à répartir', 85: 'Hors culture'}
SKIP_LINES = {89, 90, 91}   # ristournes sans répartition : remplacées par des lignes à répartir (ACHATS_EXTRA)
NOTES = {1: '« Mavrik » rattaché au produit Mavrick Smart.',
         5: 'Nemo : sans produit au catalogue, comme ses reports 19/20 et 20/21.', 6: 'Diode : sans produit au catalogue, comme son report 19/20 (hors culture).',
         12: 'Ogive : sans produit au catalogue, comme ses reports 19/20 et 20/21 (hors culture).',
         19: '« Glyfoflash » rattaché au produit Glycoflash ; part glyphosate à répartir comme le FARM.',
         20: 'Part hors culture du fichier (40,25 €) sur une ligne séparée.', 22: 'Part à répartir rangée en divers à répartir par le FARM.',
         26: 'Pack : 4 unités (pack 5 ha = 10 + 5 l), 0,5 u en stock au 30/06/19.', 37: '« Avadex » rattaché au produit Avadex 480.',
         42: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.', 43: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.',
         44: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.', 49: 'Ergon : sans produit au catalogue, comme en 19/20 et 20/21.',
         53: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.', 54: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.',
         55: '« Metcostar 90 » rattaché au produit Metcostar.', 61: 'Pack : 3 packs de 5 l d’Elatus (+ Arioste) ; quantité = Elatus (l).',
         62: 'Pack : 2 packs (5 l Priaxor + 5 l Relmer) ; quantité = Priaxor (l).',
         66: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.', 71: 'Fichier : 28 € sur la jachère.',
         74: 'Reliquats azote : divers à répartir comme le FARM.', 75: 'Reliquats azote : divers à répartir comme le FARM.',
         76: 'Retour de 20 l de Jadex : avoir, déduit du stock (24 − 20 = 4 l au 30/06/19).', 79: 'Epso Top : divers à répartir comme le FARM.',
         84: 'Variété non indiquée.', 85: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.'}
BAD_DATES = {'2019-11-30': '2018-11-30', '2019-12-31': '2018-12-31', '2019-11-20': '2018-11-20', '2020-11-21': '2019-11-21',
             '2019-12-24': '2018-12-24', '2019-11-23': '2018-11-23',
             '2020-09-17': '2019-09-17', '2020-08-30': '2019-08-30', '2020-10-23': '2019-10-23', '2020-10-29': '2019-10-29',
             '2020-11-23': '2019-11-23', '2020-11-15': '2019-11-15', '2020-11-26': '2019-11-26', '2020-11-25': '2019-11-25',
             '2020-11-05': '2019-11-05', '2020-12-31': '2019-12-31', '2020-12-23': '2019-12-23'}
DATES_A_VERIFIER = set()
TFAM = [('Vésignié Denis', 'Travaux divers à répartir'), ('SARL TSA travaux d’automne', 'Travail du sol'),
        ('SARL TSA Travaux printemps', 'Travail du sol'), ('SARL TSA Vibro', 'Travaux divers à répartir'),
        ('SARL TSA Epandage antilimaces', 'Autres travaux'), ('SARL TSA Entretien Jachères', 'Autres travaux'),
        ('Yves RENAUD', 'Récolte'), ('yves RENAUD', 'Récolte')]
NOTES[159] = ('Colonne « Invests » du fichier : petit investissement, réparti en divers frais généraux '
              'comme le FARM 18-19 (ligne « Petits investissements » des charges fixes).')
_RIST = 'Ristourne de la coopérative sans répartition dans le fichier : à répartir (le FARM 18-19 la répartit sur les cultures, ligne « Divers/Ristournes »).'
ACHATS_EXTRA = [dict(lib='ristourne engrais', typ='Intrants', fam='Divers à répartir', montant=-62.18, date='2019-12-31', a_rep=-62.18,
                     note=_RIST + ' Date du fichier 31/12/2020, corrigée d’un an.'),
                dict(lib='ristourne phytos', typ='Intrants', fam='Divers à répartir', montant=-90.44, date='2019-12-31', a_rep=-90.44,
                     note=_RIST + ' Date du fichier 31/12/2020, corrigée d’un an.'),
                dict(lib='ristourne semences', typ='Intrants', fam='Divers à répartir', montant=-23.58, date=None, a_rep=-23.58, note=_RIST),
                dict(lib='Assurance grêle', typ='Intrants', fam='Assurance grêle', montant=1255.85, date=None,
                     parts={'Blé': 351.84, "Orge d'hiver": 138.26, 'Colza': 751.99, 'Maïs': 13.76},
                     note='Repris du FARM 18-19 (absent du fichier Factures), répartition par culture du FARM (décision 04/12/2026).')]

# --- contrôles (FARM 18-19 ; Bonus TSA non réparti dans le FARM)
FARM = {'Intrants': {'Blé': 15432.90, "Orge d'hiver": 6292.67, 'Colza': 9532.37, 'Maïs': 326.06, 'Jachère': 101.05},
        'Travaux agricoles': {'Blé': 9827.90, "Orge d'hiver": 3762.92, 'Colza': 5458.98, 'Maïs': 321.92, 'Jachère': 126.46},
        'Frais généraux': {'Blé': 9035.80, "Orge d'hiver": 3429.36, 'Colza': 5042.46, 'Maïs': 291.09, 'Jachère': 1582.78}}
CONTROLES_AUTRES = []

# --- Bonus TSA 18/19 = facture « SARL TSA complément (ref 18/19) » du fichier Factures 19-20 (ligne 1920-114) :
#     comptée une seule fois, dans la campagne qu'elle concerne (décision 04/12/2026). On déplace la ligne, on n'en crée pas.
FIXES = {'Achats': [dict(key='1920-114', fields={'Campagne': [{'$ref': 'Campagnes', 'key': CAMP}],
         'Note': 'Facture du fichier Factures 19-20, rattachée à 18/19 qu’elle concerne (« ref 18/19 ») : Bonus TSA du FARM 18-19 '
                 '(1 749,03 €), hors culture. Le FARM 19-20 la compte aussi : comptée une seule fois (décision 04/12/2026).'})]}
CONTROLES_FIX = {'Bonus TSA non réparti': 1749.03, 'Résultat avant impôts': 13455.59}
CONTROLES_AUTRES = [('2019 / 2020', 'Bonus TSA non réparti', 0), ('2019 / 2020', 'Résultat avant impôts', 15639.12)]
