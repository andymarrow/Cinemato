"""The entrance floor of one cinema: CINEMA=century python3 blender/lobby.py [--quick | --geo], and once for all: python3 blender/lobby.py boards
Stone floor, snack counter, queue ropes, sofas, light boxes with our own posters. Writes lounge.glb and lounge.webp; colours come from "lounge" in shared/cinemas.json."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *

def boards():
    """Posters for films that do not exist, and pictures of snacks. All drawn here."""
    from PIL import Image, ImageDraw, ImageFilter
    S = 3; A = Image.new('RGB', (1024 * S, 1024 * S), '#14100e'); r = random.Random(4); W, H = 256 * S, 384 * S
    def sheet(bg): im = Image.new('RGB', (W, H), bg); return im, ImageDraw.Draw(im)
    def sky(im, a, b, y1=1.): a, b = np.array(hexlin(a)), np.array(hexlin(b)); t = np.linspace(0, 1, int(H * y1))[:, None, None]; c = (a * (1 - t) + b * t) ** (1 / 2.2) * 255; im.paste(Image.fromarray(np.broadcast_to(c, (int(H * y1), W, 3)).astype(np.uint8)), (0, 0)); return ImageDraw.Draw(im)
    def ridge(d, y, amp, col, seed, step=9): q = random.Random(seed); p = [q.uniform(0, 6) for _ in range(4)]; d.polygon([(0, H)] + [(x, H * (y + amp * (math.sin(x / W * 4 + p[0]) * .5 + math.sin(x / W * 11 + p[1]) * .3 + abs(math.sin(x / W * 23 + p[2])) * .16 + math.sin(x / W * 61 + p[3]) * .04))) for x in range(0, W + step, step)] + [(W, H)], fill=col)
    disc = lambda d, x, y, q, c: d.ellipse([W * x - W * q, H * y - W * q, W * x + W * q, H * y + W * q], fill=c)
    P = []
    im, d = sheet('#0'+'00000'); d = sky(im, '#0c1a36', '#c98a5a'); disc(d, .66, .24, .15, '#f3e3c0'); [ridge(d, y, a, c, s) for y, a, c, s in ((.52, .10, '#5a6a8c', 1), (.62, .10, '#3b4a68', 2), (.73, .08, '#22304a', 3), (.86, .05, '#0e1626', 5))]; d.polygon([(W*.28, H*.86), (W*.36, H*.80), (W*.44, H*.86)], fill='#080c14'); d.rectangle([W*.30, H*.86, W*.42, H*.92], fill='#080c14'); d.rectangle([W*.345, H*.875, W*.375, H*.90], fill='#ffcf7a'); P.append(im)
    im, d = sheet('#e4572e'); disc(d, .5, .36, .30, '#f6d08a'); d.rectangle([0, H*.52, W, H], fill='#2b1a22'); [d.polygon([(W*.5 + s*W*.006, H*.52), (W*.5 + s*W*.30, H), (W*.5 + s*W*.36, H), (W*.5 + s*W*.012, H*.52)], fill='#f6d08a') for s in (-1, 1)]; [d.rectangle([W*.5 - W*.44*t*t, H*(.52 + .48*t*t), W*.5 + W*.44*t*t, H*(.52 + .48*t*t) + H*.016*t*t], fill='#80402f') for t in [k / 14 for k in range(3, 14)]]; d.rectangle([W*.45, H*.44, W*.55, H*.53], fill='#2b1a22'); disc(d, .5, .475, .014, '#fff3d0'); P.append(im)
    im, d = sheet('#1f4a44'); [d.line([(W*(.52 + .10*math.sin(t*5 + k) * t), H*(.42 - .32*t)) for t in np.linspace(0, 1, 60)], fill='#dfe8d6', width=int(5*S - k*S)) for k in (0, 1.2, 2.4)]; disc(d, .5, .68, .24, '#16110f'); d.polygon([(W*.44, H*.42), (W*.56, H*.42), (W*.60, H*.56), (W*.40, H*.56)], fill='#16110f'); d.arc([W*.60, H*.46, W*.86, H*.68], 250, 80, fill='#16110f', width=9*S); d.polygon([(W*.30, H*.63), (W*.10, H*.52), (W*.13, H*.505), (W*.36, H*.58)], fill='#16110f'); d.rectangle([W*.34, H*.835, W*.66, H*.85], fill='#d9a441'); P.append(im)
    im, d = sheet('#101a30'); d = sky(im, '#0a1022', '#2b4a78'); q = random.Random(8)
    for k, c in enumerate(('#24406a', '#182c4c', '#0d182c')):
        x = 0
        while x < W: w = q.uniform(.09, .2) * W; h = H * q.uniform(.30, .62) * (1 - k * .2); d.rectangle([x, H - h, x + w, H], fill=c); [d.rectangle([x + w*(.18 + .28*i), H - h + H*.03*(j + 1), x + w*(.30 + .28*i), H - h + H*.03*(j + 1) + H*.012], fill='#35557f' if q.random() > .12 else '#f3c16b') for i in range(3) for j in range(9) if k < 2]; x += w + 2*S
    d.rectangle([W*.44, H*.60, W*.56, H*.68], fill='#ffce73'); disc(d, .5, .635, .018, '#1a1410'); d.rectangle([W*.482, H*.647, W*.518, H*.68], fill='#1a1410'); P.append(im)
    im, d = sheet('#d8a24a'); d.rectangle([0, 0, W, H*.56], fill='#efc97f'); disc(d, .5, .56, .34, '#c8432b'); d.rectangle([0, H*.56, W, H], fill='#8d3a2a'); [d.rectangle([W*(.5 - .34*(1 - k/11)*(.8 + .4*q.random())), H*(.575 + k*.034), W*(.5 + .34*(1 - k/11)*(.8 + .4*q.random())), H*(.575 + k*.034) + H*.011], fill='#d8653a') for k in range(10)]; d.polygon([(W*.24, H*.60), (W*.76, H*.585), (W*.68, H*.635), (W*.32, H*.64)], fill='#22120f'); disc(d, .56, .528, .026, '#22120f'); d.polygon([(W*.52, H*.545), (W*.60, H*.545), (W*.62, H*.60), (W*.50, H*.60)], fill='#22120f'); d.line([(W*.42, H*.46), (W*.66, H*.70)], fill='#22120f', width=3*S); P.append(im)
    im, d = sheet('#f0e6d2'); [d.arc([W*(.5 - q_), H*.42 - W*q_, W*(.5 + q_), H*.42 + W*q_], a, a + 230, fill=c, width=int(W*.052)) for q_, a, c in ((.42, 20, '#24365e'), (.34, 140, '#c8432b'), (.26, 260, '#d9a441'), (.18, 60, '#1f6a62'))]; disc(d, .5, .42, .07, '#16110f'); d.rectangle([W*.12, H*.84, W*.88, H*.846], fill='#16110f'); P.append(im)
    im, d = sheet('#3f8f86'); d.rectangle([0, 0, W, H*.34], fill='#f2d9a8'); [ridge(d, y, .05, c, s) for y, c, s in ((.30, '#7fb0a0', 11), (.38, '#3f8f86', 12))]; pts = [(W*(.5 + .30*math.sin(t*7.5)*(t**.8)), H*(.42 + .60*t**1.5)) for t in np.linspace(0, 1, 90)]; [d.ellipse([x - w, y - w*.5, x + w, y + w*.5], fill='#f2ead8') for (x, y), w in zip(pts, np.linspace(2*S, 34*S, 90))]; disc(d, .60, .655, .022, '#1a1a1a'); d.line([(W*.60, H*.67), (W*.59, H*.715)], fill='#c8432b', width=8*S); d.line([(W*.59, H*.71), (W*.55, H*.75)], fill='#1a1a1a', width=4*S); d.line([(W*.59, H*.71), (W*.635, H*.745)], fill='#1a1a1a', width=4*S); P.append(im)
    im, d = sheet('#5a1f2c'); [d.polygon([(W*(.5 + (.06 + .045*k)*math.sin(t*3 + k*.25)) + W*.30*(t - .3)*(k - 4)*.22, H*(.24 + .62*t)) for t in np.linspace(0, 1, 40)] + [(W*(.5 + (.06 + .045*k)*math.sin(t*3 + k*.25 + .35)) + W*.30*(t - .3)*(k - 3.2)*.22, H*(.24 + .62*t)) for t in np.linspace(1, 0, 40)], fill=('#f4ead6', '#e6d3b0', '#f4ead6', '#d9a441')[k % 4]) for k in range(9)]; disc(d, .84, .205, .055, '#1b0f0e'); P.append(im)
    for i, im in enumerate(P):
        d = ImageDraw.Draw(im); y = H * .905; [d.rectangle([W * .5 - w * W, y + k * H * .016, W * .5 + w * W, y + k * H * .016 + H * .005], fill='#efe6d4' if i not in (5,) else '#16110f') for k, w in enumerate((.20, .13))]      # credits, too small to read
        A.paste(im, ((i % 4) * W, (i // 4) * H))
    for i, (bg, fg) in enumerate((('#1b1512', '#e2b35c'), ('#16191d', '#d8d2c4'), ('#1b1512', '#d8653a'), ('#16191d', '#e2b35c'))):       # snacks on dark boards, no prices
        im = Image.new('RGB', (W, 128 * S), bg); d = ImageDraw.Draw(im); h = 128 * S; cx = W * .27
        if i == 0: d.polygon([(cx - 26*S, 52*S), (cx + 26*S, 52*S), (cx + 19*S, 108*S), (cx - 19*S, 108*S)], fill='#ece4d6'); [d.polygon([(cx + (-26 + 13*k)*S, 52*S), (cx + (-19.5 + 13*k)*S, 52*S), (cx + (-14.3 + 9.5*k)*S, 108*S), (cx + (-19 + 9.5*k)*S, 108*S)], fill='#b3261d') for k in range(4)]; [d.ellipse([cx + a*S - 7*S, 44*S + b*S - 7*S, cx + a*S + 7*S, 44*S + b*S + 7*S], fill=c) for a, b, c in [(r.uniform(-24, 24), r.uniform(-16, 6), r.choice(('#f4dfa4', '#eccb7c', '#fbeec4'))) for _ in range(60)]]
        if i == 1: [(d.polygon([(cx + o*S - 13*S, 40*S), (cx + o*S + 13*S, 40*S), (cx + o*S + 9*S, 106*S), (cx + o*S - 9*S, 106*S)], fill=c), d.rectangle([cx + o*S - 15*S, 36*S, cx + o*S + 15*S, 41*S], fill='#e8e8e8'), d.line([(cx + o*S + 2*S, 36*S), (cx + o*S + 7*S, 14*S)], fill='#d64b35', width=3*S)) for o, c in ((-20, '#7a2418'), (18, '#d58a2a'))]
        if i == 2: d.rounded_rectangle([cx - 42*S, 58*S, cx + 42*S, 90*S], 15*S, fill='#c98a45'); d.rounded_rectangle([cx - 47*S, 52*S, cx + 47*S, 70*S], 9*S, fill='#8d3524'); d.line([(cx + (t - .5)*84*S, 60*S + math.sin(t*22)*4*S) for t in np.linspace(0, 1, 60)], fill='#e9bd3a', width=4*S)
        if i == 3: d.rounded_rectangle([cx - 26*S, 50*S, cx + 22*S, 96*S], 9*S, fill='#ece6da'); d.arc([cx + 12*S, 56*S, cx + 40*S, 84*S], 270, 90, fill='#ece6da', width=6*S); d.ellipse([cx - 23*S, 45*S, cx + 19*S, 57*S], fill='#4a2c1b'); [d.arc([cx + o*S - 6*S, 14*S, cx + o*S + 6*S, 40*S], 90, 280, fill='#8b8378', width=2*S) for o in (-12, 4)]
        [d.rounded_rectangle([W*.52, (24 + k*22)*S, W*(.52 + w), (31 + k*22)*S], 3*S, fill=fg if k == 0 else '#8d877c') for k, w in enumerate((.36, .28, .33, .22))]; A.paste(im, (i * W, 2 * H))
    A = A.resize((1024, 1024), Image.LANCZOS); a = np.asarray(A).astype(np.float32); g = np.random.default_rng(1); a = a * (1 + .05 * cvb(g.normal(0, 1, (1024, 1024, 1)), 9)) + g.normal(0, 2.2, (1024, 1024, 1)); Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(os.path.join(ROOT, 'public', 'assets', 'boards.webp'), quality=84, method=6)
def cvb(x, s): import cv2; y = cv2.GaussianBlur(x, (0, 0), s); return (y / (np.abs(y).max() + 1e-6))[..., None] if y.ndim == 2 else y / (np.abs(y).max() + 1e-6)
if 'boards' in sys.argv: boards(); sys.exit()

C = HERE; BX, BZ, LV = C['half'], C['back'], C['lv']; CUT = LV + 3.4; ZL = -12.; Y = LV; W = BX - .4; P_ = C['lounge']; reset(); m = Mesh(); r = random.Random(7)
M = {k: mat(k, c) for k, c in dict(floor=P_['floor'], wall=P_['wall'], cut='#232227', rug=P_['rug'], slat=P_['slat'], top=P_['top'], brass='#a8874e', black='#1a1a1d', steel='#9a9ca0', sofa=P_['sofa'], cush=P_['cush'], corn='#efd694', red='#a8261c', cup='#d9d4ca', bottle='#6a3a20', rope=P_['rope'], skirt='#2a2624', leaf='#3f5a34', door='#2b2523', glass='#777c80').items()}
M.update(menu=mat('menu', '#ffe2bd', emit=5), poster=mat('poster', '#ffe9d0', emit=4), cove=mat('cove', '#ffc98a', emit=22), chill=mat('chill', '#eaf2ff', emit=6), bulb=mat('bulb', '#ffd9a8', emit=26), till=mat('till', '#b9d0ea', emit=1.5))
def rb(x0, x1, y0, y1, z0, z1, mm, q=.04, seg=2):
    """A box with rounded edges, for cushions and counters."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))) for v in bm.verts]; bmesh.ops.bevel(bm, geom=bm.edges[:], offset=q, segments=seg, profile=.5, affect='EDGES'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: m.poly([tuple(v.co) for v in f.verts], M[mm])
    bm.free()
