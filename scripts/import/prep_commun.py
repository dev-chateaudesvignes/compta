# Version 07/12/2026 18h — options stock_txt_clean, skip_rows, BAD_DATES dict, FAMX_FG, CONTROLES_FIX, colonne N.D., BL_BAD_DATES, TFAM_LINES, report_end_lib, stop_lib ; 07/12/2026 : DATES_HORS_CAMPAGNE, CHAMPS_EXISTANTS, CHAMPS_UPD, SANS_AJUSTEMENT, VENTES_GRAIN_EXTRA (rétrocompatibles) ; chemins relatifs à IMPORT_DIR
"""Préparation d'un lot d'import (une campagne) : logique commune à toutes les campagnes.

Usage (depuis la racine du repo) : python3 scripts/import/prep_commun.py config_2223      (module de config, sans .py)
Chemins des configs (FACTURES, BL_CSV, OUT…) relatifs à IMPORT_DIR (variable d’environnement, défaut data/import) :
sources/AANN/ (fichiers), sources/AANN/csv/ (conversions), lots/ (lots produits). Un chemin absolu reste accepté.
Une config de campagne (config_AANN.py) ne contient que ce qui change d'une année à l'autre :
fichiers, positions de colonnes, champs / assolement, contrats de vente, chiffres du FARM,
correspondance lignes de facture -> produits, notes, dates corrigées, corrections d'autres campagnes.
Règles métier communes (décisions dans decisions.md) :
- usages : colonnes cultures = Saisi ; « à répartir » = prorata hors jachère ; frais généraux = prorata toutes cultures ;
  arrondi au centime, reste sur la dernière culture ;
- familles « Hors culture » et « Bonus TSA » : jamais réparties (hors résultat / colonne Total) ;
- report de stock : date = 1er juillet, date du fichier en note ;
- ventes : contrats + une ligne « AJUSTEMENT IMPORT » par culture = encaissé FARM − contrats ;
  paille / aides sans date -> date de clôture (30/06) ;
- dates fausses d'un an (liste BAD_DATES de la config) -> corrigées, date du fichier en note.
"""
import json, csv, sys, os, datetime, importlib
from collections import defaultdict

IMPORT_DIR = os.environ.get('IMPORT_DIR', 'data/import')
def chemin(p): return os.path.join(IMPORT_DIR, p)


def r2(x): return round(x + 0, 2)
def ref(table, key): return {'$ref': table, 'key': key}


