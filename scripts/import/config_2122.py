# Version 04/12/2026 (lot 21/22 appliqué le 04/12), versionnée le 07/12/2026
"""Config campagne 2021/2022 (récolte 2022) pour prep_commun.py."""
import json
from config_2223 import CATALOGUE as CAT_PREC

LOT = '2122'
DESCRIPTION = 'Import campagne 2021/2022 (Factures 21-22, BL 2022, Prix moyens récolte 2022, Surfaces 2022, FARM 21-22).'
OUT = 'lots/lot_2122.json'
FACTURES = 'sources/2122/factures_2122.ods'
BL_CSV = 'sources/2122/csv/bl_2022-Feuille1.csv'
FARM_NOM = '21-22'
YEAR = 2022; CAMP = '2021 / 2022'
SURF = {'Blé': 26.35, "Orge d'hiver": 15.70, 'Colza': 16.67, 'Jachère': 5.22}
SURF_TOTAL = 63.94

# --- colonnes du fichier Factures 21-22
COL_INTRANTS = dict(first_row=8, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 9: 'Tournesol', 10: 'Maïs', 11: 'Jachère'},
                    a_rep=13, hc=15, stock=16, stock_txt=17, ouv=20, notes=[22, 23, 24], report_total_min=2000, grand_total_min=40000)
COL_TRAVAUX = dict(first_row=5, date=0, lib=1, montant=2, a_rep=11,
                   cultures={4: 'Blé', 5: "Orge d'hiver", 6: 'Colza', 7: "Orge d'hiver", 8: 'Tournesol', 9: 'Jachère'})
COL_CHARGES = dict(first_row=3, date=0, lib=1, montant=2,
                   cats={4: 'Assurances', 5: 'Taxes / AFR', 6: 'Impôts', 7: 'Centre comptable', 8: 'Fermages / baux',
                         9: 'Divers frais généraux', 10: 'MSA', 11: 'Hors culture', 12: 'Hors culture'})

def check_lines(L):
    for l in L:   # pas de tournesol / maïs en 21/22
        assert not l['parts'].get('Tournesol') and not l['parts'].get('Maïs'), l['libelle']

# --- catalogue
NEWP = {'Ducat': ('Insecticides', 'l'), 'Skaelim Maxi Plus': ('Antilimaces', 'kg'), 'Pack Elatus + Arioste': ('Fongicides', 'l'),
        'Battle Delta': ('Désherbants', 'l'), 'Prosaro': ('Fongicides', 'l'), 'Pictor Pro': ('Fongicides', 'kg'),
        'Terpal': ('Régulateurs', 'l'), 'Typhon': ('Glyphosate', 'l'), 'Levto': ('Désherbants', 'kg'), 'Huile Adenda': ('Adjuvants', 'l'),
        'Fleurosa 40 PO': ('Composts / fientes', 't'), 'Chardol 600': ('Désherbants', 'l'), 'Colza Feliciano': ('Semences', 'dose'),
        'Colza Acropole': ('Semences', 'dose'), 'Axter': ('Désherbants', 'l'), 'Orge KWS Joyau': ('Semences', 'kg'),
        'Blé Fructidor': ('Semences', 'kg'), 'Input': ('Fongicides', 'l'), 'Pack Kardix + TW': ('Fongicides', 'l'),
        'Approvia Plus': ('Fongicides', 'l'), 'Aquino': ('Fongicides', 'l'), 'DAP 18/46': ('Engrais', 'kg')}
CATALOGUE = {**CAT_PREC, **NEWP}

