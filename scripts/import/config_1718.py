# Version 07/12/2026
"""Config campagne 2017/2018 (récolte 2018) pour prep_commun.py."""
from config_1819 import CATALOGUE as CAT_PREC

LOT = '1718'
DESCRIPTION = 'Import campagne 2017/2018 (Factures 17-18, BL 2018, Prix moyens récolte 2018, Surfaces 2018, FARM 17-18).'
OUT = 'lots/lot_1718.json'
FACTURES = 'sources/1718/factures_1718.ods'
BL_CSV = 'sources/1718/csv/bl_2018-Feuille1.csv'
FARM_NOM = '17-18'
YEAR = 2018; CAMP = '2017 / 2018'
SURF = {'Blé': 28.34, "Orge d'hiver": 17.82, 'Colza': 21.49, 'Jachère': 5.92}
SURF_TOTAL = 73.57

# --- colonnes du fichier Factures 17-18 (colonne N.D. « non déterminé » : la plupart des achats ne sont pas répartis par culture,
#     ni dans le fichier ni dans le FARM 17-18 -> traités comme « à répartir », au prorata des surfaces hors jachère)
COL_INTRANTS = dict(first_row=8, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 10: 'Luzerne', 11: 'Jachère'}, nd=9,
                    nd_note='Colonne N.D. (non déterminé) du fichier : pas de répartition par culture, ni dans le fichier ni dans le FARM 17-18 ; '
                            'répartie au prorata des surfaces hors jachère (décision 07/12/2026).',
                    a_rep=13, hc=15, stock=17, stock_txt=18, ouv=16, notes=[19], report_total_min=2000, grand_total_min=40000)
COL_TRAVAUX = dict(first_row=5, date=9, lib=0, montant=1, a_rep=10,   # pas de dates dans l'onglet
                   cultures={3: 'Blé', 4: 'Orge de printemps', 5: 'Colza', 6: "Orge d'hiver", 7: 'Luzerne', 8: 'Jachère'})
COL_CHARGES = dict(first_row=4, date=0, lib=1, montant=2,
                   cats={4: 'Assurances', 5: 'Taxes / AFR', 6: 'Impôts', 7: 'Centre comptable', 8: 'Divers frais généraux',
                         9: 'MSA', 10: 'Hors culture', 11: 'Hors culture'})

def check_lines(L):
    for l in L:
        assert not any(l['parts'].get(c) for c in ('Luzerne', 'Orge de printemps')), l['libelle']