# ------------------------------------------------------------------ lecture du fichier Factures (.ods)
def parse_factures(cfg):
    import pandas as pd
    x = pd.read_excel(chemin(cfg.FACTURES), sheet_name=None, header=None, engine='odf')

    def num(v):
        if v is None or (isinstance(v, float) and pd.isna(v)): return 0.0
        if isinstance(v, (int, float)): return float(v)
        s = str(v).strip().replace(' ', '').replace(' ', '').replace(',', '.')
        try: return float(s)
        except ValueError: return 0.0

    def txt(v):
        if v is None or (isinstance(v, float) and pd.isna(v)): return ''
        if v is pd.NaT: return 'NaT'
        return ' '.join(str(v).split())

    def dt(v):
        if isinstance(v, (datetime.datetime, pd.Timestamp)) and not pd.isna(v) and v.year >= 2000:
            return v.date().isoformat()
        return None

    lines = []
    I = cfg.COL_INTRANTS
    section = 'Report stock'
    for i, r in x['Intrants'].iterrows():
        if i < I['first_row']: continue
        lib = txt(r[I['lib']])
        if lib == '' and dt(r[I['date']]) is None and txt(r[I['date']]) not in ('', 'NaT') and num(r[I['montant']]):
            lib = txt(r[I['date']])                                   # libellé écrit dans la colonne date
        if I.get('stop_lib') and lib == I['stop_lib']: break                       # ligne de total général nommée
        if I.get('report_end_lib') and section == 'Report stock' and lib == I['report_end_lib']:
            section = 'Intrants'; continue                                         # fin des reports marquée par un libellé
        if lib == '':
            if section == 'Report stock' and num(r[I['montant']]) > I['report_total_min']: section = 'Intrants'
            if num(r[I['montant']]) > I['grand_total_min']: break
            continue
        parts = {c: num(r[k]) for k, c in I['cultures'].items()}
        nd = num(r[I['nd']]) if 'nd' in I else 0          # colonne « N.D. » (non déterminé) : traitée comme « à répartir »
        lines.append(dict(onglet='Intrants', section=section, date=dt(r[I['date']]), date_txt=txt(r[I['date']]), libelle=lib, nd=nd,
                          montant=num(r[I['montant']]), parts=parts, a_repartir=num(r[I['a_rep']]) + nd, hc=num(r[I['hc']]),
                          stock_eur=num(r[I['stock']]), stock_txt=I.get('stock_txt_clean', lambda t: t)(txt(r[I['stock_txt']])), ouv_eur=num(r[I['ouv']]),
                          note=' '.join(t for t in [txt(r[k]) for k in I['notes']] if t)))
    T = cfg.COL_TRAVAUX
    for i, r in x['Travaux Agricoles'].iterrows():
        lib = txt(r[T['lib']])
        if i < T['first_row'] or lib == '' or lib.upper().startswith('TOTAL') or lib.startswith('Intitul'): continue
        m = num(r[T['montant']])
        if m == 0: continue
        parts = defaultdict(float)
        for k, c in T['cultures'].items(): parts[c] += num(r[k])
        lines.append(dict(onglet='Travaux', section='Travaux', date=dt(r[T['date']]), date_txt=txt(r[T['date']]), libelle=lib,
                          montant=m, parts=dict(parts), a_repartir=num(r[T['a_rep']]), hc=0, stock_eur=0, stock_txt='', ouv_eur=0,
                          note=T.get('note', lambda r, num: '')(r, num)))
    F = cfg.COL_CHARGES
    for i, r in x['Charges Diverses'].iterrows():
        lib = txt(r[F['lib']])
        if i < F['first_row'] or lib == '' or lib.startswith('Total') or i in F.get('skip_rows', ()): continue
        m = num(r[F['montant']])
        if m == 0: continue
        cats = [c for k, c in F['cats'].items() if num(r[k]) != 0]
        if len(cats) != 1: raise SystemExit(f'catégorie ? {lib} {cats}')
        lines.append(dict(onglet='Frais généraux', section='Frais généraux', date=dt(r[F['date']]), date_txt=txt(r[F['date']]),
                          libelle=lib, montant=m, famille=cats[0], parts={}, a_repartir=0, hc=0, stock_eur=0, stock_txt='',
                          ouv_eur=0, note=''))
    return lines


