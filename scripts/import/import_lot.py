#!/usr/bin/env python3
"""Charge un « lot d'import » JSON dans la base Airtable de l'app (création / mise à jour SANS doublon, par clé).

Usage :
  python scripts/import/import_lot.py data/import/lot_2324.json            # simulation (rien n'est écrit)
  python scripts/import/import_lot.py data/import/lot_2324.json --apply    # écriture
  python scripts/import/import_lot.py data/import/lot_2324.json --offline  # contrôle du fichier seul, sans réseau

Variables d'environnement (fichier .env.local NON versionné, comme pour l'app) :
  AIRTABLE_TOKEN    jeton personnel limité à la base (scopes : data.records:read, data.records:write, schema.bases:read)
  AIRTABLE_BASE_ID  ex. appI9fdIVEe0h0iaN

Format du lot :
  {"lot": "2324", "description": "...",
   "steps": [{"table": "Achats", "mode": "upsert", "records": [{"key": "2324-001", "fields": {"Libellé": "...", "Campagne": [{"$ref": "Campagnes", "key": "2023 / 2024"}]}}]},
             {"table": "Usages", "mode": "update", "records": [{"id": "rec...", "fields": {...}}]}],
   "controles": [{"table": "Campagnes", "key": "2023 / 2024", "field": "Résultat avant impôts", "attendu": -1516.32, "tolerance": 0.05}]}
  - Champs désignés par leur NOM (vérifié contre le schéma : un champ renommé / supprimé arrête tout avant écriture).
  - Liens : {"$ref": "<Table>", "key": "<clé>"} ; résolus vers les enregistrements existants ou créés plus tôt dans le lot.
  - upsert : la clé est écrite dans le champ clé de la table (KEYS) ; existe -> mise à jour des champs fournis, sinon création.
  - update : enregistrement existant désigné par son id (corrections ponctuelles).
  - controles (facultatif) : valeurs attendues relues APRÈS écriture (totaux des fichiers source) ; écart = code de sortie 4.
"""
import json, os, sys, time, datetime, argparse
from collections import defaultdict

# Table -> (id de table, id du champ clé). Les clés doivent être uniques dans la table.
KEYS = {
    'Campagnes':     ('tblGO9abhrUuxoMRk', 'fldeG08gbP0hfjQDQ'),   # Nom « 2023 / 2024 »
    'Cultures':      ('tblGq12aSuXEuW6C5', 'fld8E4vnRTtViCefU'),   # Nom
    'Parcellaire':   ('tblBMlJ5nZ6x8ir4R', 'fldjYEgzf8Z0oObZv'),   # Section « ZC 22 »
    'Champs':        ('tbltXrxdxsukJnY1X', 'fldW941HvZ8PTj9WB'),   # Clé import « Nom-Année »
    'Synthèse':      ('tbl4gqA9wZ88pXOrT', 'fldkczl5SR8fdiCkp'),   # Clé « Blé-2024 »
    'Assolement':    ('tbllGgoWcxiRNeZqU', 'fldequDa0MPJvAGLZ'),   # Clé « Champ-Année-Culture »
    'Livraisons':    ('tblaa8C7XfuJ55PtX', 'fldFDFU2UCbeTMtD0'),   # N° BL
    'Ventes':        ('tblPXiSnWMLyC1asi', 'fldfzVoHDr0lnXRSF'),   # Clé import
    'Produits':      ('tbliwVy0B59PsIgWI', 'fldkKUdvtZKTOxLQk'),   # Nom
    'Stock produit': ('tbld9pP5QA7hf9ZMr', 'fldcqjRTBQ4XCCvKE'),   # Clé « Produit-Année »
    'Achats':        ('tbl13No7zhEgrJcNL', 'fldA8hIkiaA0VvTuC'),   # Clé facture (import : unique par ligne)
    'Usages':        ('tblLNPqgxxn627qMD', 'fldLfmrRFxg1vT2hY'),   # Clé import
}
API = 'https://api.airtable.com/v0'
BATCH = 10            # maximum de l'API par requête d'écriture
PAUSE = 0.25          # 5 requêtes / s / base max


class Stop(Exception):
    pass


def is_ref(v): return isinstance(v, dict) and '$ref' in v


def iter_refs(fields):
    for name, v in fields.items():
        for x in (v if isinstance(v, list) else [v]):
            if is_ref(x): yield name, x