# --- admin (Surfaces 2022, PAC 2020 : mêmes champs et surfaces qu'en 22/23)
CHAMPS_NOTE = 'Import 21/22 : Surfaces 2022 (PAC 2020), parcelles reprises de 22/23.'
CHAMPS = {
 'Combe Martin': (21.00, ['ZC 22', 'ZC 24'], None),
 'Combe Martin 0,58': (0.45, ['ZC 21'], 'Surfaces 2022 : 0,45 ha (nom gardé pour suivre le champ d’une année à l’autre).'),
 'Charme St Foin': (0.94, ['ZO 19'], None),
 'Courrières': (7.85, ['ZC 45', 'ZC 44', 'ZC 57', 'ZC 56', 'ZC 65', 'ZC 60'],
                'Un seul champ jusqu’en 22/23 (7,85 ha) ; découpé ensuite en « Courrières 5,74 » et « Courrières 2,09 ».'),
 'Voissière': (1.42, ['ZH 84'], None), 'Cerisier': (7.40, ['ZB 35', 'ZB 36', 'ZB 102'], None),
 'Pommier': (6.58, ['ZR 15', 'ZR 16'], None), 'Quatre Vingt': (3.64, ['ZC 35', 'ZC 36'], None), 'Puisot': (1.09, ['ZC 07', 'ZC 40'], None),
 'Faulot': (4.39, ['ZH 10', 'ZH 12'], None), 'Perrode': (0.57, ['ZA 46'], 'Nom du fichier : « La Perrode ».'),
 'Verfontaine': (3.30, ['ZK 29', 'ZK 42'], None), 'Village': (1.35, ['C 380'], None),
 'Montant': (3.96, ['ZA 03', 'ZA 04'], None),
}
ASSOL = {'Blé': ['Combe Martin', 'Combe Martin 0,58', 'Montant', 'Charme St Foin'], 'Colza': ['Courrières', 'Voissière', 'Cerisier'],
         "Orge d'hiver": ['Faulot', 'Quatre Vingt', 'Puisot', 'Pommier'], 'Jachère': ['Perrode', 'Verfontaine', 'Village']}

# --- livraisons (BL 2022 : « lieu/variété » ; la section ORGE H du fichier contient les bons 2023 -> ignorée)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé'}
BL_ORDER = 'lieu/var'; BL_LIEU_SEUL = set(); BL_SKIP = {"Orge d'hiver"}
CHAMP_BL = {('Colza', 'Cerisiers'): 'Cerisier', ('Colza', 'Courrieres'): 'Courrières', ('Colza', 'Voissiere'): 'Voissière',
            ('Blé', 'Combe Martin'): 'Combe Martin', ('Blé', 'Charme St Foin'): 'Charme St Foin', ('Blé', 'Montants'): 'Montant'}
BL_ATTENDU = {'Colza': 57010, 'Blé': 194871}

# --- ventes (Prix Moyens Réalisés récolte 2022 ; 5e élément = date corrigée)
CONTRATS = {'Blé': [('2022-01-21', 50, 223), ('2022-02-25', 25, 255), ('2022-04-29', 25, 342), ('2022-09-21', 50, 322.5),
                    ('2022-10-10', 25, 344), ('2023-10-31', 19.871, 331, '2022-10-31')],
            'Colza': [('2022-01-17', 12.5, 590), ('2022-01-24', 12.5, 605), ('2022-03-09', 12.5, 750), ('2022-07-01', 12.5, 695),
                      ('2023-10-31', 7.01, 650, '2022-10-31')],
            "Orge d'hiver": [('2022-07-01', 25, 300), ('2022-07-01', 26.151, 257), ('2022-08-31', 25, 255), ('2022-09-21', 36.729, 260)]}
FARM_GRAIN = {'Blé': 57208.66, "Orge d'hiver": 29671.75, 'Colza': 37359.83}
VENTES_EXTRA = [('RIST', c, v, 'Ristournes de la coopérative, ligne « Ristournes » des recettes du FARM 21-22 (comptée dans le prix unitaire) ; date = clôture de la campagne.')
                for c, v in [('Blé', 295.49), ("Orge d'hiver", 303.29), ('Colza', 283.84)]]
PAILLE = {'Blé': 482.21, "Orge d'hiver": 287.30}
DPB = {'Blé': 6241.90, "Orge d'hiver": 3719.08, 'Colza': 3948.86, 'Jachère': 1236.54}

