# Version 04/12/2026 — chemins relatifs à IMPORT_DIR (prep_commun.py)
"""Config campagne 2020/2021 (récolte 2021) pour prep_commun.py."""
import re
from config_2122 import CATALOGUE as CAT_PREC, CHAMPS as CHAMPS_2122

LOT = '2021'
DESCRIPTION = 'Import campagne 2020/2021 (Factures 20-21, BL 2021, Prix moyens récolte 2021, Surfaces 2021, FARM 20-21).'
OUT = 'lots/lot_2021.json'
FACTURES = 'sources/2021/factures_2021.ods'
BL_CSV = 'sources/2021/csv/bl_2021-Feuille1.csv'
FARM_NOM = '20-21'
YEAR = 2021; CAMP = '2020 / 2021'
SURF = {'Blé': 20.60, "Orge d'hiver": 16.67, 'Colza': 21.45, 'Jachère': 5.22}
SURF_TOTAL = 63.94

# --- colonnes du fichier Factures 20-21 (la colonne « texte » du stock contient des repères « 6 », « 66 »… : ignorés)
COL_INTRANTS = dict(first_row=8, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 9: 'Tournesol', 10: 'Maïs', 11: 'Jachère'},
                    a_rep=13, hc=15, stock=16, stock_txt=17, ouv=20, notes=[21, 22, 23], report_total_min=2000, grand_total_min=39000,
                    stock_txt_clean=lambda t: '' if re.fullmatch(r'6+|\d{15,}', t) else t)
COL_TRAVAUX = dict(first_row=5, date=0, lib=1, montant=2, a_rep=11,
                   cultures={4: 'Blé', 5: 'Orge de printemps', 6: 'Colza', 7: "Orge d'hiver", 8: 'Tournesol', 9: 'Jachère'})
COL_CHARGES = dict(first_row=5, date=0, lib=1, montant=2, skip_rows={71},   # ligne 71 : « AFR Auvet » du 22/12/2024, sans colonne, hors total
                   cats={4: 'Assurances', 5: 'Taxes / AFR', 6: 'Impôts', 7: 'Centre comptable', 8: 'Divers frais généraux',
                         9: 'MSA', 10: 'Fermages / baux', 11: 'Hors culture', 12: 'Divers frais généraux'})

def check_lines(L):
    for l in L:   # ni tournesol, ni maïs, ni orge de printemps en 20/21
        assert not any(l['parts'].get(c) for c in ('Tournesol', 'Maïs', 'Orge de printemps')), l['libelle']

# --- catalogue
NEWP = {'Pack Aviator 325': ('Fongicides', 'l'), 'Fianaky': ('Fongicides', 'l'), 'Trooper': ('Désherbants', 'l'),
        'Axéo': ('Désherbants', 'l'), 'Devrinol': ('Désherbants', 'l'), 'Sultan': ('Désherbants', 'l'), 'Sakol': ('Adjuvants', 'l'),
        'Colza Temptation': ('Semences', 'dose'), 'Blé LG Absalon': ('Semences', 'kg'), 'Varia': ('Désherbants', 'l'),
        'Pack Kardix W410': ('Fongicides', 'u'), 'Pack Perf’Ultra': ('Fongicides', 'u')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2021, PAC 2020 : mêmes champs et surfaces qu'en 21/22, autre assolement)
CHAMPS_NOTE = 'Import 20/21 : Surfaces 2021 (PAC 2020), parcelles reprises de 21/22.'
CHAMPS = dict(CHAMPS_2122)
ASSOL = {'Colza': ['Combe Martin', 'Combe Martin 0,58'], "Orge d'hiver": ['Courrières', 'Voissière', 'Cerisier'],
         'Blé': ['Charme St Foin', 'Quatre Vingt', 'Puisot', 'Pommier', 'Faulot', 'Montant'],
         'Jachère': ['Perrode', 'Verfontaine', 'Village']}

# --- livraisons (BL 2021 : « lieu/variété »)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé'}
BL_ORDER = 'lieu/var'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Courrières'): 'Courrières', ("Orge d'hiver", 'Cerisier'): 'Cerisier',
            ("Orge d'hiver", 'Voissière'): 'Voissière', ('Colza', 'Combe Martin'): 'Combe Martin',
            ('Blé', 'Montants'): 'Montant', ('Blé', 'Charme St Foin'): 'Charme St Foin', ('Blé', 'Faulot'): 'Faulot',
            ('Blé', 'Pommier'): 'Pommier', ('Blé', '80'): 'Quatre Vingt'}   # « Puisot+80 » : deux champs, non rattaché
BL_ATTENDU = {"Orge d'hiver": 121501, 'Colza': 66093, 'Blé': 136456}

# --- ventes (Prix Moyens Réalisés récolte 2021)
CONTRATS = {'Blé': [('2021-01-20', 50, 180), ('2021-04-23', 25, 194), ('2021-05-19', 25, 185), ('2022-02-25', 25, 283),
                    (None, 11.456, 356.5)],
            'Colza': [('2020-11-23', 12.5, 390), ('2020-11-25', 12.5, 390), ('2020-12-11', 25, 389), ('2021-07-19', 7, 555),
                      ('2021-08-27', 9.093, 565)],
            "Orge d'hiver": [('2021-08-27', 17.983, 175), ('2021-08-27', 25, 220), ('2021-09-08', 25, 227),
                             ('2021-11-17', 25, 289.5), ('2021-11-29', 28.518, 307.5)]}
