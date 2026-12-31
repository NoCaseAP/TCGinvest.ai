"""Fills in past TCGplayer prices from TCGCSV's daily archive (8 February 2024 onwards). Run once, by hand.

    pip install py7zr && python3 feeds/backfill.py [market.json] [cache folder]

It reads one day a week for the last year and one a fortnight before that, about 100 files of 3 to 4 MB.
Each file is kept in the cache folder and never fetched twice, as TCGCSV asks.
"""
import json, multiprocessing, os, sys, tempfile, time, urllib.error, urllib.request
from datetime import date, timedelta

import py7zr

here = os.path.dirname(os.path.abspath(__file__))
target = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '../sealed/data/market.json')
cache = sys.argv[2] if len(sys.argv) > 2 else os.path.join(tempfile.gettempdir(), 'tcgcsv-archive')
os.makedirs(cache, exist_ok=True)
products = [p for p in json.load(open(os.path.join(here, 'catalogue.json')))['products'] if p['ids'].get('tcgplayer')]
groups = {}
for p in products:
    groups.setdefault(f"{p['ids']['tcgCategory']}/{p['ids']['tcgGroup']}", {})[p['ids']['tcgplayer']] = p['id']

days, d, today = [], date.today() - timedelta(days=1), date.today()
while d >= date(2024, 2, 8):
    days.append(d)
    d -= timedelta(days=7 if (today - d).days < 365 else 14)


def read(day):
    """Unpacks one day and returns [(product, price, lowest listing), ...]."""
    path, rows = os.path.join(cache, f'{day}.7z'), []
    with tempfile.TemporaryDirectory() as out:
        with py7zr.SevenZipFile(path) as z:
            z.extract(path=out, targets=[n for n in z.getnames() if any(n.endswith(f'/{g}/prices') for g in groups)])
        for g, ids in groups.items():
            try:
                results = json.load(open(os.path.join(out, str(day), g, 'prices')))['results']
            except FileNotFoundError:
                continue
            rows += [(ids[r['productId']], r['marketPrice'], r.get('lowPrice')) for r in results
                     if r['productId'] in ids and r.get('marketPrice') and r['subTypeName'] == 'Normal']
    return day, rows


ready = []
for day in days:
    path = os.path.join(cache, f'{day}.7z')
    if not os.path.exists(path):
        request = urllib.request.Request(f'https://tcgcsv.com/archive/tcgplayer/prices-{day}.ppmd.7z', headers={'User-Agent': 'sealed-hub-feed/1.0'})
        try:
            with urllib.request.urlopen(request, timeout=90) as r, open(path + '.part', 'wb') as f:
                f.write(r.read())
            os.replace(path + '.part', path)
            time.sleep(.5)
        except (urllib.error.URLError, TimeoutError) as e:
            print(day, 'skipped:', e)
            continue
    ready.append(day)

found = {}
with multiprocessing.Pool() as pool:
    for day, rows in pool.imap_unordered(read, ready):
        for id, price, low in rows:
            found.setdefault(id, {})[str(day)] = [str(day), price] + ([low] if low else [])
        print(day, 'read', flush=True)

data = json.load(open(target))
for id, rows in found.items():
    held = data['history'].setdefault(id, {}).setdefault('tcgplayer', [])
    have = {r[0]: r for r in held}
    data['history'][id]['tcgplayer'] = [v for _, v in sorted({**have, **rows}.items())]
json.dump(data, open(target, 'w'), ensure_ascii=False, separators=(',', ':'))
print('Added history for', len(found), 'products')
