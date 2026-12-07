# Version 07/12/2026 18h
"""Config campagne 2025/2026 (récolte 2026) pour prep_commun.py — CAMPAGNE EN COURS.

Particularités :
- champs et assolement 2026 déjà en base (sans Clé import) : on ne les recrée pas (CHAMPS_EXISTANTS),
  on ajoute leur Clé import par id (CHAMPS_UPD) et l'assolement reçoit seulement son lien Synthèse ;
- ventes = contrats seuls (SANS_AJUSTEMENT) : l'encaissé n'est pas définitif (blé à moitié vendu, compléments coop à venir) ;
- maïs vendu sans contrat ni bon : vente reprise du FARM 25-26 (VENTES_GRAIN_EXTRA) ;
- Bonus TSA (provision négative du FARM 25-26) repris du FARM, hors culture.
"""
import json
from prep_commun import ref, chemin

LOT = '2526'
DESCRIPTION = ('Import campagne 2025/2026 EN COURS (Factures 25-26, BL 2026, Prix moyens récolte 2026, Surfaces 2026, '
               'FARM 25-26 du 12/11/2026). Ventes = contrats seuls ; champs et assolement déjà en base.')
OUT = 'lots/lot_2526.json'
FACTURES = 'sources/2526/factures_2526.ods'
BL_CSV = 'sources/2526/csv/bl_2026-Feuille1.csv'
FARM_NOM = '25-26'
YEAR = 2026; CAMP = '2025 / 2026'
# surfaces = assolement 2026 déjà en base (Surfaces 2026 / PAC 2026). Le FARM 25-26 utilise blé 15,76 et soja 10,60 (74,53 ha).
SURF = {'Blé': 15.81, "Orge d'hiver": 21.00, 'Colza': 15.67, 'Maïs': 6.32, 'Soja': 11.35, 'Jachère': 5.18}
SURF_TOTAL = 75.33

# --- colonnes du fichier Factures 25-26 (Google Sheet exporté)
COL_INTRANTS = dict(first_row=7, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 9: 'Maïs', 10: 'Jachère', 11: 'Soja'},
                    a_rep=12, hc=14, stock=17, stock_txt=18, ouv=15, notes=[19, 20, 21, 22], report_total_min=5000, grand_total_min=60000)
COL_TRAVAUX = dict(first_row=5, date=0, lib=1, montant=2, a_rep=11,
                   cultures={4: 'Blé', 5: "Orge d'hiver", 6: 'Colza', 7: 'Maïs', 8: 'Soja', 9: 'Jachère'})
COL_CHARGES = dict(first_row=3, date=0, lib=1, montant=2,
                   cats={4: 'Assurances', 5: 'Taxes / AFR', 6: 'Impôts', 7: 'Centre comptable', 8: 'Divers frais généraux',
                         9: 'MSA', 10: 'Téléphone / internet', 11: 'Fermages / baux'})

# --- catalogue : produits de la base (lus le 07/12/2026) + nouveaux de 25/26
PROD = {k: tuple(v) for k, v in json.load(open(chemin('sources/2526/produits_base.json'))).items()}
NEWP = {'Colza RGT Kocazz': ('Semences', 'dose'), 'Colza Crossfit': ('Semences', 'dose'), 'Huile Kalea': ('Adjuvants', 'l'),
        'Bifast': ('Adjuvants', 'l'), 'Ankora': ('Désherbants', 'l'), 'Laidir': ('Insecticides', 'l'),
        'Propyzflo 400 SC': ('Désherbants', 'l'), 'Takoba': ('Désherbants', 'l'), 'Zwinny': ('Désherbants', 'l'),
        'Blé Karoque': ('Semences', 'kg'), 'Blé Thermidor': ('Semences', 'kg'), 'Sluxx HP': ('Antilimaces', 'kg'),
        'Minecto Gold': ('Insecticides', 'kg'), 'Adengo Xtra': ('Désherbants', 'l'), 'Metcoaxess': ('Fongicides', 'l'),
        'Fixa Mn': ('Oligos', 'l'), 'Prowl 400 SC': ('Désherbants', 'l'), 'Corum': ('Désherbants', 'l'),
        'Valea Max': ('Oligos', 'l'), 'Adiakar': ('Désherbants', 'u'), 'Maïs P88717': ('Semences', 'dose'),
        'Soja Sphinxa': ('Semences', 'dose'), 'Pack Alliance': ('Désherbants', 'u')}
