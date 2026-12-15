# Version 15/12/2026
"""Config campagne 2026/2027 (récolte 2027) pour prep_commun.py — CAMPAGNE EN COURS, LOT PARTIEL DE TEST.

État des sources au 15/12/2026 (Factures 26-27 modifié le 14/12) :
- Intrants : report 25/26 (39 lignes) + achats juillet → novembre 2026 ; lignes de l'an dernier recopiées sans montant = ignorées ;
- Travaux : décompactage seul ; Charges diverses : Groupama seul ;
- pas de BL (récolte 2027), pas de ventes, pas de FARM 26-27 définitif -> aucune livraison, aucune vente, contrôles = totaux du lot ;
- champs et assolement 2027 déjà en base (Clé « Champ-2027-Culture ») : l'assolement reçoit seulement son lien Synthèse ;
- stock des achats = colonne « Stock 31/12/2026 » du fichier (provisoire), écrit dans « Stock au 30/06 » ; reports : stock fin inconnu (0).
"""
import json
from prep_commun import chemin

LOT = '2627'
DESCRIPTION = ('Import PARTIEL campagne 2026/2027 EN COURS, pour test (Factures 26-27 du 14/12/2026). '
               'Pas de BL ni de ventes ; stock = colonne « Stock 31/12/2026 » du fichier (provisoire) ; champs et assolement déjà en base.')
OUT = 'lots/lot_2627.json'
FACTURES = 'sources/2627/factures_2627.ods'
BL_CSV = None
FARM_NOM = '26-27'
YEAR = 2027; CAMP = '2026 / 2027'
# surfaces = assolement 2027 en base (Cerisier 7,40 en maïs ; l'en-tête du fichier Factures met 7,40 en soja et blé 31,76)
SURF = {'Blé': 31.75, "Orge d'hiver": 6.05, 'Colza': 23.36, 'Maïs': 7.40, 'Jachère': 5.76}
SURF_TOTAL = 74.32

COL_INTRANTS = dict(first_row=7, date=2, lib=3, montant=4,
                    cultures={6: 'Blé', 7: "Orge d'hiver", 8: 'Colza', 9: 'Maïs', 10: 'Jachère', 11: 'Soja'},
                    a_rep=12, hc=14, stock=17, stock_txt=18, ouv=15, notes=[19, 20, 21], report_total_min=5000, grand_total_min=40000)
COL_TRAVAUX = dict(first_row=5, date=0, lib=1, montant=2, a_rep=11,
                   cultures={4: 'Blé', 5: "Orge d'hiver", 6: 'Colza', 7: 'Maïs', 8: 'Soja', 9: 'Jachère'})
COL_CHARGES = dict(first_row=3, date=0, lib=1, montant=2,
                   cats={4: 'Assurances', 5: 'Taxes / AFR', 6: 'Impôts', 7: 'Centre comptable', 8: 'Divers frais généraux',
                         9: 'MSA', 10: 'Téléphone / internet', 11: 'Hors culture'})

def check_lines(L):
    for l in L:   # pas de soja en 26/27 (assolement en base)
        assert not l['parts'].get('Soja'), l['libelle']
    assert L[39 - 1]['libelle'].startswith('Adiakar') and L[73 - 1]['libelle'].startswith('NP 11')

# --- catalogue
PROD = {k: tuple(v) for k, v in json.load(open(chemin('sources/2526/produits_base.json'))).items()}
NEWP = {'Prosol Crucitech': ('Semences', 'kg'), 'Colza Crusador': ('Semences', 'dose'), 'Bandoneon': ('Désherbants', 'l'),
        'Cantor': ('Désherbants', 'l'), 'Cofeno': ('Désherbants', 'l'), 'Pack Gofor + Pearl Expert': ('Désherbants', 'u'),
        'Pearl Expert EC 100': ('Désherbants', 'l'), 'Pentium Flo': ('Désherbants', 'l'),
        'Blé Conquistador': ('Semences', 'kg'), 'Blé Intensity': ('Semences', 'kg'), 'Orge Zorica': ('Semences', 'kg')}