def slat(x0, x1, y0, y1, z, d=.05, c=.010):
    """An upright batten with softened edges, open at the ends."""
    P = [(x0, z - d), (x0, z - c), (x0 + c, z), (x1 - c, z), (x1, z - c), (x1, z - d)]; [m.poly([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], M['slat']) for a, b in zip(P, P[1:])]
def tube(p, q, mm, n=6):
    """A pipe or rope through points."""
    R = []
    for i, a in enumerate(p):
        t = (Vector(p[min(i + 1, len(p) - 1)]) - Vector(p[max(i - 1, 0)])).normalized(); u = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); v = t.cross(u); R.append([tuple(Vector(a) + (u * math.cos(k / n * 6.2832) + v * math.sin(k / n * 6.2832)) * q) for k in range(n)])
    for a, b in zip(R, R[1:]): [m.poly([a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]], M[mm]) for k in range(n)]
def board(x0, x1, y0, y1, z, i, kind, n=(0, 0, 1)):
    """A lit panel: picture number i of the sheet. n is the way it looks."""
    u0, v0, w, h = (i % 4 / 4, i // 4 * .375, .25, .375) if kind == 'poster' else (i % 4 / 4, .75, .25, .125); uv = [(u0, 1 - v0 - h), (u0 + w, 1 - v0 - h), (u0 + w, 1 - v0), (u0, 1 - v0)]
    m.poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)] if n[2] > 0 else [(z, y0, x0), (z, y0, x1), (z, y1, x1), (z, y1, x0)] if n[0] < 0 else [(z, y0, x1), (z, y0, x0), (z, y1, x0), (z, y1, x1)], M[kind], uv)
