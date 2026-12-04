"""Config campagne 2022/2023 (récolte 2023) pour prep_commun.py."""
import json
from prep_commun import ref, chemin
LOT = '2223'
DESCRIPTION = 'Import campagne 2022/2023 (Factures 22-23, BL 2023, Prix moyens récolte 2023, Surfaces 2023, FARM 22-23) + corrections 23/24 (Lambdastar en report, Bonus TSA hors culture, dates) et 24/25 (dates des aides, paille, grêle).'
OUT = 'lots/lot_2223.json'
FACTURES = 'sources/2223/factures_2223.ods'
BL_CSV = 'sources/2223/csv/bl_2023-Feuille1.csv'
FARM_NOM = '22-23'
YEAR = 2023; CAMP = '2022 / 2023'
SURF = {'Blé': 16.67, "Orge d'hiver": 22.39, 'Colza': 15.70, 'Tournesol': 3.96, 'Jachère': 5.22}
SURF_TOTAL = 63.94

# --- colonnes du fichier Factures 22-23
COL_INTRANTS = dict(first_row=7, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 9: 'Tournesol', 10: 'Maïs', 11: 'Jachère'},
                    a_rep=13, hc=15, stock=16, stock_txt=17, ouv=20, notes=[22, 23, 24], report_total_min=4000, grand_total_min=40000)
COL_TRAVAUX = dict(first_row=5, date=0, lib=1, montant=2, a_rep=11,
                   cultures={4: 'Blé', 5: "Orge d'hiver", 6: 'Colza', 7: "Orge d'hiver", 8: 'Tournesol', 9: 'Jachère'},
                   note=lambda r, num: "Montant orge d'hiver lu dans la colonne « Orge P » du fichier (colonne décalée sur les lignes de moisson)." if num(r[5]) else '')
COL_CHARGES = dict(first_row=3, date=0, lib=1, montant=2,
                   cats={4: 'Assurances', 5: 'Fermages / baux', 6: 'Taxes / AFR', 7: 'Impôts', 8: 'Centre comptable',
                         9: 'Divers frais généraux', 10: 'MSA', 11: 'Téléphone / internet', 12: 'Investissements', 13: 'Hors culture'})

# --- catalogue produits (existant + créés aux imports précédents + nouveaux de cette campagne)
PROD = {x['produit']: (x['famille'], x['unite']) for x in json.load(open(chemin('sources/2425/produits_2425.json')))}
NEWP23 = {'Glister Ultra 360': ('Glyphosate', 'l'), 'Colzor Trio': ('Désherbants', 'l'), 'Pilot': ('Désherbants', 'l'),
          'C3 Sun': ('Adjuvants', 'l'), 'Sulfonitrate 26/31': ('Engrais', 'kg'), 'Colza BRV703': ('Semences', 'dose'),
          'Colza Arianos': ('Semences', 'dose'), 'Blé Gerry': ('Semences', 'kg'), 'Kiesérite': ('Oligos', 'kg'),
          'Unibore': ('Oligos', 'l'), 'Prosaro Care': ('Fongicides', 'l'), 'Helsinki': ('Fongicides', 'l'),
          'Mayandra EW': ('Fongicides', 'l'), 'Orge Thalys': ('Semences', 'kg')}
NEWP = {'Tomigan': ('Désherbants', 'l'), 'Ambition': ('Désherbants', 'l'), 'Unix Max': ('Fongicides', 'l'),
        'Niantic': ('Désherbants', 'kg'), 'Priaxor': ('Fongicides', 'l'), 'Colza LG Aviron': ('Semences', 'dose'),
        'Caryx': ('Régulateurs', 'l'), 'U 600 Pro': ('Désherbants', 'l'), 'Blé LG Astérion': ('Semences', 'kg'),
        'Anitop': ('Désherbants', 'l'), 'Kerb Flo': ('Désherbants', 'l'), 'Dakota': ('Désherbants', 'l'), 'Inigo': ('Désherbants', 'l'),
        'Pack Amplitude + Priaxor': ('Fongicides', 'u'), 'Fixa Zinc': ('Oligos', 'l'), 'Semences tournesol': ('Semences', 'dose'),
        'Tournesol Syarco': ('Semences', 'dose'), 'Basammon / Sulfo': ('Engrais', 'kg'), 'NP 14/36': ('Engrais', 'kg')}
