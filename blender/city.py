"""Addis itself, for choosing a cinema: python3 blender/city.py <folder>
The folder holds building outlines (b*.seq, Overture Maps) and streets, parks and water (osm.json, OpenStreetMap).
Heights of the land come from open elevation tiles. Writes public/assets/city/: ground.webp, land.bin, blocks.bin, roads.bin."""
import sys, os, io, json, math, glob, urllib.request, re
import numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor as T
from PIL import Image
D = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/public/assets/city'
LO, LA = 38.79, 9.008; KX, KY = 111320 * math.cos(math.radians(LA)), 110600.; HX, HZ = 9500., 7000.
xz = lambda p: ((p[0] - LO) * KX, -(p[1] - LA) * KY)
# ---- land
def land(z, x0, x1, z0, z1, nx, nz):
    n = 2 ** z; tile = lambda lo, la: ((lo + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n)
    X = np.linspace(x0, x1, nx) / KX + LO; Y = LA - np.linspace(z0, z1, nz) / KY; tx = np.array([tile(a, LA)[0] for a in X]); ty = np.array([tile(LO, b)[1] for b in Y])
    a0, a1, b0, b1 = int(tx.min()), int(tx.max()), int(ty.min()), int(ty.max())
    def g(k): b = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{k[0]}/{k[1]}.png', timeout=40).read(); a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32); return k, a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
    with T(8) as p: G = dict(p.map(g, [(i, j) for i in range(a0, a1 + 1) for j in range(b0, b1 + 1)]))
    big = cv2.GaussianBlur(np.block([[G[(i, j)] for i in range(a0, a1 + 1)] for j in range(b0, b1 + 1)]), (0, 0), 1.6); u, v = np.meshgrid((tx - a0) * 256, (ty - b0) * 256)
    return cv2.remap(big, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
near = land(13, -HX, HX, -HZ, HZ, 191, 141); far = land(10, -48000, 48000, -42000, 36000, 97, 79); base = float(near[70, 95]); print('land', near.min(), near.max(), far.max(), 'base', base)
open(OUT + '/land.bin', 'wb').write(np.concatenate([(near - base).ravel(), (far - base).ravel()]).round().astype('<i2').tobytes())
# ---- one sheet for the whole city, and a sharp one around every cinema
hexc = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32) ** 2.2
C = [xz(c['at']) for c in json.load(open(ROOT + '/shared/cinemas.json'))]; IDS = [c['id'] for c in json.load(open(ROOT + '/shared/cinemas.json'))]; NEAR = 760.
ROOF = [hexc(c) for c in ('#9b9d9e', '#8b8d8f', '#a9a9a6', '#b9b6ae', '#7d6a5c', '#8a5f47', '#6e4a3a', '#8f4a37', '#5f7383', '#4f6f63', '#c6c3bb', '#77736c')]
class Sheet:
    """Plain daylight colours in three channels and the light of the lamps in the fourth, so that the app can show it at any hour."""
    def __init__(s, cx, cz, hx, hz, w): s.o = np.array([cx - hx, cz - hz]); s.k = w / (2 * hx); s.W = w; s.H = round(w * hz / hx); s.box = (cx - hx, cx + hx, cz - hz, cz + hz); z = lambda: np.zeros((s.H, s.W), np.uint8); s.foot, s.lit, s.road, s.small, s.green, s.water, s.rail, s.lamp, s.shade, s.tree, s.line_ = [z() for _ in range(11)]; s.roof = np.zeros((s.H, s.W, 3), np.uint8); s.rng = np.random.default_rng(int(abs(cx)) + 4)
    def px(s, P): return ((np.asarray(P, np.float64) - s.o) * s.k * 16).round().astype(np.int32)
    def sees(s, P): a, b = P.min(0), P.max(0); return b[0] > s.box[0] and a[0] < s.box[1] and b[1] > s.box[2] and a[1] < s.box[3]
    def building(s, P, c):
        q = s.px(P); r = s.rng; big = cv2.contourArea(P) > 260; k = r.choice(12, p=[.20, .16, .12, .10, .09, .09, .06, .04, .03, .02, .06, .03] if not big else [.10, .08, .16, .20, .02, .02, .01, .03, .06, .02, .22, .08]); col = np.clip(ROOF[k] * r.uniform(.7, 1.15), 0, 1) ** (1 / 2.2) * 255
        cv2.fillPoly(s.shade, [q + np.int32(np.array([2.2, -1.6]) * s.k * 16)], 255, cv2.LINE_AA, 4); cv2.fillPoly(s.roof, [q], col.tolist(), cv2.LINE_AA, 4); cv2.fillPoly(s.foot, [q], 255, cv2.LINE_AA, 4)
        if r.random() < .3: cv2.circle(s.lit, tuple(int(v) for v in s.px(c)), max(10, int(s.k * 1.6 * 16)), int(r.integers(60, 200)), -1, cv2.LINE_AA, 4)
        if r.random() < (.55 if s.k > .5 else .45): a = r.uniform(0, 6.28); d = math.sqrt(max(cv2.contourArea(P), 9)) * .62 + r.uniform(1, 5); cv2.circle(s.tree, tuple(int(v) for v in s.px(c + np.array([math.cos(a), math.sin(a)], np.float32) * d)), int(s.k * r.uniform(1.6, 4.2) * 16), int(r.integers(120, 255)), -1, cv2.LINE_AA, 4)
    def line(s, L, P, w, v): cv2.polylines(L, [s.px(P)], False, int(v), max(1, round(w * s.k)), cv2.LINE_AA, 4)
    def street(s, P, w, k):
        s.line(s.road if k > .35 else s.small, P, w, 255); d = np.r_[0, np.hypot(*np.diff(P, axis=0).T).cumsum()]
        if k > .6 and s.k > .5: s.line(s.line_, P, .6, 255)
        if k < .35 and s.k < .5: return
        for q in np.arange(8, d[-1], 26. if s.k > .5 else 34.):
            i = min(np.searchsorted(d, q) - 1, len(P) - 2); u = (q - d[i]) / max(d[i + 1] - d[i], .01); a, b = P[i], P[i + 1]; n = np.array([-(b - a)[1], (b - a)[0]]) / max(np.hypot(*(b - a)), .01)
            for e in ((-1, 1) if k > .6 else (1,)): cv2.circle(s.lamp, tuple(int(v) for v in s.px(a + (b - a) * u + n * e * w * .42)), max(8, int(s.k * 1.3 * 16)), 255 if k > .35 else 120, -1, cv2.LINE_AA, 4)
    def paint(s, path, q):
        near = s.k > .5; B = lambda a, r: cv2.GaussianBlur(a.astype(np.float32) / 255, (0, 0), r)[..., None]; N = lambda c, m=cv2.INTER_CUBIC: cv2.resize(s.rng.random((s.H // c, s.W // c)).astype(np.float32), (s.W, s.H), interpolation=m)[..., None]
        dens = np.clip(B(s.foot, 26 * s.k / .2156 * .5) * 2.6, 0, 1); n = N(64) * .5 + N(17) * .3 + N(5) * .2; f = s.rng.random((s.H, s.W, 1)).astype(np.float32) * (.10 if near else .06)
        img = hexc('#8a8455') * (1 - n) + hexc('#6d7142') * n; img = img + (hexc('#94806a') - img) * np.clip((N(140) - .45) * 4, 0, 1) * .8; img = img * (1 - dens) + (hexc('#9a7c62') * (.55 + .5 * n) + hexc('#7d6f63') * .35) * dens; img *= .86 + .2 * N(9) + f
        G = B(s.green, .8); img = img * (1 - G * .85) + (hexc('#4f6335') * (.6 + .8 * n)) * G * .85; g2 = np.clip((N(4) - .55) * 5, 0, 1) * G; img = img * (1 - g2 * .7) + hexc('#2c3d20') * g2 * .7; w = B(s.water, .8); img = img * (1 - w) + hexc('#4b5236') * w
        r = B(s.small, .6); img = img * (1 - r * .8) + hexc('#8e8073') * r * .8; r = B(s.road, .6); img = img * (1 - r) + hexc('#5b5a5a') * (.9 + .2 * n) * r; r = B(s.line_, .5); img = img * (1 - r * .5) + hexc('#b9b7ae') * r * .5; r = B(s.rail, .6); img = img * (1 - r) + hexc('#847c74') * r
        img *= 1 - .42 * B(s.shade, .7) * (1 - s.foot[..., None] / 255.); t = B(s.tree, .5); img = img * (1 - t) + hexc('#3f4d28') * (.5 + .9 * n) * t; r = s.foot[..., None] / 255.; img = img * (1 - r) + (s.roof.astype(np.float32) / 255) ** 2.2 * (.92 + f) * r
        L = np.minimum(B(s.lamp, 5.5 * s.k) * 9 + B(s.lamp, 1.2 * s.k) * 1.2, 1.) if near else np.minimum(B(s.lamp, 2.2) * 2.6 + B(s.lamp, .7) * .9, 1.); L = np.minimum(L + B(s.lit, .8) * .5, 1.); a = 255 - 205 * np.sqrt(L); Image.fromarray(np.dstack([(np.clip(img, 0, 1) ** (1 / 2.2) * 255), a]).astype(np.uint8)).resize((s.W if near else 3072, s.H if near else round(3072 * s.H / s.W)), Image.LANCZOS).save(path, quality=q if near else 45, method=6, alpha_quality=40)
SH = [Sheet(0, 0, HX, HZ, 4096)] + [Sheet(x, z, NEAR, NEAR, 1536) for x, z in C]
O = [e for e in json.load(open(D + '/osm.json'))['elements'] if e.get('geometry')]; segs = []
for e in O:
    t = e['tags']; P = np.array([xz((q['lon'], q['lat'])) for q in e['geometry']], np.float32); hw = t.get('highway', '').replace('_link', '')
    for s in SH:
        if not s.sees(P): continue
        if hw: w, k = dict(motorway=(15, 1), trunk=(14, 1), primary=(13, .95), secondary=(10, .7), tertiary=(8, .42)).get(hw, (6, .3)); s.street(P, w, k)
        elif t.get('railway'): s.line(s.rail, P, 5, 255)
        elif t.get('waterway'): s.line(s.water, P, 7, 190)
        else: cv2.fillPoly(s.water if t.get('natural') == 'water' else s.green, [s.px(P)], 255, cv2.LINE_AA, 4)
    if hw in ('motorway', 'trunk', 'primary', 'secondary'): segs += [(*a, *b) for a, b in zip(P, P[1:]) if np.abs(a).max() < 9000 and math.dist(a, b) > 25]
S = np.array(segs); print('segments', len(S)); open(OUT + '/roads.bin', 'wb').write(S.round().clip(-32767, 32767).astype('<i2').tobytes())
# ---- buildings
B = []; rng = np.random.default_rng(4); n = 0
for f in sorted(glob.glob(D + '/b*.seq')):
    for l in open(f, encoding='utf8'):
        j = json.loads(l.strip('\x1e\n ') or '{}'); g = j.get('geometry')
        if not g: continue
        for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            P = np.array([xz(q) for q in r[0]], np.float32); c = P.mean(0)
            if abs(c[0]) > HX or abs(c[1]) > HZ: continue
            n += 1; d = min(math.hypot(c[0] - x, c[1] - z) for x, z in C); SH[0].building(P, c)
            if d < NEAR * 1.5: [s.building(P, c) for s in SH[1:] if s.sees(P)]
            a = cv2.contourArea(P)
            if a < (64 if d < 620 else 110 if d < 1000 else 260) or d < 45: continue
            q = j['properties']; h = q.get('height') or (q.get('num_floors') or 0) * 3.4 or 0
            if not h: h = min(46., 4.5 + 3.3 * rng.gamma(1.15, 1.5) * min(1.8, a / 420)) if a < 2600 else rng.uniform(7, 24)
            (cx, cz), (w, e), an = cv2.minAreaRect(P); w, e = max(w, 5), max(e, 5); fill = math.sqrt(min(1, a / (w * e))); B.append((a * h / (260 + d) ** .95, cx, cz, w * fill, e * fill, h, math.radians(an)))
B.sort(reverse=True); B = np.array(B[:28000]); print('buildings', n, 'boxes', len(B), 'smallest', B[-1])
open(OUT + '/blocks.bin', 'wb').write(np.column_stack([B[:, 1], B[:, 2], B[:, 3] * 10, B[:, 4] * 10, B[:, 5] * 10, B[:, 6] * 1000]).round().clip(-32767, 32767).astype('<i2').tobytes())
SH[0].paint(OUT + '/ground.webp', 42); [s.paint(f'{OUT}/{i}.webp', 58) for s, i in zip(SH[1:], IDS)]
print({x: os.path.getsize(f'{OUT}/{x}') // 1024 for x in os.listdir(OUT)})