def lightbox(c, z, i, n, w=1.0, h=1.5, y=1.05):
    if n[2]: m.box(c - w/2 - .05, c + w/2 + .05, Y + y - .05, Y + y + h + .05, z, z + .09, M['black'], 'k'); board(c - w/2, c + w/2, Y + y, Y + y + h, z + .092, i, 'poster')
    else: s = n[0]; m.box(*sorted((z, z + s * .09)), Y + y - .05, Y + y + h + .05, c - w/2 - .05, c + w/2 + .05, M['black'], 'l' if s > 0 else 'r'); board(c - w/2, c + w/2, Y + y, Y + y + h, z + s * .092, i, 'poster', n)

# ---- walls and the ways into the halls
hs = [(h, d, h['x'] - d['W'] / 2 - .02, h['x'] + d['W'] / 2 + .02, ZL - h['set'] - d['L'], ZL - h['set']) for h in HALLS for d in [hall_dims(h)]]
m.poly([(-W, LV, 0), (W, LV, 0), (W, LV, ZL), (-W, LV, ZL)], M['floor']); m.box(-BX, BX, LV, LV + .55, -.3, 0, M['wall'], 'b')
for s in (-1, 1): m.box(min(s*BX, s*W), max(s*BX, s*W), LV, CUT, BZ, 0, M['wall'], 'bt'); m.poly([(min(s*BX, s*W), CUT, 0), (max(s*BX, s*W), CUT, 0), (max(s*BX, s*W), CUT, BZ), (min(s*BX, s*W), CUT, BZ)], M['cut'])
empty = [(a, b, z0, z1) for _, _, a, b, z0, z1 in hs]; back = max([h['set'] for h in HALLS])
if back:       # a passage between the small halls to the big ones behind them
    v = next(h['via'] for h in HALLS if h['set']); zb = ZL - back; hall = (v - 1.35, v + 1.35, zb, ZL); cross = (-W, W, zb, zb + 2.7); empty += [hall, cross]
    for a, b, z0, z1 in (hall, cross): m.poly([(a, LV, z1), (b, LV, z1), (b, LV, z0), (a, LV, z0)], M['rug'])
    for i in range(4): m.box(v - 1.3, v - 1.27, LV + .1, LV + .16, ZL - 1.5 - i * 2.6, ZL - 3 - i * 2.6, M['cove'], ''); m.box(v + 1.27, v + 1.3, LV + .1, LV + .16, ZL - 1.5 - i * 2.6, ZL - 3 - i * 2.6, M['cove'], '')