CATALOGUE = {**PROD, **NEWP}

# --- admin : champs et assolement 2026 déjà en base (créés le 02/12/2026, Surfaces 2026)
CHAMPS_EXISTANTS = True
CHAMPS_NOTE = ''
_C = {'Village': ('rec3RtjfIkJ8jbUI9', 1.33), 'Cerisier': ('rec4dHJqcDxRGFAeL', 7.40), 'Faulot': ('rec7V8pg9rBcZgiPm', 4.36),
      'Pommier': ('recGSzHh6fNvRxo8d', 6.58), 'Courrières 2,09': ('recI5TLCIImS9IbGw', 2.09),
      'Courrières 5,74': ('recNjpDL1tGlItgP4', 5.74), 'Montant': ('recQvUolNaxOIgfqb', 3.96),
      'Combe Martin 0,58': ('recRxsJ2vho28iujL', 0.58), 'Puisot': ('recSdRXWQrraXTeeU', 1.09),
      'Verfontaine': ('recTFeqCgUhDb4Wqv', 3.29), 'Combe Martin Guyard': ('recXQkDZKTSaEC7oV', 2.36),
      'Quatre Vingt': ('recZAOjLwiGXi9nRh', 3.64), 'Perrode': ('reccolMPHQGHWYIBt', 0.56),
      'Combe Chaudière': ('recg0isZl4pIKIE1l', 5.77), 'Combe Martin': ('recgXLpdUbM1hWvCt', 21.00),
      'Autre (soja 2026)': ('recgwzxBbL2uHSiIL', 1.00), 'Les Noyeux': ('recwePGClyJzjhO0m', 4.58)}
CHAMPS = {n: (s, [], None) for n, (_, s) in _C.items()}
CHAMPS_UPD = [dict(id=rid, fields={'Clé import': f'{n}-{YEAR}'}) for n, (rid, _) in _C.items()]
ASSOL = {'Blé': ['Cerisier', 'Courrières 2,09', 'Montant', 'Combe Martin Guyard'], "Orge d'hiver": ['Combe Martin'],
         'Colza': ['Faulot', 'Pommier', 'Puisot', 'Quatre Vingt'], 'Maïs': ['Courrières 5,74', 'Combe Martin 0,58'],
         'Soja': ['Combe Chaudière', 'Les Noyeux', 'Autre (soja 2026)'], 'Jachère': ['Village', 'Verfontaine', 'Perrode']}

# --- livraisons (BL 2026 : « lieu/variété » ; maïs : aucun bon ; soja : pas de section)
BL_CULT = {'ORGE H': "Orge d'hiver", 'COLZA': 'Colza', 'BLE': 'Blé', 'MAÏS': 'Maïs'}
BL_ORDER = 'lieu/var'; BL_LIEU_SEUL = set(); BL_SKIP = set()
CHAMP_BL = {("Orge d'hiver", 'Combe Martin'): 'Combe Martin', ('Colza', 'Pommier'): 'Pommier', ('Colza', 'Faulot'): 'Faulot',
            ('Blé', 'Courrières'): 'Courrières 2,09', ('Blé', 'Montant'): 'Montant', ('Blé', 'Cerisiers'): 'Cerisier',
            ('Blé', 'Combe Martin'): 'Combe Martin Guyard'}   # « Quatre Vingt+Puisot » : deux champs, non rattaché
BL_ATTENDU = {"Orge d'hiver": 147752, 'Colza': 57812, 'Blé': 102558}