CATALOGUE = {**PROD, **NEWP}

# --- admin : champs et assolement 2027 déjà en base
CHAMPS_EXISTANTS = True
CHAMPS_NOTE = ''
ASSOL = {'Blé': ['Les Noyeux', 'Courrières 5,74', 'Quatre Vingt', 'Combe Chaudière', 'Pommier', 'Puisot', 'Faulot'],
         "Orge d'hiver": ['Montant', 'Courrières 2,09'], 'Colza': ['Combe Martin', 'Combe Martin Guyard'], 'Maïs': ['Cerisier'],
         'Jachère': ['Village', 'Verfontaine', 'Perrode', 'Combe Martin 0,58']}
_S = {'Les Noyeux': 4.57, 'Courrières 5,74': 5.74, 'Quatre Vingt': 3.64, 'Combe Chaudière': 5.77, 'Pommier': 6.58, 'Puisot': 1.09,
      'Faulot': 4.36, 'Montant': 3.96, 'Courrières 2,09': 2.09, 'Combe Martin': 21.00, 'Combe Martin Guyard': 2.36, 'Cerisier': 7.40,
      'Village': 1.33, 'Verfontaine': 3.29, 'Perrode': 0.56, 'Combe Martin 0,58': 0.58}
CHAMPS = {n: (s, [], None) for n, s in _S.items()}

# --- livraisons / ventes : rien pour l'instant
NO_BL = True
BL_CULT = {}; BL_ORDER = 'lieu/var'; BL_LIEU_SEUL = set(); BL_SKIP = set(); CHAMP_BL = {}; BL_ATTENDU = {}
SANS_AJUSTEMENT = True
CONTRATS = {}; FARM_GRAIN = {}; VENTES_GRAIN_EXTRA = []; VENTES_EXTRA = []; PAILLE = {}; DPB = {}

# --- achats : n° de ligne -> (produit, qté, qté en stock (report : inconnue ; achat : colonne Stock 31/12/2026))
M = {1: ('Florasustar', .08, 0), 2: ('Boravi WG', 9.6, 0), 3: ('Minarix', 13, 0), 4: ('Mavrick Smart', 1.6, 0), 5: ('Tablo 700', 4, 0),
     6: ('Abak', 1.4, 0), 7: ('Pack Kardix + Quibilium', 1.4, 0), 8: ('Quick 5 %', 5, 0), 9: ('Stockholm', 13, 0), 10: ('C5 Flex', 10, 0),
     11: ('Chardex', 2, 0), 12: ('Mozzar', .1, 0), 13: ('Select', 3.8, 0), 14: ('Bifast', 12.35, 0), 15: ('U 600 Pro', 10, 0),
     16: ('Ankora', 7.7, 0), 17: ('Laidir', 3.85, 0), 18: ('Proclus', 29, 0), 19: ('Propyzflo 400 SC', 5, 0), 20: ('Rapsan TDI', 2, 0),
     21: ('Zwinny', 2.2, 0), 22: ('Huile Kalea', 28.7, 0), 23: ('Agave', 42, 0), 24: ('Urée 46', 1740, 0), 25: ('Ammonitrate 33,5', 1000, 0),
     26: ('Sulfonitrate 26/31', 1760, 0), 27: ('Minecto Gold', .05, 0), 28: ('Adengo Xtra', 1.3, 0), 29: ('C5 Flex', 20, 0),
     30: ('Izard', 7.8, 0), 31: ('Metcoaxess', 4, 0), 32: ('Sticman', 4.5, 0), 33: ('Voliam', 1, 0), 34: ('Pack Paveq + Turret', .46, 0),
     35: ('Pack Tréso + Pecari', 1, 0), 36: ('Corum', 1.7, 0), 37: ('Valea Max', 20, 0), 39: ('Adiakar', 2, 0),
     40: ('Fientes de poules', 27.9, 0), 41: ('Fientes de poules', 27.9, 0), 42: ('Compost', 110.06, 0), 43: ('TSP', 4.8, 4.8),
     44: ('Prosol Crucitech', 75, 0), 47: ('Urée 46', 17000, 8500), 48: ('Sulfonitrate 26/31', 10500, 5250),
     49: ('Ammonitrate 33,5', 3800, 1900), 50: ('Colza Crusador', 3, 0), 51: ('Colza Crossfit', 3, 0), 52: ('Bandoneon', 25, 25),
     53: ('Cantor', 5, 5), 54: ('Cofeno', 80, 80), 55: ('Pack Gofor + Pearl Expert', 3, 3), 56: ('Huile Kalea', 20, 20),
     57: ('Pearl Expert EC 100', 2, 2), 58: ('Pentium Flo', 80, 80), 59: ('Propyzflo 400 SC', 30, 30), 60: ('Varia', 20, 20),
     61: ('Zwinny', 20, 25), 62: ('Techno Intens', 405, 405), 64: ('Pearl Expert EC 100', 2, 2), 65: ('Blé Conquistador', 600, 0),
     66: ('Blé Intensity', 1200, 0), 67: ('Blé Karoque', 2225, 0), 68: ('Orge Zorica', 750, 0), 69: ('U 600 Pro', 25, 0),
     70: ('Oleopro MBO', 30, 0), 71: ('Pearl Expert EC 100', 2, 0), 72: ('Propyzflo 400 SC', 10, 0)}