# --- catalogue
NEWP = {'Madit': ('Désherbants', 'l'), 'Nebraska': ('Fongicides', 'l'), 'Absolu': ('Désherbants', 'kg'), 'Bumper P': ('Fongicides', 'l'),
        'Oklar': ('Désherbants', 'u'), 'Colza Manzzana': ('Semences', 'dose'), 'Fosburi': ('Désherbants', 'l'),
        'Eliptone': ('Désherbants', 'l'), 'Orge Bagatel': ('Semences', 'kg'), 'Blé Rubisko': ('Semences', 'kg'),
        'Ielo': ('Désherbants', 'l'), 'Duo Unix + Cherokee': ('Fongicides', 'u'), 'Viverda': ('Fongicides', 'l')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2018 = déclaration PAC 2017 ; parcelles d'après Parcellaire, sorties de 10-12/2018 comprises)
CHAMPS_NOTE = 'Import 17/18 : Surfaces 2018 (PAC 2017).'
_V = 'Parcelles déduites du Parcellaire (surface 17/18 différente des années suivantes) : à vérifier.'
CHAMPS = {
 'Combe Martin': (21.00, ['ZC 22', 'ZC 24'], None),
 'Combe Martin 0,58': (0.49, ['ZC 21'], 'Surfaces 2018 : 0,49 ha (nom gardé pour suivre le champ d’une année à l’autre).'),
 'Courrières': (13.40, ['ZC 45', 'ZC 44', 'ZC 57', 'ZC 56', 'ZC 65', 'ZC 60', 'ZC 46'], 'Avec ZC 46 (sortie 12/2018). ' + _V),
 'Charme St Foin': (3.00, ['ZO 19', 'ZO 22'], 'Partie en orge ; avec ZO 22 (sortie 12/2018). ' + _V),
 'Charme St Foin (jachère)': (0.22, ['ZO 19', 'ZO 22'], 'Partie en jachère du Charme St Foin (Surfaces 2018 : 0,22 ha).'),
 'Voissière': (1.42, ['ZH 84'], None),
 'Montant': (2.34, ['ZA 03', 'ZA 04'], 'Nom du fichier : « Montants ». Surfaces 2018 : 2,34 ha.'),
 'Cerisier': (10.29, ['ZB 35', 'ZB 36', 'ZB 102', 'ZB 23'], 'Avec ZB 23 (Montsaulées, 1,91 ha). ' + _V),
 'Quatre Vingt': (3.64, ['ZC 35', 'ZC 36'], None), 'Puisot': (1.09, ['ZC 07', 'ZC 40'], None),
 'Pommier': (6.58, ['ZR 15', 'ZR 16'], None), 'Faulot': (4.40, ['ZH 10', 'ZH 12'], None),
 'Perrode': (0.54, ['ZA 46'], 'Nom du fichier : « La Perrode ».'), 'Verfontaine': (3.34, ['ZK 29', 'ZK 42'], None),
 'Village': (1.40, ['C 380'], None), 'Vignes Blanches': (0.42, ['C 194'], 'Parcelle sortie en 10/2018 (fin de bail).'),
}
ASSOL = {'Colza': ['Combe Martin', 'Combe Martin 0,58'], "Orge d'hiver": ['Courrières', 'Charme St Foin', 'Voissière'],
         'Blé': ['Montant', 'Cerisier', 'Quatre Vingt', 'Puisot', 'Pommier', 'Faulot'],
         'Jachère': ['Perrode', 'Verfontaine', 'Village', 'Vignes Blanches', 'Charme St Foin (jachère)']}

# --- livraisons (BL 2018 : « variété/lieu ». Les bons de colza citent Montants, Cerisier, Pommier, Puisot, 80 : champs en blé
#     d'après Surfaces 2018 (colza = Combe Martin) -> non rattachés)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé'}
BL_ORDER = 'var/lieu'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Courrières'): 'Courrières', ("Orge d'hiver", 'Voissière'): 'Voissière',
            ("Orge d'hiver", 'Charme St Foin'): 'Charme St Foin', ('Blé', 'Cerisiers'): 'Cerisier', ('Blé', 'Montants'): 'Montant',
            ('Blé', 'Pommier'): 'Pommier', ('Blé', 'Faulot'): 'Faulot', ('Blé', '80'): 'Quatre Vingt'}
BL_BAD_DATES = {'2019-07-09': '2018-07-09'}
BL_ATTENDU = {"Orge d'hiver": 113185, 'Colza': 69508, 'Blé': 193804}

# --- ventes (Prix Moyens Réalisés récolte 2018)
CONTRATS = {'Blé': [('2017-12-11', 25, 150), ('2017-12-20', 25, 151), ('2018-02-09', 25, 144), ('2018-05-30', 25, 161),
                    ('2019-01-25', 25, 171), ('2019-04-17', 50, 152), ('2019-04-29', 18.804, 152)],
            'Colza': [('2018-05-30', 12.5, 350), ('2019-04-29', 57.008, 352)],
            "Orge d'hiver": [('2018-07-27', 39.387, 182), ('2018-07-27', 33.798, 150), ('2018-08-03', 10, 197), ('2018-08-03', 10, 163),
                             ('2018-08-31', 10, 202), ('2018-08-31', 10, 158)]}
FARM_GRAIN = {'Blé': 29815.71, "Orge d'hiver": 19205.34, 'Colza': 24202.01}
VENTES_EXTRA = []
PAILLE = {'Blé': 518.62, "Orge d'hiver": 326.11}
DPB = {'Blé': 6501.60, "Orge d'hiver": 4088.16, 'Colza': 4930.11, 'Jachère': 1358.13}

