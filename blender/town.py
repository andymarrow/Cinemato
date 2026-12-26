"""The real surroundings of one cinema, from open map data, turned so that its front is the x axis.
    python3 blender/town.py <cinema> <folder>
In:  shared/cinemas.json (where the front stands), <folder>/buildings.geojson (Overture Maps: OpenStreetMap, Google Open Buildings,
     Microsoft), <folder>/osm.json (Overpass), <folder>/horizon.npy (terrain)
Out: public/assets/<cinema>/town.bin (outlines), town.webp (ground from above), town.json (streets, rail, skyline)
Open data mostly has no heights here, so they are estimated from footprint size and distance to the main road."""
import json, math, sys, os, random
import numpy as np, cv2
ID, SRC, ROOT = sys.argv[1], sys.argv[2], os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = f'{ROOT}/public/assets/{ID}'; os.makedirs(OUT, exist_ok=True)
C = next(c for c in json.load(open(f'{ROOT}/shared/cinemas.json')) if c['id'] == ID); (lo0, la0), (lo1, la1) = C['front']; LA, LO = (la0 + la1) / 2, (lo0 + lo1) / 2; BX, BZ = C['half'], C['back']
E = lambda lo, la: ((lo - LO) * math.cos(math.radians(LA)) * 111320, (la - LA) * 110574)
feats = json.load(open(f'{SRC}/buildings.geojson'))['features']; osm = json.load(open(f'{SRC}/osm.json'))['elements']
ring = lambda f: (f['geometry']['coordinates'] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates'][0])[0]
# the front is given from its right end to its left end, as seen from the street
(ax, ay), (bx, by) = E(lo0, la0), E(lo1, la1); w_ = math.hypot(ax - bx, ay - by); RX, RY = (ax - bx) / w_, (ay - by) / w_; NX, NY = RY, -RX; print(ID, 'front', round(w_, 1), 'm, looks towards', round(math.degrees(math.atan2(NX, NY)) % 360), 'deg')
def L(p): return (p[0] * RX + p[1] * RY, p[0] * NX + p[1] * NY + 4.5)   # x runs to the right as you face it, z runs out to the street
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
# ---- the carriageways that pass the front, each as one line z(x), followed outwards along the map
GX = np.arange(-170, 171, 10.)
def cross(q, x): return [y0 + (y1 - y0) * (x - x0) / (x1 - x0) for (x0, y0), (x1, y1) in zip(q, q[1:]) if x0 != x1 and min(x0, x1) <= x <= max(x0, x1)]
def follow(lines, z0):
    out = {0.: z0}
    for s in (1, -1):
        z, m = z0, 0.; near0 = [c for q in lines for c in cross(q, s * 6.)]; m = min((c - z0 for c in near0), key=abs, default=0.) / 6 * 10 if near0 else 0.; m = max(-6., min(6., m))
        for x in range(10, 171, 10):
            c = [c for q in lines for c in cross(q, s * x)]; b = min(c, key=lambda v: abs(v - z - m), default=None)
            if b is not None and abs(b - z - m) < 5: m = m * .5 + (b - z) * .5; z = b
            else: m *= .92; z += m
            out[float(s * x)] = z
    v = np.array([out[x] for x in GX]); k = np.array([1, 2, 1]) / 4; v[1:-1] = np.convolve(v, k, 'valid'); return v
def passing(lines, lo=8., hi=80., gap=6.5):
    zs = sorted((c, i) for i, q in enumerate(lines) for c in cross(q, .001) if lo < c < hi); keep = []
    for c, i in zs:
        if not keep or c - keep[-1][0] > gap: keep.append((c, i))
    return keep
big = [r for r in roads if r['big']]; lines = [r['p'] for r in big]; RUNS = []
for c, i in passing(lines, 8 if C.get('reach') is None else C['reach'][0], 80 if C.get('reach') is None else C['reach'][1])[:2]: RUNS.append(dict(z=follow(lines, c), w=big[i]['w']))
RAIL = [follow(rail, c) for c, i in passing(rail, 8, 80, 2.5)[:2]]
if len(RUNS) == 2 and RUNS[1]['z'][17] - RUNS[0]['z'][17] > 45: RUNS = RUNS[:1]
print('runs', [(round(r['w'], 1), [round(float(r['z'][k]), 1) for k in (0, 9, 17, 25, 34)]) for r in RUNS], 'rail', [[round(float(r[k]), 1) for k in (0, 17, 34)] for r in RAIL])
STAND = max(r['z'][17] + r['w'] / 2 for r in RUNS) + 3.5
bigs = [r['p'] for r in roads if r['big']]; out, polys = [], []; rng = random.Random(4)
for f in feats:
    q = [L(E(*p)) for p in ring(f)][:-1]; a = area(q); cx, cz = np.mean([p[0] for p in q]), np.mean([p[1] for p in q]); d = math.hypot(cx, cz + 20)
    if a < 14 or d > 820 or len(q) < 3: continue
    if min(p[0] for p in q) < BX + 2 and max(p[0] for p in q) > -BX - 2 and min(p[1] for p in q) < STAND and max(p[1] for p in q) > BZ - 1: continue   # the cinema itself, and the street before it
    if STAND - 4 < cz < STAND + 130 and abs(cx - .24 * cz) < 16 + cz * .22: continue          # left open: this is where you are standing
    r = near(bigs, (cx, cz)); u = rng.random()
    known = f['properties'].get('num_floors') or (f['properties'].get('height') or 0) / 3.3; fl = 1 if a < 90 else 1 + (u > .45) if a < 160 else 2 + int(u * 3) if a < 420 else 3 + int(u * 5)
    if r < 60 and a > 180: fl += 2 + int(rng.random() * 5)
    if a > 2200: fl = min(fl, 3)
    if known: fl = int(max(1, min(40, round(known))))
    q = cv2.approxPolyDP(np.array(q, np.float32).reshape(-1, 1, 2), .45, True)[:, 0]
    if len(q) < 3: continue
    if sum((q[i][0] - q[i - 1][0]) * (q[i][1] + q[i - 1][1]) for i in range(len(q))) < 0: q = q[::-1]
    out.append((fl, q)); polys.append((q, fl))
b = [len(out)]
for fl, q in out: b += [len(q), fl]; [b.extend((int(round(x * 10)), int(round(z * 10)))) for x, z in q]
np.array(b, np.int16).tofile(f'{OUT}/town.bin'); print(len(out), 'buildings', len(b) * 2 // 1024, 'KB')
# ---- the ground, 2048 px over 1200 m
N, W = 2048, 1200.; k = N / W; P = lambda q: np.int32(np.round((np.array(q) + [W / 2, W / 2 + 20]) * k * 16)); im = np.zeros((N, N, 3), np.float32); im[:] = (.105, .155, .225)     # BGR, dry red earth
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
glow = cv2.GaussianBlur(gl, (0, 0), 4) * 1.5 + cv2.GaussianBlur(gl, (0, 0), 13) * 3.2     # light of the lamps goes into the fourth channel, upside down, and is added in the app when they are on
c = np.clip(im, 0, 1); c = np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - .055); cv2.imwrite(f'{OUT}/town.webp', np.dstack([c * 255, 255 - np.clip(glow, 0, 1) * 200]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
# ---- skyline: angle above the horizon by direction, 0 = away from the street (behind the mall), turning towards +x
H, D = np.load(f'{SRC}/horizon.npy'); sky = []
for i in range(360):
    a = math.radians(i); x, z = math.sin(a), -math.cos(a); e_, n_ = x * RX + z * NX, x * RY + z * NY; az = math.degrees(math.atan2(e_, n_)) % 360; sky.append(round(float(np.interp(az * 2, np.arange(721), np.append(H, H[0]))), 2))
R = lambda q: [round(float(z), 1) for z in q]; J = dict(runs=[dict(z=R(r['z']), w=r['w']) for r in RUNS], rail=[R(q) for q in RAIL], stand=round(float(STAND), 1), sky=sky)
if ID == 'century': J['tower'] = [[-41.4, -73.8], [-41.2, -47.6], [-19.3, -47.8], [-19.4, -74.0]]
json.dump(J, open(f'{OUT}/town.json', 'w'), separators=(',', ':')); print('stand', J['stand'], 'sky', min(sky), max(sky), 'lamps', len(lamps))