FARM_GRAIN = {'Blé': 29311.89, "Orge d'hiver": 30118.65, 'Colza': 28156.24}
VENTES_EXTRA = [('CRIV', c, v, 'Remboursement de taxe CRIV, ligne « Rbt Taxe CRIV » des recettes du FARM 20-21 ; date = clôture de la campagne.')
                for c, v in [('Blé', 165.00), ("Orge d'hiver", 152.50)]]
PAILLE = {'Blé': 376.98, "Orge d'hiver": 305.02, 'Jachère': 415.80}
DPB = {'Blé': 4836.24, "Orge d'hiver": 3913.59, 'Colza': 5035.79, 'Jachère': 1225.49}

# --- achats : n° de ligne (1-based, lecture du fichier) -> (produit, qté, qté en stock au 30/06/21)
M = {1: ('Mavrick Smart', 4, 0), 2: ('Sticman', 2, 0), 3: ('Tomigan', 3, 3), 6: ('Pack Aviator 325', 3, 0), 7: ('Fianaky', 2, 0),
     9: ('Ambition', 4, 0), 10: ('Trooper', .8, 0), 11: ('Florasustar', .2, .2), 12: ('Axéo', 3.3, 0), 13: ('Devrinol', 3.2, 0),
     14: ('Sultan', 2.5, 0), 15: ('Ducat', 13.5, 3.5), 16: ('Skaelim Maxi Plus', 225, 80), 17: ('Lambdastar', 2.4, .5),
     18: ('Battle Delta', 2.5, 0), 19: ('Daiko', 7, 0), 20: ('Prosaro', 2, 0), 21: ('Pack Elatus + Arioste', 2.8, 2.8),
     22: ('Unix Max', 1.5, 1.5), 23: ('Unibore', 10, 0), 24: ('Priaxor', None, 1.9), 25: ('Slider', 13, 5), 26: ('Sakol', 1.3, 0),
     27: ('Huile Adenda', 18.5, 0), 28: ('Pictor Pro', 2, 0),
     31: ('KCL', 3820, 0), 32: ('CAP 95', 30, 0), 34: ('KCL', 2500, 0), 35: ('TSP', 4.2, 0), 37: ('Colza Acropole', 3, 0),
     38: ('Colza Temptation', 3, 0), 39: ('Anitop', 50, 0), 40: ('Ambition', 10, 1), 41: ('Huile Adenda', 20, 0), 42: ('Mozzar', 5, 0),
     43: ('Blé LG Absalon', 1800, 0), 44: ('Orge KWS Faro', 2400, 0), 45: ('Blé Fructidor', 1200, 0), 46: ('Blé Fructidor', 200, 0),
     47: ('Blé Fructidor', 100, 0), 48: ('Orge KWS Faro', 600, 0), 49: ('Trooper', 40, 0), 50: ('Varia', 40, 0), 51: ('Daiko', 50, 5.5),
     52: ('Boravi WG', 25, 3.6), 53: ('Neutral Optima', 1, 0), 54: ('Agave', 60, 23), 55: ('U 600 Pro', 10, 0), 56: ('Orge KWS Faro', 50, 0),
     57: ('Battle Delta', 10, 2.5), 58: ('Mandarin Gold', 2, 0), 59: ('Huile Mix-In', 20, 0), 60: ('Kerb Flo', 35, 0), 61: ('Unibore', 50, 0),
     62: ('Prosaro', 10, 3.4), 63: ('Pictor Pro', 5, 1.75), 64: ('Terpal', 35, 25), 65: ('Unix Max', 10, 0), 66: ('Input', 10, 0),
     67: ('Pack Kardix W410', 1, 0), 68: ('C5 Flex', 40, 12), 69: ('Aquino', 20, 0), 70: ('Approvia Plus', 10, 0),
     71: ('Pack Perf’Ultra', 2, 0), 72: ('Typhon', 100, 100), 73: ('Kiesérite', 3260, 0), 74: ('Ammonitrate 33,5', 4000, 0),
     75: ('Urée 46', 3080, 0), 76: ('DAP 18/46', 7600, 0), 77: ('Levto', 6, 1.1), 78: ('Gondor', 5, 1.4), 79: ('Axéo', 5, 0),
     80: ('Huile Adenda', 20, 8), 82: ('Abak', 1, .325), 84: ('Metcostar', 10, 0), 86: ('Urée 46', 8440, 0), 87: ('Kiesérite', 3000, 0),
     88: ('Urée 46', 3330, 0), 89: ('Ammonitrate 33,5', 2700, 0), 90: ('Axéo', 10, 0), 91: ('Urée 46', 130, 0)}