CATALOGUE = {**PROD, **NEWP23, **NEWP}
# familles corrigées dans la base le 04/12/2026 (toutes campagnes) : Boravi WG = insecticide, Mandarin Gold = désherbant
CATALOGUE['Boravi WG'] = ('Insecticides', CATALOGUE['Boravi WG'][1])
CATALOGUE['Mandarin Gold'] = ('Désherbants', CATALOGUE['Mandarin Gold'][1])

# --- admin
CHAMPS_NOTE = 'Import 22/23 : Surfaces 2023 (PAC 2020), parcelles reprises de 23/24.'
CHAMPS = {
 'Combe Martin': (21.00, ['ZC 22', 'ZC 24'], None),
 'Combe Martin 0,58': (0.45, ['ZC 21'], 'Surfaces 2023 : 0,45 ha (nom gardé pour suivre le champ d’une année à l’autre).'),
 'Charme St Foin': (0.94, ['ZO 19'], None),
 'Courrières': (7.85, ['ZC 45', 'ZC 44', 'ZC 57', 'ZC 56', 'ZC 65', 'ZC 60'],
                'Un seul champ en 22/23 (7,85 ha) ; découpé ensuite en « Courrières 5,74 » et « Courrières 2,09 ». Parcelles = réunion des deux.'),
 'Voissière': (1.42, ['ZH 84'], None), 'Cerisier': (7.40, ['ZB 35', 'ZB 36', 'ZB 102'], None),
 'Pommier': (6.58, ['ZR 15', 'ZR 16'], None), 'Quatre Vingt': (3.64, ['ZC 35', 'ZC 36'], None), 'Puisot': (1.09, ['ZC 07', 'ZC 40'], None),
 'Faulot': (4.39, ['ZH 10', 'ZH 12'], None), 'Perrode': (0.57, ['ZA 46'], 'Nom du fichier : « La Perrode ».'),
 'Verfontaine': (3.30, ['ZK 29', 'ZK 42'], None), 'Village': (1.35, ['C 380'], None),
 'Montant': (3.96, ['ZA 03', 'ZA 04'], 'Nom du fichier : « Montants ».'),
}
ASSOL = {"Orge d'hiver": ['Combe Martin', 'Combe Martin 0,58', 'Charme St Foin'], 'Blé': ['Courrières', 'Voissière', 'Cerisier'],
         'Colza': ['Pommier', 'Quatre Vingt', 'Puisot', 'Faulot'], 'Jachère': ['Perrode', 'Verfontaine', 'Village'], 'Tournesol': ['Montant']}

# --- livraisons
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé', 'TOURNESOL': 'Tournesol'}
BL_ORDER = 'var/lieu'; BL_LIEU_SEUL = {'Tournesol'}; BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Combe Martin'): 'Combe Martin', ("Orge d'hiver", 'Charme St Foin'): 'Charme St Foin',
            ('Blé', 'Courrières'): 'Courrières', ('Blé', 'Cerisier'): 'Cerisier', ('Blé', 'Voissière'): 'Voissière',
            ('Tournesol', 'Montants'): 'Montant'}
BL_ATTENDU = {"Orge d'hiver": 170847, 'Colza': 59932, 'Blé': 132164, 'Tournesol': 11091}

# --- ventes
CONTRATS = {'Blé': [('2022-11-02', 50, 303), ('2023-07-20', 25, 225), ('2023-10-30', 25, 201), ('2024-02-28', 32.164, 165)],
            'Colza': [('2022-10-31', 12.5, 640), ('2022-11-02', 12.5, 655), ('2023-04-19', 12.5, 470), ('2023-07-20', 12.5, 502),
                      ('2023-11-14', 9.932, 433)],
            "Orge d'hiver": [('2023-07-20', 25, 177), ('2024-01-17', 50, 170), ('2024-02-21', 25, 155), ('2024-02-26', 59.43, 155),
                             ('2024-04-29', 11.413, 132)],
            'Tournesol': [(None, 11.09, 350)]}