# --- ventes (Prix Moyens Réalisés récolte 2026, état au 24/11/2026) : contrats seuls, campagne en cours
SANS_AJUSTEMENT = True
CONTRATS = {'Blé': [('2026-05-06', 25, 180), ('2026-09-03', 25, 220)],
            'Colza': [('2026-03-30', 12.5, 494), ('2026-04-01', 12.5, 498), ('2026-04-17', 12.5, 500), ('2026-07-20', 10, 550),
                      ('2026-07-24', 10.312, 558)],
            "Orge d'hiver": [('2026-08-06', 56.433, 160), ('2026-08-06', 17.442, 150), ('2026-09-07', 25, 190),
                             ('2026-09-07', 17.443, 185), ('2026-09-28', 31.434, 185)],
            'Soja': [('2026-09-07', 11.023, 385)]}
FARM_GRAIN = {'Blé': 9890.11, "Orge d'hiver": 25116.14, 'Colza': 29678.63, 'Soja': 4200.87}   # encaissé au FARM du 12/11/2026 (pour mémoire)
VENTES_GRAIN_EXTRA = [dict(key='FARM', c='Maïs', montant=5352.00, q=35.68, date=None,
                           note='Vente reprise du FARM 25-26 (« MAÏS ENS. » : 35,68 t × 150 €/t) : ni contrat dans Prix Moyens Réalisés, '
                                'ni bon dans BL 2026. Date inconnue.')]
VENTES_EXTRA = []
PAILLE = {'Blé': 288.41, "Orge d'hiver": 388.69, 'Jachère': 120.75}
DPB = {'Blé': 3601.96, "Orge d'hiver": 4799.57, 'Colza': 3581.39, 'Maïs': 1444.44, 'Jachère': 1183.90}

