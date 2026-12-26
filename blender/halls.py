"""The auditoriums of one cinema: CINEMA=century python3 blender/halls.py [hall ...] [--quick | --geo | --probe]. Each gets two light bakes, house
lights and a pure white screen, which the app mixes live and tints with the film, and a small sheet of the same light as felt by a seat."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
import numpy as np
T_ = tier
add = lambda a, b, k=1.: tuple(a[i] + b[i] * k for i in range(3))
def cross(a, b): return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
def unit(a): l = math.sqrt(sum(x * x for x in a)) or 1; return tuple(x / l for x in a)

class Room(Mesh):
    """Mesh builder that can also make soft, rounded things."""
    def __init__(s): super().__init__(); s.soft = set(); s.r = random.Random(4)
    def face(s, pts, m, n, uv=None):
        """A polygon turned so that it looks towards n."""
        c = cross(add(pts[1], pts[0], -1), add(pts[2], pts[0], -1))
        if sum(a * b for a, b in zip(c, n)) < 0: pts = pts[::-1]; uv = uv[::-1] if uv else None
        s.poly(pts, m, uv)
    def grid(s, P, m, U, V_, n=None, smooth=True, closed=False):
        """A sheet of points P[row][column] sharing its corners, so light runs smoothly over it. U, V_ are the pattern's metres along columns and rows."""
        R, C = len(P), len(P[0]); b = len(s.v); s.v += [V(*p) for r in P for p in r]; s.uv = s.uv; flip = False
        if n: i, j = R // 2 - (R > 1), C // 2 - (C > 1); c = cross(add(P[i][j+1], P[i][j], -1), add(P[i+1][j], P[i][j], -1)); flip = sum(a * q for a, q in zip(c, n)) < 0
        for i in range(R - 1):
            for j in range(C - 1):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q[::-1] if flip else q
                if smooth: s.soft.add(len(s.f))
                s.f.append([b + a * C + (c % (C - 1) if closed else c) for a, c in q]); s.fm.append(s.mi(m)); s.uv += [(U[c], V_[a]) for a, c in q]
    def pad(s, o, u, v, w, h, t, m, r=.022, back=.0, puff=.0):
        """An upholstered panel: corner o, directions u and v, size w by h, standing t proud, with a soft rolled edge."""
        n = unit(cross(u, v)); r = min(r, w * .3, h * .3, t); K = (0, .12, .4, 1); X = [k * r for k in K] + ([w * .5] if puff else []) + [w - k * r for k in K[::-1]]; Y = [k * r for k in K] + ([h * .5] if puff else []) + [h - k * r for k in K[::-1]]
        def d(x, y): a, b = max(0, 1 - min(x, w - x) / r), max(0, 1 - min(y, h - y) / r); q = min(1, math.hypot(a, b)); return t - r * (1 - math.sqrt(max(0, 1 - q * q))) + puff * (1 - (2 * x / w - 1) ** 2) * (1 - (2 * y / h - 1) ** 2)
        ou, ov = s.r.uniform(0, 3), s.r.uniform(0, 3); at = lambda x, y, z: add(add(add(o, u, x), v, y), n, z)
        s.grid([[at(x, y, d(x, y)) for x in X] for y in Y], m, [ou + x for x in X], [ov + y for y in Y], n)
        for (a, b), k in ((((0, 0), (w, 0)), v), (((w, h), (0, h)), v), (((0, h), (0, 0)), u), (((w, 0), (w, h)), u)): sg = -1 if (a[0] == b[0] == 0) or (a[1] == b[1] == 0) else 1; s.face([at(*a, back), at(*b, back), at(*b, d(*b)), at(*a, d(*a))], m, tuple(sg * x for x in k))
    def slab(s, P, n, t, r, m):
        """Any flat convex shape as a padded board with a rolled edge."""
        c = tuple(sum(p[i] for p in P) / len(P) for i in range(3)); L = len(P); q = cross(add(P[1], P[0], -1), add(P[2], P[0], -1)); P = P if sum(a * b for a, b in zip(q, n)) > 0 else P[::-1]
        def ins(d, z):
            out = []
            for i in range(L):
                p, a, b = P[i], unit(add(P[i - 1], P[i], -1)), unit(add(P[(i + 1) % L], P[i], -1)); bi = add(a, b); s_ = math.sqrt(max(1e-4, (1 - sum(x * y for x, y in zip(a, b))) / 2)); out.append(add(add(p, unit(bi), d / s_), n, z))
            return out
        rings = [ins(0, 0), ins(0, t - r), ins(r * .3, t - r * .3), ins(r, t)]
        for a, b in zip(rings, rings[1:]):
            for i in range(L): j = (i + 1) % L; s.poly([a[i], a[j], b[j], b[i]], m)
        s.poly(rings[-1], m)
    def tube(s, P, r, m, k=8, squash=1.):
        """A round rail along a line of points."""
        rows = []; u = [0.]
        for i, p in enumerate(P):
            d = unit(add(P[min(i + 1, len(P) - 1)], P[max(i - 1, 0)], -1)); a = unit(cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0))); b = cross(a, d); rows.append([add(add(p, a, math.cos(t * 6.2832 / k) * r), b, math.sin(t * 6.2832 / k) * r * squash) for t in range(k)] )
            if i: u.append(u[-1] + math.dist(P[i - 1], p))
        for R_ in rows: R_.append(R_[0])
        s.grid(rows, m, [j * r * 6.2832 / k for j in range(k + 1)], u, unit(add(rows[len(P)//2-1][k//2-1], P[len(P)//2-1], -1)))
        for e, sg in ((0, -1), (-1, 1)): d = unit(add(P[1], P[0], -1) if e == 0 else add(P[-1], P[-2], -1)); s.face(rows[e][:-1], m, tuple(sg * x for x in d))
    def disc(s, c, n, r, m, k=14, inner=0., uv=False):
        a = unit(cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0))); b = cross(a, n); pt = lambda q, i: add(add(c, a, math.cos(i / k * 6.2832) * q), b, math.sin(i / k * 6.2832) * q)
        if inner: [s.face([pt(r, i), pt(r, i + 1), pt(inner, i + 1), pt(inner, i)], m, n) for i in range(k)]
        else: s.face([pt(r, i) for i in range(k)], m, n, [(math.cos(i / k * 6.2832), math.sin(i / k * 6.2832)) for i in range(k)] if uv else None)
    def build(s, name):
        o = super().build(name)
        for i in s.soft: o.data.polygons[i].use_smooth = True
        return o

def lamp(kind, p, to, watts, col, size=.06, angle=70, blend=.6, shape=None):
    l = bpy.data.lights.new('house', kind); l.energy = watts; l.color = hexlin(col); o = bpy.data.objects.new('house', l); bpy.context.collection.objects.link(o); o.location = V(*p); o.rotation_euler = V(*to).to_track_quat('-Z', 'Y').to_euler()
    if kind == 'SPOT': l.shadow_soft_size = size; l.spot_size = math.radians(angle); l.spot_blend = blend
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = shape or (size, size)
    return o
GLYPH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
def cell(c): i = GLYPH.index(c); x, y = i % 16 * 64 / 1024, i // 16 * 64 / 512; return [(x, 1 - y - .125), (x + .0625, 1 - y - .125), (x + .0625, 1 - y), (x, 1 - y)]
EXIT = [(0, 1 - 384 / 512), (384 / 1024, 1 - 384 / 512), (384 / 1024, 1 - 192 / 512), (0, 1 - 192 / 512)]

def build(h):
    st = h['look']; style = h.get('style', 'panels'); tier = lambda r: T_(r, h); d = hall_dims(h); W, L, top = d['W'] / 2, d['L'], d['top']; H = h['height']; r_ = random.Random(3)
    dye = lambda n, c: mat(n, st.get(n, c)); wall, panel, panel2, carpet, ceil, drape, cloud, wood = dye('wall', ''), dye('panel', ''), dye('panel2', '#3a3c42'), dye('carpet', ''), dye('ceil', ''), dye('drape', ''), dye('cloud', '#55565a'), dye('wood', '#6b4a30')
    black, dark, metal, brass, grille, plaster = mat('black', '#0b0b0d'), mat('dark', '#1b1c20'), mat('metal', '#8b8f96'), mat('brass', '#a08048'), mat('grille', '#101114'), mat('plaster', st.get('plaster', '#b8ad98')); booth = mat('booth', '#1a222c'); mark = mat('mark', '#777777'); sign = mat('sign', '#1f9a58', emit=1.4); red = mat('hred', '#a11e18')
    wash = mat('wash', st['wash'], emit=34); step = mat('step', '#ffcf9a', emit=9); down = mat('down', '#ffe2bd', emit=9); cove = mat('hcove', st.get('cove', '#ffcf9a'), emit=9)
    m = Room(); R = h['curve']; cz = lambda x: x * x / (2 * R); n = 32; xs = [-W + 2 * W * i / n for i in range(n + 1)]; rows = h['rows']; rd = h['rowDepth']; UP = (0, 1, 0); DN = (0, -1, 0)
    front = lambda r: h['firstRow'] + r * rd - .42    # z of the riser in front of row r (before the curve)
    row = lambda z: max(0, min(rows - 1, int((z - front(0)) / rd))) if z > front(1) else 0
    fy = lambda z: tier(row(z)); slope = lambda z: 0 if z < front(1) else min(top, tier(1) + (z - front(1)) / rd * (tier(rows - 1) - tier(1)) / max(1, rows - 2))
    # floor: stepped and gently curved, every step with a ribbed metal nosing, a step light and the letter of its row at the aisles
    for i in range(n):
        a, b = xs[i], xs[i + 1]; m.poly([(a, 0, front(1) - cz(a)), (b, 0, front(1) - cz(b)), (b, 0, 0), (a, 0, 0)], carpet)
        for r in range(1, rows):
            y0, y1 = tier(r - 1), tier(r); za, zb = front(r) - cz(a), front(r) - cz(b); m.poly([(b, y0, zb), (a, y0, za), (a, y1, za), (b, y1, zb)], carpet); m.poly([(b, y1 - .032, zb - .010), (a, y1 - .032, za - .010), (a, y1 + .002, za - .010), (b, y1 + .002, zb - .010)], metal); m.poly([(b, y1 + .002, zb - .010), (a, y1 + .002, za - .010), (a, y1 + .002, za + .035), (b, y1 + .002, zb + .035)], metal)
            last = r == rows - 1; ea = L if last else front(r + 1) - cz(a); eb = L if last else front(r + 1) - cz(b); m.poly([(a, y1, ea), (b, y1, eb), (b, y1, zb), (a, y1, za)], carpet)
    xa = -d['seatsW'] / 2; aisles = []
    for bl in h['blocks'][:-1]: xa += bl * h['pitch']; aisles.append((xa, xa + h['aisle'])); xa += h['aisle']
    for (a, b) in aisles:
        mid = (a + b) / 2
        for r in range(1, rows):
            y0, y1 = tier(r - 1), tier(r); z = front(r) - cz(mid); ys = [y1]
            if y1 - y0 > .2: ys.append((y0 + y1) / 2); m.box(a + .03, b - .03, y0, ys[1], z - .34, z, carpet, 'bk'); m.box(a + .03, b - .03, ys[1] - .03, ys[1] + .002, z - .35, z - .31, metal, 'b')
            for y, zz in zip(ys, (z - .012, z - .352)): m.box(a + .06, b - .06, y - .046, y - .036, zz - .004, zz, step, 'fb')      # a thin line of light under the lip
            if r < rows: s_ = 1 if mid <= 0 else -1; c = b - .16 if mid <= 0 else a + .16; m.poly([(c - .05, y1 + .004, z + .20), (c + .05, y1 + .004, z + .20), (c + .05, y1 + .004, z + .10), (c - .05, y1 + .004, z + .10)], mark, cell(GLYPH[r]))
    # walls. Each style is its own hall
    xl, zl = lamps(h); hs = lambda sx, y, z, t=0: (sx * (W - t), y, z)
    N = lambda sx: (-sx, 0, 0)
    def pad(sx, z0, z1, y0, y1, t, mm, back=0., r=.022, puff=0.):     # wall panel, whichever side
        o, u = (hs(sx, y0, z1), (0, 0, -1)) if sx > 0 else (hs(sx, y0, z0), (0, 0, 1)); u = u if cross(u, UP)[0] * -sx > 0 else tuple(-q for q in u); o = o if u[2] * (1 if o[2] == z0 else -1) > 0 else hs(sx, y0, z0 if o[2] == z1 else z1); m.pad(o, u, UP, z1 - z0, y1 - y0, t, mm, r, back, puff)
    def strip(sx, z0, z1, y0, y1, t, mm=None):       # a line of light on the wall, hidden behind what stands in front of it
        x = sx * (W - t); m.box(*sorted((x, x + sx * .012)), y0, y1, z0, z1, mm or wash, 'l' if sx < 0 else 'r')
    def bracket(sx, y, z, col, w=130, up=True):       # up-and-down wall light, thrown close to the wall
        x = sx * W; a, b = sorted((x - sx * .03, x - sx * .15)); m.box(a, b, y - .15, y + .15, z - .055, z + .055, metal); m.box(*sorted((x, x - sx * .03)), y - .06, y + .06, z - .035, z + .035, dark)
        for q in (1, -1) if up else (-1,): m.disc((x - sx * .09, y + q * .151, z), (0, q, 0), .038, down, 10, uv=True); lamp('SPOT', (x - sx * .10, y + q * .17, z), (sx * .22, q, 0), w, col, .03, 84, .9)
    def speaker(sx, y, z, k=1.):       # surround speaker on its bracket, tilted down at the seats
        w, hh, dd = .20 * k, .27 * k, .24 * k; x = sx * (W - .10); c, s_ = math.cos(.24), math.sin(.24); q = lambda a, b, e: (x - sx * (a * c + b * s_ * -1 + .02), y + b * c - a * s_, z + e)
        f = [q(dd, b, e) for b, e in ((-hh, -w), (-hh, w), (hh, w), (hh, -w))]; g = [q(0, b, e * .72) for b, e in ((-hh, -w), (-hh, w), (hh, w), (hh, -w))]; pr = [q(dd + .018, b * .96, e * .94) for b, e in ((-hh, -w), (-hh, w), (hh, w), (hh, -w))]
        m.face(pr, grille, (-sx, -.2, 0), [(p[2], p[1]) for p in pr]); cen = tuple(sum(p[i] for p in f + g) / 8 for i in range(3))
        for i in range(4): j = (i + 1) % 4; mid = tuple((f[i][t] + g[j][t]) / 2 for t in range(3)); m.face([f[i], f[j], g[j], g[i]], black, add(mid, cen, -1)); m.face([f[i], f[j], pr[j], pr[i]], black, (-sx, 0, 0))
        m.box(*sorted((sx * W, sx * (W - .14))), y - .05, y + .05, z - .03, z + .03, metal, 'l' if sx < 0 else 'r'); m.box(*sorted((sx * W, sx * (W - .012))), y - .10, y + .10, z - .07, z + .07, metal, 'l' if sx < 0 else 'r')
    Z0, Z1 = 1.5, L - .25; bay = lambda w: (max(3, round((Z1 - Z0) / w)), (Z1 - Z0) / max(3, round((Z1 - Z0) / w)))
    seam = lambda sx, w=1.4, y1=H: [m.box(*sorted((sx * W, sx * (W - .004))), 0, y1, z - .004, z + .004, black, 'tb') for z in np.arange(Z0, L, w)]
    for sx in (-1, 1):
        m.face([hs(sx, -.05, 0), hs(sx, -.05, L), hs(sx, H, L), hs(sx, H, 0)], wall, N(sx))
        doors = []
        if style == 'panels':       # stepped fabric panels with light leaking from behind them
            k, w = bay(2.05); seam(sx)
            for i in range(k):
                z0, z1 = Z0 + i * w + .12, Z0 + (i + 1) * w - .12; y0 = fy(z0) + 1.12; y1 = min(H - 1.0, y0 + 2.35 + (0, 1.35, .6, 1.9, .25)[i % 5]); q = (z1 - z0) / 3
                for j in range(3): pad(sx, z0 + j * q + .006, z0 + (j + 1) * q - .006, y0, y1, .17, panel if (i * 3 + j) % 7 else panel2, .07)
                for z in (z0 + .075, z1 - .087): strip(sx, z, z + .012, y0 + .08, y1 - .08, .03)
                strip(sx, z0 + .08, z1 - .08, y1 - .09, y1 - .078, .03)
                if i % 2 == 1: speaker(sx, min(H - .75, y1 + .45), (z0 + z1) / 2)
        elif style == 'ribs':       # padded half-round ribs, floor to ceiling, in groups between warm wall lights
            k, w = bay(3.1)
            for i in range(k):
                z0 = Z0 + i * w; nr = int((w - .75) / .20); y0 = slope(z0 + w / 2) - .6
                for j in range(nr):
                    c = z0 + .42 + j * .20; P = [[hs(sx, y, c + .098 * math.cos(a) * -1, .02 + .085 * math.sin(a)) for a in np.linspace(0, math.pi, 7)] for y in (y0, H - .35)]; m.grid(P, panel, [c + .05 * q for q in range(7)], [y0, H - .35], N(sx))
                m.box(*sorted((sx * W, sx * (W - .05))), y0, H - .3, z0 + .27, z0 + .30, wood); m.box(*sorted((sx * W, sx * (W - .05))), y0, H - .3, z0 + .42 + nr * .20 - .06, z0 + .42 + nr * .20 - .03, wood); bracket(sx, fy(z0 + .05) + 2.35, z0 + .05, '#ffc890')
                if i % 2 == 1: speaker(sx, H - 1.25, z0 + .05)
            bracket(sx, fy(Z1) + 2.35, Z1, '#ffc890')
        elif style == 'tilt':       # square cushions set at angles, each with its own halo
            k, w = bay(1.72); seam(sx, 1.72)
            for i in range(k):
                for j in range(2):
                    c = Z0 + (i + .5) * w; y = fy(c) + 2.05 + j * 1.75; a = (.21, -.17, .10, -.24, .15)[(i * 2 + j) % 5]; s_ = .66
                    if y + .9 > H - .5: continue
                    u = (0, math.sin(a), -math.cos(a)) if sx > 0 else (0, math.sin(a), math.cos(a)); v = (0, math.cos(a), math.sin(a)) if sx > 0 else (0, math.cos(a), -math.sin(a))
                    if cross(u, v)[0] * -sx < 0: u = tuple(-q for q in u)
                    o = add(add(hs(sx, y, c), u, -s_), v, -s_); m.pad(o, u, v, 2 * s_, 2 * s_, .24, panel if (i + j) % 3 else panel2, .05, .15, .02); n_ = N(sx)
                    for p, e in ((u, v), (v, u)):
                        for g in (-1, 1): c0 = add(add(hs(sx, y, c, .05), p, g * (s_ - .10)), e, -(s_ - .1)); c1 = add(c0, e, 2 * s_ - .2); t = tuple(q * .012 for q in p); m.face([c0, c1, add(c1, t), add(c0, t)], wash, n_)
                if i % 3 == 1: speaker(sx, H - .62, Z0 + i * w, .9)
        elif style == 'angles':     # Garad: blue-black fields and red shards in a frame of black battens
            m.face([hs(sx, -.05, .02, .004), hs(sx, -.05, L, .004), hs(sx, H, L, .004), hs(sx, H, .02, .004)], black, N(sx)); k, w = bay(5.4)
            pt = dict(A=(0, 0), B=(.30, 0), C=(.60, 0), D=(1, 0), E=(0, .47), F=(.24, .70), G=(.50, .36), M=(.66, .20), H=(1, .40), I=(0, 1), J=(.40, 1), K=(1, 1), O=(.70, .60), Q=(1, .72))
            for i in range(k):
                fl = i % 2; z = lambda a: Z0 + (i + (1 - a if fl else a)) * w; y = lambda a, b: slope(z(a)) + .10 + (H - .45 - slope(z(a)) - .10) * b
                for q, (names, c) in enumerate((('ABFE', panel), ('BGF', panel), ('BCMG', panel), ('CDHM', wall), ('EFJI', wall), ('FGO', wall), ('GMHO', wall), ('FOJ', wall), ('OHQ', panel), ('OQKJ', wall))):
                    P = [hs(sx, y(*pt[e]), z(pt[e][0]), .004) for e in names]; g = tuple(sum(p[t] for p in P) / len(P) for t in range(3)); Q = []
                    for j, p in enumerate(P): a, b = unit(add(P[j - 1], p, -1)), unit(add(P[(j + 1) % len(P)], p, -1)); s_ = math.sqrt(max(.02, (1 - sum(e * f for e, f in zip(a, b))) / 2)); Q.append(add(p, unit(add(a, b)), min(.055 / s_, .22)))
                    m.slab(Q, N(sx), .05 + .035 * (q % 3), .016, c)
                if i % 2 == 0: speaker(sx, min(H - .9, fy(z(.3)) + 3.7), z(.36), 1.1)
                bracket(sx, min(H - 1.4, fy(z(.72)) + 3.1), z(.80), '#e4f2ff', 120)
        elif style == 'bands':      # long horizontal cushions, two thin lines of light
            k, w = bay(2.5); m.face([hs(sx, -.05, .02, .003), hs(sx, -.05, L, .003), hs(sx, H, L, .003), hs(sx, H, .02, .003)], black, N(sx))
            for j in range(9):
                y0 = 1.15 + j * .80
                if y0 + .8 > H - .3: break
                for i in range(k): off = (j % 2) * w * .5; za, zb = max(Z0, Z0 + i * w - off) + .008, min(Z1, Z0 + (i + 1) * w - off) - .008; (zb - za > .2 and y0 > slope(zb) - .4) and pad(sx, za, zb, y0 + .012, y0 + .788, .07 + .05 * ((i * 7 + j * 5) % 3), (panel, wall, panel2, wall)[(i * 5 + j * 3) % 4], 0, .026)
            for j in (3, 6):
                y0 = 1.15 + j * .80
                if y0 < H - 1: strip(sx, max(Z0, next((z for z in np.arange(Z0, Z1, .3) if slope(z) > y0 - .7), Z1) * 0 + Z0), Z1, y0 - .006, y0 + .006, .05)
            for i in range(1, k, 2): speaker(sx, H - .75, Z0 + i * w, .95)
        elif style == 'quilt':      # small private halls: tall quilting, timber fins, a glowing ledge
            k, w = bay(.62)
            for i in range(k):
                z0 = Z0 + i * w; y0 = fy(z0 + w / 2) + 1.0
                if i % 5 == 4: [m.box(*sorted((sx * W, sx * (W - .07))), y0 - .9, H - .45, z0 + .03 + q * w / 6, z0 + .055 + q * w / 6, wood, 'b') for q in range(6)]
                else: [pad(sx, z0 + .004, z0 + w - .004, y0 + q * .72 + .003, min(H - .45, y0 + (q + 1) * .72 - .003), .085, panel, 0, .05, .02) for q in range(6) if y0 + q * .72 < H - .75]
                m.box(*sorted((sx * W, sx * (W - .11))), y0 - .05, y0 - .01, z0, z0 + w, wood); strip(sx, z0, z0 + w, y0 - .075, y0 - .063, .03, cove)
            speaker(sx, H - .62, L * .55, .7); speaker(sx, H - .62, L * .85, .7)
        elif style == 'tray':       # Alem: black fabric between slim battens, speakers, a violet line round the ceiling
            k, w = bay(1.25)
            for i in range(k): z0 = Z0 + i * w; pad(sx, z0 + .025, z0 + w - .025, max(0, slope(z0) - .5), H - 1.0, .05, panel if i % 4 else panel2, 0, .012)
            m.box(*sorted((sx * W, sx * (W - .07))), H - 1.0, H - .93, 0, L, metal, 'l' if sx < 0 else 'r'); [speaker(sx, fy(Z0 + (i + .5) * w) + 3.3, Z0 + i * w, 1.1) for i in range(1, k, 4)]
        elif style == 'stripes':    # broad coloured stripes and narrow grey ones
            k, w = bay(2.9)
            for i in range(k):
                z0 = Z0 + i * w; y0 = fy(z0 + w * .3) + .95; pad(sx, z0 + .02, z0 + w * .40, y0, H - .6, .15, panel, 0, .03); [pad(sx, z0 + w * (.44 + .115 * q), z0 + w * (.525 + .115 * q), y0, H - .6, .08, panel2, 0, .018) for q in range(4)]
                m.box(*sorted((sx * W, sx * (W - .02))), y0 - .10, y0 - .06, z0, z0 + w, metal, 'l' if sx < 0 else 'r'); bracket(sx, y0 + 1.9, z0 + w * .955, '#fff0dc', 170)
                if i % 2 == 0: speaker(sx, min(H - 1.2, y0 + 3.9), z0 + w * .955, 1.15)
        elif style == 'classic':    # the old houses: timber dado, plaster pilasters, framed cloth, globe lamps
            k, w = bay(3.9); q = [Z0 + i * .55 for i in range(int((Z1 - Z0) / .55))]
            for z0 in q: y0 = fy(z0 + .27); m.pad(*((hs(sx, y0 + .16, z0 + .50), (0, 0, -1)) if cross((0, 0, -1), UP)[0] * -sx > 0 else (hs(sx, y0 + .16, z0 + .05), (0, 0, 1))), UP, .45, 1.0, .035, wood, .012); m.box(*sorted((sx * W, sx * (W - .022))), y0, y0 + 1.30, z0, z0 + .55, wood, 'b' + ('l' if sx < 0 else 'r')); m.box(*sorted((sx * W, sx * (W - .075))), y0 + 1.30, y0 + 1.36, z0, z0 + .55, wood)
            for i in range(k + 1):
                c = Z0 + i * w; c = min(c, Z1 - .3); y0 = fy(c); a, b = sorted((sx * W, sx * (W - .16))); m.box(a, b, y0, H - .62, c - .27, c + .27, plaster, 'b'); m.box(*sorted((sx * W, sx * (W - .21))), y0, y0 + .34, c - .32, c + .32, plaster); m.box(*sorted((sx * W, sx * (W - .22))), H - .92, H - .62, c - .33, c + .33, plaster); [m.box(*sorted((sx * (W - .16), sx * (W - .175))), y0 + .5, H - 1.1, c + e - .022, c + e + .022, plaster) for e in (-.15, 0, .15)]
                y = y0 + 3.0; m.tube([hs(sx, y - .22, c, .17), hs(sx, y - .26, c, .26), hs(sx, y - .18, c, .32)], .014, brass, 6); g = hs(sx, y, c, .32); m.grid([[(g[0] + .13 * math.sin(e) * math.cos(f), g[1] + .13 * math.cos(e), g[2] + .13 * math.sin(e) * math.sin(f)) for f in np.linspace(0, 6.2832, 11)] for e in np.linspace(.05, 3.09, 7)], down, [0] * 11, [0] * 7, (-sx, 0, 0) if False else None, True); lamp('POINT', add(g, (-sx * .16, .05, 0)), (0, -1, 0), 150, '#ffc98e', .12)
                if i < k and c + w < Z1 + .1:
                    za, zb = c + .55, c + w - .55; ya, yb = max(fy(za), fy(zb)) + 1.75, H - 1.25; yb > ya + .6 and pad(sx, za, zb, ya, yb, .03, panel, 0, .01)
                    if yb > ya + .6: [m.box(*sorted((sx * W, sx * (W - .05))), *e, brass, 'l' if sx < 0 else 'r') for e in ((ya - .05, ya, za - .05, zb + .05), (yb, yb + .05, za - .05, zb + .05), (ya, yb, za - .05, za), (ya, yb, zb, zb + .05))]
                    if i % 2 == 0: speaker(sx, H - 1.75, (za + zb) / 2, 1.2)
            m.box(*sorted((sx * W, sx * (W - .30))), H - .62, H - .50, 0, L, plaster); m.box(*sorted((sx * W, sx * (W - .22))), H - .74, H - .62, 0, L, plaster); strip(sx, 1, L - .1, H - .49, H - .478, .20, cove)
        if style != 'classic':      # skirting, and a round handrail on brackets
            for z0 in np.arange(0, L, rd): z1 = min(L, z0 + rd); m.box(*sorted((sx * W, sx * (W - .018))), fy(z0) - .3, fy(z0 + .4) + .11, z0, z1, dark, 'b' + ('l' if sx < 0 else 'r'))
        za, zb = front(1), front(rows - 1) + .3; P = [hs(sx, slope(z) + .93, z, .115) for z in np.linspace(za, zb, 8)]; m.tube([hs(sx, P[0][1] - .02, za - .06, .01), hs(sx, P[0][1], za - .06, .115)] + P + [hs(sx, P[-1][1], zb + .06, .115), hs(sx, P[-1][1] - .02, zb + .06, .01)], .021, brass if style in ('classic', 'quilt') else metal, 8)
        for z in np.arange(za + .5, zb, 1.5): y = slope(z) + .93; m.tube([hs(sx, y - .08, z, 0), hs(sx, y - .075, z, .10), hs(sx, y - .02, z, .115)], .007, dark, 5); m.disc(hs(sx, y - .08, z, .006), N(sx), .032, dark, 8)
        z = .74; m.box(*sorted((sx * W, sx * (W - .03))), .55 if False else 0, 0.01, z, z + .01, dark)
        # by the screen: a way out behind a curtain, a green sign over it, and an extinguisher
        if W > 5 and style not in ('classic',):
            za, zb = 1.72, 2.72; X = .20 if style not in ('panels', 'tilt') else .27; m.box(*sorted((sx * W, sx * (W - X))), 0, 2.16, za - .06, za, dark); m.box(*sorted((sx * W, sx * (W - X))), 0, 2.16, zb, zb + .06, dark); m.box(*sorted((sx * W, sx * (W - X))), 2.10, 2.16, za - .06, zb + .06, dark)
            nn = 26; P = [[hs(sx, y, za + (zb - za) * i / nn, X - .05 + .028 * math.sin(i * 1.9) + .012 * math.sin(i * .7)) for i in range(nn + 1)] for y in (.03, 2.1)]; m.grid(P, black, [i * .055 for i in range(nn + 1)], [0, 2.1], N(sx))
            s0, s1 = (za + .2, zb - .2); q = [hs(sx, 2.27, s0, X), hs(sx, 2.27, s1, X), hs(sx, 2.57, s1, X), hs(sx, 2.57, s0, X)]; q = q if sx < 0 else [q[1], q[0], q[3], q[2]]; m.box(*sorted((sx * W, sx * (W - X + .004))), 2.25, 2.59, s0 - .02, s1 + .02, dark); m.poly(q, sign, EXIT) if cross(add(q[1], q[0], -1), add(q[3], q[0], -1))[0] * -sx > 0 else m.poly([q[1], q[0], q[3], q[2]], sign, EXIT)
    # the screen: stretched in a black frame, velvet masking around it, curtains drawn back, a low stage
    sw, sh = h['screenW'], h['screenW'] / SCREEN_RATIO; sy = h['screenY']; m.poly([(-W, 0, 0), (W, 0, 0), (W, H, 0), (-W, H, 0)], black)
    for a, b, c, e in ((-sw/2-.24, sw/2+.24, sy-.24, sy+.004), (-sw/2-.24, sw/2+.24, sy+sh-.004, sy+sh+.24), (-sw/2-.24, -sw/2+.004, sy, sy+sh), (sw/2-.004, sw/2+.24, sy, sy+sh)): m.box(a, b, c, e, .02, .11, black, 'k'); 
    for a, b, c, e in ((-sw/2-.30, sw/2+.30, sy-.30, sy-.24), (-sw/2-.30, sw/2+.30, sy+sh+.24, sy+sh+.30), (-sw/2-.30, -sw/2-.24, sy-.24, sy+sh+.24), (sw/2+.24, sw/2+.30, sy-.24, sy+sh+.24)): m.box(a, b, c, e, .02, .15, dark, 'k')
    stage = 1.35 if style in ('angles', 'classic') else .95
    if style not in ('angles', 'tray'):
        for s in (-1, 1):       # heavy cloth: deep uneven folds that pinch at the top and break at the floor
            a, b_ = sw / 2 + .30, W - .02; nf = max(14, int((b_ - a) / .028)); ph = r_.uniform(0, 6); Y = (.57, .75, H * .5, H - .55)
            P = [[(s * (a + (b_ - a) * i / nf), y, .24 + (.105, .10, .085, .06)[q] * math.sin(i * .82 + ph + .9 * math.sin(i * .13) + .25 * q) + .03 * math.sin(i * 2.3 + q)) for i in range(nf + 1)] for q, y in enumerate(Y)]; m.grid(P, drape, [i * .062 for i in range(nf + 1)], list(Y), (0, 0, 1))
        if style == 'classic': nf = 220; P = [[(-W + 2 * W * i / nf, y - (.32 * abs(math.sin(i / nf * math.pi * 9)) ** .6 if q == 0 else 0), .42 + (.05 if q < 2 else .02) * math.sin(i * .9)) for i in range(nf + 1)] for q, y in enumerate((H - 1.55, H - 1.1, H - .45))]; m.grid(P, drape, [i * .1 for i in range(nf + 1)], [0, .5, 1.1], (0, 0, 1)); m.box(-W, W, H - .5, H - .40, .35, .55, brass, 'k')
    m.box(-W, W, H - .45, H, .02, .50, dark, 'kt'); m.box(-W, W, 0, .50, 0, stage, black if style != 'classic' else wood, 'bk'); m.box(-W, W, .50, .55, 0, stage + .02, wood if style not in ('angles', 'tray') else cloud, 'bk'); m.box(-W, W, .515, .53, stage + .021, stage + .024, metal, 'k')
    if style in ('panels', 'tilt', 'ribs', 'stripes', 'quilt', 'bands'): m.box(-W + .3, W - .3, .452, .464, stage - .004, stage + .002, cove, 'kb')
    if style == 'angles':
        for x in (-sw * .22, sw * .24): a, b = x - .28, x + .28; y = .55; P = [(y, .62), (y, 1.02), (y + .30, .78), (y + .30, .62)]; m.face([(a, P[1][0], P[1][1]), (b, P[1][0], P[1][1]), (b, P[2][0], P[2][1]), (a, P[2][0], P[2][1])], grille, (0, .5, .5)); m.face([(a, P[2][0], P[2][1]), (b, P[2][0], P[2][1]), (b, P[3][0], P[3][1]), (a, P[3][0], P[3][1])], wood, UP); [m.face([(q, *P[0]), (q, *P[1]), (q, *P[2]), (q, *P[3])], wood, (g, 0, 0)) for q, g in ((a, -1), (b, 1))]
    # rear wall: doors, two projection ports with the booth behind them, fabric between
    m.poly([(W, top, L), (-W, top, L), (-W, H, L), (W, H, L)], wall); B = (0, 0, -1)
    for (a, b_) in aisles:
        m.box(a - .10, a, top, top + 2.32, L - .09, L, metal, 'f'); m.box(b_, b_ + .10, top, top + 2.32, L - .09, L, metal, 'f'); m.box(a - .10, b_ + .10, top + 2.22, top + 2.32, L - .09, L, metal, 'f'); c = (a + b_) / 2
        for q0, q1, g in ((a, c - .004, 1), (c + .004, b_, -1)): m.box(q0, q1, top + .01, top + 2.22, L - .06, L, wood, 'f'); e = q1 - .09 if g > 0 else q0 + .09; m.tube([(e, top + .85, L - .11), (e, top + 1.45, L - .11)], .013, metal, 6); w = (q0 + q1) / 2; m.box(w - .11, w + .11, top + 1.35, top + 1.85, L - .066, L - .06, booth, 'f'); m.box(q0 + .03, q1 - .03, top + .04, top + .26, L - .064, L - .06, metal, 'f')
        m.box(c - .33, c + .33, top + 2.42, top + 2.74, L - .07, L, dark, 'f'); m.poly([(c + .31, top + 2.43, L - .072), (c - .31, top + 2.43, L - .072), (c - .31, top + 2.73, L - .072), (c + .31, top + 2.73, L - .072)], sign, EXIT)
    py = min(H - .62, top + 2.95)
    for x, w in ((0, .42), (1.15, .24), (-1.15, .24)): m.box(x - w - .05, x + w + .05, py - .27, py + .27, L - .05, L, dark, 'f'); m.box(x - w, x + w, py - .22, py + .22, L - .055, L - .05, booth, 'f')
    m.disc((0, py, L - .058), B, .085, mat('lens', '#fff4e0', emit=6), 12, uv=True)
    cur = -W + .1
    for (a, b_) in aisles + [(W - .1, 0)]:
        a = a - .22 if b_ else a; k = max(1, round((a - cur) / 1.3)); q = (a - cur) / k
        for i in range(k): m.pad((cur + (i + 1) * q - .01, top + .95, L), (-1, 0, 0), UP, q - .02, min(H - .55, py - .42) - top - .95, .06, panel2 if style in ('stripes',) else wall, .012)
        cur = b_ + .22
    # overhead
    m.poly([(-W, H, 0), (W, H, 0), (W, H, L), (-W, H, L)], ceil); C = st.get('over', dict(panels='rafts', tilt='rafts', ribs='rafts', angles='lines', bands='tiles', quilt='board', tray='tray', stripes='lines', classic='coffer')[style]); yl = H - .02
    def can(x, z, y, ring=.095): m.disc((x, y - .003, z), DN, ring, metal if style in ('classic', 'quilt') else dark, 16, ring * .74); m.disc((x, y - .001, z), DN, ring * .74, down, 12, uv=True)
    if C == 'rafts':        # fabric rafts hung under a black void with its ducts
        Z = [zl[0] - (zl[1] - zl[0]) / 2 + i * (zl[1] - zl[0]) for i in range(len(zl) + 1)]; nx = len(xl) // 2 or 1
        for i in range(len(zl)):
            for j in range(nx): a, b = -W + .55 + j * (2 * W - 1.1) / nx + .12, -W + .55 + (j + 1) * (2 * W - 1.1) / nx - .12; m.pad((a, H - .46, Z[i] + .16), (1, 0, 0), (0, 0, 1), b - a, Z[i + 1] - Z[i] - .32, .05, cloud, .02) if cross((1, 0, 0), (0, 0, 1))[1] < 0 else None; [m.box(q - .006, q + .006, H - .46, H, z - .006, z + .006, metal, 'tb') for q in (a + .4, b - .4) for z in (Z[i] + .6, Z[i + 1] - .6)]
        yl = H - .516; m.tube([(-W + .30, H - .20, .6), (-W + .30, H - .20, L - .3)], .17, dark, 12); m.tube([(W - .30, H - .20, .6), (W - .30, H - .20, L - .3)], .17, dark, 12)
    if C == 'lines':        # long slim battens on a black ceiling
        for x in (-W * .52, 0, W * .52):
            for z0 in np.arange(2.2, L - 2.6, 3.4): m.box(x - .035, x + .035, H - .30, H - .235, z0, z0 + 2.4, dark, 'b'); m.box(x - .028, x + .028, H - .302, H - .295, z0 + .02, z0 + 2.38, cove, 't'); [m.box(x - .004, x + .004, H - .235, H, z - .004, z + .004, dark, 'tb') for z in (z0 + .4, z0 + 2)]
        [m.box(-W, W, H - .19, H, z - .11, z + .11, dark, 'tlr') for z in np.arange(3.7, L, 4.2)]; yl = H - .02
    if C == 'tiles': tile = mat('tile', st.get('cloud', '#55565a')); m.poly([(-W, H - .02, 1), (W, H - .02, 1), (W, H - .02, L), (-W, H - .02, L)], tile); yl = H - .026
    if C == 'board': m.pad((-W + .5, H - .20, 1.1), (1, 0, 0), (0, 0, 1), 2 * W - 1, L - 1.7, .05, cloud, .02); yl = H - .252; [m.box(*q, cove, 'b') for q in ((-W + .56, -W + .58, H - .19, H - .17, 1.2, L - .7), (W - .58, W - .56, H - .19, H - .17, 1.2, L - .7))]
    if C == 'tray':
        a, b, z0, z1 = -W * .60, W * .60, 2.0, L - 2.4; tile = mat('tile', st.get('cloud', '#55565a'))
        for q in (((-W, 0), (a, 0), (a, L), (-W, L)), ((b, 0), (W, 0), (W, L), (b, L)), ((a, 0), (b, 0), (b, z0), (a, z0)), ((a, z1), (b, z1), (b, L), (a, L))): m.face([(x, H - .38, z) for x, z in q], tile, DN)
        for p, q, g in (((a, z0), (a, z1), (1, 0, 0)), ((b, z0), (b, z1), (-1, 0, 0)), ((a, z0), (b, z0), (0, 0, 1)), ((a, z1), (b, z1), (0, 0, -1))): m.face([(p[0], H - .38, p[1]), (q[0], H - .38, q[1]), (q[0], H - .30, q[1]), (p[0], H - .30, p[1])], cloud, g); m.face([(p[0], H - .375, p[1]), (q[0], H - .375, q[1]), (q[0], H - .355, q[1]), (p[0], H - .355, p[1])], wash, g) if False else m.box(min(p[0], q[0]) - (.02 if g[0] else 0), max(p[0], q[0]) + (.02 if g[0] else 0), H - .30, H - .26, min(p[1], q[1]) - (.02 if g[2] else 0), max(p[1], q[1]) + (.02 if g[2] else 0), wash)
        yl = H - .386
    if C == 'coffer':
        for x in [0] + [s * (xl[-1] - xl[-2]) * i for i in range(1, len(xl) // 2) for s in (-1, 1)] + [-W + .16, W - .16]: m.box(x - .16, x + .16, H - .34, H, 0.4, L, plaster, 'tkf')
        for i in range(len(zl) + 1): z = zl[0] + (i - .5) * (zl[1] - zl[0]); m.box(-W, W, H - .30, H, z - .16, z + .16, plaster, 'tlr')
    inside = lambda x, z: not (C == 'tray' and abs(x) < W * .6 + .15 and 1.8 < z < L - 2.2)
    pts = [(x, z) for z in zl for x in xl]
    for x, z in pts:
        y = yl if inside(x, z) else H - .006; can(x, z, y, .13 if style == 'classic' else .095); lamp('SPOT', (x, y - .03, z), (0, -1, 0), st.get('lux', 1.) * 620 * (H / 9) ** 1.6 * (14 * 24 / (W * 2 * L) * len(pts) / 24) ** -.35, st.get('lamp', '#ffdcb4'), .05, 104, .85)
    for x in np.arange(-W + 1.9, W - 1, 3.3):      # sprinklers and grey-louvred air
        for z in np.arange(3.1, L - 1, 3.5): y = (yl if inside(x, z) else H - .01); m.cyl(x, z, y - .035, y, .012, metal, 6, cap=False); m.disc((x, y - .04, z), DN, .022, metal, 8); m.disc((x, y - .002, z), DN, .034, metal, 10)
    for x, z in [(s * W * .5, q) for s in (-1, 1) for q in np.arange(4.4, L - 2, 6.6)]:
        y = (yl if inside(x, z) else H - .01) - .004
        for q in range(4): e = .24 - q * .055; [m.face(p, metal, DN) for p in ([(x - e, y, z - e), (x + e, y, z - e), (x + e - .035, y + .02, z - e + .035), (x - e + .035, y + .02, z - e + .035)], [(x - e, y, z + e), (x + e, y, z + e), (x + e - .035, y + .02, z + e - .035), (x - e + .035, y + .02, z + e - .035)], [(x - e, y, z - e), (x - e, y, z + e), (x - e + .035, y + .02, z + e - .035), (x - e + .035, y + .02, z - e + .035)], [(x + e, y, z - e), (x + e, y, z + e), (x + e - .035, y + .02, z + e - .035), (x + e - .035, y + .02, z - e + .035)])]
    lamp('AREA', (0, H - .7, L * .5), (0, -1, 0), 60 * st.get('fill', 1.) * W * L / 90, '#ffe9d4', shape=(W * 1.7, L * .8))        # what a dozen bounces would add
    o = m.build(h['id']); s = Mesh(); s.poly([(-sw/2, sy, .06), (sw/2, sy, .06), (sw/2, sy + sh, .06), (-sw/2, sy + sh, .06)], mat('screen', '#ffffff', emit=2.6)); so = s.build('scr')
    # stand-ins so that light and shadow around the seats is right
    p = Mesh(); fab = mat('fab', h['seat'][0]); wd = min(.27, h['pitch'] * .45)
    for r in range(rows):
        x = -d['seatsW'] / 2
        for bl in h['blocks']:
            for c in range(bl):
                xc = x + (c + .5) * h['pitch']; z = h['firstRow'] + r * rd - cz(xc); y = tier(r); p.box(xc - wd, xc + wd, y + .28, y + .62, z + .17, z + .28, fab, 'b'); p.box(xc - wd, xc + wd, y + .62, y + 1.06, z + .24, z + .36, fab, 'b'); p.box(xc - wd, xc + wd, y + .32, y + .48, z - .24, z + .2, fab); p.box(xc - h['pitch'] / 2 - .03, xc - h['pitch'] / 2 + .03, y, y + .64, z - .1, z + .22, dark)
            x += bl * h['pitch'] + h['aisle']
    return o, so, p.build('proxies')

def emit(on):
    for m in bpy.data.materials:
        e = m.node_tree.nodes.get('EMIT') if m.node_tree else None
        if e and m.name != 'screen':
            if 'base' not in e: e['base'] = e.inputs[1].default_value
            e.inputs[1].default_value = e['base'] if on else 0
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = not on

NX, NZ = 16, 24; DIRS = ((0, 1, 0), (0, 0, -1), (0, 0, 1), (-1, 0, 0), (1, 0, 0))      # up, screen, back wall, left, right
def probes(h):
    """Little white cards at the height of a head, one for every direction, all over the seating."""
    d = hall_dims(h); me = Mesh(); w = mat('probe', '#ffffff'); f = lambda z: 0 if z < h['firstRow'] else sum(rise(i, h) for i in range(1, h['rows'])) * min(1, (z - h['firstRow']) / max(.1, (h['rows'] - 1) * h['rowDepth']))
    uv = []
    for k, n in enumerate(DIRS):
        a = (1, 0, 0) if n[0] == 0 else (0, 0, 1); b = cross(n, a)
        for j in range(NZ):
            for i in range(NX): c = add((((i + .5) / NX - .5) * (d['W'] - .5), f((j + .5) / NZ * d['L']) + 1.16, (j + .5) / NZ * d['L']), n, .03); q = [add(add(c, a, x * .03), b, y * .03) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; X, Y = (k * NX + i) / (5 * NX), j / NZ; e = [(X, Y), (X + 1 / (5 * NX), Y), (X + 1 / (5 * NX), Y + 1 / NZ), (X, Y + 1 / NZ)]; s = cross(add(q[1], q[0], -1), add(q[2], q[0], -1)); flip = sum(x * y for x, y in zip(s, n)) < 0; me.poly(q[::-1] if flip else q, w, e[::-1] if flip else e)
    o = me.build('probes'); o.data.uv_layers.active = o.data.uv_layers['tile']; o.data.uv_layers['tile'].active_render = True; return o
def mend(g):
    """Cards at the far ends of a curved, steep hall can sink into the steps and go black. Fill them from the rows before and behind."""
    for k in range(5):
        f = g[:, k * NX:(k + 1) * NX]; l = f.mean(2); bad = (l < .72 * np.median(l, 0)[None]) & (l < .72 * np.median(l, 1)[:, None])
        for x in range(NX):
            ok = np.flatnonzero(~bad[:, x])
            if 1 < len(ok) < len(l): f[:, x] = np.stack([np.interp(np.arange(len(l)), ok, f[ok, x, c]) for c in range(3)], 1)
    return g
def felt(h):
    a = bake(probes(h), 5 * NX * 8, 96, h['id'] + '_felt')        # square sheet; every card is 8 texels wide
    if a is None: return
    a = a[::-1]; n = a.shape[0]; g = np.stack([[a[j * n // NZ + 3:(j + 1) * n // NZ - 3, i * 8 + 2:i * 8 + 6].mean((0, 1)) for i in range(5 * NX)] for j in range(NZ)]); print('felt', [g[:, k * NX:(k + 1) * NX].mean().round(3) for k in range(5)], flush=True)
    import cv2; g = mend(g); c = (np.clip(g / 4, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8); cv2.imwrite(f"{OUT}/{h['id']}_felt.webp", c[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 101])

if __name__ == '__main__':
    quick = '--quick' in sys.argv; ids = [a for a in sys.argv if a in [h['id'] for h in HALLS]] or [h['id'] for h in HALLS]
    for h in HALLS:
        if h['id'] not in ids: continue
        t0 = __import__('time').time(); reset(); o, so, po = build(h); d = hall_dims(h); print(h['id'], len(o.data.polygons), 'faces', sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', flush=True)
        if quick:
            so.hide_render = True; preview(f"{TMP}/{h['id']}_a.png", (.4, d['top'] + 1.5, d['L'] - 1.5), (0, 2.2, 0), 78, 960, 600, 24); preview(f"{TMP}/{h['id']}_c.png", (d['W']*.15, d['top'] * .5 + 1.6, d['L'] * .62), (-d['W'], 3., d['L'] * .30), 74, 960, 600, 24); so.hide_render = False
            if '--film' in sys.argv: emit(False); preview(f"{TMP}/{h['id']}_b.png", (d['W']*.3, 3.4, 1.6), (-1, 2.5, d['L']), 80, 960, 600, 24)
            continue
        if '--probe' not in sys.argv: unwrap(o)
        so.hide_render = True
        if '--probe' not in sys.argv: save(bake(o, 2048, 32, h['id'] + '_house'), h['id'] + '_house', span=8., q=88)
        felt(h)
        if '--probe' not in sys.argv: so.hide_render = False; emit(False); save(bake(o, 1024, 32, h['id'] + '_film'), h['id'] + '_film', span=2.); export([o], h['id'])
        print('DONE', h['id'], round(__import__('time').time() - t0), 's', flush=True)