FARM_GRAIN = {'Blé': 30864.25, "Orge d'hiver": 27150.12, 'Colza': 32423.59, 'Tournesol': 3840.81}
PAILLE = {'Blé': 305.06, "Orge d'hiver": 409.74, 'Jachère': 310.00}
DPB = {'Blé': 3843.06, "Orge d'hiver": 5161.74, 'Colza': 3619.44, 'Tournesol': 912.93, 'Jachère': 1203.40}

# --- achats
M = {1: ('Tomigan', 3, 0), 2: ('Florasustar', .2, .2), 5: ('Glister Ultra 360', 100, 20), 6: ('Neutral Optima', .55, .55),
     7: ('Ambition', 4.8, 0), 8: ('Boravi WG', 24.6, 24.6), 9: ('Tablo 700', 5, 0), 10: ('Fuga Delta', 1.6, 0), 11: ('Daiko', 10, 0),
     12: ('Huile Mix-In', .9, 0), 13: ('Minarix', 13, 13), 14: ('Mandarin Gold', 1, 0), 15: ('Pilot', 1.6, 0), 16: ('Select', 3.5, 0),
     17: ('Mavrick Smart', 5, 5), 18: ('Sticman', 2, 2), 19: ('Unix Max', 2.1, 0), 20: ('Niantic', 2.07, 0), 21: ('Slider', 18, 9),
     22: ('Gondor', 2.9, 1), 23: ('Abak', .8, 0), 24: ('Axial Pratic', 2, 2), 25: ('Ammonitrate 33,5', 2850, 1510),
     26: ('Urée 46', 540, 0), 29: ('Priaxor', 1.9, 0),
     33: ('Fientes de poules', 62.8, 0), 34: ('Fientes de poules', -12, 0), 35: ('Fientes de poules', -5, 0), 37: ('Compost', 259.06, 0),
     39: ('TSP', 1.2, 0), 40: ('Colza LG Aviron', 1, 0), 41: ('Colza Arianos', 3, 0), 42: ('Colzor Trio', 40, 5), 43: ('Caryx', 10, 0),
     44: ('Ironmax Pro', 300, 120), 45: ('Select', 5, 0), 46: ('Pilot', 10, 3.8), 47: ('Huile Mix-In', 20, 0), 48: ('U 600 Pro', 35, 0),
     49: ('Orge KWS Faro', 2400, 0), 50: ('Blé Unik', 1200, 0), 51: ('Blé LG Astérion', 1200, 0), 53: ('Avadex 480', 65, 0),
     54: ('Tablo 700', 40, 4), 55: ('Techno Intens', 180, 0), 56: ('Mandarin Gold', 5, 3.2), 57: ('Lambdastar', 3, 2.7),
     58: ('Daiko', 40, 8.5), 59: ('Fuga Delta', 25, 3.2), 60: ('Huile Mix-In', 20, 11), 62: ('Anitop', 14, 0), 63: ('Kerb Flo', 30, 0),
     64: ('Orge KWS Faro', 125, 0), 65: ('Pack Tréso + Pecari', 6, 1.35), 66: ('Sticman', 1, 1), 67: ('Dakota', 10, 0), 68: ('Inigo', 5, 0),
     69: ('Pack Amplitude + Priaxor', 2, 0), 70: ('Pack Aquino + Aptrell', 15, 0), 71: ('C3 Sun', 40, 7), 72: ('Prosaro Care', 40, 0),
     73: ('Orfèvre', 30, 10), 74: ('Unibore', 70, 0), 75: ('Fixa Zinc', 60, 0), 76: ('Lambdastar', 2, .85), 77: ('Abak', 3, 1.9),
     78: ('Urée 46', 2260, 0), 79: ('Urée 46', 2320, 0), 80: ('Semences tournesol', 2, 0), 82: ('Kiesérite', 2300, 0),
     83: ('Basammon / Sulfo', 3930, 0), 84: ('Urée 46', 10670, 0), 85: ('Urée 46', 1260, 0), 86: ('NP 14/36', 600, 0),
     88: ('Tournesol Syarco', 1, 0), 89: ('Agave', 100, 100), 93: ('Sesto', 15, 0)}