# --- achats : n° de ligne (1-based, lecture du fichier) -> (produit, qté, qté en stock au 30/06/22)
M = {1: ('Tomigan', 3, 3), 2: ('Florasustar', .2, .2), 3: ('Ducat', 3.5, 0), 4: ('Skaelim Maxi Plus', 80, 0), 5: ('Lambdastar', .5, 0),
     6: ('Pack Elatus + Arioste', 2.8, 0), 7: ('Unix Max', 1.5, 0), 8: ('Priaxor', 1.9, 1.9), 9: ('Slider', 5, 0), 10: ('Ambition', 1, 0),
     11: ('Daiko', 5.5, 0), 12: ('Boravi WG', 3.6, 0), 13: ('Agave', 23, 0), 14: ('Battle Delta', 2.5, 0), 15: ('Prosaro', 3.4, 0),
     16: ('Pictor Pro', 1.75, 0), 17: ('Terpal', 25, 0), 18: ('C5 Flex', 12, 0), 19: ('Typhon', 100, 0), 20: ('Levto', 1.1, 0),
     21: ('Gondor', 1.4, 0), 22: ('Huile Adenda', 8, 0), 24: ('Abak', .325, 0),
     26: ('Fleurosa 40 PO', 27.24, 0), 27: ('Fleurosa 40 PO', 28.88, 0), 28: ('Chardol 600', 10, 0), 29: ('Glister Ultra 360', 100, 100),
     30: ('Chardol 600', 10, 0), 31: ('KCL', 4900, 0), 32: ('TSP', 1.2, 0), 33: ('Colza Feliciano', 3, 0), 34: ('Colza Acropole', 2, 0),
     35: ('Axter', 25, 0), 36: ('Neutral Optima', 1, .55), 37: ('Lambdastar', 3, 0), 38: ('Ambition', 5, 4.8), 39: ('Huile Adenda', 20, 0),
     40: ('Ironmax Pro', 300, 0), 41: ('Boravi WG', 30, 24.6), 42: ('Kerb Flo', 30, 0), 43: ('Tablo 700', 70, 5), 44: ('Fuga Delta', 20, 1.6),
     45: ('Daiko', 70, 10), 46: ('Huile Mix-In', 40, .9), 47: ('Minarix', 60, 13), 48: ('Mandarin Gold', 6, 1), 49: ('Metcostar', 10, 0),
     50: ('Pilot', 5, 1.6), 51: ('Select', 10, 3.5), 55: ('Compost', 200.4, 0), 56: ('Orge KWS Joyau', 1850, 0),
     57: ('Blé Fructidor', 700, 0), 58: ('Blé LG Astérion', 1800, 0), 59: ('Blé Fructidor', 600, 0), 60: ('Unibore', 50, 0),
     61: ('Metcostar', 5, 0), 62: ('Mavrick Smart', 5, 5), 63: ('Sticman', 2, 2), 64: ('Pack Tréso + Pecari', 3, 0), 65: ('Input', 10, 0),
     66: ('Unix Max', 10, 2.1), 67: ('Pack Kardix + TW', 10, 0), 68: ('C3 Sun', 20, 0), 69: ('Approvia Plus', 15, 0), 70: ('Aquino', 25, 0),
     71: ('Pack Amplitude + Priaxor', 3, 0), 72: ('Terpal', 5, 0), 73: ('Urée 46', 4030, 0), 74: ('Kiesérite', 2600, 0),
     75: ('Urée 46', 6040, 0), 76: ('Urée 46', 240, 0), 77: ('Urée 46', 2430, 0), 78: ('Ammonitrate 33,5', 3310, 0),
     79: ('Ammonitrate 33,5', 1440, 0), 80: ('Urée 46', 3720, 0), 81: ('DAP 18/46', 2800, 0), 84: ('Niantic', 6, 2.07),
     85: ('Slider', 20, 18), 86: ('Gondor', 5, 2.9), 87: ('Abak', 1, .8), 88: ('Axial Pratic', 15, 2), 90: ('KCL', None, 0),
     91: ('TSP', None, 0), 92: ('Kiesérite', 1900, 0), 93: ('Kiesérite', 1520, 0), 94: ('Ammonitrate 33,5', 1400, 0),
     95: ('Ammonitrate 33,5', 2850, 2850), 96: ('Urée 46', 540, 540)}
