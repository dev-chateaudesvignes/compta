# Version 04/12/2026
"""Config campagne 2019/2020 (récolte 2020) pour prep_commun.py."""
from config_2021 import CATALOGUE as CAT_PREC
from config_2122 import CHAMPS as CHAMPS_2122

LOT = '1920'
DESCRIPTION = 'Import campagne 2019/2020 (Factures 19-20, BL 2020, Prix moyens récolte 2020, Surfaces 2020, FARM 19-20).'
OUT = 'lots/lot_1920.json'
FACTURES = 'sources/1920/factures_1920.ods'
BL_CSV = 'sources/1920/csv/bl_2020-Feuille1.csv'
FARM_NOM = '19-20'
YEAR = 2020; CAMP = '2019 / 2020'
SURF = {'Blé': 20.63, "Orge d'hiver": 21.45, 'Colza': 12.06, 'Tournesol': 4.58, 'Jachère': 5.22}
SURF_TOTAL = 63.94

# --- colonnes du fichier Factures 19-20
COL_INTRANTS = dict(first_row=8, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 9: 'Tournesol', 10: 'Maïs', 11: 'Jachère'},
                    a_rep=13, hc=15, stock=16, stock_txt=17, ouv=20, notes=[21, 22, 23], report_total_min=2000, grand_total_min=35000)
COL_TRAVAUX = dict(first_row=5, date=0, lib=1, montant=2, a_rep=11,
                   cultures={4: 'Blé', 5: 'Orge de printemps', 6: 'Colza', 7: "Orge d'hiver", 8: 'Tournesol', 9: 'Jachère'})
COL_CHARGES = dict(first_row=4, date=0, lib=2, montant=3,
                   cats={5: 'Assurances', 6: 'Taxes / AFR', 7: 'Impôts', 8: 'Centre comptable', 9: 'Divers frais généraux',
                         10: 'MSA', 11: 'Hors culture', 12: 'Fermages / baux'})

def check_lines(L):
    for l in L:   # ni maïs, ni orge de printemps en 19/20
        assert not any(l['parts'].get(c) for c in ('Maïs', 'Orge de printemps')), l['libelle']

# --- catalogue
NEWP = {'Mandarin Pro': ('Insecticides', 'l'), 'Glycoflash': ('Glyphosate', 'l'), 'Equation Bore': ('Oligos', 'l'),
        'Equation Zinc': ('Oligos', 'l'), 'Pack Alabama + Successor': ('Désherbants', 'u'), 'Jadex': ('Régulateurs', 'l'),
        'AGL Bore': ('Oligos', 'l'), 'Super 45': ('Engrais', 'kg'), '0/25/25': ('Engrais', 'kg'), 'Blé Hystar': ('Semences', 'dose'),
        'Orge Etincel': ('Semences', 'kg'), 'S-Metolastar': ('Désherbants', 'l'), 'Racer ME': ('Désherbants', 'l'),
        'Pack Pictor + Sunorg': ('Fongicides', 'u'), 'Soleil': ('Désherbants', 'l'), 'Tournesol LG5524': ('Semences', 'dose'),
        'Fenova Super': ('Désherbants', 'l'), 'Compo Fourrage Melios': ('Semences', 'kg'), 'Nebraska Néo': ('Désherbants', 'l')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2020, PAC 2020 : mêmes champs et surfaces qu'en 20/21, autre assolement)
CHAMPS_NOTE = 'Import 19/20 : Surfaces 2020 (PAC 2020), parcelles reprises de 21/22.'
CHAMPS = dict(CHAMPS_2122)
ASSOL = {"Orge d'hiver": ['Combe Martin', 'Combe Martin 0,58'], 'Blé': ['Courrières', 'Voissière', 'Cerisier', 'Montant'],
         'Tournesol': ['Charme St Foin', 'Quatre Vingt'], 'Colza': ['Puisot', 'Pommier', 'Faulot'],
         'Jachère': ['Perrode', 'Verfontaine', 'Village']}

# --- livraisons (BL 2020 : « lieu/variété », sauf l'orge écrite « variété/lieu » -> variété Etincel = Combe Martin ; tournesol : lieu seul)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé', 'TOURNESOL': 'Tournesol'}
BL_ORDER = 'lieu/var'; BL_LIEU_SEUL = {'Tournesol'}; BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Etincel'): 'Combe Martin', ('Colza', 'Faulot'): 'Faulot',
            ('Blé', 'Voissière'): 'Voissière', ('Blé', 'Courrières'): 'Courrières', ('Blé', 'Cerisier'): 'Cerisier',
            ('Blé', 'Montants'): 'Montant', ('Tournesol', 'Quatre Vingt'): 'Quatre Vingt',
            ('Tournesol', 'Charme St Foin'): 'Charme St Foin'}   # « Pommier+Puisot » : deux champs, non rattaché