# --- achats : n° de ligne (lecture du fichier) -> (produit, qté, qté en stock au 30/06/26)
M = {2: ('Florasustar', .2, .08), 4: ('Neutral Optima', .55, 0), 5: ('Boravi WG', 24.6, 9.6), 6: ('Minarix', 13, 13),
     7: ('Mavrick Smart', 1.6, 1.6), 8: ('Slider', 9, 0), 9: ('Gondor', 1, 0), 10: ('Tablo 700', 4, 4), 11: ('Abak', 1.4, 1.4),
     12: ('Select', 1.6, 0), 13: ('Darby (2-4D)', 5, 0), 14: ('Pack Kardix + Quibilium', 1.4, 1.4), 15: ('Pixxaro EC', 2.2, 0),
     16: ('Avadex 480', 7, 0), 17: ('Techno Intens', 25, 0), 18: ('Lambdastar', 2.35, 0), 19: ('U 600 Pro', 10, 0),
     20: ('Agave', 17, 0), 21: ('Quick 5 %', 5, 5), 22: ('Huile Mix-In', 5.5, 0), 23: ('Urée 46', 3000, 0),
     24: ('Voltage SC', .3, 0), 25: ('Ironmax Pro', 120, 0), 26: ('Propyzaflash', 4, 0), 27: ('Izard', 3.5, 0),
     28: ('Metko Gold 90', 3.2, 0), 29: ('Sticman', 1, 0), 30: ('Stockholm', 13, 13), 32: ('Fixa Cuivre', 30, 0),
     33: ('Pack Tréso + Pecari', 2.6, 0), 34: ('C5 Flex', 10, 10), 35: ('Axial Pratic', 1.1, 0), 36: ('Chardex', 2, 2),
     37: ('Agave', 20, 0),
     40: ('Fientes de poules', 30.2, 0), 41: ('Fientes de poules', 31.6, 0), 42: ('Compost', 235.94, 0), 44: ('TSP', 4.8, 0),
     45: ('Colza RGT Kocazz', 2, 0), 46: ('Colza Crossfit', 2, 0), 47: ('Mozzar', 4, .1), 48: ('Select', 10, 3.8),
     49: ('Huile Kalea', 20, 0), 50: ('Bifast', 20, 12.35), 51: ('U 600 Pro', 30, 10), 52: ('Ankora', 20, 7.7),
     53: ('Laidir', 5, 3.85), 55: ('Proclus', 55, 29), 56: ('Propyzflo 400 SC', 30, 5), 57: ('Rapsan TDI', 30, 2),
     58: ('Takoba', 60, 0), 59: ('Zwinny', 10, 2.2), 60: ('Huile Kalea', 40, 8.7), 61: ('Techno Intens', 300, 0),
     62: ('Agave', 100, 42), 63: ('Blé Karoque', 1200, 0), 64: ('Orge KWS Faro', 3000, 0), 65: ('Blé Thermidor', 1200, 0),
     66: ('Techno Intens', 300, 0), 67: ('Urée 46', 14000, 1810), 68: ('Ammonitrate 33,5', 2500, 1000),
     69: ('Sulfonitrate 26/31', 10000, 1760), 70: ('Orge KWS Faro', 235, 0), 71: ('TSP', -.235, 0), 72: ('Sluxx HP', 40, 0),
     73: ('Gondor', 5, 0), 74: ('Blé LG Astérion', 200, 0), 75: ('Minecto Gold', 1.6, .05), 76: ('NP 14.36.0 + 5 MgO', 600, 0),
     77: ('Adengo Xtra', 3, 1.3), 78: ('C5 Flex', 20, 20), 79: ('Ercole', 80, 0), 80: ('Izard', 10, 7.8), 81: ('Kojami', 20, 0),
     82: ('Metcoaxess', 10, 4), 83: ('Orfèvre', 20, 0), 84: ('Sesto', 20, 0), 85: ('Sticman', 6, 4.5), 86: ('Voliam', 1, 1),
     87: ('Fixa Mn', 70, 0), 88: ('Pack Paveq + Turret', 2, .46), 90: ('Pack Tréso + Pecari', 3, 1), 91: ('Inigo', 10, 0),
     92: ('Prowl 400 SC', 15, 0), 93: ('Corum', 15, 1.7), 94: ('Huile Kalea', 20, 20), 95: ('Valea Max', 20, 20),
     96: ('Aurios', .1, 0), 99: ('Oleopro MBO', 40, 0), 101: ('Maïs P88717', 11, 0), 102: ('Soja Sphinxa', 2, 0),
     103: ('Soja Sphinxa', 6, 0), 104: ('Axial Pratic', 10, 0), 105: ('Pixxaro EC', 2, 0), 106: ('Adiakar', 2, 2),
     107: ('Maïs P88717', 1, 0), 108: ('Pack Alliance', 1, 0), 109: ('Techno Intens', 45, 0), 112: ('Niantic', 1.1, 0)}
FAMX = {43: 'Composts / fientes', 97: 'Hors culture', 98: 'Hors culture', 100: 'Divers à répartir', 110: 'Divers à répartir',
        111: 'Divers à répartir', 113: 'Assurance grêle', 114: 'Divers à répartir', 115: 'Divers', 116: 'Divers', 117: 'Divers'}