# ------------------------------------------------------------------ construction du lot
def build(cfg):
    L = parse_factures(cfg)
    if hasattr(cfg, 'check_lines'): cfg.check_lines(L)
    YEAR, CAMP, SURF = cfg.YEAR, cfg.CAMP, cfg.SURF
    HJ = [c for c in SURF if c != 'Jachère']; TC = list(SURF)
    def syn(c): return f'{c}-{YEAR}'
    def prorata(amount, cultures):
        tot = sum(SURF[c] for c in cultures); out = {}; acc = 0
        for c in cultures[:-1]:
            v = r2(amount * SURF[c] / tot); out[c] = v; acc += v
        out[cultures[-1]] = r2(amount - acc); return out
    CLOT = f'{YEAR}-06-30'
    prev = f'{YEAR - 2002:02d}/{YEAR - 2001:02d}'

    # Admin
    for c, ch in cfg.ASSOL.items():
        assert abs(sum(cfg.CHAMPS[x][0] for x in ch) - SURF[c]) < 0.005, c
    assert abs(sum(SURF.values()) - cfg.SURF_TOTAL) < 0.005
    champs = []
    for n, (s, ps, note) in cfg.CHAMPS.items():
        nt = cfg.CHAMPS_NOTE + (' ' + note if note else '')
        champs.append(dict(key=f'{n}-{YEAR}', fields={'Nom': n, 'Campagne': [ref('Campagnes', CAMP)], 'Surface PAC (ha)': s,
                           'Parcelles': [ref('Parcellaire', p) for p in ps], 'Note': nt}))
    synth = [dict(key=syn(c), fields={'Culture': [ref('Cultures', c)], 'Campagne': [ref('Campagnes', CAMP)]}) for c in TC]
    assol = [dict(key=f'{ch}-{YEAR}-{c}', fields={'Champ': [ref('Champs', f'{ch}-{YEAR}')], 'Campagne': [ref('Campagnes', CAMP)],
                  'Culture': [ref('Cultures', c)], 'Surface (ha)': cfg.CHAMPS[ch][0], 'Synthèse': [ref('Synthèse', syn(c))]})
             for c, chs in cfg.ASSOL.items() for ch in chs]
    if getattr(cfg, 'CHAMPS_EXISTANTS', False):   # champs / assolement déjà en base (sans Clé import) : seulement le lien Synthèse
        champs = []
        for a in assol: a['fields'] = {'Synthèse': a['fields']['Synthèse']}

    # Livraisons
    def f(s):
        s = (s or '').strip()
        try: return float(s) if s else None
        except ValueError: return None
    livs = []; cur = None
    for r in (csv.reader(open(chemin(cfg.BL_CSV))) if cfg.BL_CSV else []):   # BL_CSV = None : pas encore de BL (campagne en cours)
        r = (r + [''] * 16)[:16]
        if r[0].strip() in cfg.BL_CULT: cur = cfg.BL_CULT[r[0].strip()]; continue
        if cur is None or cur in cfg.BL_SKIP or r[0].count('/') != 2 or not r[1].strip(): continue
        m, d, y = r[0].split('/'); date = f'{y}-{m}-{d}'
        bl_note = ''
        if date in getattr(cfg, 'BL_BAD_DATES', {}):      # date de bon fausse (dict date du fichier -> date corrigée)
            bl_note = f' — date corrigée (fichier : {date})'; date = cfg.BL_BAD_DATES[date]
        txt = r[13].strip()
        if '/' in txt:
            a, _, b = txt.partition('/')
            var, lieu = (a, b) if cfg.BL_ORDER == 'var/lieu' else (b, a)
        elif cur in cfg.BL_LIEU_SEUL: var, lieu = '', txt
        else: var, lieu = txt, ''
        fl = {'N° BL': r[1].strip(), 'Synthèse': [ref('Synthèse', syn(cur))], 'Date': date, 'Poids brut (kg)': f(r[3]),
              'Humidité (%)': f(r[4]), 'Poids net (kg)': f(r[8]), 'Observations': txt + bl_note}
        if f(r[5]) is not None: fl['Poids spécifique (kg/hl)'] = f(r[5])
        if f(r[7]) is not None: fl['Impuretés (%)'] = f(r[7])
        if cur in ("Orge d'hiver", 'Orge de printemps'):
            fl.update({'Calibrage (%)': f(r[6]), 'Poids calibré (kg)': f(r[9]), 'Orgettes (kg)': f(r[10])})
        if f(r[11]) is not None: fl['Protéines (%)'] = f(r[11])
        if cur == 'Blé': fl['Variété'] = var.strip()
        ch = cfg.CHAMP_BL.get((cur, lieu.strip()))
        if ch: fl['Assolement'] = [ref('Assolement', f'{ch}-{YEAR}-{cur}')]
        elif cur == 'Colza' and not lieu: fl['Observations'] += ' — variété seule, champ non indiqué sur le bon'
        else: fl['Observations'] += ' — champ non rattaché'
        livs.append(dict(key=fl['N° BL'], fields={k: v for k, v in fl.items() if v is not None}))
    liv_tot = defaultdict(float)
    for l in livs: liv_tot[l['fields']['Synthèse'][0]['key']] += l['fields']['Poids net (kg)']
    assert dict(liv_tot) == {syn(c): v for c, v in cfg.BL_ATTENDU.items()}, dict(liv_tot)

    # Ventes
    ventes = []
    def vente(key, c, typ, brut, date=None, q=None, note=None, pac=None):
        fl = {'Clé import': key, 'Synthèse': [ref('Synthèse', syn(c))], 'Type': typ, 'Montant brut (€)': r2(brut)}
        if date: fl['Date'] = date
        if q is not None: fl['Quantité nette (t)'] = q
        if note: fl['Note'] = note
        if pac: fl['N° aide PAC'] = pac
        ventes.append(dict(key=key, fields=fl))
    for c, cs in cfg.CONTRATS.items():
        for i, (d, q, p, *extra) in enumerate(cs, 1):
            note = f'Prix Moyens Réalisés récolte {YEAR} : {q} t × {p} €/t.' + ('' if d else ' Date absente du fichier.')
            if extra: d0, d = d, extra[0]; note += f' Date corrigée d’un an (fichier : {d0}), décision 04/12/2026.'
            vente(f'V{YEAR}-{c}-{i:02d}', c, 'Vente de grain', q * p, d, q, note)
        if getattr(cfg, 'SANS_AJUSTEMENT', False): continue   # campagne en cours : contrats seuls, pas d'ajustement à l'encaissé
        adj = r2(cfg.FARM_GRAIN[c] - sum(x[1] * x[2] for x in cs))
        vente(f'V{YEAR}-{c}-AJ', c, 'Vente de grain', adj, None, None,
              f'AJUSTEMENT IMPORT : encaissé FARM {cfg.FARM_NOM} ({cfg.FARM_GRAIN[c]:.2f} €) − contrats ({adj:+.2f} €).')
    for x in getattr(cfg, 'VENTES_GRAIN_EXTRA', []):   # vente de grain sans contrat (dict key, c, montant, q, date, note)
        vente(f'V{YEAR}-{x["c"]}-{x["key"]}', x['c'], 'Vente de grain', x['montant'], x.get('date'), x.get('q'), x.get('note'))
    for key, c, v, note in getattr(cfg, 'VENTES_EXTRA', []):
        vente(f'V{YEAR}-{c}-{key}', c, 'Vente de grain', v, CLOT, None, note)
    for c, v in cfg.PAILLE.items():
        vente(f'V{YEAR}-{c}-PAILLE', c, 'Paille / foin', v, CLOT, note=f'FARM {cfg.FARM_NOM} ; date = clôture de la campagne.')
    for c, v in cfg.DPB.items():
        vente(f'V{YEAR}-{c}-DPB', c, 'Aides PAC', v, CLOT, pac=f'PAC-{YEAR}-1',
              note=f'DPB {YEAR - 2001:02d}/{YEAR - 2000:02d}, part de la culture (FARM {cfg.FARM_NOM}) ; date = clôture de la campagne.')

    # Achats / Usages / Stock
    P = cfg.CATALOGUE
    achats, usages, stockp = [], [], {}
    n = [0]
    def add_achat(lib, typ, fam, montant, date, note, parts=None, a_rep=0, stock_eur=0, stock_txt='', prod=None, q=None, sq=None):
        n[0] += 1; key = f'{YEAR - 2001:02d}{YEAR - 2000:02d}-{n[0]:03d}'
        notes = [x for x in [note] if x]
        if typ == 'Report stock':
            notes.append(f'Stock reporté de {prev} (date du fichier : {date or "aucune"}).'); date = f'{YEAR - 1}-07-01'
        elif date in cfg.BAD_DATES:   # set : année − 1 ; dict : date du fichier -> date corrigée
            d2 = cfg.BAD_DATES[date] if isinstance(cfg.BAD_DATES, dict) else f'{int(date[:4]) - 1}{date[4:]}'
            notes.append(f'Date corrigée d’un an (fichier : {date}), décision 04/12/2026.'); date = d2
        elif date in getattr(cfg, 'DATES_HORS_CAMPAGNE', ()):   # date hors campagne sans correction sûre -> sans date
            notes.append(f'Date du fichier ({date}) hors des dates de la campagne : gardé dans la campagne, sans date (décision 07/12/2026).'); date = None
        elif date in getattr(cfg, 'DATES_A_VERIFIER', ()):
            notes.append(f'Date du fichier ({date}) hors des dates de la campagne : à vérifier.')
        fl = {'Libellé': lib, 'Clé facture': key, 'Campagne': [ref('Campagnes', CAMP)], 'Type': typ, 'Famille': fam,
              'Montant produit (€)': r2(montant), 'Total facture (€)': r2(montant)}
        if date: fl['Date'] = date
        if typ in ('Intrants', 'Report stock') and fam != 'Hors culture':
            fl['Destination'] = 'Mis en stock' if (stock_eur or typ == 'Report stock') else 'Usage immédiat'
        if stock_eur: fl['Stock au 30/06 (€)'] = r2(stock_eur)
        if stock_txt: fl['Stock au 30/06 (texte)'] = stock_txt
        if prod:
            sk = f'{prod}-{YEAR}'; stockp[sk] = prod
            fl['Stock produit'] = [ref('Stock produit', sk)]
            if q is not None: fl['Quantité'] = q
            fl['Stock au 30/06 (qté)'] = sq or 0
        if notes: fl['Note'] = ' '.join(notes)
        achats.append(dict(key=key, fields=fl))
        sorte = {'Intrants': 'Intrants', 'Report stock': 'Intrants', 'Travaux': 'Travaux agricoles', 'Frais généraux': 'Frais généraux'}[typ]
        if fam in ('Hors culture', 'Bonus TSA'): return key
        us = defaultdict(lambda: [0.0, 'Saisi'])
        for c, v in (parts or {}).items():
            if r2(v): us[c][0] += v
        if a_rep:
            for c, v in prorata(a_rep, HJ).items(): us[c][0] += v; us[c][1] = 'Prorata surfaces'
        if typ == 'Frais généraux':
            for c, v in prorata(montant, TC).items(): us[c][0] += v; us[c][1] = 'Prorata surfaces'
        for c, (v, mode) in us.items():
            usages.append(dict(key=f'{key}-{c}', fields={'Clé import': f'{key}-{c}', 'Achat': [ref('Achats', key)],
                          'Synthèse': [ref('Synthèse', syn(c))], 'Sorte': sorte, 'Famille': fam, 'Montant (€)': r2(v), 'Mode': mode}))
        return key

    for i, l in enumerate(L, 1):
        lib = l['libelle']
        if lib == 'NaT' or i in getattr(cfg, 'SKIP_LINES', ()) or (l['montant'] == 0 and l['stock_eur'] == 0 and l['ouv_eur'] == 0): continue
        if l['onglet'] == 'Intrants':
            typ = 'Report stock' if l['section'] == 'Report stock' else 'Intrants'
            prod, q, sq = cfg.M.get(i, (None, None, None))
            fam = P[prod][0] if prod else cfg.FAMX[i]
            montant = l['montant']
            if l['hc'] and abs(l['hc'] - montant) > 0.005:          # part hors culture d'une ligne répartie : ligne séparée
                montant = r2(montant - l['hc'])
            ndn = cfg.COL_INTRANTS.get('nd_note', '') if l.get('nd') else ''
            add_achat(lib, typ, fam, montant, l['date'], ' '.join(x for x in [cfg.NOTES.get(i), ndn, l['note']] if x),
                      parts=l['parts'], a_rep=l['a_repartir'], stock_eur=l['stock_eur'], stock_txt=l['stock_txt'], prod=prod, q=q, sq=sq)
            if montant != l['montant']:
                add_achat(f'{lib} (part hors culture)', typ, 'Hors culture', l['hc'], l['date'],
                          'Part de la ligne en colonne HC du fichier : hors culture, exclue du résultat comme le FARM.')
        elif l['onglet'] == 'Travaux':
            fam = getattr(cfg, 'TFAM_LINES', {}).get(i) or next(fm for p, fm in cfg.TFAM if lib.startswith(p))   # TFAM_LINES : par n° de ligne
            add_achat(lib, 'Travaux', fam, l['montant'], l['date'], ' '.join(x for x in [l['note'], cfg.NOTES.get(i)] if x) or None,
                      parts=l['parts'], a_rep=l['a_repartir'])
        else:
            note = cfg.NOTES.get(i)
            fam = getattr(cfg, 'FAMX_FG', {}).get(i, l['famille'])   # famille forcée (sinon colonne du fichier)
            if fam == 'Hors culture' and i not in getattr(cfg, 'FAMX_FG', {}):
                note = 'Colonne « Invests » / HC du fichier : investissement, exclu des frais généraux comme le FARM.'
            if l['date'] is None and l['date_txt']:
                note = ' '.join(x for x in [note, f'Date illisible dans le fichier (« {l["date_txt"]} »).'] if x)
            add_achat(lib, 'Frais généraux', fam, l['montant'], l['date'], note)
    for args in getattr(cfg, 'ACHATS_EXTRA', []):
        add_achat(**args)
    unused = [i for i in cfg.M if L[i - 1]['onglet'] != 'Intrants']; assert not unused, unused

    produits = [dict(key=p, fields={'Nom': p, 'Famille': fam, 'Unité': u, 'Note': f'Créé à l’import {YEAR - 2001:02d}/{YEAR - 2000:02d}.'})
                for p, (fam, u) in cfg.NEWP.items()]
    stock = [dict(key=k, fields={'Clé': k, 'Produit': [ref('Produits', p)], 'Campagne': [ref('Campagnes', CAMP)]})
             for k, p in sorted(stockp.items())]
    missing = [p for p in stockp.values() if p not in P]; assert not missing, missing

    # Contrôles
    tot = defaultdict(float)
    for u in usages: tot[(u['fields']['Sorte'], u['fields']['Synthèse'][0]['key'].rsplit('-', 1)[0])] += u['fields']['Montant (€)']
    print(f"{'':20s}" + ''.join(f'{c[:10]:>12s}' for c in TC) + f"{'Total':>12s}")
    for s, farm in cfg.FARM.items():
        row = [r2(tot[(s, c)]) for c in TC]
        print(f'{s:20s}' + ''.join(f'{v:12.2f}' for v in row) + f'{sum(row):12.2f}')
        print(f"{'  FARM':20s}" + ''.join(f'{farm.get(c, 0):12.2f}' for c in TC) + f'{sum(farm.values()):12.2f}')
    rest = [(a['key'], a['fields']['Libellé'], a['fields']['Famille']) for a in achats
            if abs(a['fields']['Montant produit (€)'] - a['fields'].get('Stock au 30/06 (€)', 0)
                   - sum(u['fields']['Montant (€)'] for u in usages if u['fields']['Achat'][0]['key'] == a['key'])) > 0.005]
    print('Reste à répartir ≠ 0 :', rest)
    ca = {c: r2(sum(v['fields']['Montant brut (€)'] for v in ventes if v['fields']['Synthèse'][0]['key'] == syn(c))) for c in TC}
    print('CA', ca, r2(sum(ca.values())))
    # Campagnes.Stock d'ouverture / Stock au 30/06 = rollups de Stock produit : seules les lignes rattachées à un produit comptent
    stock_fin = r2(sum(a['fields'].get('Stock au 30/06 (€)', 0) for a in achats if 'Stock produit' in a['fields']))
    ouv = r2(sum(a['fields']['Montant produit (€)'] for a in achats if a['fields']['Type'] == 'Report stock' and 'Stock produit' in a['fields']))
    sans = [(a['key'], a['fields']['Libellé'], a['fields']['Type'], a['fields'].get('Stock au 30/06 (€)', 0)) for a in achats
            if 'Stock produit' not in a['fields'] and (a['fields']['Type'] == 'Report stock' or a['fields'].get('Stock au 30/06 (€)'))]
    print('Stock 30/06 € (produits)', stock_fin, '| Ouverture € (produits)', ouv, '| report / stock sans produit :', sans)
    bonus = r2(sum(a['fields']['Montant produit (€)'] for a in achats if a['fields']['Famille'] == 'Bonus TSA'))
    res = {c: r2(ca[c] - tot[('Intrants', c)] - tot[('Travaux agricoles', c)] - tot[('Frais généraux', c)]) for c in TC}
    print('Résultat', res, 'cultures', r2(sum(res.values())), 'total (− Bonus TSA)', r2(sum(res.values()) - bonus))
    keys = [u['key'] for u in usages]; assert len(keys) == len(set(keys))
    print(len(achats), 'achats', len(usages), 'usages', len(livs), 'BL', len(ventes), 'ventes', len(produits), 'produits', len(stock), 'stock produit')

    ca_t = r2(sum(ca.values())); it = r2(sum(tot[('Intrants', c)] for c in TC)); pt = r2(sum(tot[('Travaux agricoles', c)] for c in TC))
    fg = r2(sum(tot[('Frais généraux', c)] for c in TC)); resu = r2(ca_t - it - pt - fg - bonus)
    C = [(CAMP, "Total chiffre d'affaires (€)", ca_t), (CAMP, 'Total intrants', it), (CAMP, 'Total prestations cultures', pt),
         (CAMP, 'Total frais généraux', fg), (CAMP, 'Bonus TSA non réparti', bonus), (CAMP, 'Résultat avant impôts', resu),
         (CAMP, 'Tonnage livré (t)', r2(sum(cfg.BL_ATTENDU.values()) / 1000)), (CAMP, 'Surface assolée (ha)', cfg.SURF_TOTAL),
         (CAMP, 'Écart assolement (ha)', 0), (CAMP, "Stock d'ouverture (€)", ouv), (CAMP, 'Stock au 30/06 (€)', stock_fin)]
    C[6] = (CAMP, 'Tonnage livré (t)', round(sum(cfg.BL_ATTENDU.values()) / 1000, 3))
    fixc = getattr(cfg, 'CONTROLES_FIX', {})    # valeurs attendues corrigées à la main (ex. usage ajouté par FIXES)
    C = [(k, fd, fixc.get(fd, v)) for k, fd, v in C]
    C += cfg.CONTROLES_AUTRES

    fixes = getattr(cfg, 'FIXES', {})
    steps = [('Cultures', 'upsert', getattr(cfg, 'CULTURES_UPD', [])), ('Produits', 'upsert', produits), ('Champs', 'upsert', champs), ('Champs', 'update', getattr(cfg, 'CHAMPS_UPD', [])),
             ('Synthèse', 'upsert', synth), ('Assolement', 'upsert', assol), ('Livraisons', 'upsert', livs),
             ('Ventes', 'upsert', ventes + fixes.get('Ventes', [])), ('Ventes', 'update', fixes.get('Ventes_id', [])),
             ('Stock produit', 'upsert', stock), ('Achats', 'upsert', achats + fixes.get('Achats', [])),
             ('Usages', 'upsert', usages + fixes.get('Usages', [])), ('Usages', 'update', fixes.get('Usages_id', []))]
    lot = {'lot': cfg.LOT, 'description': cfg.DESCRIPTION,
           'steps': [{'table': t, 'mode': m, 'records': r} for t, m, r in steps if r],
           'controles': [dict(table='Campagnes', key=k, field=fd, attendu=v, tolerance=0.05) for k, fd, v in C]}
    out = chemin(cfg.OUT)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(lot, open(out, 'w'), ensure_ascii=False, indent=1)
    print('->', out, '| résultat attendu', resu)
    return lot, L


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    build(importlib.import_module(sys.argv[1]))