# ------------------------------------------------------------------ contrôles hors réseau
def check_offline(lot):
    errors = []
    if not isinstance(lot.get('steps'), list) or not lot['steps']: raise Stop('lot sans « steps »')
    known = defaultdict(set)   # clés fournies par le lot, dans l'ordre des étapes
    for n, st in enumerate(lot['steps'], 1):
        t, mode = st.get('table'), st.get('mode')
        if t not in KEYS: errors.append(f'étape {n} : table inconnue « {t} » (ajouter dans KEYS)'); continue
        if mode not in ('upsert', 'update'): errors.append(f'étape {n} : mode « {mode} »')
        seen = set()
        for r in st.get('records', []):
            if not isinstance(r.get('fields'), dict): errors.append(f'étape {n} : enregistrement sans « fields »'); continue
            if mode == 'upsert':
                k = r.get('key')
                if not isinstance(k, str) or not k.strip(): errors.append(f'étape {n} : clé vide'); continue
                if k in seen: errors.append(f'étape {n} : clé en double « {k} »')
                seen.add(k)
            elif not str(r.get('id', '')).startswith('rec'):
                errors.append(f'étape {n} : update sans id')
            for name, x in iter_refs(r['fields']):
                if x['$ref'] not in KEYS: errors.append(f'étape {n} : lien {name} vers table inconnue « {x["$ref"]} »')
        known[t] |= seen
    return errors, known


# ------------------------------------------------------------------ client Airtable
class Client:
    def __init__(self, token, base):
        import requests
        self.s = requests.Session(); self.s.headers['Authorization'] = f'Bearer {token}'
        self.base = base; self.calls = 0

    def req(self, method, url, **kw):
        for attempt in range(6):
            time.sleep(PAUSE); self.calls += 1
            r = self.s.request(method, url, timeout=60, **kw)
            if r.status_code == 429 or r.status_code >= 500:
                time.sleep(30 if r.status_code == 429 else 5 * (attempt + 1)); continue
            if r.status_code >= 400: raise Stop(f'{method} {url} -> {r.status_code} {r.text[:500]}')
            return r.json()
        raise Stop(f'{method} {url} : trop d’échecs (limite de débit / serveur)')

    def schema(self):
        return {t['id']: t for t in self.req('GET', f'{API}/meta/bases/{self.base}/tables')['tables']}

    def key_map(self, table_id, key_field):
        """clé -> [ids] pour toute la table (lecture paginée, seulement le champ clé)."""
        out, offset = defaultdict(list), None
        while True:
            params = {'fields[]': key_field, 'pageSize': 100, 'returnFieldsByFieldId': 'true'}
            if offset: params['offset'] = offset
            j = self.req('GET', f'{API}/{self.base}/{table_id}', params=params)
            for rec in j['records']:
                k = rec['fields'].get(key_field)
                if isinstance(k, str) and k.strip(): out[k.strip()].append(rec['id'])
            offset = j.get('offset')
            if not offset: return out


# ------------------------------------------------------------------ résolution
def field_ids(schema, table_name):
    t = schema[KEYS[table_name][0]]
    return {f['name']: f for f in t['fields']}


def build_payload(rec_fields, fmap, ids, table, unresolved, new_options):
    out = {}
    for name, v in rec_fields.items():
        f = fmap[name]
        if f['type'] in ('formula', 'rollup', 'count', 'multipleLookupValues', 'autoNumber', 'createdTime', 'lastModifiedTime'):
            raise Stop(f'{table}.{name} est calculé ({f["type"]}) : ne pas l’écrire')
        if isinstance(v, list) and any(is_ref(x) for x in v):
            res = []
            for x in v:
                rid = ids[x['$ref']].get(x['key'])
                if rid is None: unresolved.append(f'{table}.{name} -> {x["$ref"]} « {x["key"]} »')
                else: res.append(rid)
            v = res
        if f['type'] in ('singleSelect', 'multipleSelects'):
            choices = {c['name'] for c in f['options']['choices']}
            for c in (v if isinstance(v, list) else [v]):
                if c not in choices: new_options.add(f'{table}.{name} : « {c} »')
        out[f['id']] = v
    return out