SKIP_LINES = set()
_HC = 'Colonne HC du fichier : hors culture, exclu du résultat comme le FARM.'
NOTES = {14: 'Pack : quantité = Kardix (l), comme 24/25.', 30: 'Libellé « 7 l » ; 13 l retenus comme le stock du fichier et le report 24/25.',
         33: 'Pack : quantité = Tréso (kg), comme 24/25.', 42: 'Compost de Miate : 235,940 t.',
         43: 'Épandage de fientes (prestation) : composts / fientes comme le FARM.',
         53: 'Laidir : insecticide comme le FARM 25-26.', 82: 'Metcoaxess (metconazole) : fongicide (note du fichier « Fongi OH ») ; le FARM 25-26 le range en insecticides.',
         56: 'Propyzflo 400 SC (propyzamide) : désherbant colza.', 69: 'Note du fichier « 26/0/0/31 » : Sulfonitrate 26/31.',
         70: 'Orge KWS Faro achetée à un voisin (235 kg).', 71: 'TSP revendu à un voisin (235 kg) : avoir.',
         76: '« NP 14.36.0 » rattaché au produit NP 14.36.0 + 5 MgO (comme 24/25).',
         88: 'Pack Paveq 7,5 + Turret 5 l, 2 unités ; stock « 3,4 l + 2,3 l = 23 % » = 0,46 unité.',
         90: 'Pack Tréso 3 kg + Pecari 3 l ; quantité = Tréso (kg) ; stock « 1 + 1 = 33 % » = 1 kg.',
         95: 'Biostimulant (algues) : rangé en oligos ; tout en stock au 30/06/26.',
         97: _HC, 98: _HC, 100: 'Sacs EVPP : sans produit au catalogue (comme 24/25) ; tout en stock au 30/06/26 (3 sacs).',
         102: 'Soja Sphinxa 3 MMG, big bag (600 000 pieds/ha).', 103: 'Soja Sphinxa 125 K : « 6 + 5 − 5 = 6 doses ».',
         106: 'Adiakar 100 g : famille à vérifier ; tout en stock au 30/06/26.',
         108: 'Pack Alliance (Elumis + Peak), désherbant maïs.', 112: 'Niantic acheté à un voisin (1,1 l).',
         114: 'Wanaka : à répartir comme le fichier.', 115: 'Wanaka (conseil / modulation) : divers comme le FARM.',
         116: 'Wanaka (conseil / modulation) : divers comme le FARM.', 117: 'Wanaka (conseil / modulation) : divers comme le FARM.'}
# Factures 25-26 : 4 achats datés du 30/11/2026, entre des lignes d'octobre et de janvier, après la fin de la campagne -> 30/11/2025
BAD_DATES = {'2026-11-30': '2025-11-30'}
DATES_A_VERIFIER = set()
TFAM = [('Décompactage', 'Travail du sol'), ("Travaux d'Automne", 'Travail du sol'), ('Quad Antilimaces', 'Autres travaux'),
        ('Travaux de Printemps', 'Travail du sol'), ('Semis de Maïs', 'Autres travaux'), ('Binage', 'Travail du sol'),
        ('Entretien Bordures', 'Travaux divers à répartir'), ('Broyage Jachères', 'Autres travaux'), ('Travaux Soja', 'Travail du sol'),
        ('Yves RENAUD', 'Récolte')]
ACHATS_EXTRA = [dict(lib='Bonus TSA', typ='Travaux', fam='Bonus TSA', montant=-242.65, date=None,
                     note='Repris du FARM 25-26 du 12/11/2026 (provision, montant négatif ; absent du fichier Factures). '
                          'Hors culture, colonne Total (décision 04/12/2026). Campagne en cours : à revoir avec la facture TSA.')]

def check_lines(L):
    assert L[86 - 1]['libelle'].startswith('VOLIAM') and L[89 - 1]['libelle'].startswith('PACK 5 L Turret')

# --- contrôles (FARM 25-26 du 12/11/2026 ; surfaces du FARM : blé 15,76, soja 10,60 ;
#     le FARM ajoute au soja une part des « à répartir » calculée sur 58,75 ha sans la retirer des autres cultures)
FARM = {'Intrants': {'Blé': 12815.10, "Orge d'hiver": 16399.21, 'Colza': 17622.78, 'Maïs': 4480.74, 'Soja': 4955.58, 'Jachère': 80.24},
        'Travaux agricoles': {'Blé': 5456.33, "Orge d'hiver": 7222.17, 'Colza': 7063.98, 'Maïs': 1676.01, 'Soja': 1060.00, 'Jachère': 137.50},
        'Frais généraux': {'Blé': 4170.28, "Orge d'hiver": 5556.85, 'Colza': 4146.47, 'Maïs': 1672.35, 'Soja': 2804.89, 'Jachère': 1370.69}}
CONTROLES_AUTRES = []
