"""
Builds the Atlas map's geodata (lib/game-data/geo/atlas/*.json) from open sources.

Inputs (download into one folder, pass it as the first argument):
  kreise.geojson                    – kreisgrenzen (MIT code), data © GeoBasis-DE / BKG (2026), VG250 Stand
                                      01.01.2026, Datenlizenz Deutschland – Namensnennung 2.0:
                                      https://raw.githubusercontent.com/c9wy4794zz-cmyk/kreisgrenzen/main/data/kreise.geojson
  kreise.json                       – the same package's Kreis table (name, label, centroid)
  ne_50m_admin_0_countries.geojson  – Natural Earth 1:50m (public domain)
  ne_110m_admin_0_countries.geojson – Natural Earth 1:110m (public domain)
    https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/<name>.geojson

Needs shapely (pip install shapely). Coordinates are lon/lat rounded to 3 decimals (about 100 m);
the Länder are the union of their Kreise, so both layers share their borders.

  python3 scripts/geo/build_atlas_geo.py /tmp/geo
"""
import json, os, sys
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'lib', 'game-data', 'geo', 'atlas')
os.makedirs(OUT, exist_ok=True)

LAND = {'01': 'sh', '02': 'hh', '03': 'ni', '04': 'hb', '05': 'nw', '06': 'he', '07': 'rp', '08': 'bw',
        '09': 'by', '10': 'sl', '11': 'be', '12': 'bb', '13': 'mv', '14': 'sn', '15': 'st', '16': 'th'}


def rings(geom, min_area=0.0):
    """Outer rings only (the Atlas draws no holes but Berlin's in Brandenburg, which the Länder order covers)."""
    polys = [geom] if geom.geom_type == 'Polygon' else list(geom.geoms)
    out = []
    for poly in polys:
        if poly.area < min_area:
            continue
        ring = [[round(x, 3), round(y, 3)] for x, y in poly.exterior.coords]
        dedup = [ring[0]] + [p for i, p in enumerate(ring[1:], 1) if p != ring[i - 1]]
        if len(dedup) >= 4:
            out.append(dedup)
    return out


def load(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as f:
        return json.load(f)


def write(name, data):
    path = os.path.join(OUT, name)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(name, os.path.getsize(path))


# Germany: Kreise and the Länder as their union.
table = {k['id']: k for k in load('kreise.json')}
features = load('kreise.geojson')['features']
geoms = {f['properties']['id']: shape(f['geometry']).buffer(0) for f in features}
TOL = 0.0018
kreise = []
for kid, geom in sorted(geoms.items()):
    info = table[kid]
    kreise.append({'id': kid, 'name': info['label'], 'bez': info['bez'], 'land': LAND[info['bl']],
                   'c': [round(info['lon'], 3), round(info['lat'], 3)], 'g': rings(geom.simplify(TOL), 1e-5)})
laender = []
for bl, land in LAND.items():
    union = unary_union([g for kid, g in geoms.items() if table[kid]['bl'] == bl])
    laender.append({'id': land, 'g': rings(union.simplify(TOL), 1e-5)})
write('germany.json', {'laender': laender, 'kreise': kreise})


def countries(name, tol, bbox=None):
    out = []
    for f in load(name)['features']:
        p = f['properties']
        iso = p.get('ISO_A2_EH') or p.get('ISO_A2')
        if iso in (None, '-99'):
            iso = p.get('ADM0_A3')
        geom = shape(f['geometry']).buffer(0)
        if bbox:
            from shapely.geometry import box
            geom = geom.intersection(box(*bbox))
            if geom.is_empty:
                continue
        g = rings(geom.simplify(tol), tol * tol)
        if g:
            out.append({'iso': iso, 'name': p.get('NAME_DE') or p['NAME'], 'g': g})
    return out


write('europe.json', {'countries': countries('ne_50m_admin_0_countries.geojson', 0.02, (-26, 30, 46, 72))})
write('world.json', {'countries': countries('ne_110m_admin_0_countries.geojson', 0.15)})