BL_ATTENDU = {"Orge d'hiver": 155266, 'Colza': 46342, 'Blé': 162136, 'Tournesol': 9099}

# --- ventes (Prix Moyens Réalisés récolte 2020)
CONTRATS = {'Blé': [('2020-07-06', 50, 161), ('2020-07-10', 25, 167), ('2020-12-14', 25, 184), ('2021-01-20', 25, 196.5),
                    ('2021-02-22', 25, 207), (None, 12.136, 183)],
            'Colza': [('2020-01-13', 12.5, 382), ('2020-06-22', 12.5, 370), ('2020-07-10', 12.5, 380.5), ('2020-11-06', 8.798, 392)],
            "Orge d'hiver": [('2020-06-26', 100, 149), ('2020-06-26', 15, 131), ('2020-07-03', 39.766, 148), ('2020-07-03', .5, 133)],
            'Tournesol': [('2020-11-06', 9.099, 375)]}
FARM_GRAIN = {'Blé': 28852.90, "Orge d'hiver": 22330.00, 'Colza': 17462.43, 'Tournesol': 3304.86}
VENTES_EXTRA = [('RIST', c, v, 'Ristournes de la coopérative, ligne « Ristournes du 31/12/21 » des recettes du FARM 19-20 ; date = clôture de la campagne.')
                for c, v in [('Blé', 291.33), ("Orge d'hiver", 225.99), ('Colza', 176.23), ('Tournesol', 33.38)]]
PAILLE = {'Blé': 377.50, "Orge d'hiver": 392.50, 'Jachère': 140.00}
DPB = {'Blé': 4785.44, "Orge d'hiver": 4975.66, 'Colza': 2797.50, 'Tournesol': 1062.40, 'Jachère': 1210.86}

