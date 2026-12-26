"""Street vehicles in real proportions: minibus, saloon, 4x4 and the Green Line tram.
Bodies are lofted from side and plan curves; doors, glass, lamps and grilles are drawn at 200 px per metre.
Sheet: vehicles.webp (colour), vehicles_m.webp (R paint that takes a colour, G roughness, B metal), vehicles_e.webp (lamps)."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter
N = 2048; SS = 2
SPEC = dict(  # length, half width, height, sill; roof line and belt line as (distance from nose, height)
  minibus=dict(L=4.7, w=.845, H=1.98, sill=.30, belt=1.12, wr=.70, roof=[(0, .92), (.10, 1.06), (.30, 1.14), (.98, 1.86), (1.35, 1.96), (2.6, 1.98), (4.3, 1.95), (4.62, 1.86), (4.7, 1.3)], nose=.16, tail=.10, wheels=(.86, 3.55), r=.33, y0=0, ppm=210),
  saloon=dict(L=4.4, w=.86, H=1.46, sill=.26, belt=.93, wr=.60, roof=[(0, .60), (.10, .74), (.55, .86), (1.22, .96), (2.0, 1.40), (2.5, 1.46), (3.1, 1.42), (3.85, 1.06), (4.25, 1.02), (4.36, .92), (4.4, .66)], nose=.30, tail=.22, wheels=(.86, 3.42), r=.315, y0=440, ppm=210),
  wagon=dict(L=4.9, w=.95, H=1.88, sill=.42, belt=1.16, wr=.74, roof=[(0, .84), (.08, 1.02), (.5, 1.10), (1.45, 1.18), (2.05, 1.80), (2.5, 1.88), (4.4, 1.85), (4.78, 1.74), (4.9, 1.2)], nose=.20, tail=.10, wheels=(.92, 3.75), r=.39, y0=780, ppm=205),
  hatch=dict(L=3.68, w=.83, H=1.50, sill=.25, belt=.94, wr=.62, roof=[(0, .60), (.08, .76), (.45, .90), (.86, 1.0), (1.55, 1.42), (2.1, 1.50), (2.9, 1.47), (3.42, 1.36), (3.62, 1.02), (3.68, .66)], nose=.30, tail=.16, wheels=(.68, 3.06), r=.30, y0=1500, x0=1240, ppm=104),
  pickup=dict(L=5.15, w=.90, H=1.76, sill=.46, belt=1.12, wr=.70, roof=[(0, .82), (.08, 1.0), (.5, 1.10), (1.30, 1.16), (1.86, 1.68), (2.2, 1.76), (3.3, 1.72), (3.62, 1.20), (3.72, 1.13), (5.05, 1.12), (5.15, .8)], nose=.22, tail=.08, wheels=(.92, 4.0), r=.38, y0=1690, x0=1240, ppm=84),
  tram=dict(L=28.4, w=1.325, H=3.6, sill=.22, belt=1.5, wr=1.12, roof=[(0, 1.05), (.28, 1.5), (1.0, 2.75), (1.7, 3.42), (2.6, 3.6), (25.8, 3.6), (26.7, 3.42), (27.4, 2.75), (28.12, 1.5), (28.4, 1.05)], nose=1.5, tail=1.5, wheels=(), r=0, y0=1200, ppm=72))

def lerp(tab, x):
    xs, ys = zip(*tab); return float(np.interp(x, xs, ys))
def smooth(tab, x, r=.05): return sum(lerp(tab, min(max(x + d * r, tab[0][0]), tab[-1][0])) for d in (-1, -.5, 0, .5, 1)) / 5

# ---- drawing ------------------------------------------------------------
class Sheet:
    def __init__(s): s.im = [Image.new('RGB', (N * SS, N * SS), c) for c in ((200, 200, 200), (0, 90, 0), (0, 0, 0))]; s.d = [ImageDraw.Draw(i) for i in s.im]
    def at(s, sp, ox): s.sp = sp; s.k = sp['ppm'] * SS; s.ox = ox * SS; s.oy = (sp['y0'] + 4) * SS; s.H = sp['H'] + .06; return s
    def P(s, pts): return [(s.ox + x * s.k, s.oy + (s.H - y) * s.k) for x, y in pts]
    def poly(s, pts, col, m=None, e=None):
        q = s.P(pts); s.d[0].polygon(q, fill=col)
        if m: s.d[1].polygon(q, fill=m)
        if e: s.d[2].polygon(q, fill=e)
    def rr(s, x0, x1, y0, y1, r, col, m=None, e=None):
        (a, b), (c, d) = s.P([(x0, y1), (x1, y0)])
        for i, f in enumerate((col, m, e)):
            if f: s.d[i].rounded_rectangle((a, b, c, d), radius=r * s.k, fill=f)
    def line(s, pts, col, w=.008, m=None):
        s.d[0].line(s.P(pts), fill=col, width=max(1, int(w * s.k)), joint='curve')
        if m: s.d[1].line(s.P(pts), fill=m, width=max(1, int(w * s.k)), joint='curve')
    def disc(s, x, y, r, col, m=None):
        (a, b), = s.P([(x, y)]); k = r * s.k
        for i, f in enumerate((col, m)):
            if f: s.d[i].ellipse((a - k, b - k, a + k, b + k), fill=f)
def rp(pts, r=.05, n=5):
    """Polygon with round corners."""
    out = []; c = len(pts)
    for i, p in enumerate(pts):
        a, b = pts[i - 1], pts[(i + 1) % c]; v = lambda q: ((q[0] - p[0]), (q[1] - p[1])); L = lambda q: math.hypot(*q); u, w = v(a), v(b); k = min(r, L(u) * .45, L(w) * .45)
        s, e = (p[0] + u[0] / L(u) * k, p[1] + u[1] / L(u) * k), (p[0] + w[0] / L(w) * k, p[1] + w[1] / L(w) * k)
        for j in range(n + 1): t = j / n; out.append(tuple((1 - t) ** 2 * s[q] + 2 * t * (1 - t) * p[q] + t * t * e[q] for q in (0, 1)))
    return out
PAINT, GLASS, BLACK, CHROME, SEAM = (255, 70, 0), (0, 14, 0), (0, 150, 0), (0, 50, 200), (46, 48, 54)
G0 = (24, 29, 36)
FONT = lambda k: ImageFont.truetype(TMP + '/sign.ttf', int(k))

def glass(s, pts, people=0, seed=1):
    s.poly(rp([(x + (.022 if x > np.mean([p[0] for p in pts]) else -.022), y + (.022 if y > np.mean([p[1] for p in pts]) else -.022)) for x, y in pts], .06), (14, 14, 16), BLACK); s.poly(rp(pts, .05), G0, GLASS)
    r = random.Random(seed); x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts); y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    hh = y1 - y0; k = min(1, hh / .62)
    for i in range(people):   # someone inside, seen through dark glass
        x = x0 + (x1 - x0) * (i + .5) / people + r.uniform(-.04, .04); c = r.choice([(46, 38, 36), (40, 34, 33), (50, 42, 38)]); sh = r.choice([(52, 47, 46), (40, 48, 60), (58, 52, 46)])
        s.rr(x - .17 * k, x + .17 * k, y0 + .012, y0 + .24 * k, .07 * k, sh); s.disc(x, y0 + .32 * k, .088 * k, c); s.disc(x, y0 + .35 * k, .088 * k, (20, 19, 21))
def side(s, sp, n):
    L, H = sp['L'], sp['H']; D = (34, 36, 40)
    if n == 'tram': return tramside(s, sp)
    s.poly([(-.05, -.02), (L + .05, -.02), (L + .05, H + .06), (-.05, H + .06)], (236, 238, 240), PAINT)
    if n == 'minibus':
        s.poly([(-.05, 0), (L + .05, 0), (L + .05, 1.0), (-.05, 1.0)], (22, 72, 168), (0, 70, 0)); s.poly([(-.05, 1.0), (L + .05, 1.0), (L + .05, H + .06), (-.05, H + .06)], (236, 238, 240), (0, 70, 0)); s.line([(0, 1.0), (L, 1.0)], (200, 206, 214), .02)
        W = [([(.62, 1.13), (1.02, 1.72), (1.52, 1.76), (1.52, 1.13)], 1), ([(1.64, 1.13), (1.64, 1.76), (2.72, 1.76), (2.72, 1.13)], 2), ([(2.84, 1.13), (2.84, 1.76), (4.28, 1.74), (4.42, 1.13)], 3)]
        seams = [[(.52, .42), (.52, 1.1), (.98, 1.82), (1.58, 1.84), (1.58, .42), (1.28, .42)], [(1.60, .36), (1.60, 1.84), (2.78, 1.84), (2.78, .36), (1.60, .36)], [(2.8, 1.0), (4.55, 1.0)]]; H_ = [(1.36, .98), (1.72, .98)]
    if n == 'saloon':
        W = [([(1.50, .97), (2.06, 1.335), (2.42, 1.365), (2.42, .97)], 1), ([(2.52, .97), (2.52, 1.365), (3.0, 1.35), (3.52, 1.0), (3.5, .97)], 1)]
        seams = [[(1.36, .34), (1.30, .9), (2.04, 1.39)], [(2.47, 1.40), (2.47, .32), (1.36, .32)], [(2.47, .32), (3.05, .32), (3.38, .74), (3.56, .97)], [(.55, .84), (1.28, .93)]]; H_ = [(2.24, .84), (3.24, .85)]
    if n == 'wagon':
        W = [([(1.62, 1.20), (2.06, 1.68), (2.50, 1.72), (2.50, 1.20)], 1), ([(2.60, 1.20), (2.60, 1.72), (3.36, 1.72), (3.36, 1.20)], 1), ([(3.46, 1.20), (3.46, 1.72), (4.42, 1.69), (4.56, 1.20)], 0)]
        seams = [[(1.5, .55), (1.46, 1.14), (2.04, 1.76), (2.55, 1.78), (2.55, .55), (1.5, .55)], [(2.55, .55), (3.2, .55), (3.42, .9), (3.42, 1.76), (2.55, 1.78)]]; H_ = [(2.34, 1.05), (3.2, 1.05)]
        s.poly([(-.05, 0), (L + .05, 0), (L + .05, .56), (-.05, .56)], (52, 54, 58), BLACK)
    if n == 'hatch':
        W = [([(1.14, 1.0), (1.62, 1.36), (1.98, 1.41), (1.98, 1.0)], 1), ([(2.07, 1.0), (2.07, 1.41), (2.66, 1.40), (2.74, 1.0)], 1), ([(2.84, 1.0), (2.80, 1.38), (3.12, 1.34), (3.30, 1.02)], 0)]
        seams = [[(1.02, .34), (.98, .95), (1.58, 1.42)], [(2.02, 1.45), (2.02, .32), (1.02, .32)], [(2.02, .32), (2.6, .32), (2.80, .72), (2.78, 1.42)]]; H_ = [(1.82, .87), (2.58, .87)]
    if n == 'pickup':
        W = [([(1.44, 1.17), (1.90, 1.60), (2.30, 1.65), (2.30, 1.17)], 1), ([(2.40, 1.17), (2.40, 1.65), (3.16, 1.63), (3.30, 1.17)], 1)]
        seams = [[(1.36, .55), (1.32, 1.12), (1.86, 1.68)], [(2.35, 1.70), (2.35, .55), (1.36, .55)], [(2.35, .55), (3.0, .55), (3.30, .85), (3.34, 1.66)], [(3.66, .5), (3.66, 1.14)], [(3.7, 1.04), (5.1, 1.04)]]; H_ = [(2.14, 1.03), (3.1, 1.03)]
    for q in seams: s.line(q, SEAM, .010); s.line([(x + .009, y - .009) for x, y in q], (250, 250, 250), .004)
    for i, (w, p) in enumerate(W): glass(s, w, p, i + 3)
    for x, y in H_: s.rr(x - .085, x + .085, y - .018, y + .018, .016, (60, 62, 66), BLACK); s.rr(x - .08, x + .08, y - .004, y + .014, .008, (205, 208, 212), CHROME)
    s.poly([(-.05, 0), (L + .05, 0), (L + .05, sp['sill'] + .08), (-.05, sp['sill'] + .08)], D, BLACK); low = n in ('saloon', 'hatch')
    for x0, x1, y in ((-.05, .34, .56 if not low else .5), (L - .34, L + .05, .58 if not low else .52)): s.poly(rp([(x0, 0), (x1, 0), (x1, y), (x0, y)], .05), D if n == 'minibus' else (225, 227, 230), BLACK if n == 'minibus' else PAINT); s.line([(x1, .3), (x1, y), (x0, y)], SEAM, .01)
    y = {'minibus': .78, 'saloon': .66, 'wagon': .88, 'hatch': .70, 'pickup': .88}[n]; s.rr(-.05, .24, y - .09, y + .09, .03, (236, 240, 246), GLASS, (120, 110, 92)); s.rr(.25, .34, y - .08, y + .08, .02, (232, 120, 26), GLASS)
    y += .06 if n == 'minibus' else .1; s.rr(L - .20, L + .05, y - .18, y + .16, .03, (168, 18, 18), GLASS, (120, 6, 4))
    s.line([(.42, sp['belt'] - .26), (L - .4, sp['belt'] - .24)], (255, 255, 255) if n != 'minibus' else (72, 118, 206), .007); s.line([(.42, sp['belt'] - .275), (L - .4, sp['belt'] - .255)], (170, 173, 178) if n != 'minibus' else (14, 48, 120), .012)
    for x in sp['wheels']: s.disc(x, sp['r'] + .02, sp['r'] + .085, (150, 152, 156) if n != 'minibus' else (30, 62, 132)); s.disc(x, sp['r'] + .02, sp['r'] + .065, (7, 7, 8), (0, 250, 0)); 
    s.poly([(-.05, -.02), (L + .05, -.02), (L + .05, .20), (-.05, .20)], (10, 10, 11), (0, 230, 0))

def end(s, sp, n, back):
    w, H = sp['w'] + .05, sp['H']; c = w; X = lambda x: c + x
    if n == 'tram': return tramend(s, sp, c)
    s.poly([(0, 0), (2 * w, 0), (2 * w, H + .06), (0, H + .06)], (236, 238, 240), PAINT if n != 'minibus' else (0, 70, 0)); wr = sp['wr']; D = (34, 36, 40)
    if n == 'minibus': s.poly([(0, 0), (2 * w, 0), (2 * w, 1.0), (0, 1.0)], (22, 72, 168), (0, 70, 0))
    y0, y1 = {'minibus': (1.16, 1.80), 'saloon': (.98, 1.38), 'wagon': (1.21, 1.76), 'hatch': (1.02, 1.42), 'pickup': (1.18, 1.67)}[n]
    if back and n != 'saloon': y0 += .04; y1 -= .04
    if back and n == 'saloon': y0 = 1.05
    glass(s, [(X(-w + .13), y0), (X(-wr + .04), y1), (X(wr - .04), y1), (X(w - .13), y0)], 2, 9)
    if not back:
        s.line([(X(-.42), y0 + .02), (X(.05), y0 + .13)], (8, 8, 9), .016); s.line([(X(.12), y0 + .02), (X(.6), y0 + .13)], (8, 8, 9), .016)
        yl = {'minibus': .78, 'saloon': .66, 'wagon': .88, 'hatch': .70, 'pickup': .88}[n]
        s.rr(X(-.44), X(.44), yl - .09, yl + .09, .03, (18, 19, 21), BLACK)
        for k in range(4): s.line([(X(-.42), yl - .06 + k * .04), (X(.42), yl - .06 + k * .04)], (150, 154, 160), .011, CHROME)
        s.disc(X(0), yl, .05, (190, 194, 200), CHROME)
        for g in (-1, 1): a, b = sorted((X(g * .47), X(g * (w - .07)))); s.rr(a, b, yl - .10, yl + .10, .04, (240, 243, 248), GLASS, (255, 236, 196)); s.disc((a + b) / 2, yl, .065, (255, 255, 255), GLASS); a, b = sorted((X(g * .5), X(g * .66))); s.rr(a, b, .40, .47, .03, (232, 236, 240), GLASS, (90, 80, 60))
    else:
        yl = {'minibus': .86, 'saloon': .80, 'wagon': .98, 'hatch': .88, 'pickup': .84}[n]
        for g in (-1, 1): a, b = sorted((X(g * (w - .26 if n != 'saloon' else w - .42)), X(g * (w - .06)))); s.rr(a, b, yl - .16 if n != 'saloon' else yl - .07, yl + .14 if n != 'saloon' else yl + .07, .03, (170, 16, 16), GLASS, (190, 10, 6)); s.rr(a + .02, b - .02, yl - .14 if n != 'saloon' else yl - .05, yl - .08 if n != 'saloon' else yl - .01, .01, (236, 196, 180), GLASS)
        s.line([(X(-w + .1), .56), (X(-w + .1), y0 - .1), (X(w - .1), y0 - .1), (X(w - .1), .56)], SEAM, .01); s.rr(X(-.14), X(.14), yl + .02, yl + .06, .015, (200, 204, 208), CHROME)
    s.poly(rp([(0, .2), (2 * w, .2), (2 * w, .56), (0, .56)], .05), D if n == 'minibus' else (225, 227, 230), BLACK if n == 'minibus' else PAINT); s.line([(0, .565), (2 * w, .565)], SEAM, .012); s.poly([(X(-.6), .24), (X(.6), .24), (X(.55), .34), (X(-.55), .34)], (12, 12, 13), BLACK)
    s.rr(X(-.26), X(.26), .41, .53, .012, (244, 244, 240), (0, 90, 0)); (a, b), = s.P([(X(0), .47)]); s.d[0].text((a, b), {'minibus': '3 A 48271', 'saloon': '2 B 07356', 'wagon': '2 A 91584', 'hatch': '2 C 26043', 'pickup': '3 B 60917'}[n], font=FONT(.095 * s.k), fill=(24, 58, 140), anchor='mm')
    s.poly([(0, -.02), (2 * w, -.02), (2 * w, .22), (0, .22)], (10, 10, 11), (0, 230, 0))

GREEN = (0, 132, 84)
def tramside(s, sp):
    L, H = sp['L'], sp['H']; s.poly([(-.05, -.02), (L + .05, -.02), (L + .05, H + .06), (-.05, H + .06)], (238, 241, 243), (0, 60, 0))
    s.poly([(0, .62), (L, .62), (L, .84), (0, .84)], GREEN); s.poly([(1.4, 2.86), (L - 1.4, 2.86), (L - 1.4, 2.98), (1.4, 2.98)], GREEN)
    s.poly(rp([(1.7, 1.32), (1.7, 2.78), (L - 1.7, 2.78), (L - 1.7, 1.32)], .2), (18, 21, 26), GLASS)
    r = random.Random(5)
    for z in np.arange(2.1, L - 2.2, .62):
        s.rr(z, z + .5, 1.44, 2.66, .03, (112, 104, 86), GLASS, (190, 172, 132))
        if r.random() < .62: c = z + .25; s.rr(c - .17, c + .17, 1.44, 1.78, .07, r.choice([(70, 52, 46), (44, 60, 82), (110, 92, 66), (90, 40, 36)]), None, (30, 25, 20)); s.disc(c, 1.88, .10, (48, 34, 29)); (a, b), = s.P([(c, 1.88)]); k = .1 * s.k; s.d[2].ellipse((a - k, b - k, a + k, b + k), fill=(16, 12, 10))
    for z in (4.0, 8.0, 13.3, 19.0, 23.0):
        s.rr(z, z + 1.36, .46, 2.74, .05, (30, 34, 38), GLASS)
        for q in (0, .69): s.rr(z + .05 + q, z + .62 + q, .56, 2.66, .04, (124, 116, 96), GLASS, (196, 178, 138))
    for z in (9.8, 17.9): s.poly([(z, .3), (z + .7, .3), (z + .7, H), (z, H)], (38, 40, 44), BLACK); [s.line([(z + .07 * k, .3), (z + .07 * k, H)], (16, 17, 19), .03) for k in range(1, 10)]
    s.poly([(-.05, -.02), (L + .05, -.02), (L + .05, .42), (-.05, .42)], (44, 47, 52), BLACK)
def tramend(s, sp, c):
    w, H = c, sp['H']; X = lambda x: c + x; s.poly([(0, 0), (2 * w, 0), (2 * w, H + .06), (0, H + .06)], (238, 241, 243), (0, 60, 0))
    s.poly(rp([(X(-1.12), 1.06), (X(-1.2), 1.7), (X(-.98), 3.36), (X(.98), 3.36), (X(1.2), 1.7), (X(1.12), 1.06)], .3), GREEN); s.poly(rp([(X(-1.0), 1.16), (X(-1.08), 1.7), (X(-.88), 3.26), (X(.88), 3.26), (X(1.08), 1.7), (X(1.0), 1.16)], .26), (16, 19, 24), GLASS)
    s.rr(X(-.6), X(.6), 2.86, 3.12, .04, (30, 26, 16), GLASS, (60, 34, 4)); (a, b), = s.P([(X(0), 2.99)]); [s.d[i].text((a, b), 'AYAT', font=FONT(.2 * s.k), fill=(255, 176, 40), anchor='mm') for i in (0, 2)]
    for g in (-1, 1): a, b = sorted((X(g * .62), X(g * 1.08))); s.rr(a, b, .80, .98, .07, (240, 244, 248), GLASS, (255, 244, 220))
    s.poly([(0, 0), (2 * w, 0), (2 * w, .36), (0, .36)], (44, 47, 52), BLACK)

# ---- bodies -------------------------------------------------------------
def body(n, sp, fine=True):
    L, w0, sill, belt = sp['L'], sp['w'], sp['sill'], sp['belt']; ns = 56 if fine else 18; bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); rows = []
    zs = sorted({round(L * (.5 - .5 * math.cos(math.pi * i / ns)) * .5 + L * i / ns * .5, 4) for i in range(ns + 1)}); knots = [z for z, _ in sp['roof']]; zs = sorted(set(zs) | {k for k in knots if all(abs(k - z) > .03 for z in zs)})
    for z in zs:
        top = smooth(sp['roof'], z, min(.09, L * .01)); a = min(1, z / sp['nose']); b = min(1, (L - z) / sp['tail']); f = (1 - (1 - a) ** 2.4 * .24) * (1 - (1 - b) ** 2.4 * .20); w = w0 * f
        y1 = min(belt, top - .10); wt = w if top < belt + .06 else w + (sp['wr'] * f - w) * min(1, (top - belt) / (sp['H'] - belt)); rc = .10 if top > belt + .2 else .085; rc = min(rc * (1.6 if n in ('tram',) else 1), (top - y1) * .7 + .02); lift = max(0, .12 * (1 - min(a, 1)) + .08 * (1 - min(b, 1)))
        q = [(0, sill - .06 + lift), (w * .8, sill - .06 + lift), (w * .95, sill + lift), (w * .985, sill + .14 + lift)]
        for k in range(1, 5): t = k / 4; y = sill + .14 + lift + (y1 - sill - .14 - lift) * t; q.append((w * (1 + .012 * math.sin(math.pi * t)), y))
        for k in range(1, 5): t = k / 4; q.append((w + (wt - w) * t, y1 + (top - rc - y1) * t))
        for k in range(1, 5): t = k / 4 * math.pi / 2; q.append((wt - rc * 1.25 * (1 - math.cos(t)), top - rc + rc * math.sin(t) * .96))
        xr = q[-1][0]; q += [(xr * .62, top + .012), (xr * .3, top + .02), (0, top + .022)]
        rows.append([(x, y, z) for x, y in q] + [(-x, y, z) for x, y in q[-2:0:-1]])
    V_ = [[bm.verts.new(V(x, y, z - L / 2)) for x, y, z in r] for r in rows]; m = len(rows[0])
    for i in range(len(rows) - 1):
        for j in range(m): k = (j + 1) % m; bm.faces.new([V_[i][j], V_[i][k], V_[i + 1][k], V_[i + 1][j]])
    for r in (V_[0], V_[-1]):
        cy = sum((v.co.z for v in r)) / m; c = bm.verts.new(Vector((0, r[0].co.y, cy)))
        for j in range(m): bm.faces.new([r[j], r[(j + 1) % m], c])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); k = sp['ppm']; Ht = sp['H'] + .06; X0 = sp.get('x0', 8); XF = X0 + (L + .1) * k + 10; WF = (2 * (w0 + .05)) * k; XB = XF + WF + 8
    if n == 'tram': XF, XB = 8, 8 + WF + 8
    for f in bm.faces:
        f.smooth = True; nn = f.normal; ax, ay, az = abs(nn.x), nn.z, -nn.y; cc = f.calc_center_median(); zc, yc = -cc.y + L / 2, cc.z
        slope = (smooth(sp['roof'], zc + .04, .03) - smooth(sp['roof'], zc - .04, .03)) / .08; pane = yc > belt - .01 and abs(slope) > .3 and ax < .6
        front = pane and slope > 0 or (yc <= belt - .01 or n == 'minibus') and zc < sp['nose'] * .45 or n == 'tram' and abs(az) > max(ax, .3) and zc < L / 2 and ay < .9; rear = pane and slope < 0 or zc > L - max(sp['tail'] * .55, .075) and ay < .86 or n == 'tram' and abs(az) > max(ax, .3) and zc > L / 2 and ay < .9
        if n == 'tram': front, rear = (abs(az) > max(ax, .3) and ay < .9 and q_ for q_ in (zc < L / 2, zc > L / 2))
        for l in f.loops:
            x, y, z = l.vert.co.x, l.vert.co.z, -l.vert.co.y + L / 2; oy = sp['y0'] + 4
            if front or rear: e = rear; py = oy + (Ht - y) * k + (300 if n == 'tram' else 0); px = (XB if e else XF) + (w0 + .05 + (x if e else -x)) * k
            elif ay > .86 and n != 'tram': px, py = X0 + .6 * L * k, oy + (Ht - (sp['H'] - .02)) * k
            elif ay > .9: px, py = X0 + 3. * k, oy + (Ht - 3.3) * k
            else: px, py = X0 + z * k, oy + (Ht - y) * k
            l[uv].uv = (px / N, 1 - py / N)
    me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(n, me); bpy.context.collection.objects.link(o); return o
def flat(o, px, py):
    if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    o.data.uv_layers[0].name = 'UVMap'
    for d in o.data.uv_layers[0].data: d.uv = (px / N, 1 - py / N)
    return o
def wheel(x, y, z, r, w, fine=True):
    n = 28 if fine else 12; g = 1 if x > 0 else -1; bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); prof = [(r * .0, .0), (r * .62, .0), (r * .66, .02), (r * .70, .015), (r * .93, .0), (r, .03), (r, w)]
    ring = [[bm.verts.new(V(x - g * d, y + math.sin(a / n * 6.28318) * max(R, .001), z + math.cos(a / n * 6.28318) * max(R, .001))) for a in range(n)] for R, d in prof]
    for i in range(len(prof) - 1):
        for a in range(n):
            b = (a + 1) % n
            try: f = bm.faces.new([ring[i][a], ring[i][b], ring[i + 1][b], ring[i + 1][a]])
            except ValueError: continue
            f.smooth = i > 3
            for l in f.loops: dz, dy = -l.vert.co.y - z, l.vert.co.z - y; l[uv].uv = ((1100 + dz / r * 124) / N, 1 - (1660 - dy / r * 124) / N)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('wheel'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('wheel', me); bpy.context.collection.objects.link(o); return o
from seat import rbox
def vehicle(n, fine=True):
    sp = SPEC[n]; P = [body(n, sp, fine)]; w = sp['w']; bl = (1100, 1830)
    for z in sp['wheels']: P += [wheel(s * (w - .005), sp['r'], z - sp['L'] / 2, sp['r'], .2, fine) for s in (-1, 1)]
    if n != 'tram' and fine:
        z, y = {'minibus': (.60, 1.24), 'saloon': (1.55, .99), 'wagon': (1.66, 1.25), 'hatch': (1.18, 1.02), 'pickup': (1.48, 1.22)}[n]
        for s in (-1, 1): P += [flat(rbox('mir', (s * (w + .10), y, z - sp['L'] / 2), (.15, .19 if n not in ('saloon', 'hatch') else .12, .09), .03, 2), *bl), flat(rbox('arm', (s * (w + .01), y - .04, z - sp['L'] / 2 + .03), (.1, .03, .03), 0), *bl)]
        if n == 'pickup': P += [flat(rbox('bed', (0, 1.135, 1.80), (1.52, .03, 1.30), 0), *bl)] + [flat(rbox('bar', (q * .62, 1.42, 1.05), (.05, .6, .05), .01, 1), *bl) for q in (-1, 1)] + [flat(rbox('barr', (0, 1.72, 1.05), (1.29, .05, .05), .01, 1), *bl)]
        if n == 'wagon': P += [flat(rbox('rail', (s * .62, 1.90, .55), (.04, .04, 2.2), .012, 1), *bl) for s in (-1, 1)]
    if n == 'minibus': P += [flat(rbox('rack', (0, 2.04, .5 + k * .5), (1.2, .025, .03), 0), *bl) for k in (-1, 0, 1, 2)] + [flat(rbox('rk', (s * .6, 2.05, .75), (.03, .03, 1.9), 0), *bl) for s in (-1, 1)]
    if n == 'tram':
        P += [flat(rbox('ac', (0, 3.72, z), (1.5, .28, 2.6), .06, 1), 300, 1210 + 60) for z in (-8, 0, 8)]; P += [flat(rbox('pan', (s * .5, 4.25, -3.2 + q), (.05, .05, 1.5), 0), *bl) for s in (-1, 1) for q in (0,)] + [flat(rbox('bow', (0, 4.72, -3.2), (1.6, .05, .18), .02, 1), *bl)]
        for z in (-11, -3.8, 3.8, 11): P.append(flat(rbox('bogie', (0, .28, z), (2.2, .5, 2.2), .05, 1), *bl))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in P]; bpy.context.view_layer.objects.active = P[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = n if fine else n + '_far'; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', flush=True); return o

def paint():
    s = Sheet()
    for n, sp in SPEC.items():
        k = sp['ppm']; X0 = sp.get('x0', 8); XF = X0 + (sp['L'] + .1) * k + 10; WF = 2 * (sp['w'] + .05) * k; side(s.at(sp, X0), sp, n)
        if n == 'tram': XF = 8; s_ = dict(sp, y0=sp['y0'] + 300)
        else: s_ = sp
        end(s.at(s_, XF), s_, n, False); end(s.at(s_, XF + WF + 8), s_, n, n != 'tram')
    # wheel and plain black
    for i, c in enumerate(((16, 16, 18), (0, 215, 0), (0, 0, 0))): s.d[i].rectangle((970 * SS, 1530 * SS, 1230 * SS, 1850 * SS), fill=c)
    C = (1100 * SS, 1660 * SS); D = lambda r, c, m: [d.ellipse((C[0] - r * SS, C[1] - r * SS, C[0] + r * SS, C[1] + r * SS), fill=f) for d, f in zip(s.d, (c, m))]
    D(116, (26, 26, 28), (0, 200, 0)); D(84, (150, 153, 158), (0, 70, 190)); D(78, (26, 27, 29), (0, 160, 0))
    for a in range(7): t = a / 7 * 6.283; v = lambda r, d: (C[0] + math.cos(t + d) * r * SS, C[1] + math.sin(t + d) * r * SS); q = [v(12, -.9), v(80, -.16), v(80, .16), v(12, .9)]; s.d[0].polygon(q, fill=(196, 199, 204)); s.d[1].polygon(q, fill=(0, 70, 190))
    D(18, (120, 123, 128), (0, 70, 190))
    for im, n, q in zip(s.im, ('vehicles', 'vehicles_m', 'vehicles_e'), (90, 88, 80)): im = im.resize((N, N) if n != 'vehicles_e' else (N // 2, N // 2), Image.LANCZOS); im.save(f'{OUT}/{n}.webp', quality=q); im.save(f'{TMP}/{n}.png')

if __name__ == '__main__':
    paint(); reset(); O = [vehicle(n) for n in SPEC]; export(O, 'vehicles')
    M = bpy.data.materials.new('car'); M.use_nodes = True; nt = M.node_tree; b = nt.nodes['Principled BSDF']
    for n, i in (('vehicles', 'Base Color'), ('vehicles_e', 'Emission Color')): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TMP}/{n}.png'); nt.links.new(t.outputs[0], b.inputs[i])
    b.inputs['Emission Strength'].default_value = .6; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TMP}/vehicles_m.png'); t.image.colorspace_settings.name = 'Non-Color'; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    for o, x, z, r in zip(O, (-4.4, -1.5, 1.6, 4.4, 7.4, 0), (0, .3, 0, 0, 0, 17), (.75, .75, .75 + math.pi, .75, .75, 0)): o.data.materials.clear(); o.data.materials.append(M); o.location = V(x, 0, z); o.rotation_euler = (0, 0, math.pi - r if o.name != 'tram' else math.pi / 2)
    g = Mesh(); g.poly([(-60, 0, 60), (60, 0, 60), (60, 0, -60), (-60, 0, -60)], mat('gr', '#77787a')); g.build('g'); w = bpy.context.scene.world; w.node_tree.nodes.clear(); o_ = w.node_tree.nodes.new('ShaderNodeOutputWorld'); bg = w.node_tree.nodes.new('ShaderNodeBackground'); sk = w.node_tree.nodes.new('ShaderNodeTexSky'); w.node_tree.links.new(sk.outputs[0], bg.inputs[0]); w.node_tree.links.new(bg.outputs[0], o_.inputs[0]); bg.inputs[1].default_value = .12 if 'NISHITA' in str(sk.sky_type) or True else 1
    O[5].location = V(0, 0, -9); preview(TMP + '/cars.png', (1, 2.5, 10.6), (1, 1., 0), 58, 1500, 800, 24)
