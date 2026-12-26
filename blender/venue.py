"""The other cinemas of Addis: CINEMA=gast python3 blender/venue.py [--quick | sheet ...]
Position, street and floor plan come from shared/cinemas.json and the map; each front follows photographs of the building
where there are any (see docs/design-brief.md). Everything above the cinema floor lifts off, as at Century."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import mall as K
from mall import *
C = HERE; BX, BZ, LV, TOP = C['half'], C['back'], C['lv'], C['top']; CUT = LV + 3.4; ZL = -12.
K.COL.update(winb='#26323c', wind2='#1c2024', acpg='#a9b0b6', rend='#dcd8cc', tan='#b98a56', stucco='#eadfc6', granite='#6d6a68', tealp='#4f9a8c', terra='#a8573c', gold='#c9a13b', grass='#4c6b3a'); K.EMIT.update(led=('#c9b0ff', 2.4), board=('#cfe0ff', 3.2))
R_ = random.Random(5); parts = {k: Mesh() for k in ('mall', 'lid', 'lobby', 'site', 'glass', 'led', 'led_low', 'board')}; S = lambda y: parts['mall'] if y < LV - .01 else parts['lid']
place = dict(dolls=[], plants=[], up=[], out=[])
def split(y0, y1): return [(y0, y1)] if y1 <= LV or y0 >= LV else [(y0, LV), (LV, y1)]
def bx(x0, x1, y0, y1, z0, z1, mm, skip=''):
    """A box that is cut where the roof lifts off."""
    x0, x1 = sorted((x0, x1)); z0, z1 = sorted((z0, z1))
    q = split(y0, y1)
    for a, b in q: S(a).box(x0, x1, a, b - (.03 if len(q) > 1 and b == LV else 0), z0, z1, M[mm], skip + ('b' if len(q) > 1 and a == LV else ''))
def wall(p, y0, y1, mm, m=None):
    for (ax, az), (bx_, bz) in zip(p, p[1:]):
        for a, b in split(y0, y1): (m or S(a)).poly([(ax, a, az), (bx_, a, bz), (bx_, b, bz), (ax, b, az)], M[mm] if isinstance(mm, str) else mm)
def off(p, d):
    """The same line, d metres further out."""
    n = []
    for (ax, az), (bx_, bz) in zip(p, p[1:]): l = math.hypot(bx_ - ax, bz - az); n.append((-(bz - az) / l, (bx_ - ax) / l))
    out = []
    for i, (x, z) in enumerate(p): a, b = n[max(0, i - 1)], n[min(len(n) - 1, i)]; vx, vz = a[0] + b[0], a[1] + b[1]; k = 2 / max(vx * vx + vz * vz, .6); out.append((x + vx * k * d, z + vz * k * d))
    return out
def band(p, y0, y1, d, mm, back=0.):
    q, r = off(p, d), off(p, -back) if back else p; wall(q, y0, y1, mm); m = S(y0)
    for (a, b), (c, e) in zip(zip(q, q[1:]), zip(r, r[1:])): m.poly([(a[0], y1, a[1]), (b[0], y1, b[1]), (e[0], y1, e[1]), (c[0], y1, c[1])], M[mm]); m.poly([(c[0], y0, c[1]), (e[0], y0, e[1]), (b[0], y0, b[1]), (a[0], y0, a[1])], M[mm])
def arc(cx, cz, rx, rz, a0, a1, n): return [(cx + rx * math.sin(math.radians(a0 + (a1 - a0) * i / n)), cz + rz * math.cos(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def even(p, step):
    out = [p[0]]
    for a, b in zip(p, p[1:]): n = max(1, round(math.hypot(b[0] - a[0], b[1] - a[1]) / step)); out += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
    return out
PANE = dict(glassb='winb', dark='wind2', louvb='wind2')
def panes(p, y0, y1, mm, n=2, m=None):
    """Glass along a line with rooms behind it: n panes make one room, a floor is as high as the strip."""
    for i in range(len(p) - 1): (ax, az), (bx_, bz) = p[i], p[i+1]; (m or S(y0)).poly([(ax, y0, az), (bx_, y0, bz), (bx_, y1, bz), (ax, y1, az)], M[mm], [(i / n, y0 * 3 // 1), ((i + 1) / n - .0002, y0 * 3 // 1), ((i + 1) / n - .0002, y0 * 3 // 1 + .999), (i / n, y0 * 3 // 1 + .999)])
def curtain(p, y0, y1, fh, bay=1.6, spandrel='white', sp=.7, frame='metal', lit=.2, pane='glassb', depth=.12, sub=0):
    """Glass skin along a line: a solid band at every floor, panes that are dark or lit, thin frames."""
    p = even(p, bay); n = max(1, round((y1 - y0) / fh)); fh = (y1 - y0) / n; o = off(p, .07)
    for f in range(n):
        a = y0 + f * fh; b = a + fh
        if spandrel: band(p, a, a + sp, depth, spandrel)
        for i in range(len(p) - 1):
            pass
        for q0, q1 in split(a + (sp if spandrel else 0), b): panes(p, q0, q1, PANE.get(pane, pane))
        for i in range(0, len(o)): x, z = o[i]; S(a).box(x - .035, x + .035, a, b, z - .08, z, M[frame], 'tbk')
        for j in range(sub): y = a + sp + (fh - sp) * (j + 1) / (sub + 1); wall(off(p, .05), y - .03, y + .03, frame)
def slabs(p, y0, y1, fh, d, mm='white', t=.45):
    n = round((y1 - y0) / fh)
    for f in range(n + 1): band(p, y0 + f * (y1 - y0) / n - t / 2, y0 + f * (y1 - y0) / n + t / 2, d, mm, .3)
def light(y, *_): return parts['led_low' if y < LV else 'led']
def plate(x0, x1, y0, y1, z, mm='board'):
    parts['board'].poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], M['board']); bx(x0 - .18, x1 + .18, y0 - .18, y1 + .18, z - .45, z - .04, 'black')
def shell(mm='white', roof=True):
    m, l = parts['mall'], parts['lid']
    for s in (-1, 1): bx(s * (BX - .3), s * BX, 0, LV, BZ, 0, mm, 'tb'); bx(s * (BX - .3), s * BX, LV, TOPW, BZ, SET, mm, 'tb')
    bx(-BX, BX, 0, TOPW, BZ, BZ + .3, mm, 'tb')
    if roof: l.poly([(-BX, TOPW, SET), (BX, TOPW, SET), (BX, TOPW, BZ), (-BX, TOPW, BZ)], M['roof']); [l.box(a, a + 2.4, TOPW, TOPW + 1.4, z - 1.8, z, M['metal'], 'b') for a, z in ((-BX * .7, -14), (-BX * .2, -22), (BX * .3, -17), (BX * .6, -30))]
TOPW, SET = dict(gast=(47.6, 0), garad=(17.2, 0), alem=(40, -9), addis=(38.4, -14)).get(ID, (TOP, 0))      # height of the plain body, and how far back it starts above the cinema floor
def cap(p, y, zb, mm='roof'): q = p + [(p[-1][0], zb), (p[0][0], zb)]; S(y).poly([(x, y, z) for x, z in q], M[mm])

# ---- inside: entrance hall at street level, and the cinema floor under the roof
def entrance(x0, x1, h, z0=0., d=13.5, stairs=True, wallc='shopw', floor='stone', doors=True, doorh=2.6, frame='dark'):
    m, g = parts['mall'], parts['glass']; z1 = z0 - d; w = x1 - x0
    m.poly([(x0, .02, z0 + .3), (x1, .02, z0 + .3), (x1, .02, z1), (x0, .02, z1)], M[floor]); m.poly([(x0, h, z1), (x1, h, z1), (x1, h, z0), (x0, h, z0)], M['shopw']); m.poly([(x0, 0, z1), (x1, 0, z1), (x1, h, z1), (x0, h, z1)], M[wallc]); m.poly([(x0, 0, z0), (x0, 0, z1), (x0, h, z1), (x0, h, z0)], M[wallc]); m.poly([(x1, 0, z1), (x1, 0, z0), (x1, h, z0), (x1, h, z1)], M[wallc])
    for i in range(max(2, int(w / 3))): xx = x0 + (i + .5) * w / max(2, int(w / 3)); [m.poly([(xx - .8, h - .01, z - .12), (xx + .8, h - .01, z - .12), (xx + .8, h - .01, z + .12), (xx - .8, h - .01, z + .12)], M['warm']) for z in (z0 - 1.6, z0 - 4.6, z0 - 8.6)]
    if stairs: c = (x0 + x1) / 2; [escalator(m, c + s * 1.1, 0, min(h - .2, 5.1), z0 - 4.6, 8.2) for s in (-1, 1)]
    for i in range(max(1, int(w / 6))): xx = x0 + 1.6 + i * (w - 3.2) / max(1, int(w / 6) - 1 or 1); m.box(xx - .6, xx + .6, .8, 2.7, z1, z1 + .08, M['black'], 'k'); K.poster(m, xx - .53, xx + .53, .87, 2.63, z1 + .09)
    m.box(x0 + .8, x0 + 3.8, 0, 1.05, z0 - 4.9, z0 - 4.1, M['wood'], 'b'); m.box(x0 + .7, x0 + 3.9, 1.05, 1.1, z0 - 5, z0 - 4, M['stone'])
    if doors:
        n = max(3, round(w / 2.4))
        for i in range(n + 1): xx = x0 + i * w / n; m.box(xx - .045, xx + .045, 0, h, z0 - .1, z0 + .06, M[frame], 'tb')
        for y in {doorh, h - .06} | ({(doorh + h) / 2} if h > 4.6 else set()): m.box(x0, x1, y - .04, y + .04, z0 - .1, z0 + .06, M[frame])
        for i in range(n): c = x0 + (i + .5) * w / n; m.box(c - .015, c + .015, 0, doorh, z0 - .06, z0 + .02, M[frame], 'tb'); [m.box(c + q - .015, c + q + .015, .75, 1.75, z0 + .06, z0 + .09, M['brass']) for q in (-.12, .12)] if 0 < i < n - 1 else None
        g.poly([(x0, 0, z0), (x1, 0, z0), (x1, h, z0), (x0, h, z0)], mat('glassm', '#223344'))
def shops(x0, x1, y, h, n, kinds, z=0., dep=7.4, frame='metal', dolls=True):
    m, g = parts['mall'], parts['glass']; w = (x1 - x0) / n; r = random.Random(int(x0 * 10) + int(y))
    for i in range(n):
        a = x0 + i * w; k = kinds[i % len(kinds)]; T = Mesh(); shop(T, a, a + w, y, h, dep, k, r); m.f += [[v + len(m.v) for v in f] for f in T.f]; m.fm += [m.mi(T.mats[j]) for j in T.fm]; m.v += [q + Vector((0, -z, 0)) for q in T.v]; m.uv += T.uv
        for j in range(3): xx = a + j * w / 3; m.box(xx - (.12 if j == 0 else .03), xx + (.12 if j == 0 else .03), y, y + h, z - .14, z + (.14 if j == 0 else .03), M['white' if j == 0 else frame], 'tb')
        if dolls and k == 'fashion': place['dolls'] += [[round(a + w * q, 2), round(y + .1, 2), round(z - 1.25, 2), round(r.uniform(-.4, .4), 2)] for q in (.24, .32, .70)]
    for i in range(n): a = x0 + i * w; K.fascia(m, a + .16, a + w - .16, y + h * .765, y + h * .985, z + .09)
    m.box(x0, x1, y + h * .74 - .03, y + h * .74 + .03, z - .12, z + .03, M[frame]); g.poly([(x0, y, z - .05), (x1, y, z - .05), (x1, y + h, z - .05), (x0, y + h, z - .05)], mat('glassm', '#223344'))

def lobby():
    m = parts['lobby']; W = BX - .4; hs = [(h, d, h['x'] - d['W'] / 2 - .02, h['x'] + d['W'] / 2 + .02, ZL - h['set'] - d['L'], ZL - h['set']) for h in HALLS for d in [hall_dims(h)]]; cut = mat('cut', '#d8d4cc'); M['cut'] = cut
    m.poly([(-W, LV, 0), (W, LV, 0), (W, LV, ZL), (-W, LV, ZL)], M['stone']); m.box(-BX, BX, LV, LV + .55, -.3, 0, M['white'], 'b')
    for s in (-1, 1): m.box(min(s*BX, s*W), max(s*BX, s*W), LV, CUT, BZ, 0, M['white'], 'b')
    empty = [(a, b, z0, z1) for _, _, a, b, z0, z1 in hs]; back = max([h['set'] for h in HALLS])
    if back:       # a passage between the small halls to the big ones behind them
        v = next(h['via'] for h in HALLS if h['set']); zb = ZL - back; hall = (v - 1.35, v + 1.35, zb, ZL); cross = (-W, W, zb, zb + 2.7); empty += [hall, cross]
        for a, b, z0, z1 in (hall, cross): m.poly([(a, LV, z1), (b, LV, z1), (b, LV, z0), (a, LV, z0)], M['carpet'])
        for i in range(4): m.box(v - 1.3, v - 1.27, LV + .1, LV + .16, ZL - 1.5 - i * 2.6, ZL - 3 - i * 2.6, M['cove'], ''); m.box(v + 1.27, v + 1.3, LV + .1, LV + .16, ZL - 1.5 - i * 2.6, ZL - 3 - i * 2.6, M['cove'], '')
    X = sorted({-W, W, *[q for e in empty for q in e[:2]]}); Z = sorted({BZ, ZL, *[q for e in empty for q in e[2:]]})
    solid = [[not any(a <= (X[i] + X[i+1]) / 2 <= b and z0 <= (Z[j] + Z[j+1]) / 2 <= z1 for a, b, z0, z1 in empty) for j in range(len(Z) - 1)] for i in range(len(X) - 1)]; F = lambda i, j: 0 <= i < len(solid) and 0 <= j < len(solid[0]) and solid[i][j]
    for i in range(len(solid)):
        for j in range(len(solid[0])):
            if not solid[i][j]: continue
            a, b, c, d = X[i], X[i+1], Z[j], Z[j+1]; m.box(a, b, LV, CUT, c, d, M['white'], 'bt' + ''.join(k for k, q in (('l', F(i-1, j)), ('r', F(i+1, j)), ('k', F(i, j-1)), ('f', F(i, j+1))) if q)); m.poly([(a, CUT, d), (b, CUT, d), (b, CUT, c), (a, CUT, c)], cut)
    for h, d, a, b, z0, z1 in hs:       # low wall with a brass rail behind the last row, open at the aisles
        xa = h['x'] - d['seatsW'] / 2; op = []
        for bl in h['blocks'][:-1]: xa += bl * h['pitch']; op.append((xa, xa + h['aisle'])); xa += h['aisle']
        cur = a
        for (p, q) in op + [(b, b)]:
            if p > cur: m.box(cur, p, LV, LV + 1.05, z1 - .02, z1 + .28, M['wood'], 'b'); m.box(cur, p, LV + 1.05, LV + 1.09, z1 - .04, z1 + .30, M['brass']); m.box(cur + .05, p - .05, LV + .05, LV + .08, z1 + .28, z1 + .30, M['cove'], 'k')
            cur = q
        for (p, q) in op: m.box(p + .05, q - .05, LV, LV + .012, z1 + .1, z1 + 2.6, M['carpet'], 'b'); [m.box(xx - .035, xx + .035, LV, LV + 1.0, z1 + .38, z1 + .45, M['brass'], 'b') for xx in (p, q)]
    m.box(-W + .8, W - .8, LV, LV + .012, -9.4, -7.9, M['carpet'], 'b'); cw = min(6.4, BX * .36); y = LV
    m.box(-cw, cw, y, y + 1.0, -5.3, -4.5, M['counter'], 'b'); m.box(-cw - .1, cw + .1, y + 1.0, y + 1.06, -5.4, -4.4, M['stone']); m.box(-cw + .1, cw - .1, y + .04, y + .08, -4.5, -4.47, M['cove'], 'k'); m.box(-cw + .4, cw - .4, y, y + 2.5, -7.6, -7.25, M['black'], 'b')
    for i in range(int(cw * 3.7)): m.box(-cw + .1 + i * .53, -cw + .15 + i * .53, y + .12, y + .95, -4.5, -4.46, M['brass'], 'k')
    n = int((2 * cw - .8) / 1.97)
    for i in range(n): a = -n * 1.97 / 2 + i * 1.97 + .1; m.box(a, a + 1.75, y + 1.45, y + 2.4, -7.25, -7.22, M['menu' if i % 3 != 1 else 'screen'], 'k'); [m.box(a + .1, a + 1.2 + (k % 2) * .3, y + 1.62 + k * .17, y + 1.67 + k * .17, -7.22, -7.215, M['black'], 'k') for k in range(4)]
    for i, xx in enumerate((-cw + 1, -1.2, cw - 1.3)):
        m.box(xx - .45, xx + .45, y + 1.06, y + 1.14, -5.25, -4.65, M['red']); m.box(xx - .45, xx + .45, y + 1.75, y + 1.95, -5.25, -4.65, M['red']); m.box(xx - .40, xx + .40, y + 1.14, y + 1.48, -5.2, -4.7, M['cream'], 'b'); [m.box(xx + a * .43 - .015, xx + a * .43 + .015, y + 1.14, y + 1.75, -4.95 + b * .27 - .015, -4.95 + b * .27 + .015, M['brass'], 'tb') for a in (-1, 1) for b in (-1, 1)]; m.box(xx - .3, xx + .3, y + 1.73, y + 1.75, -5.1, -4.8, M['warm'], 't')
    for i in range(9): xx = .3 + i * .24; m.cyl(xx, -4.75, y + 1.06, y + 1.26, .05, M[['red', 'paper'][i % 2]], 10, .068)
    r = random.Random(7); xx = 12.5 if BX > 16 else 0
    while xx and xx < BX - 6.5:
        for s in (-1, 1):
            c = s * xx; m.box(c - 2.3, c + 2.3, y, y + .012, -6.6, -2.2, M['teal' if s < 0 else 'plum'], 'b'); m.cyl(c, -4.4, y, y + .38, .06, M['dark'], 10); m.cyl(c, -4.4, y + .38, y + .42, .55, M['stone'], 28); place['up'].append([round(c + 1.9, 1), -4.6, round(r.uniform(0, 6), 1), r.randrange(6)])
            for zz, q in ((-5.9, 1), (-2.9, -1)): m.box(c - 1.4, c + 1.4, y + .12, y + .42, zz - .42, zz + .42, M['fabric']); a, b = sorted((zz - q * .42, zz - q * .24)); m.box(c - 1.4, c + 1.4, y + .42, y + .80, a, b, M['fabric'], 'b'); [m.box(c + e * 1.4 - (.14 if e > 0 else 0), c + e * 1.4 + (.14 if e < 0 else 0), y + .42, y + .60, zz - .42, zz + .42, M['fabric'], 'b') for e in (-1, 1)]; [m.box(c + e * .7 - .2, c + e * .7 + .2, y + .44, y + .78, zz - q * .2 - .05, zz - q * .2 + .05, pick(r, 'mustard', 'teal', 'red', 'navy')) for e in (-1, 1)]
        xx += 7.5
    for s in (-1, 1): c = s * (BX - 2.8); m.box(c - 1.5, c + 1.5, y, y + 1.05, -8.6, -7.9, M['wood'], 'b'); m.box(c - 1.6, c + 1.6, y + 1.05, y + 1.1, -8.7, -7.8, M['stone']); m.box(c - 1.4, c + 1.4, y + .05, y + .08, -7.9, -7.88, M['cove'], 'k'); place['plants'].append([round(s * (BX - 1.3), 2), y, -1.6]); place['up'].append([round(c, 1), -7.0, 3.1 if s < 0 else 2.9, 2 + s])
    place['up'] += [[.8, -3.4, 3.1, 3], [-.4, -3.2, 2.9, 5], [cw - 2, -3.5, 3.4, 4], [-cw + 2, -6.2, 0, 1], [1.8, -6.2, .2, 0]]

# ---- the fronts
def gast():
    """A tall black glass tower dressed in vertical lines of light, a screen low on its face, a blank white flank behind."""
    global DOOR; DOOR = 5.; x0, x1 = -14.5, 9.6; E = [(9.6, 1.2), (14.5, 1.2), (14.5, -9.)]
    curtain([(x0, .4), (x1, .4)], 9.2, 47, 3.78, 1.61, 'louvb', .5, 'dark', .10, 'wing'); curtain(E, 9.2, 50, 3.4, 1.6, 'dark', .35, 'dark', .30, 'wing')
    for i in range(31):     # the light lines and the dark fins that carry them
        x = x0 + .3 + i * (x1 - x0 - .6) / 30; bx(x - .10, x + .10, 9.0, 48.2, .4, 1.25, 'acpg', 'tbk'); [light(a, b).poly([(x - .10, a, 1.27), (x + .10, a, 1.27), (x + .10, b, 1.27), (x - .10, b, 1.27)], M['led']) for a, b in split(9.2, 48.)]
    for j in range(24): y = 10.2 + j * 1.65; light(y).poly([(9.75, y, 1.36), (14.5, y, 1.36), (14.5, y + .10, 1.36), (9.75, y + .10, 1.36)], M['led']); light(y).poly([(14.66, y, 1.2), (14.66, y, -8.8), (14.66, y + .10, -8.8), (14.66, y + .10, 1.2)], M['led'])
    bx(x0 - .1, x1 + .1, 47.6, 48.6, -.4, 1.4, 'dark'); bx(9.5, 14.7, 50, 50.8, -9, 1.4, 'dark'); plate(-3.2, 8.2, 14.7, 20.1, 1.95); bx(-14.5, 14.5, 13.9, 13.96, -.3, 1.2, 'dark')
    c = (12.1, 56.5, -3.9); Q = [(9.5, 50.8, 1.4), (14.7, 50.8, 1.4), (14.7, 50.8, -9), (9.5, 50.8, -9)]; [parts['lid'].poly([Q[i], Q[(i + 1) % 4], c], M['acpg']) for i in range(4)]; parts['lid'].cyl(12.1, -3.9, 56, 62, .09, M['metal'], 8, .03)     # pointed cap over the cut corner, with its mast
    for a, b, y in ((x0, x1, 48.66), (9.5, 14.7, 50.86)): parts['led'].poly([(a, y, 1.42), (b, y, 1.42), (b, y + .16, 1.42), (a, y + .16, 1.42)], M['led'])
    bx(-14.5, 14.5, 7.6, 9.2, -.3, 2.6, 'panel'); bx(-14.5, 14.5, 7.45, 7.6, 2.2, 2.5, 'cove')
    for x in (-14.1, -5.4, 5.4, 14.1): bx(x - .4, x + .4, 0, 7.6, 1.2, 2.1, 'panel', 'tb')
    entrance(-5., 5., 7.4, 0, 13.5); shops(-13.7, -5.8, .02, 3.6, 2, ['cafe', 'tech']); shops(5.8, 13.7, .02, 3.6, 2, ['fashion', 'books']); shops(-13.7, -5.8, 4.0, 3.4, 2, ['fashion', 'home']); shops(5.8, 13.7, 4.0, 3.4, 2, ['cafe', 'fashion'])
    for s in (-1, 1): bx(s * 5.8, s * 13.7, 3.62, 4.0, -.5, .3, 'white')
    for k in range(9): y = 12 + k * 3.8; panes(even([(-14.62, -44), (-14.62, -20)], 1.5), y, y + 1.5, 'wing')         # green-blue bands on the flank
    bx(-8, 6, 50, 53, -20, -8, 'white', 'b'); return [('GAST', 'latin', 3.3, -9.3, 49.1, .9, '#ffffff'), ('CINEMA', 'latin', 1.05, 0, 8.02, 2.62, '#7dff9e')]
def garad():
    """Four open white floors as a base, a round tower of blue glass with silver bands on it, and a second block of balconies."""
    global DOOR; DOOR = 7.; f = 4.25; base = [(-48., -26.)] + arc(-36, -12, 12, 14.4, -90, 0, 8)[0:] + [(48., 2.4)]; slabs(base, 0.25, 17, f, .9, 'rend', .5)
    for k, (y, kinds) in enumerate(((.5, ['fashion', 'cafe', 'tech']), (4.75, ['cafe', 'fashion', 'home']), (9.0, ['books', 'cafe', 'fashion']))):
        shops(-34, -8, y, 3.4, 3, kinds, 1.6); shops(8, 46, y, 3.4, 4, kinds[::-1], 1.6)
    curtain(base[:9], .5, 17, f, 1.5, None, 0, 'metal', .34); curtain([(-36, 1.6), (46, 1.6)], 13.2, 16.7, 3.5, 1.5, None, 0, 'metal', .3); curtain([(-8, 1.6), (8, 1.6)], 7.2, 13.2, 3, 1.6, 'white', .5, 'metal', .3)
    for x in list(np.arange(-34, 47, 8.)): bx(x - .35, x + .35, 0, 17, 1.7, 2.9, 'slab', 'tb')
    bow = arc(-14, -14, 24, 17.5, -100, 62, 26); curtain(bow, 17.3, 50, 3.6, 1.7, 'acpg', .95, 'metal', .16); band(bow, 50, 51.5, .5, 'tan', 1.2)
    bx(7.3, 10.2, 17, 51.8, -24, 1.4, 'tan')
    for k in range(8):
        y = 17.6 + k * 3.4; bx(10.2, 20, y, y + .3, -6, 1.5, 'white'); bx(10.2, 20, y + .3, y + 1.15, 1.35, 1.45, 'glassb'); panes(even([(10.2, -1.2), (20, -1.2)], 1.63), y + .3, y + 3.4, 'winb', 2)
    bx(10.2, 20, 44.8, 46, -20, 1.5, 'white'); curtain([(20, .6), (40, .6), (40, -20)], 17.3, 41, 3.4, 1.7, 'acpg', .8, 'metal', .16); bx(20, 40.4, 41, 42.2, -20, .9, 'slab')
    cap(bow, 50.6, -30); bx(-37.6, 7.4, 17, 50.6, -30, -29.7, 'slab', 'tbf'); bx(-37.9, -37.6, 17, 50.6, -30, -12, 'slab', 'tb'); bx(7.4, 40, 17, 42, -20.3, -20, 'slab', 'tbf')
    for x in (-10.4, 10.4):      # tall columns in bands of copper and silver
        for k in range(12): (parts['mall']).cyl(x, 3.95, k * 1.43, k * 1.43 + 1.43, .42, M['tan' if k % 2 else 'metal'], 20, cap=k == 11)
    for k in (1, 2, 3):          # railings and plants along the open floors
        y = .25 + k * 4.25 + .25
        for a, b in zip(base[8:], base[9:]): bx(a[0], b[0], y + .95, y + 1.0, 3.05, 3.1, 'metal'); [bx(x - .02, x + .02, y, y + .95, 3.05, 3.09, 'metal', 'tb') for x in np.arange(a[0], b[0], 1.6)]; [place['plants'].append([round(x, 1), round(y, 2), 2.6]) for x in np.arange(a[0] + 3 + k, b[0], 17)] if y < LV else None
    plate(-9.6, 9.6, 9.2, 17.0, 4.4); entrance(-7, 7, 6.6, 1.6, 15); bx(-8, 8, 6.6, 7.3, 1.6, 4.4, 'panel'); return [('GARAD', 'latin', 2.5, -14, 51.6, 3.9, '#ffffff'), ('Multi Cinema', 'latin', 1.2, 0, 7.45, 4.45, '#ffd36b')]
def alem():
    """White stone frames on both sides, a round shaft of blue glass between them, shops and the cinema door below."""
    global DOOR; DOOR = 4.6; drum = arc(0, -9, 11.5, 11.2, -76, 76, 20)
    curtain(drum, 13.4, 44, 3.4, 1.5, 'metal', .4, 'metal', .15); band(drum, 44, 45.4, .6, 'white', 1.4); band(arc(0, -9, 9.5, 9.2, -90, 90, 16), 45.4, 49, 0, 'louvb'); band(arc(0, -9, 9.5, 9.2, -90, 90, 16), 49, 49.5, .5, 'white', 1); cap(arc(0, -9, 9.5, 9.2, -90, 90, 16), 49.4, -10); cap(drum, 45.3, -10)
    for s in (-1, 1):
        a, b = s * 10.6, s * 17.6; bx(a, b, 9.2, 40, -16, -.3, 'rend', 'b')
        for k in range(8): y = 11 + k * 3.55; panes(sorted([(s * 11.7, -.2), (s * 14.1, -.2), (s * 16.5, -.2)]), y, y + 2.3, 'winb', 2); bx(s * 11.5, s * 16.7, y - .2, y, -.3, .05, 'white'); bx(s * 14.05, s * 14.15, y, y + 2.3, -.22, -.16, 'white', 'k')
        bx(a - s * .3, b, 40, 41.2, -16, .3, 'white')
    bx(-17.6, 17.6, 9.2, 13.4, -.6, .5, 'rend'); [panes([(x - 1.0, .56), (x + 1.0, .56)], 10.1, 12.6, 'winb', 1) for x in np.arange(-15.6, 16, 2.6) if abs(x) > 8]
    bx(-17.6, 17.6, 4.3, 5.1, -.4, 1.6, 'white'); bx(-17.6, 17.6, 8.6, 9.2, -.4, .5, 'white'); shops(-17.2, -4.9, .02, 4.2, 3, ['cafe', 'fashion', 'tech']); shops(4.9, 17.2, .02, 4.2, 3, ['books', 'fashion', 'cafe']); shops(-17.2, 17.2, 5.1, 3.5, 7, ['fashion', 'cafe', 'home', 'tech'])
    entrance(-4.6, 4.6, 4.2, 0, 12, stairs=False); bx(-7.6, 7.6, 4.35, 4.75, 0, 4.2, 'black'); bx(-7.4, 7.4, 4.30, 4.35, 3.6, 4.0, 'cove')
    for i in range(10): parts['mall'].poly([(-6.6 + i * 1.42 - .15, 4.34, 1.6), (-6.6 + i * 1.42 + .15, 4.34, 1.6), (-6.6 + i * 1.42 + .15, 4.34, 1.9), (-6.6 + i * 1.42 - .15, 4.34, 1.9)], M['lamp'])
    return [('ALEM CINEMA', 'latin', 1.35, 0, 4.95, 4.0, '#ffb03a'), ('ዓለም ሲኒማ', 'eth', 1.5, 0, 10.7, .62, '#ffffff')]
def addis():
    """A white slab with small square windows, a round black and white wing on one side, a white wing with a big screen on the other."""
    global DOOR; DOOR = 8.; bx(-7, 7, 6.25, 56, -16, 3.4, 'panel'); [bx(s * 6.6, s * 7, 0, 6.25, -14, 3.4, 'panel', 'tb') for s in (-1, 1)]
    for j in range(13):
        for i in range(4):
            if j > 2: x = -4.6 + i * 3.05; bx(x - .42, x + .42, 6 + j * 3.3, 6.85 + j * 3.3, 3.4, 3.43, 'tw' if R_.random() < .28 else 'black', 'k')
    for y in np.arange(9, 56, 3.3): bx(-7.02, 7.02, y, y + .05, 3.4, 3.42, 'slab', 'k')
    left = arc(-20.5, -14, 13.5, 16.4, -90, 0, 14) + [(-7, 2.4)]
    for k in range(9):
        y = 5.2 + k * 3.7; band(left, y, y + 1.35, .5, 'panel', .4); panes(even(left, 1.6), y + 1.35, y + 3.7, 'wind2', 3); wall(off(left, .06), y + 1.9, y + 2.0, 'metal'); wall(off(left, .06), y + 2.9, y + 3.0, 'metal')
        for i, (a, b) in enumerate(zip(even(left, 1.25), even(left, 1.25)[1:])):      # rows of small square lights in the white bands
            o = off([a, b], .53); c = [(o[0][0] * .7 + o[1][0] * .3, o[0][1] * .7 + o[1][1] * .3), (o[0][0] * .3 + o[1][0] * .7, o[0][1] * .3 + o[1][1] * .7)]; wall(c, y + .45, y + .9, 'tw' if R_.random() < .22 else 'dark')
    band(left, 38.5, 39.8, .8, 'panel', 3); curtain(left, .1, 5.2, 5.1, 1.7, None, 0, 'metal', .5)
    bx(7, 34, 11, 40, -14, 1.2, 'panel', 'b'); curtain([(7, 1.4), (34, 1.4)], 24.5, 36.5, 4, 1.7, 'panel', .8, 'metal', .2); [bx(7, 34, y, y + .05, 1.2, 1.22, 'slab', 'k') for y in np.arange(12.6, 24, 1.6)]
    for z in (-3, -11): [bx(x - .25, x + .25, 40, 50, z - .25, z + .25, 'white') for x in (12, 20, 28)]; [bx(11.75, 28.25, y, y + .5, z - .25, z + .25, 'white') for y in (45, 49.5)]     # the open frame on its roof
    for x in (12, 20, 28): bx(x - .2, x + .2, 49.5, 49.95, -11, -3, 'white')
    plate(10.5, 30.5, 13.6, 22.0, 1.9); curtain([(7, .6), (34, .6)], 5.4, 11, 2.8, 1.8, 'panel', .4, 'metal', .3); curtain([(20, .6), (34, .6)], .1, 5.4, 5.3, 1.8, None, 0, 'metal', .5)
    m = parts['mall']; entrance(-6.6, 6.6, 6.2, 3.42, 16); bx(-9.6, 9.6, 6.3, 7.3, 1, 8.2, 'panel'); bx(-9.3, 9.3, 6.25, 6.3, 7.6, 8.0, 'cove'); [parts['mall'].cyl(x, 7.4, 0, 6.3, .32, M['panel'], 24, cap=False) for x in (-8.6, 8.6)]
    shops(7.4, 19.6, .05, 4.8, 3, ['cafe', 'books', 'fashion'], .9); cap(left, 39.7, -16)
    return [('አዲስ ሲኒማ', 'eth', 2.5, 0, 51.0, 3.5, '#ffffff'), ('ADDIS CINEMA', 'latin', 1.2, 0, 7.45, 8.2, '#ff5a40')]
def ambassador():
    """No photograph found: a calm sixties front in its spirit. Tall fins over a glazed foyer, a deep canopy full of bulbs, a blade sign."""
    global DOOR; DOOR = 9.; m = parts['mall']; bx(-21, 21, 5.4, 17.5, -2, -.4, 'terra', 'k'); curtain([(-17, .0), (17, .0)], 6.0, 15.4, 4.7, 1.7, 'stucco', .5, 'dark', .55)
    for i in range(21): x = -17 + i * 1.7; bx(x - .16, x + .16, 5.6, 15.9, 0, 1.7, 'stucco', 'k')
    bx(-17.6, 17.6, 15.9, 16.9, -.4, 2.0, 'stucco'); bx(-17.6, 17.6, 5.0, 5.7, -.4, 1.9, 'stucco'); bx(-21.2, 21.2, 17.3, 17.9, -4, .1, 'stucco')
    bx(-13, 13, 4.2, 4.75, -.2, 6.4, 'black'); bx(-13.05, 13.05, 4.28, 4.40, 6.4, 6.46, 'cove', 'k'); bx(-13.05, 13.05, 4.56, 4.66, 6.4, 6.46, 'cove', 'k')
    for i in range(22):
        for j in range(5): x, z = -12.3 + i * 1.17, .9 + j * 1.15; m.poly([(x - .09, 4.19, z - .09), (x + .09, 4.19, z - .09), (x + .09, 4.19, z + .09), (x - .09, 4.19, z + .09)], M['lamp'])
    entrance(-12.6, 12.6, 4.2, 0, 11.5, stairs=False, wallc='cream', frame='brass')
    for s in (-1, 1):
        bx(s * 12.9, s * 21, 0, 5.0, -1, -.1, 'granite', 'k')
        for k in range(3): x = s * (14.4 + k * 2.5); bx(x - .85, x + .85, 1.0, 3.6, -.1, .02, 'black', 'k'); K.poster(m, x - .76, x + .76, 1.1, 3.5, .03)
    bx(18.2, 19.4, 5.2, 21.5, .2, 3.6, 'black'); [m.box(-9.6 - i * .35, 9.6 + i * .35, .0, .32 - i * .16, 0, 1.0 + i * .4, M['stone'], 'b') for i in range(2)]
    return [('AMBASSADOR', 'latin', 1.5, 0, 4.95, 6.2, '#ff4a40'), ('CINEMA', 'blade', 1.35, 18.8, 19.7, 3.72, '#ff4a40')]
def ethiopia():
    """Piassa's cream front: tall windows in deep frames, a heavy cornice, arches at street level and the name on the canopy."""
    global DOOR; DOOR = 7.; m = parts['mall']; bx(-23, 23, 5.4, 15.4, -1.2, -.02, 'stucco', 'k'); bx(-9.6, 9.6, 5.4, 18.4, -1.2, .55, 'stucco', 'k')
    def window(x, y, w, h, z, lit): bx(x - w / 2 - .22, x + w / 2 + .22, y - .25, y, z, z + .36, 'white'); [bx(x + s * w / 2, x + s * (w / 2 + .22), y, y + h, z, z + .24, 'white') for s in (-1, 1)]; bx(x - w / 2 - .3, x + w / 2 + .3, y + h, y + h + .34, z, z + .42, 'white'); bx(x - w / 2, x + w / 2, y, y + h, z, z + .04, 'tw' if lit else 'glassb', 'k'); [bx(x + q - .03, x + q + .03, y, y + h, z + .04, z + .09, 'white', 'k') for q in (-w / 6, w / 6)]; [bx(x - w / 2, x + w / 2, y + h * q - .03, y + h * q + .03, z + .04, z + .09, 'white', 'k') for q in (.33, .67)]
    for i in range(5): window(-7.2 + i * 3.6, 7.4, 2.0, 7.0, .55, i in (1, 2, 3))
    for s in (-1, 1):
        for i in range(4): window(s * (11.4 + i * 3.2), 7.2, 1.5, 3.0, -.02, (i + (s > 0)) % 3 == 0); window(s * (11.4 + i * 3.2), 11.4, 1.5, 2.2, -.02, (i * 2 + (s > 0)) % 4 == 0)
        bx(s * 9.6, s * 10.1, 5.4, 18.0, -.4, .95, 'white')
        for i in range(4):      # arches
            x = s * (11.4 + i * 3.2); w = 1.15; bx(x - .0 - 1.6, x - w, 0, 5.4, -1.4, .3, 'stucco', 'k'); bx(x + w, x + 1.6, 0, 5.4, -1.4, .3, 'stucco', 'k'); n = 10
            for k in range(n):
                a, b = math.pi * k / n, math.pi * (k + 1) / n; p, q = (x + math.cos(a) * w, 3.1 + math.sin(a) * w), (x + math.cos(b) * w, 3.1 + math.sin(b) * w); m.poly([(q[0], q[1], .3), (p[0], p[1], .3), (p[0], 5.4, .3), (q[0], 5.4, .3)], M['stucco']); m.poly([(p[0], p[1], .3), (q[0], q[1], .3), (q[0], q[1], -1.4), (p[0], p[1], -1.4)], M['white'])
            m.box(x - w, x + w, 0, 4.4, -1.5, -1.4, M['cream'], 'k'); K.poster(m, x - .82, x + .82, .8, 3.3, -1.36); [m.box(x + q - .04, x + q + .04, 0, 4.4, -1.4, -1.34, M['wood'], 'k') for q in (-w, -.38, .38, w)]
        bx(s * 9.4, s * 9.8, 0, 5.4, -1.4, .9, 'stucco', 'k')
    for y, d in ((5.4, .55), (15.4, .9), (15.75, 1.25)): bx(-23.2, 23.2, y, y + .35, -1.2, d, 'white')
    bx(-23.1, 23.1, 15.6, 15.68, .9, 1.0, 'cove', 'k'); bx(-10.4, 10.4, 18.4, 18.8, -1.2, 1.3, 'white'); bx(-6, 6, 18.8, 19.8, -1.0, .7, 'stucco'); bx(-6.3, 6.3, 19.8, 20.1, -1.0, .95, 'white')
    entrance(-9.2, 9.2, 4.1, 0, 11.5, stairs=False, wallc='cream', frame='wood'); bx(-8.2, 8.2, 4.2, 4.7, 0, 4.6, 'white'); bx(-8.0, 8.0, 4.15, 4.2, 4.0, 4.4, 'cove'); bx(-8.25, 8.25, 4.7, 4.78, 4.2, 4.65, 'terra')
    for i in range(3): m.box(-8.6 - i * .4, 8.6 + i * .4, 0, .42 - i * .14, 0, 1.1 + i * .42, M['stone'], 'b')
    return [('ሲኒማ ኢትዮጵያ', 'eth', 1.7, 0, 4.95, 4.3, '#ffcf6b'), ('CINEMA ETHIOPIA', 'latin', .8, 0, 18.95, .72, '#ffffff')]