FAMX = {23: 'Hors culture', 52: 'Engrais', 53: 'Composts / fientes', 54: 'Composts / fientes', 82: 'Divers à répartir',
        83: 'Divers à répartir', 89: 'Divers à répartir', 97: 'Divers', 98: 'Divers', 99: 'Engrais', 100: 'Divers à répartir',
        101: 'Divers à répartir', 102: 'Semences', 103: 'Assurance grêle', 104: 'Divers à répartir'}
NOTES = {3: 'Stock texte « 3,5 l » mais valeur 0 € au 30/06/22 : stock non retenu (produit interdit d’utilisation).',
         6: 'Pack : quantité = Elatus (l).', 19: 'Report « Typhon (glyphosate) » : à répartir (glyphosate), comme le FARM.',
         13: 'Report : à répartir (glyphosate), comme le FARM.', 23: 'Hors culture (colonne HC du fichier), exclu du résultat comme le FARM.',
         31: 'Chlorure 60 = chlorure de potassium (KCL), rattaché au produit KCL ; « à vérifier » dans le fichier.',
         38: 'Retour ou stock à vérifier (note du fichier) ; 4,8 l en stock au 30/06/22.',
         52: 'Prélèvement N testeur, remboursé (ligne 30/06), rangé en engrais (net 0).',
         64: 'Pack : quantité = Tréso (kg), 1 × 3 kg.', 65: 'Fongicide orge ; part hors culture du fichier (27,26 €) sur une ligne séparée.',
         67: 'Pack : 10 l de Kardix + 3 TW ; quantité = Kardix (l).', 68: 'Libellé « 40-20=20 l ».',
         71: 'Pack : 3 unités (Amplitude + Priaxor 3D).', 93: '1 500 kg + 20 kg.',
         95: 'Acheté fin de campagne, tout en stock au 30/06/22 (report 22/23).', 96: 'Acheté fin de campagne, tout en stock au 30/06/22 (report 22/23).',
         99: 'Remboursement du prélèvement N testeur ; libellé écrit dans la colonne date du fichier.',
         100: 'En stock au 30/06/22 (sans produit au catalogue), reporté en 22/23.'}
BAD_DATES = {'2023-12-22', '2023-12-23', '2023-12-26', '2023-12-31'}
DATES_A_VERIFIER = set()
DATES_HORS_CAMPAGNE = {'2023-10-08', '2023-05-23', '2024-12-22'}   # décision 07/12/2026 : sans date
TFAM = [('SARL TSA travaux d’automne', 'Travail du sol'), ('SARL TSA Travaux de Printemps', 'Travail du sol'),
        ('SARL TSA Décompacteur', 'Travail du sol'), ('SARL TSA Epandage antilimaces', 'Autres travaux'),
        ('SARL TSA travaux jachères', 'Autres travaux'), ('SARL TSA Clause Gas-Oil', 'Clause gasoil'),
        ('Complément additionnel', 'Bonus TSA'), ('Yves RENAUD Récolte', 'Récolte')]
NOTES[113] = '« Complément additionnel » = Bonus TSA (provision) du FARM 21-22 : hors culture, colonne Total (décision 04/12/2026).'

# --- contrôles (FARM 21-22 ; travaux hors Bonus TSA)
FARM = {'Intrants': {'Blé': 21420.81, "Orge d'hiver": 9626.52, 'Colza': 17712.50, 'Jachère': 125.04},
        'Travaux agricoles': {'Blé': 8495.51, "Orge d'hiver": 5057.49, 'Colza': 5711.30, 'Jachère': 140.00},
        'Frais généraux': {'Blé': 9941.87, "Orge d'hiver": 5923.62, 'Colza': 6289.60, 'Jachère': 1969.51}}
CONTROLES_AUTRES = [('2022 / 2023', "Stock d'ouverture (€)", 4657.46), ('2022 / 2023', 'Résultat avant impôts', 13328.98)]