# --- achats : n° de ligne (1-based, lecture du fichier) -> (produit, qté, qté en stock au 30/06/20)
M = {1: ('Mavrick Smart', 4, 4), 2: ('Sticman', 2, 2), 3: ('Tomigan', 3, 3), 7: ('Ducat', 3, 0), 8: ('Agave', 30, 0),
     9: ('Pack Aviator 325', 3, 3), 10: ('Lambdastar', .8, 0), 11: ('Fianaky', 2, 2), 13: ('Ambition', 4, 4), 14: ('Mandarin Pro', 3, 0),
     15: ('Glycoflash', 68, 0), 16: ('Chardol 600', 15, 0), 17: ('Equation Bore', 10, 0), 18: ('Equation Zinc', 70, 0),
     19: ('Urée 46', 1500, 0), 20: ('Skaelim Maxi Plus', 240, 0), 21: ('Pack Alabama + Successor', .5, 0), 22: ('Trooper', .8, .8),
     23: ('Metcostar', 2.5, 0), 24: ('Prosaro', 1.8, 0), 25: ('Jadex', 4, 0), 26: ('Input', 2, 0), 27: ('Priaxor', .9, 0),
     28: ('Levto', .9, 0), 29: ('Florasustar', .2, .2), 30: ('Huile Adenda', 2.5, 0), 31: ('Axéo', 3.3, 3.3),
     35: ('AGL Bore', 70, 0), 36: ('CAP 95', 30, 0), 38: ('DAP 18/46', 8400, 0), 39: ('Super 45', 2800, 0), 40: ('Super 45', 40, 0),
     41: ('0/25/25', 40, 0), 42: ('0/25/25', 1800, 0), 44: ('Colza Temptation', 3, 0), 45: ('Colza Acropole', 2, 0),
     46: ('Devrinol', 15, 3.2), 47: ('Sultan', 25, 2.5), 48: ('Ducat', 15, 13.5), 49: ('Blé Hystar', 12, 0), 50: ('Blé Fructidor', 1200, 0),
     51: ('Blé LG Absalon', 1200, 0), 52: ('Orge Etincel', 2400, 0), 53: ('Orge Etincel', 50, 0), 54: ('Varia', 90, 0),
     55: ('Skaelim Maxi Plus', 300, 225), 56: ('Chardol 600', 5, 0), 57: ('Agave', 20, 0), 58: ('Boravi WG', 15, 0),
     59: ('Neutral Optima', 1, 0), 60: ('Lambdastar', 3, 2.4), 61: ('Blé Fructidor', 400, 0), 62: ('Blé LG Absalon', 50, 0),
     63: ('Blé Hystar', 2, 0), 64: ('Kerb Flo', 20, 0), 65: ('Battle Delta', 10, 2.5), 66: ('Daiko', 40, 7), 69: ('S-Metolastar', 5, 0),
     70: ('Racer ME', 10, 0), 71: ('Pack Pictor + Sunorg', 1, 0), 72: ('Prosaro', 5, 2), 73: ('Levto', 3, 0), 76: ('Jadex', 40, 0),
     77: ('Jadex', -10, 0), 78: ('Pack Elatus + Arioste', 15, 2.8), 79: ('Pack Elatus + Arioste', -5, 0), 80: ('Soleil', 20, 0),
     83: ('Unix Max', 15, 1.5), 84: ('Input', 10, 0), 85: ('Unibore', 30, 10), 86: ('Priaxor', 15, 1.9), 87: ('Ammonitrate 33,5', 2160, 0),
     88: ('Huile Adenda', 20, 0), 89: ('Tournesol LG5524', 3, 0), 90: ('Tournesol LG5524', None, 0), 91: ('Urée 46', 3650, 0),
     92: ('Ammonitrate 33,5', 2160, 0), 93: ('Urée 46', 4350, 0), 94: ('Kiesérite', 1860, 0), 95: ('Kiesérite', 3140, 0),
     100: ('Slider', 20, 13), 101: ('Urée 46', 2100, 0), 102: ('Urée 46', 480, 0), 103: ('Sakol', 3, 1.3), 104: ('Fenova Super', 20, 0),
     105: ('Fenova Super', 1.5, 0), 106: ('Huile Adenda', 20, 18.5), 107: ('Kiesérite', 400, 0), 108: ('Pictor Pro', 2.5, 2),
     109: ('Urée 46', 1030, 0), 110: ('Compo Fourrage Melios', 30, 0), 112: ('Ammonitrate 33,5', 1330, 0),
     113: ('Ammonitrate 33,5', 940, 0), 114: ('Nebraska Néo', 5, 0)}
FAMX = {5: 'Désherbants', 6: 'Hors culture', 12: 'Hors culture', 37: 'CaO-MgO / analyse terre', 43: 'Divers à répartir',
        67: 'Hors culture', 68: 'Hors culture', 96: 'Divers à répartir', 99: 'Désherbants', 111: 'Divers', 115: 'Divers',
        116: 'Divers', 117: 'Divers'}
SKIP_LINES = {74, 75, 81, 82, 97, 98}   # achats annulés par un avoir du même montant, sans répartition (Primus WG, Arkem, Terpal)
NOTES = {1: '« Mavrik » rattaché au produit Mavrick Smart.',
         5: 'Nemo (désherbant maïs, « sortie compta ») : sans produit au catalogue, comme son report 20/21 (hors culture).',
         6: 'Report « sortie compta » : colonne HC du fichier, hors culture, exclu du résultat comme le FARM.',
         12: 'Report revendu (« vente a Mandigon ») : colonne HC du fichier, hors culture, exclu du résultat comme le FARM.',
         8: 'Glyphosate : à répartir comme le FARM.', 15: 'Glyphosate : à répartir comme le FARM ; note du fichier « 15 l ».',
         18: 'Oligo à répartir, rangé en divers à répartir par le FARM.', 27: 'Pack Priaxor / Relmer : quantité = Priaxor (l).',
         37: 'Chaux : CaO-MgO / analyse terre, à répartir comme le FARM.', 42: 'Libellé « 0/26/25 », rattaché au produit 0/25/25.',
         43: 'Analyses de terre : divers à répartir comme le FARM.', 48: 'Notes du fichier : « 13,3 l » et « 3,6 l colza à comptabiliser ».',
         51: '« Blé Absalon » rattaché au produit Blé LG Absalon.', 62: '« Blé Absalon » rattaché au produit Blé LG Absalon.',
         67: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.', 68: 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.',
         72: '2 l en stock au 30/06/20 (98,50 €), repris en 20/21.', 77: 'Avoir.',
         78: 'Pack : 3 packs de 5 l d’Elatus (+ Arioste) ; un pack rendu (avoir suivant, non réparti dans le fichier) : 386,85 € non répartis ici, compensés par l’avoir.',
         79: 'Avoir d’un pack, non réparti dans le fichier : compense les 386,85 € non répartis de l’achat de 3 packs.',
         86: 'Pack : 3 packs (5 l Priaxor + 5 l Relmer) ; quantité = Priaxor (l).', 90: 'Cession de semences de tournesol (17,32 + 86,66 €).',
         96: 'Reliquats azote : divers à répartir comme le FARM.', 99: 'Ergon : sans produit au catalogue, comme en 20/21.',
         105: 'Libellé « (benoit) ».', 109: 'Note du fichier : « sur blé à vérifier ».', 111: 'Epso Top : rangé en divers comme le FARM.',
         114: 'Note du fichier : « idem soleil ».'}
