"""The real surroundings of Century Mall, from open map data, turned so that the mall's front is the x axis.
In:  buildings.geojson (Overture Maps: OpenStreetMap, Google Open Buildings, Microsoft), osm.json (Overpass), horizon.npy (terrain)
Out: public/assets/town.bin (outlines), town.webp (ground from above), shared/town.json (roads, rail, skyline)
Open data has no heights here, so they are estimated from footprint size and distance to the main road."""
import json, math, sys, os, random
import numpy as np, cv2
SRC, ROOT = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__))); LA, LO = 9.0194119, 38.8138640
E = lambda lo, la: ((lo - LO) * math.cos(math.radians(LA)) * 111320, (la - LA) * 110574)
feats = json.load(open(f'{SRC}/buildings.geojson'))['features']; osm = json.load(open(f'{SRC}/osm.json'))['elements']
ring = lambda f: (f['geometry']['coordinates'] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates'][0])[0]
name = lambda f: (f['properties'].get('names') or {}).get('primary') or ''
mall = [E(*p) for p in ring(next(f for f in feats if name(f) == 'Century Mall building'))][:4]; mall = sorted(mall, key=lambda p: -p[1])[:2]; mall.sort()
(ax, ay), (bx, by) = mall; th = math.atan2(by - ay, bx - ax); F = ((ax + bx) / 2, (ay + by) / 2); print('front', mall, 'angle', round(math.degrees(th), 2), 'width', round(math.hypot(bx - ax, by - ay), 1))
def L(p): dx, dy = p[0] - F[0], p[1] - F[1]; return (-(dx * math.cos(th) + dy * math.sin(th)), -dx * math.sin(th) + dy * math.cos(th) + 4.5)   # x runs west, z runs north to the street
area = lambda q: abs(sum(q[i][0] * q[i - 1][1] - q[i - 1][0] * q[i][1] for i in range(len(q)))) / 2
roads, rail, stops = [], [], []
for e in osm:
    t = e.get('tags', {}); 
    if e['type'] != 'way': continue
    q = [L(E(p['lon'], p['lat'])) for p in e['geometry']]
    if 'highway' in t and t['highway'] not in ('footway', 'steps', 'path'):
        big = t['highway'].split('_')[0] in ('trunk', 'primary', 'secondary'); lanes = int(t.get('lanes') or (2 if big else 1)); roads.append(dict(p=q, w=round((3.4 * max(lanes, 2 if big else 1) + 1.2) if big else 6.0 if t['highway'] in ('residential', 'tertiary') else 4.6, 1), big=big))
    if t.get('railway') == 'light_rail' and t.get('service') != 'crossover': rail.append(q)
    if t.get('railway') == 'platform': stops.append(q)
def near(lines, p):
    b = 1e9
    for q in lines:
        for (x0, y0), (x1, y1) in zip(q, q[1:]): dx, dy = x1 - x0, y1 - y0; t = max(0, min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / max(dx * dx + dy * dy, 1e-6))); b = min(b, math.hypot(p[0] - x0 - t * dx, p[1] - y0 - t * dy))
    return b
bigs = [r['p'] for r in roads if r['big']]; out, polys, tower = [], [], None; rng = random.Random(4)
for f in feats:
    q = [L(E(*p)) for p in ring(f)][:-1]; a = area(q); cx, cz = np.mean([p[0] for p in q]), np.mean([p[1] for p in q]); d = math.hypot(cx, cz + 20)
    if a < 14 or d > 820 or len(q) < 3: continue
    if abs(cx) < 46 and -46 < cz < 46 and not (abs(cx) > 34 and cz < -10 and a < 200 and False): continue   # the mall itself, and the street before it
    if a > 550 and -62 < cx < -18 and -76 < cz < -44: tower = q; continue      # the blue glass tower is modelled by hand
    if 42 < cz < 175 and abs(cx - .24 * cz) < 16 + cz * .22: continue          # left open: this is where you are standing
    r = near(bigs, (cx, cz)); u = rng.random()
    fl = 1 if a < 90 else 1 + (u > .45) if a < 160 else 2 + int(u * 3) if a < 420 else 3 + int(u * 5)
    if r < 60 and a > 180: fl += 2 + int(rng.random() * 5)
    if a > 2200: fl = min(fl, 3)
    q = cv2.approxPolyDP(np.array(q, np.float32).reshape(-1, 1, 2), .45, True)[:, 0]
    if len(q) < 3: continue
    if sum((q[i][0] - q[i - 1][0]) * (q[i][1] + q[i - 1][1]) for i in range(len(q))) < 0: q = q[::-1]
    out.append((fl, q)); polys.append((q, fl))