FAMX = {27: 'Divers à répartir', 28: 'Divers à répartir', 31: 'Divers', 32: 'Divers', 36: 'Composts / fientes', 38: 'Hors culture',
        52: 'Semences', 61: 'CaO-MgO / analyse terre', 81: 'Divers à répartir', 87: 'Divers', 90: 'Hors culture', 91: 'Divers',
        92: 'Divers', 94: 'Divers à répartir', 95: 'Assurance grêle', 96: 'Semences', 97: 'Engrais', 98: 'Engrais'}
NOTES = {5: 'Report : tournesol 39,60 € + à répartir (glyphosate) 356,40 € + stock 20 l.',
         7: 'Report : 4,8 l au 30/06/22 d’après le fichier (libellé « 5 litres »).',
         19: 'Stock texte « 2,1 l » mais valeur 0 € au 30/06/23 : stock non retenu.',
         29: 'Stock texte « 1,9 l » mais valeur 0 € au 30/06/23 : stock non retenu.',
         27: 'À répartir dans le fichier (le FARM 22-23 le met entièrement sur le blé, en divers).',
         28: 'À répartir dans le fichier (le FARM 22-23 le met entièrement sur le blé, en divers).',
         34: 'Cession de 12 t de fientes : quantité négative.', 35: 'Cession de 5 t de fientes : quantité négative.',
         38: 'Hors culture (colonne HC du fichier), exclu du résultat comme le FARM.',
         90: 'Hors culture (colonne HC du fichier), exclu du résultat comme le FARM.',
         42: 'Libellé « 60-20=40 litres ».', 65: 'Pack : quantité = Tréso (kg), 2 × 3 kg. Stock « 1,35 l*2 ».',
         69: 'Pack : 2 unités (Amplitude + Priaxor 3D).', 70: 'Pack : quantité = Aquino (l), 2 × 7,5 l.',
         74: 'Réparti comme la facture (colza 134,50 / tournesol 53,80) ; le FARM 22-23 décale d’une colonne (orge 134,50 / colza 53,80).',
         76: 'Colza 73,83 € comme la facture ; le FARM 22-23 compte 54,57 € (valeur du stock) et compense en divers à répartir.',
         87: 'Rangé en Divers comme le FARM 22-23 (pas de catalogue).', 89: 'Libellé « 60+40 litres », tout en stock au 30/06/23.',
         31: 'Couvert / interculture tournesol, rangé en Divers comme le FARM.', 32: 'Couvert / interculture tournesol, rangé en Divers comme le FARM.'}

BAD_DATES = {'2023-11-30', '2023-12-21', '2024-11-23', '2024-12-12', '2024-12-18', '2024-12-26', '2024-02-19'}
TFAM = [('SARL TSA Décompactage', 'Travail du sol'), ('SARL TSA Travaux de Printemps', 'Travail du sol'),
        ('SARL TSA Epandage antilimaces', 'Autres travaux'), ('SARL TSA Broyage CIVE', 'Autres travaux'),
        ('Yves RENAUD Semis', 'Autres travaux'), ('EARL Rabiet', 'Autres travaux'),
        ('SARL TSA Entretien jachère', 'Travaux divers à répartir'), ('SARL TSA Surcote', 'Clause gasoil'),
        ('Yves RENAUD Moisson', 'Récolte'), ('Yves RENAUD Tournesol Moisson', 'Récolte')]
ACHATS_EXTRA = [dict(lib='Bonus TSA', typ='Travaux', fam='Bonus TSA', montant=1788.66, date=None,
                     note='Repris du FARM 22-23 (absent du fichier Factures), hors culture comme le FARM.')]