FAMX = {5: 'Hors culture', 8: 'Hors culture', 33: 'CaO-MgO / analyse terre', 36: 'Divers à répartir', 81: 'Désherbants',
        83: 'Divers à répartir', 85: 'Divers à répartir', 92: 'Divers', 93: 'Divers', 94: 'Hors culture', 95: 'Divers à répartir'}
NOTES = {1: '« Mavrik » rattaché au produit Mavrick Smart.',
         5: 'Report revendu (« vente gaec ») : colonne HC du fichier, hors culture, exclu du résultat comme le FARM.',
         8: 'Report revendu (« vente a Mandigon ») : colonne HC du fichier, hors culture, exclu du résultat comme le FARM.',
         6: 'Pack : quantité = 3 l (0,57 u).', 24: 'Pack Priaxor + Relmer : moitié utilisée sur l’orge, reste 1,9 l de Priaxor en stock au 30/06/21 (report 21/22) ; quantité achetée non indiquée.',
         25: 'Stock 30/06/21 = 5 l (16,73 €), repris en 21/22 ; absent du FARM 21-22.',
         33: 'Chaux : CaO-MgO / analyse terre, à répartir comme le FARM.', 36: 'Analyses de terre : divers à répartir comme le FARM.',
         40: 'Libellé « 15 l – 5 l » = 10 l ; 1 l en stock au 30/06/21.', 41: 'Part hors culture du fichier (35,05 €) sur une ligne séparée.',
         48: 'Note du fichier « herbicide colza » sans rapport avec la ligne (semence d’orge).',
         55: 'Libellé « 15 l – 5 l » = 10 l.', 56: 'Libellé « 75 kgs - 25 kgs » = 50 kg.', 60: 'Libellé « 20 l + 15 l » ; note du fichier « 15 l sur blés » mais montant entier sur le colza : on suit le fichier.',
         67: 'Pack : 1 unité.', 71: 'Pack Perf’Ultra (10 Sakura + 8 IMT) : 2 unités ; fongicide blé comme le FARM.',
         72: 'Acheté fin de campagne, tout en stock au 30/06/21 (report 21/22).',
         81: 'Ergon (120 g, 40 g en stock) : sans produit au catalogue, comme son report 21/22.',
         83: 'Reliquats azote : divers à répartir comme le FARM.', 85: 'EPSO Top : divers à répartir comme le FARM.',
         91: 'Note du fichier : « 2e épandage château » ; montant en colonne jachère, on suit le fichier.',
         94: 'Colonne HC du fichier (« idem soleil ») : hors culture, exclu du résultat comme le FARM.',
         95: 'Ristournes Interval, déduites des divers à répartir comme le FARM.'}
BAD_DATES = {'2019-07-31': '2020-07-31', '2021-08-31': '2020-08-31', '2021-11-30': '2020-11-30', '2021-12-28': '2020-12-28',
             '2022-06-25': '2021-06-25', '2022-07-23': '2021-07-23', '2022-08-23': '2021-08-23', '2022-09-23': '2021-09-23',
             '2022-10-25': '2021-10-25', '2022-11-23': '2021-11-23', '2022-12-23': '2021-12-23', '2022-12-31': '2021-12-31'}
DATES_A_VERIFIER = set()
TFAM = [('SARL TSA travaux d’automne', 'Travail du sol'), ('SARL TSA Travaux', 'Travail du sol'),
        ('SARL TSA Epandage antilimaces', 'Autres travaux'), ('SARL TSA antilimaces', 'Autres travaux'),
        ('SARL TSA Suivi cultures', 'Travaux divers à répartir'), ('SARL TSA Bordures', 'Travaux divers à répartir'),
        ('Yves RENAUD', 'Récolte')]
NOTES[135] = NOTES[136] = NOTES[142] = NOTES[154] = ('Colonne « Invests » du fichier : petit investissement, réparti en divers frais généraux '
                                                     'comme le FARM 20-21 (ligne « Petits investissements » des charges fixes).')
ACHATS_EXTRA = [dict(lib='Assurance grêle', typ='Intrants', fam='Assurance grêle', montant=1351.52, date=None,
                     parts={'Blé': 254.72, "Orge d'hiver": 203.85, 'Colza': 892.95},
                     note='Repris du FARM 20-21 (absent du fichier Factures), répartition par culture du FARM (décision 04/12/2026).'),
                dict(lib='Bonus TSA', typ='Travaux', fam='Bonus TSA', montant=2902.35, date=None,
                     note='Repris du FARM 20-21 (absent du fichier Factures), hors culture (décision 04/12/2026) ; le FARM 20-21 le répartit sur les cultures.')]

# --- contrôles (FARM 20-21 ; travaux hors Bonus TSA)
FARM = {'Intrants': {'Blé': 13133.53, "Orge d'hiver": 9378.71, 'Colza': 15334.52, 'Jachère': 108.15},
        'Travaux agricoles': {'Blé': 6191.35, "Orge d'hiver": 4976.75, 'Colza': 6443.54, 'Jachère': 0},
        'Frais généraux': {'Blé': 6537.21, "Orge d'hiver": 5290.07, 'Colza': 6806.95, 'Jachère': 1656.52}}
CONTROLES_AUTRES = []