def run(lot, client, apply):
    schema = client.schema()
    # 1. champs : existence (noms) avant toute lecture de données
    missing = []
    for st in lot['steps']:
        fmap = field_ids(schema, st['table'])
        for r in st['records']:
            missing += [f'{st["table"]}.{n}' for n in r['fields'] if n not in fmap]
    if missing: raise Stop('champs introuvables (renommés / supprimés ?) : ' + ', '.join(sorted(set(missing))))
    # 2. clés existantes des tables écrites ou référencées
    tables = {st['table'] for st in lot['steps']} | {x['$ref'] for st in lot['steps'] for r in st['records'] for _, x in iter_refs(r['fields'])}
    existing = {}
    for t in sorted(tables):
        km = client.key_map(*KEYS[t])
        dup = {k: v for k, v in km.items() if len(v) > 1}
        if dup: raise Stop(f'{t} : clés en double dans la base, corriger à la main avant import : {list(dup)[:10]}')
        existing[t] = {k: v[0] for k, v in km.items()}
    # 3. simulation complète (création = id fictif) puis écriture éventuelle
    ids = {t: dict(m) for t, m in existing.items()}
    report, unresolved, new_options, journal = [], [], set(), []
    for n, st in enumerate(lot['steps'], 1):
        t, mode = st['table'], st['mode']; tid, kf = KEYS[t]; fmap = field_ids(schema, t)
        kname = next(f['name'] for f in schema[tid]['fields'] if f['id'] == kf)
        payloads = []
        for r in st['records']:
            fields = dict(r['fields'])
            if mode == 'upsert': fields[kname] = r['key']
            p = build_payload(fields, fmap, ids, t, unresolved, new_options)
            payloads.append((r, p))
        if mode == 'upsert':
            creates = [r['key'] for r, _ in payloads if r['key'] not in ids[t]]
            report.append(f'{n:2d}. {t:14s} {len(payloads):4d} lignes : {len(creates)} créations, {len(payloads) - len(creates)} mises à jour')
            for k in creates: ids[t][k] = f'(nouveau:{k})'
        else:
            report.append(f'{n:2d}. {t:14s} {len(payloads):4d} corrections (par id)')
        if apply:
            if unresolved: raise Stop('liens non résolus : ' + '; '.join(unresolved[:20]))
            for i in range(0, len(payloads), BATCH):
                chunk = payloads[i:i + BATCH]
                if mode == 'upsert':
                    body = {'performUpsert': {'fieldsToMergeOn': [kf]}, 'typecast': True, 'returnFieldsByFieldId': True,
                            'records': [{'fields': p} for _, p in chunk]}
                else:
                    body = {'typecast': True, 'returnFieldsByFieldId': True,
                            'records': [{'id': r['id'], 'fields': p} for r, p in chunk]}
                j = client.req('PATCH', f'{API}/{client.base}/{tid}', json=body)
                created = set(j.get('createdRecords', []))
                for rec in j['records']:
                    if mode == 'upsert': ids[t][rec['fields'][kf]] = rec['id']
                    journal.append({'table': t, 'id': rec['id'], 'key': rec['fields'].get(kf), 'action': 'création' if rec['id'] in created else 'mise à jour'})
    return report, unresolved, sorted(new_options), journal


def check_controles(lot, client, schema):
    bad = []
    for c in lot.get('controles', []):
        tid, kf = KEYS[c['table']]
        fmap = {f['name']: f['id'] for f in schema[tid]['fields']}
        kname = next(n for n, i in fmap.items() if i == kf)
        formula = "{%s}='%s'" % (kname, c['key'].replace("'", "\\'"))
        j = client.req('GET', f'{API}/{client.base}/{tid}', params={'filterByFormula': formula, 'fields[]': fmap[c['field']], 'returnFieldsByFieldId': 'true'})
        v = j['records'][0]['fields'].get(fmap[c['field']], 0) if j['records'] else None
        ok = v is not None and abs(float(v) - c['attendu']) <= c.get('tolerance', 0.01)
        print(f"  {'ok ' if ok else 'ÉCART'} {c['table']} « {c['key']} ».{c['field']} = {v} (attendu {c['attendu']})")
        if not ok: bad.append(c)
    return bad


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('lot'); ap.add_argument('--apply', action='store_true'); ap.add_argument('--offline', action='store_true')
    a = ap.parse_args()
    lot = json.load(open(a.lot, encoding='utf-8'))
    errors, _ = check_offline(lot)
    if errors: print('ERREURS DANS LE FICHIER :\n  ' + '\n  '.join(errors)); sys.exit(1)
    print(f'Lot {lot.get("lot")} : {lot.get("description", "")}')
    if a.offline:
        for n, st in enumerate(lot['steps'], 1): print(f'{n:2d}. {st["table"]:14s} {st["mode"]:6s} {len(st["records"])} lignes')
        print('Fichier valide (contrôle hors réseau).'); return
    try:
        from dotenv import load_dotenv; load_dotenv('.env.local'); load_dotenv()
    except ImportError:
        pass
    token, base = os.environ.get('AIRTABLE_TOKEN'), os.environ.get('AIRTABLE_BASE_ID')
    if not token or not base: print('AIRTABLE_TOKEN et AIRTABLE_BASE_ID requis (fichier .env.local).'); sys.exit(1)
    client = Client(token, base)
    try:
        report, unresolved, new_options, journal = run(lot, client, a.apply)
    except Stop as e:
        print('ARRÊT :', e); sys.exit(2)
    print('\n'.join(report))
    if new_options: print('Options de liste qui seront créées :\n  ' + '\n  '.join(new_options))
    if unresolved:
        print('LIENS NON RÉSOLUS :\n  ' + '\n  '.join(unresolved[:50])); sys.exit(3)
    print(f'{client.calls} requêtes API.')
    if a.apply:
        os.makedirs('logs', exist_ok=True)
        path = f'logs/import_{lot.get("lot")}_{datetime.datetime.now():%Y%m%d-%H%M%S}.json'
        json.dump(journal, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(f'Écrit. Journal : {path}')
        if lot.get('controles'):
            print('Contrôles (relecture après calcul des rollups) :'); time.sleep(10)
            if check_controles(lot, client, client.schema()): sys.exit(4)
    else:
        print('Simulation seulement : relancer avec --apply pour écrire.')


if __name__ == '__main__':
    main()