X = sorted({-W, W, *[q for e in empty for q in e[:2]]}); Z = sorted({BZ, ZL, *[q for e in empty for q in e[2:]]}); pi = 0
solid = [[not any(a <= (X[i] + X[i+1]) / 2 <= b and z0 <= (Z[j] + Z[j+1]) / 2 <= z1 for a, b, z0, z1 in empty) for j in range(len(Z) - 1)] for i in range(len(X) - 1)]; F = lambda i, j: 0 <= i < len(solid) and 0 <= j < len(solid[0]) and solid[i][j]
for i in range(len(solid)):
    for j in range(len(solid[0])):
        if not solid[i][j]: continue
        a, b, c, d = X[i], X[i+1], Z[j], Z[j+1]; m.box(a, b, LV, CUT, c, d, M['wall'], 'bt' + ''.join(k for k, q in (('l', F(i-1, j)), ('r', F(i+1, j)), ('k', F(i, j-1)), ('f', F(i, j+1))) if q)); m.poly([(a, CUT, d), (b, CUT, d), (b, CUT, c), (a, CUT, c)], M['cut'])
        if d == ZL:       # the wall you walk towards: skirting, slim wooden slats, light boxes between them
            w = b - a; m.box(a, b, LV, LV + .12, d, d + .02, M['skirt'], 'kb'); n = int((w - 1.0) // 2.1)
            if w > .5: [m.box(x, x + .035, LV + .12, CUT - .02, d, d + .035, M['slat'], 'kbt') for x in np.arange(a + .05, b - .05, .12) if not any(abs(x - (a + w * (k + .5) / n)) < .62 for k in range(n))]
            for k in range(n): lightbox(a + w * (k + .5) / n, d, pi % 8, (0, 0, 1)); pi += 1
for s in (-1, 1):       # side walls
    m.box(*sorted((s * W, s * (W - .02))), LV, LV + .12, ZL, -.3, M['skirt'], 'b')
    for z in (-3.2, -9.6 if BX < 20 else -10.6): lightbox(z, s * W, pi % 8, (-s, 0, 0)); pi += 1
for h, d, a, b, z0, z1 in hs:       # low wall with a brass rail behind the last row, open at the aisles
    xa = h['x'] - d['seatsW'] / 2; op = []
    for bl in h['blocks'][:-1]: xa += bl * h['pitch']; op.append((xa, xa + h['aisle'])); xa += h['aisle']
    cur = a
    for (p, q) in op + [(b, b)]:
        if p > cur:
            m.box(cur, p, LV, LV + 1.05, z1 - .02, z1 + .22, M['black'], 'b'); [m.box(x, x + .07, LV + .10, LV + 1.03, z1 + .22, z1 + .25, M['slat'], 'kbt') for x in np.arange(cur + .03, p - .07, .12)]; m.box(cur, p, LV + 1.05, LV + 1.09, z1 - .04, z1 + .30, M['top']); m.box(cur, p, LV, LV + .10, z1 + .22, z1 + .235, M['skirt'], 'k'); m.box(cur + .05, p - .05, LV + 1.035, LV + 1.05, z1 + .262, z1 + .285, M['cove'], 't')
            tube([(cur + .1, LV + 1.17, z1 + .12), (p - .1, LV + 1.17, z1 + .12)], .018, 'brass'); [m.cyl(x, z1 + .12, LV + 1.09, LV + 1.17, .012, M['brass'], 6, cap=False) for x in np.linspace(cur + .2, p - .2, max(2, int((p - cur) / 1.6)))]
        cur = q
    for (p, q) in op: m.box(p + .05, q - .05, LV, LV + .012, z1 + .1, z1 + 2.6, M['rug'], 'b'); [rb(xx - .05, xx + .05, LV, LV + 1.12, z1 + .30, z1 + .40, 'black', .012, 1) for xx in (p, q)]
m.box(-W + .8, W - .8, LV, LV + .012, -9.4, -7.9, M['rug'], 'b')

# ---- snacks: a stone top on a slatted front, a glass case, popcorn, drinks, lit boards above the back bar
cw = min(6.4, BX * .36); y = LV; m.box(-cw, cw, y + .08, y + 1.0, -5.3, -4.52, M['black'], 'b'); m.box(-cw + .05, cw - .05, y, y + .08, -5.25, -4.60, M['skirt'], 'b'); [slat(x, x + .062, y + .10, y + .97, -4.485) for x in np.arange(-cw + .02, cw - .05, .088)]; rb(-cw - .08, cw + .08, y + 1.0, y + 1.05, -5.40, -4.40, 'top', .012, 1); m.box(-cw + .05, cw - .05, y + .975, y + .992, -4.47, -4.45, M['cove'], 't'); m.box(-cw + .1, cw - .1, y + .06, y + .078, -4.56, -4.53, M['cove'], 'k')
m.box(-cw + .4, cw - .4, y, y + 2.95, -7.6, -7.30, M['black'], 'b'); m.box(-cw + .4, cw - .4, y, y + .92, -7.30, -6.75, M['door'], 'b'); rb(-cw + .38, cw - .38, y + .92, y + .96, -7.3, -6.72, 'top', .01, 1); [m.box(x, x + .008, y + .1, y + .9, -6.752, -6.745, M['steel'], 'k') for x in np.arange(-cw + 1.0, cw - .6, .6)]
n = int((2 * cw - .8) / 1.5)
for i in range(n): a = -n * 1.5 / 2 + i * 1.5 + .03; m.box(a - .02, a + 1.46, y + 2.03, y + 2.79, -7.30, -7.24, M['black'], 'k'); board(a, a + 1.44, y + 2.05, y + 2.77, -7.238, i, 'menu')
m.box(-cw + .5, cw - .5, y + 1.86, y + 1.89, -7.30, -7.05, M['slat']); m.box(-cw + .5, cw - .5, y + 1.85, y + 1.858, -7.28, -7.26, M['cove'], 't')
for k, yy in enumerate((1.36,)): m.box(-cw + .5, cw - .5, y + yy, y + yy + .025, -7.30, -7.08, M['slat'])
x = -cw + .6
while x < cw - .7:        # cups, syrups and boxes on the back bar
    q = r.random(); base = r.choice((.96, 1.385, 1.385))
    if q < .4: [m.cyl(x + k * .085, -7.17, y + base, y + base + r.uniform(.16, .32), .036, M['cup'], 9, .042) for k in range(4)]; x += .42
    elif q < .8: [(m.cyl(x + k * .08, -7.17, y + base, y + base + .17, .030, M[r.choice(('bottle', 'red', 'leaf', 'brass'))], 9), m.cyl(x + k * .08, -7.17, y + base + .17, y + base + .25, .028, M['bottle'], 9, .011)) for k in range(5)]; x += .48
    else: m.box(x, x + .3, y + base, y + base + r.uniform(.12, .3), -7.27, -7.06, M[r.choice(('red', 'cup', 'cush'))], 'b'); x += .40
def popcorn(x):
    a, b, z0, z1 = x - .40, x + .40, -5.24, -4.62; rb(a, b, y + 1.05, y + 1.22, z0, z1, 'red', .02, 2); m.box(a + .02, b - .02, y + 1.22, y + 1.235, z0 + .02, z1 - .02, M['steel'], 'b'); [m.box(xx - .012, xx + .012, y + 1.23, y + 1.86, zz - .012, zz + .012, M['brass'], 'tb') for xx in (a + .03, b - .03) for zz in (z0 + .03, z1 - .03)]; rb(a, b, y + 1.86, y + 2.02, z0, z1, 'red', .03, 2); m.box(a + .05, b - .05, y + 1.853, y + 1.86, z0 + .05, z1 - .05, M['bulb'], 't'); m.box(a - .004, b + .004, y + 1.88, y + 1.895, z0 - .004, z1 + .004, M['brass']); N = 11; q = random.Random(x)
    g = [[(a + .04 + (b - a - .08) * i / N, y + 1.235 + max(0, .30 * math.sin(math.pi * min(1, max(0, i / N))) ** .5 * math.sin(math.pi * j / 8 * .85 + .35) + q.uniform(-.022, .022)), z0 + .04 + (z1 - z0 - .08) * j / 8) for j in range(9)] for i in range(N + 1)]
    for i in range(N):
        for j in range(8): m.poly([g[i][j], g[i][j + 1], g[i + 1][j + 1]], M['corn']); m.poly([g[i][j], g[i + 1][j + 1], g[i + 1][j]], M['corn'])
    for _ in range(110):       # single kernels, each its own lump
        i, j = q.randrange(0, N + 1), q.randrange(0, 9); c = g[i][j]; e = q.uniform(.010, .019); o_ = (c[0] * .94 + x * .06 + q.uniform(-.02, .02), c[1] + e * .4, c[2] * .94 + (z0 + z1) * .03 + q.uniform(-.02, .02)); T = [tuple(o_[k] + d[k] * e * q.uniform(.7, 1.3) for k in range(3)) for d in ((1, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -1), (0, 1, 0))]; [m.poly([T[k], T[4], T[(k + 1) % 4]][::-1], M['corn']) for k in range(4)]
    m.cyl(x, (z0 + z1) / 2, y + 1.60, y + 1.74, .12, M['steel'], 14, .14); m.cyl(x, (z0 + z1) / 2, y + 1.74, y + 1.86, .012, M['steel'], 6, cap=False)
popcorn(-cw + 1.0)
if cw > 5: popcorn(cw - 1.3)
a, b = -.95, .95; m.box(a, b, y + 1.05, y + 1.08, -5.2, -4.62, M['black']); m.box(a, b, y + 1.44, y + 1.46, -5.2, -4.70, M['steel']); m.box(a + .03, b - .03, y + 1.434, y + 1.44, -5.1, -5.08, M['chill'], 't'); [m.box(xx - .01, xx + .01, y + 1.08, y + 1.44, zz - .01, zz + .01, M['steel'], 'tb') for xx in (a + .01, b - .01) for zz in (-5.19, -4.64)]; m.box(a + .03, b - .03, y + 1.25, y + 1.262, -5.18, -4.74, M['steel'])
for k in range(13): xx = a + .1 + k * .14; [rb(xx, xx + .10, y + yy, y + yy + .055, zz, zz + .10, r.choice(('bottle', 'corn', 'red', 'brass')), .012, 1) for yy in (1.08, 1.265) for zz in (-5.1, -4.92)]      # sweets
for xx in ((-2.2, 2.2) if cw > 4.4 else (-1.6,)): m.box(xx - .10, xx + .10, y + 1.05, y + 1.07, -5.02, -4.86, M['black'], 'b'); m.box(xx - .015, xx + .015, y + 1.07, y + 1.22, -4.95, -4.92, M['black'], 'tb'); m.box(xx - .19, xx + .19, y + 1.18, y + 1.44, -4.93, -4.905, M['black']); m.box(xx - .175, xx + .175, y + 1.20, y + 1.42, -4.932, -4.931, M['till'], 'f')
for i in range(5): xx = 1.25 + i * .12; m.cyl(xx, -4.70, y + 1.05, y + 1.05 + .10 + .09 * (i % 3), .040, M['red' if i % 2 else 'cup'], 12, .052)
for i in range(3): xx = cw + .5 + i * .78 if W > cw + 4 else None; xx and (rb(xx, xx + .74, y, y + 2.02, -7.6, -6.95, 'black', .015, 1), m.box(xx + .05, xx + .69, y + .22, y + 1.90, -6.95, -6.945, M['chill'], 'k'), [(m.cyl(xx + .10 + j * .09, -6.915, y + .27 + k * .33, y + .27 + k * .33 + .17, .030, M[('bottle', 'red', 'brass', 'leaf', 'cup')[(k + i) % 5]], 6), m.cyl(xx + .10 + j * .09, -6.915, y + .44 + k * .33, y + .50 + k * .33, .026, M['bottle'], 6, .012)) for j in range(7) for k in range(5)], [m.box(xx + .05, xx + .69, y + .255 + k * .33, y + .268 + k * .33, -6.95, -6.875, M['steel'], 'k') for k in range(5)], m.box(xx + .70, xx + .715, y + .8, y + 1.4, -6.94, -6.90, M['steel']))
for s in (-1, 1): m.box(s * (cw - .5) - .03, s * (cw - .5) + .03, y + 2.89, y + 2.95, -7.3, -4.85, M['black'])      # a slim frame carries the lamps over the counter
m.box(-cw + .47, cw - .47, y + 2.89, y + 2.95, -4.91, -4.85, M['black']); k = int(cw / .8)
for i in range(k): xx = -cw + .9 + (2 * cw - 1.8) * i / (k - 1); m.cyl(xx, -4.88, y + 2.42, y + 2.89, .006, M['black'], 5, cap=False); m.cyl(xx, -4.88, y + 2.26, y + 2.42, .10, M['brass'], 16, .028); m.poly([(xx + math.cos(j / 12 * 6.2832) * .092, y + 2.265, -4.88 + math.sin(j / 12 * 6.2832) * .092) for j in range(12)], M['bulb'])
def post(x, z): m.cyl(x, z, y, y + .02, .15, M['brass'], 18, .14); m.cyl(x, z, y + .02, y + .94, .022, M['brass'], 10, cap=False); m.cyl(x, z, y + .94, y + 1.0, .034, M['brass'], 12, .022)
q = [(-cw + .6 + i * (2 * cw - 1.2) / 5, z) for z in (-2.9,) for i in range(6)]
for x, z in q: post(x, z); post(x, -1.9) if x in (q[0][0], q[-1][0]) else None
for (a, z), (b, _) in zip(q, q[1:]): tube([(a + (b - a) * t, y + .88 - .22 * (1 - (2 * t - 1) ** 2), z) for t in np.linspace(0, 1, 11)], .019, 'rope') if abs(a + b) > .6 else None
for x in (q[0][0], q[-1][0]): tube([(x, y + .88 - .15 * (1 - (2 * t - 1) ** 2), -2.9 + t) for t in np.linspace(0, 1, 9)], .019, 'rope')

# ---- places to sit
spots = (-31, -23.5, -16, 17, 24.5, 32) if ID == 'century' else [s * x for x in np.arange(12.5, BX - 6.5, 7.5) for s in (-1, 1)] if BX > 16 else []
for c in spots:
    m.box(c - 2.3, c + 2.3, y, y + .014, -6.6, -2.2, M['rug'], 'b'); m.cyl(c, -4.4, y + .014, y + .03, .24, M['black'], 20); m.cyl(c, -4.4, y + .03, y + .40, .035, M['black'], 10, cap=False); m.cyl(c, -4.4, y + .40, y + .435, .52, M['top'], 36); m.cyl(c + .2, -4.3, y + .435, y + .53, .036, M['cup'], 12, .044); m.cyl(c - .22, -4.52, y + .435, y + .60, .085, M['red'], 14, .11); m.cyl(c - .22, -4.52, y + .60, y + .625, .108, M['corn'], 14, .05)
    for zz, s in ((-5.9, 1), (-2.9, -1)):
        for q in (0, 1): rb(c - 1.27 + q * 1.27, c + q * 1.27, y + .30, y + .47, *sorted((zz - s * .20, zz + s * .44)), 'sofa', .05, 2); rb(c - 1.25 + q * 1.27, c - .02 + q * 1.27, y + .45, y + .84, *sorted((zz - s * .33, zz - s * .12)), 'sofa', .06, 2)
        rb(c - 1.45, c + 1.45, y + .12, y + .31, *sorted((zz - s * .42, zz + s * .42)), 'sofa', .03, 2); rb(c - 1.45, c + 1.45, y + .2, y + .76, *sorted((zz - s * .46, zz - s * .30)), 'sofa', .05, 2); [rb(*sorted((c + e * 1.27, c + e * 1.46)), y + .2, y + .63, *sorted((zz - s * .42, zz + s * .43)), 'sofa', .05, 2) for e in (-1, 1)]; [m.cyl(c + e * 1.3, zz + f * .32, y + .014, y + .12, .018, M['black'], 5, .024, cap=False) for e in (-1, 1) for f in (-1, 1)]
        for e in (-1, 1): rb(c + e * .95 - .2, c + e * .95 + .2, y + .47, y + .83, *sorted((zz - s * .13, zz + s * .0)), 'cush', .055, 2)
for s in (-1, 1):       # ticket desks at both ends
    c = s * (35.2 if ID == 'century' else BX - 2.8); w = 1.8 if ID == 'century' else 1.5; m.box(c - w, c + w, y + .06, y + 1.05, -8.58, -7.92, M['black'], 'b'); [slat(x, x + .062, y + .08, y + 1.02, -7.88) for x in np.arange(c - w + .02, c + w - .05, .088)]; rb(c - w - .06, c + w + .06, y + 1.05, y + 1.10, -8.66, -7.80, 'top', .012, 1); m.box(c - w + .05, c + w - .05, y + 1.028, y + 1.043, -7.87, -7.855, M['cove'], 't')
    for q in (-.7, .7): m.box(c + q - .015, c + q + .015, y + 1.1, y + 1.27, -8.35, -8.32, M['black'], 'tb'); m.box(c + q - .2, c + q + .2, y + 1.22, y + 1.49, -8.33, -8.305, M['black']); m.box(c + q - .185, c + q + .185, y + 1.24, y + 1.47, -8.332, -8.331, M['till'], 'f')

o = m.build('lounge'); only(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); print(ID, len(o.data.polygons), 'faces', sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', flush=True); world((.30, .34, .5), .10)
nx = max(4, round(2 * W / 3.4))
for i in range(nx):       # the ceiling came off with the roof, its lamps still light the floor
    for z in (-1.7, -4.0, -6.6, -10.4): l = bpy.data.lights.new('d', 'SPOT'); l.energy = 95; l.spot_size = math.radians(104); l.spot_blend = .85; l.shadow_soft_size = .09; l.color = (1, .84, .66); lo = bpy.data.objects.new('d', l); bpy.context.collection.objects.link(lo); lo.location = V(-W + 2 * W * (i + .5) / nx, LV + 3.35, z)
if '--quick' in sys.argv: preview(f'{TMP}/{ID}_l1.png', (3.5, LV + 2.6, 2.5), (-.5, LV + 1., -7), 60, 1200, 760, 24); preview(f'{TMP}/{ID}_l2.png', (cw + 9, LV + 4.6, 4), (0, LV, -9), 55, 1200, 760, 24); sys.exit()
unwrap(o, .001)
if '--geo' not in sys.argv: save(bake(o, 2048, 64, 'lounge'), 'lounge', span=8., q=86)
export([o], 'lounge'); print('DONE', ID, flush=True)