b = [len(out)]
for fl, q in out: b += [len(q), fl]; [b.extend((int(round(x * 10)), int(round(z * 10)))) for x, z in q]
np.array(b, np.int16).tofile(f'{ROOT}/public/assets/town.bin'); print(len(out), 'buildings', len(b) * 2 // 1024, 'KB; tower', tower and [tuple(round(c, 1) for c in p) for p in tower])
# ---- the ground, 2048 px over 1200 m
N, W = 2048, 1200.; k = N / W; P = lambda q: np.int32(np.round((np.array(q) + [W / 2, W / 2 + 20]) * k * 16)); im = np.zeros((N, N, 3), np.float32); im[:] = (.115, .150, .185)     # BGR, dry earth
n = cv2.resize(np.random.default_rng(2).random((64, 64)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC) * .6 + cv2.resize(np.random.default_rng(3).random((512, 512)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC) * .4
im *= (.72 + .56 * n)[..., None]; g = np.clip((n - .5) * 5, 0, 1)[..., None]; im = im * (1 - g * .75) + np.array([.055, .125, .085]) * g * .75
for e in osm:
    t = e.get('tags', {})
    if e['type'] == 'way' and (t.get('leisure') in ('park', 'garden', 'pitch') or t.get('landuse') in ('grass', 'forest', 'farmland', 'recreation_ground') or t.get('natural') in ('wood', 'scrub', 'grassland')): m = np.zeros((N, N), np.float32); cv2.fillPoly(m, [P([L(E(p['lon'], p['lat'])) for p in e['geometry']])], 1., cv2.LINE_AA, 4); im = im * (1 - m[..., None] * .7) + np.array([.05, .13, .075]) * m[..., None] * .7
def stroke(q, w, c): cv2.polylines(im, [P(q)], False, c, max(1, int(round(w * k))), cv2.LINE_AA, 4)
for r in roads: stroke(r['p'], r['w'] + (4.4 if r['big'] else 1.6), (.20, .215, .235))
for q in rail: stroke(q, 5.2, (.17, .185, .2))
for r in roads: stroke(r['p'], r['w'], (.088, .082, .080) if r['big'] else (.12, .125, .13))
for q in rail: [stroke([(x + s, z + s) for x, z in q], .5, (.30, .30, .31)) for s in (-.7, .7)]
for r in roads:
    if r['big']: stroke(r['p'], .5, (.42, .43, .44))
sh = np.ones((N, N), np.float32); [cv2.fillPoly(sh, [P(q)], .25, cv2.LINE_AA, 4) for q, _ in polys]; sh = np.minimum(cv2.GaussianBlur(sh, (0, 0), 5), .4 + .6 * cv2.GaussianBlur(sh, (0, 0), 1.5)); im *= sh[..., None]
gl = np.zeros((N, N), np.float32); lamps = []
for r in roads:      # street lamps, on both sides of big roads
    if not r['big'] and rng.random() < .45: continue
    s, step = 8., 30. if r['big'] else 42.; run = 0.
    for (x0, y0), (x1, y1) in zip(r['p'], r['p'][1:]):
        l = math.hypot(x1 - x0, y1 - y0)
        while s < run + l: t = (s - run) / l; o = r['w'] / 2 + .8; lamps.append((x0 + (x1 - x0) * t - (y1 - y0) / l * o, y0 + (y1 - y0) * t + (x1 - x0) / l * o)); s += step
        run += l
lamps = [p for p in lamps if math.hypot(*p) < 640]
for x, z in lamps: q = P([(x, z)])[0] / 16; cv2.circle(gl, (int(q[0]), int(q[1])), 5, 1., -1, cv2.LINE_AA)
glow = cv2.GaussianBlur(gl, (0, 0), 4) * 1.5 + cv2.GaussianBlur(gl, (0, 0), 13) * 3.2; im = im * np.array([1.30, 1.06, .98]) * .85 + (im + .02) * glow[..., None] * np.array([.62, 1.7, 3.1])
c = np.clip(im, 0, 1); c = np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - .055); cv2.imwrite(f'{ROOT}/public/assets/town.webp', (c * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
# ---- skyline: angle above the horizon by direction, 0 = away from the street (behind the mall), turning towards +x
H, D = np.load(f'{SRC}/horizon.npy'); sky = []
for i in range(360):
    a = math.radians(i); x, z = math.sin(a), -math.cos(a); e_, n_ = -x * math.cos(th) - z * math.sin(th), -x * math.sin(th) + z * math.cos(th); az = math.degrees(math.atan2(e_, n_)) % 360; sky.append(round(float(np.interp(az * 2, np.arange(721), np.append(H, H[0]))), 2))
R = lambda q: [[round(x, 1), round(z, 1)] for x, z in q]; J = dict(roads=[dict(p=R(r['p']), w=r['w'], big=r['big']) for r in roads if r['big'] and min(math.hypot(*p) for p in r['p']) < 420], rail=[R(q) for q in rail], stops=[R(q) for q in stops], tower=R(tower) if tower else None, lamps=R([p for p in lamps if math.hypot(*p) < 420]), sky=sky)
json.dump(J, open(f'{ROOT}/shared/town.json', 'w'), separators=(',', ':')); at = lambda q, x: [round(float(np.interp(x, *zip(*sorted(q)))), 1) for x in (x,)]
for r in J['roads']:
    if min(p[0] for p in r['p']) < 0 < max(p[0] for p in r['p']): print('road w', r['w'], 'z at -100,0,100:', [at(r['p'], x)[0] for x in (-100, 0, 100)])
for q in J['rail']: print('rail z', [at(q, x)[0] for x in (-100, 0, 100)])
print('stops', [(round(np.mean([p[0] for p in q])), round(np.mean([p[1] for p in q]))) for q in J['stops']], 'sky', min(sky), max(sky), sky.index(max(sky)), 'lamps', len(lamps))