# --- achats : n° de ligne -> (produit, qté, qté en stock au 30/06/18)
M = {2: ('Mavrick Smart', 6, 6), 3: ('Sticman', 3, 3), 4: ('Tomigan', 3, 3), 5: ('Madit', 2, 0), 9: ('Nebraska', 2, 0),
     10: ('Ducat', 3, 3), 11: ('Absolu', 2.1, 0), 12: ('C5 Flex', 9.5, 0), 13: ('Agave', 158, 30), 14: ('Pack Aviator 325', 2.7, 2.7),
     15: ('Gondor', 2, 0), 16: ('Chardol 600', 1.5, 0), 17: ('Lambdastar', 1.5, 0), 18: ('Fianaky', 2, 2), 20: ('Ambition', 4, 4),
     21: ('Kalenkoa', 1.5, 1.5), 22: ('Lambdastar', 1.2, 0), 23: ('Input', 1, 0), 24: ('Abak', .9, 0), 25: ('Huile Adenda', 9.5, 0),
     26: ('Bumper P', 1, 0), 27: ('Oklar', 1, 0), 28: ('Axéo', 1, 0),
     30: ('Equation Bore', 110, 0), 31: ('Equation Zinc', 1000, 0), 32: ('Colza Delphi', 2, 0), 33: ('Colza Manzzana', 4, 0),
     34: ('Devrinol', 35, 0), 35: ('Sultan', 40, 0), 36: ('Lambdastar', 3, 2), 37: ('Skaelim Maxi Plus', 300, 0), 38: ('Urée 46', 15000, 0),
     40: ('Fosburi', 15, 0), 41: ('Eliptone', 80, 0), 42: ('Chardol 600', 25, 0), 43: ('Chardol 600', 5, 0), 44: ('CAP 95', 29.82, 0),
     46: ('Orge Bagatel', 1800, 0), 47: ('Orge Bagatel', 300, 0), 48: ('Blé Rubisko', 2400, 0), 49: ('Blé LG Absalon', 1800, 0),
     50: ('Orge Bagatel', 25, 0), 51: ('Mandarin Pro', 3, 3), 52: ('Orge Bagatel', 75, 0), 53: ('Ielo', 15, 0), 54: ('Ielo', 15, 0),
     58: ('Urée 46', 270, 0), 59: ('Metcostar', 15, 0), 60: ('Pictor Pro', 5, 0), 61: ('Duo Unix + Cherokee', 2, 0), 62: ('Terpal', 5, 0),
     63: ('Stabilan', 60, 13), 64: ('Viverda', 65, 0), 65: ('Input', 20, 0), 66: ('Levto', 3, 0), 67: ('Florasustar', 1, 0),
     68: ('Huile Adenda', 20, 0), 70: ('Nebraska', 20, 0), 71: ('Axéo', 10, 0), 72: ('Prosaro', 5, 0), 73: ('KCL', 3020, 0),
     74: ('Ammonitrate 33,5', 3180, 0), 75: ('Urée 46', 80, 0), 76: ('DAP 18/46', 7716, 0), 77: ('DAP 18/46', 1560, 0),
     78: ('DAP 18/46', 3090, 0), 79: ('Kiesérite', 4880, 0), 80: ('Axéo', 20, 1.8), 81: ('Huile Adenda', 20, 0),
     84: ('Florasustar', 2, 0), 85: ('Sakol', 3, 0), 86: ('Urée 46', 2650, 0), 87: ('Urée 46', 650, 0), 88: ('Kiesérite', 120, 0),
     92: ('Huile Adenda', 10, 0), 93: ('Florasustar', 1, 0), 94: ('Kiesérite', 220, 0), 95: ('Ammonitrate 33,5', 1820, 0)}
FAMX = {6: 'Divers à répartir', 7: 'Désherbants', 8: 'Désherbants', 19: 'Désherbants', 39: 'CaO-MgO / analyse terre',
        45: 'CaO-MgO / analyse terre', 55: 'Hors culture', 56: 'Hors culture', 57: 'Divers à répartir', 69: 'Désherbants',
        82: 'Désherbants', 83: 'Désherbants', 89: 'Oligos', 90: 'Désherbants', 91: 'Désherbants'}