def words(items):
    out = []
    for k, (t, face, size, x, y, z, col) in enumerate(items):
        f = bpy.data.fonts.load(f"{TMP}/{'eth' if face == 'eth' else 'latin'}.ttf", check_existing=True); c = bpy.data.curves.new(f'word{k}', 'FONT'); c.align_x = 'CENTER'; c.body = '\n'.join(t) if face == 'blade' else t; c.font = f; c.size = size; c.extrude = .09; c.resolution_u = 3
        if face == 'blade': c.space_line = 1.05
        o = bpy.data.objects.new(f'word{k}', c); bpy.context.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); o.location = V(x, y, z + .1); only(o); bpy.ops.object.convert(target='MESH'); o.data.materials.clear(); o.data.materials.append(mat('sign', '#ffd9b0', emit=3)); out.append(o)
        w = [(v.co.x, v.co.y) for v in o.data.vertices]; print('sign', t.encode('ascii', 'replace').decode(), 'x', round(x + min(p[0] for p in w), 1), round(x + max(p[0] for p in w), 1), len(o.data.polygons))
    return out

if __name__ == '__main__':
    arg = sys.argv[1:]; reset(); K.M = M = mats(); globals()['M'] = M
    shell('stucco' if ID in ('ambassador', 'ethiopia') else 'white'); SG = globals()[ID](); place['signs'] = [q[-1] for q in SG]; W = words(SG); lobby(); pots = street(Mesh(), BX, DOOR); K.ground(parts['site']); k1 = min(at(TOWN['runs'][0]['z'], x) - TOWN['runs'][0]['w'] / 2 for x in range(-60, 61, 10))
    place['pots'] = pots; place['trees'] = [];
    if len(TOWN['runs']) == 2 and not TOWN['rail']:
        q = random.Random(8); place['trees'] = [[round(x + q.uniform(-2, 2), 1), round(p0 + (p1 - p0) * f, 1)] for x in range(-150, 151, 15) for p0, p1 in [(at(TOWN['runs'][0]['z'], x) + TOWN['runs'][0]['w'] / 2, at(TOWN['runs'][1]['z'], x) - TOWN['runs'][1]['w'] / 2)] for f in ((.5,) if p1 - p0 < 14 else (.2, .8)) if p1 - p0 > 3 and not (len((.5,)) and abs(x - 5) < 12)]
    place['walk'] = round(max(2.2, k1 - 1.4), 1); r = random.Random(3); place['out'] = [[round(s * (DOOR * .55 + r.uniform(0, 2.4)), 1), round(min(k1 - 2, r.uniform(3.2, 5.6)), 1), round(r.uniform(0, 6), 1), i % 6] for i, s in enumerate((-1, -1, 1, 1, 1, -1))]; place['plants'] = [[-DOOR - 1.4, 0, 3.4], [DOOR + 1.4, 0, 3.4]] + place['plants']; place['dolls'] = place['dolls'][:44]
    json.dump(place, open(f'{OUT}/place.json', 'w'), separators=(',', ':')); O = {k: v.build(k) for k, v in parts.items() if v.f}; sky = dusk() if '--quick' in arg else None; O['glass'].hide_render = True
    print({k: len(o.data.polygons) for k, o in O.items()}, 'pots', len(pots), 'walk', place['walk'], flush=True); sw, sh, sy = C['shot']; st = TOWN['stand']; BAKED = ('mall', 'lid', 'lobby', 'site')
    if '--front' in arg: sys.exit()
    if '--quick' in arg: O['lobby'].hide_render = True; d = max(st, max(sw, sh) / .7); preview(f'{TMP}/{ID}_a.png', (d * .24, 2.4, d), (-.6, sy, 0), 42, 700, 700, 16); sys.exit()
    if '--top' in arg: O['lid'].hide_render = True; [setattr(o, 'hide_render', True) for o in W]; preview(f'{TMP}/{ID}_b.png', (4, LV + 48, 34), (0, LV, -20), 50, 800, 700, 16); sys.exit()
    BAKED = ('mall', 'lid', 'site')
    for k in ('mall', 'lid', 'lobby'): unwrap(O[k])
    K.flatuv(O['site']); O['lobby'].hide_render = True; [setattr(o, 'hide_render', True) for o in W + [O[k] for k in ('led', 'led_low', 'board') if k in O]]
    if '--geo' not in arg:
        for k in [a for a in arg if a in BAKED] or BAKED: two(O[k], dict(mall=2048, lid=2048, site=1024)[k], 10, k); print('DONE', k, flush=True)
    O.pop('site'); export(list(O.values()) + W, 'mall'); print('ALL DONE', flush=True)