BAD_DATES = {'2020-10-31': '2019-10-31', '2020-11-30': '2019-11-30', '2020-11-28': '2019-11-28', '2021-11-30': '2020-11-30',
             '2021-09-29': '2020-09-29', '2021-10-23': '2020-10-23', '2021-11-26': '2020-11-26', '2021-11-23': '2020-11-23',
             '2021-11-10': '2020-11-10', '2021-12-21': '2020-12-21', '2021-12-23': '2020-12-23', '2021-12-28': '2020-12-28'}
DATES_A_VERIFIER = set()
TFAM = [('SARL TSA travaux d’automne', 'Travail du sol'), ('SARL TSA Travaux printemps', 'Travail du sol'),
        ('SARL TSA Epandage antilimaces', 'Autres travaux'), ('SARL TSA Entretien Jachères', 'Autres travaux'),
        ('SARL TSA complément', 'Bonus TSA'), ('Yves Renaud Débroussaillage', 'Travaux divers à répartir'),
        ('Yves RENAUD Semis', 'Autres travaux'), ('yves RENAUD', 'Récolte')]
NOTES[122] = 'Note du fichier : « annulé en compensation produits ».'
NOTES[124] = ('« Complément (ref 18/19) » = Bonus TSA du FARM 19-20 : hors culture (décision 04/12/2026). '
              'Le FARM compte 1 715,85 € en colonne Total et 1 749,04 € réparti sur les cultures ; on suit la facture.')
FAMX_FG = {182: 'Hors culture', 183: 'Hors culture', 184: 'Hors culture'}
NOTES[182] = NOTES[183] = NOTES[184] = 'Frais de transfert du siège social : exclus des frais généraux comme le FARM 19-20.'
ACHATS_EXTRA = [dict(lib='Assurance grêle', typ='Intrants', fam='Assurance grêle', montant=1138.16, date=None, a_rep=1138.16,
                     note='Repris du FARM 19-20 (absent du fichier Factures). Le FARM ne la répartit pas (colonne Divers) : '
                          'répartie au prorata des surfaces hors jachère (décision 04/12/2026).')]

# --- contrôles (FARM 19-20 ; intrants hors grêle non répartie ; travaux hors Bonus TSA)
FARM = {'Intrants': {'Blé': 11665.72, "Orge d'hiver": 9724.91, 'Colza': 9500.05, 'Tournesol': 1562.97, 'Jachère': 186.30},
        'Travaux agricoles': {'Blé': 6514.46, "Orge d'hiver": 6625.90, 'Colza': 3887.24, 'Tournesol': 1542.29, 'Jachère': 198.71},
        'Frais généraux': {'Blé': 6395.94, "Orge d'hiver": 6787.63, 'Colza': 3816.26, 'Tournesol': 1449.29, 'Jachère': 1651.81}}
CONTROLES_AUTRES = []

# --- « Régularisation taxe CRIV » (30,50 €) : sans colonne dans le fichier, sur le blé dans le FARM 19-20 -> usage blé
NOTES[117] = 'Sans répartition dans le fichier ; mise sur le blé comme le FARM 19-20.'
FIXES = {'Usages': [dict(key='1920-107-Blé', fields={'Clé import': '1920-107-Blé', 'Achat': [{'$ref': 'Achats', 'key': '1920-107'}],
                         'Synthèse': [{'$ref': 'Synthèse', 'key': 'Blé-2020'}], 'Sorte': 'Intrants', 'Famille': 'Divers',
                         'Montant (€)': 30.5, 'Mode': 'Saisi'})]}
CONTROLES_FIX = {'Total intrants': 33778.12, 'Résultat avant impôts': 13890.09}