SKIP_LINES = {96}   # assurance grêle en colonne N.D. : remplacée par une ligne sur le blé comme le FARM (ACHATS_EXTRA)
_SP = 'sans produit au catalogue, comme ses reports suivants.'
NOTES = {2: '« Mavrik » rattaché au produit Mavrick Smart.', 6: 'Pyrimex (interdit, « à déprécier ») : passé en divers à répartir comme le FARM.',
         7: 'Nemo : ' + _SP, 8: 'Diode : ' + _SP, 19: 'Ogive : ' + _SP,
         13: 'Part glyphosate à répartir comme le FARM ; 30 l en stock au 30/06/18.', 14: 'Pack : quantité = 2,7 l (0,57 u) ; le report 18/19 indique 3 l.',
         24: '« BTS Abak/Sterco » rattaché au produit Abak.', 31: 'Oligo à répartir (le FARM le range en oligos non répartis).',
         39: 'Analyses de terre : CaO-MgO / analyse terre, à répartir comme le FARM.', 45: 'Épandage : CaO-MgO / analyse terre, à répartir comme le FARM.',
         49: 'Libellé « 18000 kgs » pour 853,92 € : quantité retenue 1 800 kg (prix cohérent avec la ligne Rubisko).',
         55: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.', 56: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.',
         57: 'Reliquats azote : divers à répartir comme le FARM.', 69: 'Ardeur : sans produit au catalogue, comme en 18/19.',
         73: '« Chlorure 60 % » rattaché au produit KCL.', 82: 'Ergon : ' + _SP, 83: 'Ergon : ' + _SP, 89: 'Epso Top : oligos comme le FARM 17-18.',
         90: 'Ergon : ' + _SP, 91: 'Ergon : ' + _SP}
BAD_DATES = {'2018-08-31': '2017-08-31', '2018-09-30': '2017-09-30', '2018-10-03': '2017-10-03', '2018-10-31': '2017-10-31',
             '2018-11-30': '2017-11-30', '2019-11-26': '2018-11-26', '2019-11-23': '2018-11-23'}
DATES_A_VERIFIER = set()
TFAM = [('SARL TSA automne', 'Travail du sol'), ('SARL TSA printemps', 'Travail du sol'), ('SARL TSA épandage antilimace', 'Autres travaux'),
        ('SARL TSA Fauchage', 'Travaux divers à répartir'), ('SARL TSA Bonus Contrat', 'Bonus TSA'), ('Yves RENAUD', 'Récolte')]
NOTES[102] = 'Bonus contrat TSA : hors culture (décision 04/12/2026) ; le FARM 17-18 le répartit sur les cultures.'
ACHATS_EXTRA = [dict(lib='Assurance grêle', typ='Intrants', fam='Assurance grêle', montant=1529.67, date=None, parts={'Blé': 1529.67},
                     note='Ligne du fichier en colonne N.D. ; mise sur le blé comme le FARM 17-18.'),
                dict(lib='Baux', typ='Frais généraux', fam='Fermages / baux', montant=11340.56, date=None,
                     note='Total des baux, ligne unique « Baux » du fichier (sans détail ni date), comme le FARM 17-18.')]

# --- contrôles : le FARM 17-18 ne répartit pas la plupart des intrants (colonne ND, 22 647,19 €) -> totaux seulement
FARM = {'Intrants': {'Blé': 6908.88, "Orge d'hiver": 3655.06, 'Colza': 6632.04, 'Jachère': 51.82},
        'Travaux agricoles': {'Blé': 7996.62, "Orge d'hiver": 4960.62, 'Colza': 6080.46, 'Jachère': 0},
        'Frais généraux': {'Blé': 7955.15, "Orge d'hiver": 5002.15, 'Colza': 6032.33, 'Jachère': 1661.77}}
CONTROLES_AUTRES = []