# --- corrections d'autres campagnes
fix_achats = [
 dict(key='2324-018', fields={'Libellé': 'Lambdastar 0,85 l (report 22/23)', 'Type': 'Report stock', 'Date': '2023-07-01',
      'Quantité': 0.85, 'Stock au 30/06 (qté)': 0.85, 'Stock au 30/06 (texte)': '0,85 l', 'Destination': 'Mis en stock',
      'Note': 'Corrigé à l’import 22/23 : achat de février 2023 (Factures 22-23, « Lambdastar 2 l », 0,85 l / 54,57 € en stock au 30/06/23), donc stock d’ouverture 23/24 et non achat 23/24. Remplace la séparation « report + achat » de l’import 23/24.'}),
 dict(key='2324-017', fields={'Stock au 30/06 (qté)': 1.15,
      'Note': 'Ligne « Lambdastar 3,5 l » (223,13 €) du fichier = report 2,7 l (achat d’octobre 2022, 168,56 €) + 0,85 l (achat de février 2023, ligne 2324-018). Stock au 30/06/24 : 2 l (127,51 €) au total.'}),
]

fix_achats += [dict(key=k, fields={'Date': f'{int(d[:4]) - 1}{d[4:]}', 'Note': f'Date corrigée d’un an (fichier : {d}), décision 04/12/2026.'})
               for k, d in [('2324-094', '2025-12-31'), ('2324-164', '2025-12-16'), ('2324-166', '2025-12-23'),
                            ('2324-167', '2025-07-01'), ('2324-168', '2025-02-25')]]
fix_achats.append(dict(key='2324-169', fields={'Note': 'Repris du FARM 23-24 (absent du fichier Factures). Hors culture (colonne Total seulement) depuis la décision du 04/12/2026, comme l’app ; le FARM 23-24 le répartit par culture.'}))
# Bonus TSA 23/24 : plus réparti (décision 04/12). Le chargeur ne supprime rien : usages mis à 0 €, à supprimer à la main.
fix_usages_2324 = [dict(key=f'2324-169-{c}', fields={'Montant (€)': 0, 'Note': 'À SUPPRIMER : Bonus TSA hors culture (décision 04/12/2026).'})
                   for c in ['Blé', "Orge d'hiver", 'Colza', 'Orge de printemps']]
fix_ventes_2324 = [dict(key=f'V2024-{c}-{t}', fields={'Date': '2024-06-30'})
                   for t, cs in [('PAILLE', ['Blé', "Orge d'hiver", 'Orge de printemps', 'Jachère']),
                                 ('DPB', ['Blé', "Orge d'hiver", 'Colza', 'Orge de printemps', 'Jachère'])] for c in cs]
# 24/25 : lignes importées avant le script (pas de Clé import) -> par id ; paille, aides PAC, grêle
fix_ventes_2425 = [dict(id=i, fields={'Date': '2025-06-30'}) for i in
                   ['rec1aR87lmYqbkHht', 'rec7bK2kEGvhG2LN0', 'rec8eb6Lrya2OpFCd', 'recA50dgmFhFSRL3C', 'recPftSPDyaACPoRe',
                    'recSZNTlU243e9OqO', 'recT2xtqLcxsp5OgM', 'recVqpq6hMNchMaKW', 'recxhCU6Cf3GxDTh5', 'recxw42JagcXieZpM']]

FIXES = {'Achats': fix_achats, 'Usages': fix_usages_2324, 'Ventes': fix_ventes_2324, 'Ventes_id': fix_ventes_2425}

# --- contrôles (FARM 22-23 et autres campagnes)
FARM = {'Intrants': {'Blé': 16676.42, "Orge d'hiver": 18492.29, 'Colza': 17039.92, 'Tournesol': 3203.54, 'Jachère': 160.20},
        'Travaux agricoles': {'Blé': 5829.99, "Orge d'hiver": 7500.47, 'Colza': 5752.00, 'Tournesol': 1742.00, 'Jachère': 0},
        'Frais généraux': {'Blé': 4827.55, "Orge d'hiver": 6484.03, 'Colza': 4546.64, 'Tournesol': 1146.80, 'Jachère': 1511.69}}
CONTROLES_AUTRES = [('2023 / 2024', "Stock d'ouverture (€)", 5397.16), ('2023 / 2024', 'Résultat avant impôts', -1516.32),
                    ('2023 / 2024', 'Bonus TSA non réparti', 439.35), ('2024 / 2025', 'Résultat avant impôts', 6758.50)]