FAMX = {38: 'Divers à répartir', 45: 'CaO-MgO / analyse terre', 46: 'CaO-MgO / analyse terre', 63: 'Composts / fientes', 73: 'Engrais'}
SKIP_LINES = set()
_V = 'Campagne en cours : à vérifier dans le fichier.'
NOTES = {9: 'Libellé « 7 l » ; 13 l retenus comme le stock du fichier.', 7: 'Pack : quantité = Kardix (l).',
         34: 'Pack Paveq + Turret : « 3,4 l + 2,3 l » = 0,46 unité (comme 25/26).', 35: 'Pack Tréso + Pecari : quantité = Tréso (kg), « 1 k + 1 l ».',
         38: 'Sacs EVPP : sans produit au catalogue.', 31: '« Metcoaccess » = Metcoaxess.',
         42: 'Compost de Miate 110,060 t. Date illisible dans le fichier (« 3006 »).',
         44: 'Prosol Crucitech : semences d’interculture (75 kg), portées sur le maïs par le fichier.',
         45: 'Analyses de reliquats azotés (3 u).', 46: 'Analyses de reliquats azotés (9 u).',
         47: 'Stock = colonne « Stock 31/12/2026 » (8,5 t), provisoire.', 48: '« SulfoN 26/37 SO3 » rattaché à Sulfonitrate 26/31. Stock au 31/12/2026 (5,25 t), provisoire.',
         49: 'Stock au 31/12/2026 (1,9 t), provisoire.', 53: 'Cantor : famille à vérifier.', 55: 'Pack Gofor 5 l + Pearl Expert 1 l, 3 unités.',
         57: 'Pearl Expert EC 100 : famille à vérifier (note du fichier « désherbant »).',
         60: 'Varia : produit déjà au catalogue (désherbant).',
         61: '« 25 − 5 = 20 l » ; stock du fichier 25 l / 537,65 € (supérieur au montant) : ' + _V,
         63: 'Épandage de fientes (prestation) : composts / fientes.',
         64: 'Stock du fichier 128,75 € pour 129,79 € : ' + _V,
         65: 'Montant 297,30 € mais 296,40 € portés sur le blé : ' + _V,
         67: 'Montant 1 102,49 € mais 1 136,20 € portés sur le blé (usage > achat) : ' + _V,
         73: 'Avoir NP 11-27-2,7-26 (1 200 kg), −6 € : sans produit.'}
BAD_DATES = {}
DATES_A_VERIFIER = {'2026-01-30', '2026-05-30', '2026-06-30'}   # avant le 01/07/2026 : à vérifier
TFAM = [('Décompactage', 'Travail du sol')]
ACHATS_EXTRA = []

FARM = {}
CONTROLES_AUTRES = []
