"""Century Mall. Width, depth, street, light rail and tower position follow the map (shared/town.json);
the front follows photographs: slatted black box, panelled portal, gridded glass wings, blue tower behind.
Split so the lid can lift off and show the cinema floor. Only light is baked; surfaces are textured in the app."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
TOWN = json.load(open(os.path.join(OUT, 'town.json')))
LV = 14.0; BX, BZ = 38.75, -43.; CUT = 17.4       # cinema floor; half width, back; walls left standing when the lid is off
COL = dict(white='#e6e4de', slab='#d2cfc8', panel='#e9e7e2', louv='#26282e', louvb='#0d0e11', dark='#25262b', metal='#8b8f96', pave='#a39c92', road='#3a3a3d', line='#e8e6dc', kerb='#b5b1a9', soil='#4a3a2b', wood='#9a6a42',
  shopw='#f1ebe0', stone='#ddd7cc', counter='#c93a26', brass='#c49a4e', roof='#96938e', blue='#2a5f8f', glassb='#1c4468', ballast='#6e6a66', concrete='#a8a49c', rail='#9a9ca0', carpet='#5a2a34', fabric='#c8bfb0',
  red='#d8321f', teal='#1f7a78', navy='#24365e', mustard='#d49a2c', cream='#ecdfc6', plum='#6b3b63', olive='#6b7448', black='#141418', skinw='#efeae2', paper='#f4f1ea', acp='#d3d7db', acpd='#8f9cab', band='#b9c2cc', acpw='#e4e4e0', slats='#2a2624', win='#26323c', wing='#22393a', wind='#1c2024', winc='#4a4c4c', wint='#1c2c44', sign='#7a7a78', frame='#c9ccce', seam='#55585c')
EMIT = dict(warm=('#ffd6a0', 22), warmsoft=('#ffcf98', 7), cool=('#eaf2ff', 14), lamp=('#ffe0b4', 60), redl=('#ff4a30', 3), screen=('#8fc4ff', 3), menu=('#ffe9c8', 5), tw=('#ffd49a', 2.2), tc=('#b8d6ff', 1.4), cove=('#ffc98a', 16), green=('#39d67a', 4), film=('#e8e4ff', 3))
def mats(): return {**{k: mat(k, c, noise=.08 if k in ('white', 'pave', 'road', 'roof', 'concrete', 'ballast') else 0) for k, c in COL.items()}, **{k: mat(k, c, emit=e) for k, (c, e) in EMIT.items()}}
M = None
def pick(r, *a): return M[r.choice(a)]

def cladding(m, x0, x1, y0, y1, z, dx, dy, mm='panel', gap=.018):
    """Front-facing panels with open joints."""
    nx, ny = max(1, round((x1 - x0) / dx)), max(1, round((y1 - y0) / dy)); m.poly([(x0, y0, z - .05), (x1, y0, z - .05), (x1, y1, z - .05), (x0, y1, z - .05)], M['dark'])
    for i in range(nx):
        for j in range(ny): a, b = x0 + (x1 - x0) * i / nx + gap, x0 + (x1 - x0) * (i + 1) / nx - gap; c, d = y0 + (y1 - y0) * j / ny + gap, y0 + (y1 - y0) * (j + 1) / ny - gap; m.box(a, b, c, d, z - .05, z, M[mm], 'k')

# ---- shops --------------------------------------------------------------
def garment(m, x, y, z, w, r, along='x'):
    c = pick(r, 'red', 'teal', 'navy', 'mustard', 'cream', 'plum', 'olive', 'black', 'paper'); h = r.uniform(.62, .95); t = .035
    if along == 'x': m.box(x - t, x + t, y - h, y - .06, z - w / 2, z + w / 2, c); m.box(x - .01, x + .01, y - .06, y, z - .02, z + .02, M['metal'])
    else: m.box(x - w / 2, x + w / 2, y - h, y - .06, z - t, z + t, c)
def rack(m, x0, x1, y, z, r):
    m.box(x0, x1, y + 1.42, y + 1.45, z - .015, z + .015, M['metal']); 
    for x in (x0, x1): m.box(x - .015, x + .015, y, y + 1.45, z - .015, z + .015, M['metal']); m.box(x - .02, x + .02, y, y + .03, z - .28, z + .28, M['metal'])
    x = x0 + .08
    while x < x1 - .06: garment(m, x, y + 1.42, z, .46, r); x += r.uniform(.085, .15)
def shelves(m, x0, x1, y, z, r, rows=4, kind='fold'):
    m.box(x0, x1, y, y + .5 * rows + .12, z - .02, z, M['wood'], 'k')
    for k in range(rows):
        yy = y + .12 + k * .5; m.box(x0, x1, yy - .03, yy, z, z + .38, M['wood'], 'k'); m.box(x0, x1, yy - .035, yy - .03, z + .33, z + .36, M['warmsoft'], 't'); x = x0 + .06
        while x < x1 - .28:
            w = r.uniform(.12, .30)
            if kind == 'fold': m.box(x, x + w, yy, yy + r.choice([.10, .16, .22]), z + .05, z + .32, pick(r, 'navy', 'cream', 'teal', 'mustard', 'paper', 'red', 'olive'), 'bk')
            elif kind == 'book': w = r.uniform(.03, .06); m.box(x, x + w, yy, yy + r.uniform(.2, .32), z + .06, z + .30, pick(r, 'red', 'navy', 'teal', 'mustard', 'cream', 'plum', 'black'), 'bk'); w -= .035
            else: m.box(x, x + w, yy, yy + r.uniform(.14, .36), z + .06, z + .30, pick(r, 'paper', 'black', 'red', 'metal', 'brass'), 'bk')
            x += w + .04
def table(m, x, y, z, w, d, h=.76, top='wood'):
    m.box(x - w/2, x + w/2, y + h - .04, y + h, z - d/2, z + d/2, M[top]); [m.box(x + a*(w/2-.05) - .02, x + a*(w/2-.05) + .02, y, y + h - .04, z + b*(d/2-.05) - .02, z + b*(d/2-.05) + .02, M['dark'], 'tb') for a in (-1, 1) for b in (-1, 1)]
def chair(m, x, y, z, s, c='wood'):
    m.box(x - .21, x + .21, y + .43, y + .47, z - .21, z + .21, M[c]); m.box(x - .21, x + .21, y + .62, y + .90, z + s*.19 - .015, z + s*.19 + .015, M[c]); [m.box(x + a*.19 - .014, x + a*.19 + .014, y, y + (.9 if b == s else .43), z + b*.19 - .014, z + b*.19 + .014, M['dark'], 'b') for a in (-1, 1) for b in (-1, 1)]
def shop(m, x0, x1, y, h, dep, kind, r):
    w = x1 - x0; fl = y + .012
    m.poly([(x0, fl, -.35), (x1, fl, -.35), (x1, fl, -dep), (x0, fl, -dep)], M['wood' if kind in ('cafe', 'books') else 'stone']); m.poly([(x0, y, -dep), (x1, y, -dep), (x1, y + h, -dep), (x0, y + h, -dep)], M[dict(fashion='cream', tech='paper', cafe='teal', books='navy', home='shopw')[kind]])
    m.poly([(x0, y + h, -dep), (x1, y + h, -dep), (x1, y + h, -.35), (x0, y + h, -.35)], M['shopw']); m.box(x1 - .09, x1 + .09, y, y + h, -dep, -.5, M['shopw'], 'tbk')
    for i in range(max(2, int(w / 1.5))):       # downlights and a light line
        xx = x0 + (i + .5) * w / max(2, int(w / 1.5)); [m.cyl(xx, zz, y + h - .02, y + h - .019, .09, M['warm'], 10) or m.poly([(xx-.09, y+h-.02, zz-.09), (xx+.09, y+h-.02, zz-.09), (xx+.09, y+h-.02, zz+.09), (xx-.09, y+h-.02, zz+.09)], M['warm']) for zz in (-1.5, -3.6, -5.8)]
    m.box(x0 + .3, x1 - .3, y + h - .30, y + h - .24, -dep + .02, -dep + .1, M['cove' if kind != 'tech' else 'cool'], 'k')
    if kind == 'fashion':
        rack(m, x0 + .5, x0 + w * .46, y, -3.1, r); rack(m, x0 + w * .56, x1 - .5, y, -4.0, r); shelves(m, x0 + .3, x1 - .4, y, -dep + .03, r); table(m, (x0 + x1) / 2, y, -5.4, 1.5, .7)
        for k in range(5): a = (x0 + x1) / 2 - .6 + k * .27; m.box(a, a + .22, y + .76, y + .76 + r.choice([.06, .12]), -5.6, -5.25, pick(r, 'navy', 'cream', 'red', 'mustard'), 'b')
        for k in range(2): xx = x0 + w * (.28 + .44 * k); m.box(xx - .55, xx + .55, y, y + .12, -1.75, -.75, M['paper'], 'b')
    if kind == 'tech':
        for k in range(3):
            table(m, x0 + w * (k + .5) / 3, y, -2.6, w / 3 - .7, .8, .92, 'paper'); 
            for j in range(4): a = x0 + w * (k + .5) / 3 - .5 + j * .3; m.box(a, a + .14, y + .96, y + 1.12, -2.62, -2.60, M['screen'], 'k'); m.box(a, a + .14, y + .92, y + 1.13, -2.64, -2.62, M['black'])
        n = max(2, int(w / 2)); [m.box(x0 + .3 + i * (w - .5) / n, x0 + .1 + (i + 1) * (w - .5) / n, y + 1.1, y + 2.1, -dep + .05, -dep + .1, M['black'], 'k') or m.box(x0 + .34 + i * (w - .5) / n, x0 + .06 + (i + 1) * (w - .5) / n, y + 1.14, y + 2.06, -dep + .1, -dep + .11, M['screen'], 'k') for i in range(n)]
        m.box(x0 + .8, x1 - .8, y, y + 1.0, -5.3, -4.7, M['paper'], 'b')
    if kind == 'cafe':
        for k in range(max(2, int(w / 2.1))): xx = x0 + 1.1 + k * 2.1; [table(m, xx, y, z_, .72, .72) or chair(m, xx, y, z_ + .62, 1) or chair(m, xx, y, z_ - .62, -1) for z_ in (-1.7, -3.7) if xx < x1 - .8]
        for k in range(max(2, int(w / 2.1))): xx = x0 + 1.1 + k * 2.1; [m.box(xx - .004, xx + .004, y + 2.1, y + h, z_ - .004, z_ + .004, M['dark'], 'tb') or m.cyl(xx, z_, y + 1.98, y + 2.14, .16, M['brass'], 12, .05) or m.poly([(xx - .1, y + 1.985, z_ - .1), (xx + .1, y + 1.985, z_ - .1), (xx + .1, y + 1.985, z_ + .1), (xx - .1, y + 1.985, z_ + .1)], M['lamp']) for z_ in (-1.7, -3.7) if xx < x1 - .8]
        m.box(x0 + .5, x1 - .5, y, y + 1.05, -5.7, -5.1, M['wood'], 'b'); m.box(x0 + .45, x1 - .45, y + 1.05, y + 1.1, -5.75, -5.05, M['stone']); shelves(m, x0 + .5, x1 - .5, y + .9, -dep + .03, r, 3, 'jar')
    if kind in ('books', 'home'):
        shelves(m, x0 + .3, x1 - .3, y, -dep + .03, r, 5, 'book' if kind == 'books' else 'jar')
        for z_ in (-2.2, -4.2): m.box(x0 + .8, x1 - .8, y, y + .55, z_ - .35, z_ + .35, M['wood'], 'b'); [m.box(a, a + .22, y + .55, y + .55 + r.uniform(.05, .3), z_ - .25, z_ + .2, pick(r, 'red', 'cream', 'teal', 'mustard', 'navy', 'paper'), 'b') for a in np.arange(x0 + .9, x1 - 1.1, .32)]

SIGNS = 48; _sg = [0]
def fascia(m, x0, x1, y0, y1, z, cell=None, mm='sign'):
    """A shop sign: a box whose face shows one cell of the sheet of invented names the app draws."""
    if cell is None: _sg[0] += 1; cell = _sg[0] * 7 % SIGNS
    m.box(x0, x1, y0, y1, z - .14, z - .01, M['seam'], 'k'); e = .002; m.poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], M[mm], [(cell + e, 0), (cell + 1 - e, 0), (cell + 1 - e, 1), (cell + e, 1)])
_po = [0]
def poster(m, x0, x1, y0, y1, z):
    """A lit case; the app puts the film's own picture in it, cut differently in each."""
    _po[0] += 1; k = _po[0]; e = .002; m.poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], M['film'], [(k + e, 0), (k + 1 - e, 0), (k + 1 - e, 1), (k + e, 1)])
def pane(g, x0, x1, y0, y1, z, nx, ny, mm='glassg'):
    """Clear glass with its frame drawn in: nx by ny panes."""
    g.poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat(mm, '#223344'), [(0, 0), (nx, 0), (nx, ny), (0, ny)])
def rooms(m, p, y0, y1, fh, mm, u0=0., w=3.4):
    """Windows with rooms behind them, along a line p of (x, z): one unit of the pattern is one room."""
    u = u0; f0 = 0
    for (ax, az), (bx, bz) in zip(p, p[1:]):
        l = math.hypot(bx - ax, bz - az) / w; m.poly([(ax, y0, az), (bx, y0, bz), (bx, y1, bz), (ax, y1, az)], M[mm], [(u, f0), (u + l, f0), (u + l, f0 + (y1 - y0) / fh), (u, f0 + (y1 - y0) / fh)]); u += l

def wing(m, g, s, floors, lid=False):
    """As photographed: floors of flush glazing between floors of recessed shops with their names above the glass, white metal panels round them."""
    x0, x1 = sorted((s * 13.1, s * BX)); r = random.Random(17 + s + 5 * lid); bays = 6 if s < 0 else 5; bw = (x1 - x0) / bays
    for k, (a, b) in enumerate(floors):
        deep = (k % 2 == 1) != lid; z = -.85 if deep else -.06; top = b - .40
        m.box(x0, x1, a - .02, a + .42, -.6 if not deep else -1.0, .34, M['acp']); m.box(x0, x1, b - .40, b - .0, -1.0, .34, M['acp']); m.box(x0, x1, b - .44, b - .40, z + .1, z + .16, M['cove'], 't')
        for i in range(bays + 1): x = x0 + bw * i; w = .30 if deep else .24; m.box(max(x0, x - w), min(x1, x + w), a + .42, top, -1.0, .30, M['acp'], 'tb')
        for i in range(bays):
            c, d = x0 + bw * i + (.30 if deep else .24), x0 + bw * (i + 1) - (.30 if deep else .24)
            if deep:
                fascia(m, c, d, top - .78, top, -.12); pane(g, c, d, a + .42, top - .78, z, 4, 1); m.poly([(c, a + .43, .3), (d, a + .43, .3), (d, a + .43, z), (c, a + .43, z)], M['stone']); pane(g, c, d, a + .42, a + 1.36, .22, 3, 1, 'glassr'); m.box(c, d, a + 1.36, a + 1.41, .19, .25, M['metal'])
            else:
                pane(g, c, d, a + .42, top, z, 4, 3)
                if r.random() < .5 and not lid: fascia(m, c + .5, d - .5, top - .74, top - .18, -.12)
        if not lid:
            kinds = [['fashion', 'fashion', 'tech'], ['cafe', 'books', 'fashion'], ['home', 'fashion', 'cafe']][k]; [shop(m, x0 + (x1 - x0) * i / 3, x0 + (x1 - x0) * (i + 1) / 3, a + .42, b - .4 - a - .42, 7.4, kinds[(i + (s > 0)) % 3], r) for i in range(3)]
        else:   # the cinema's own foyer behind the upper glass
            m.poly([(x0, a + .42, -3.4), (x1, a + .42, -3.4), (x1, b - .4, -3.4), (x0, b - .4, -3.4)], M['cream']); m.poly([(x0, a + .425, -.4), (x1, a + .425, -.4), (x1, a + .425, -3.4), (x0, a + .425, -3.4)], M['stone']); m.poly([(x0, b - .41, -3.4), (x1, b - .41, -3.4), (x1, b - .41, -.4), (x0, b - .41, -.4)], M['shopw'])
            for i in range(12): x = x0 + (i + .5) * (x1 - x0) / 12; m.poly([(x - .5, b - .43, -1.9), (x + .5, b - .43, -1.9), (x + .5, b - .43, -1.6), (x - .5, b - .43, -1.6)], M['warm']); m.box(x - .62, x + .62, a + 1.0, a + 2.8, -3.4, -3.34, M['black'], 'k') if i % 2 == 0 else None; poster(m, x - .56, x + .56, a + 1.06, a + 2.74, -3.33) if i % 2 == 0 else None
def crest(x):
    """The roof line of the front: low and level over the left wing, then one long rise to the right."""
    t = min(1, max(0, (x + 3) / 31)); return 23.5 + .5 * math.sin(max(0, min(1, (x + 38.75) / 34)) * math.pi) + 11.2 * t * t * (3 - 2 * t)

def escalator(m, x, y0, y1, z0, run, s=1):
    n = int((y1 - y0) / .21); dz = run / n
    for i in range(n): a = z0 - i * dz; m.box(x - .5, x + .5, y0 + i * .21 - .2, y0 + (i + 1) * .21, a - dz, a, M['metal'], 'b'); m.box(x - .5, x + .5, y0 + (i + 1) * .21 - .02, y0 + (i + 1) * .21 + .002, a - .025, a + .002, M['mustard'], 'bk') if i % 1 == 0 else None
    for q in (-1, 1):
        a, b = x + q * .5, x + q * .78; a, b = min(a, b), max(a, b); P = lambda xx, k, h: (xx, y0 + (y1 - y0) * k + h, z0 - run * k)
        m.poly([P(a, 0, .16), P(b, 0, .16), P(b, 1, .16), P(a, 1, .16)], M['metal']); 
        for xx, f in ((a, 1), (b, 0)): q_ = [P(xx, 0, -.5), P(xx, 1, -.5), P(xx, 1, .16), P(xx, 0, .16)]; m.poly(q_ if f else q_[::-1], M['white'])
        c = x + q * .62; m.poly([P(c - .04, 0, 1.0), P(c + .04, 0, 1.0), P(c + .04, 1, 1.0), P(c - .04, 1, 1.0)], M['black']); [m.poly([P(c + d, 0, .94), P(c + d, 1, .94), P(c + d, 1, 1.0), P(c + d, 0, 1.0)][::(1 if d < 0 else -1)], M['black']) for d in (-.04, .04)]; m.poly([P(c - .02, 0, .165), P(c + .02, 0, .165), P(c + .02, 1, .165), P(c - .02, 1, .165)], M['cove'])

GX = np.arange(-170, 171, 10.)       # streets come from the map as one distance every ten metres
at = lambda q, x: float(np.interp(x, GX, q))
def strip(m, q, o0, o1, y, mm, x0=-170, x1=170, step=8.):
    """A band that follows a real line on the map, o0..o1 metres to its street side."""
    xs = np.arange(x0, x1 + .1, step); z = np.interp(xs, GX, q)
    for i in range(len(xs) - 1): a, b = xs[i], xs[i + 1]; m.poly([(a, y, z[i] + o1), (b, y, z[i+1] + o1), (b, y, z[i+1] + o0), (a, y, z[i] + o0)], M[mm])
def edge(m, q, o, y0, y1, mm, w=.18, x0=-170, x1=170, step=8.):
    xs = np.arange(x0, x1 + .1, step); z = np.interp(xs, GX, q) + o
    for i in range(len(xs) - 1):
        a, b, p, r_ = xs[i], xs[i+1], z[i], z[i+1]; h = w / 2
        m.poly([(a, y1, p + h), (b, y1, r_ + h), (b, y1, r_ - h), (a, y1, p - h)], M[mm]); m.poly([(a, y0, p + h), (b, y0, r_ + h), (b, y1, r_ + h), (a, y1, p + h)], M[mm]); m.poly([(b, y0, r_ - h), (a, y0, p - h), (a, y1, p - h), (b, y1, r_ - h)], M[mm])

def street(m, BX=38.75, door=9.4, path=True):
    """Pavements, carriageways, the light rail where there is one, lamps, planters and benches. Returns where the planters stand."""
    RUNS, RAIL = TOWN['runs'], TOWN['rail']; near, far = RUNS[0], RUNS[-1]; k1 = lambda x: at(near['z'], x) - near['w'] / 2; xs = np.arange(-170, 170.1, 5.)
    for a, b in zip(xs[:-1], xs[1:]):       # near pavement
        k = .42 if abs((a + b) / 2) < BX else -46.; m.poly([(a, 0, k1(a)), (b, 0, k1(b)), (b, 0, min(k, k1(b) - 1)), (a, 0, min(k, k1(a) - 1))], M['pave'])
    if path: m.box(-door, door, -.01, .016, .3, k1(0) - .5, M['stone'], 'b')
    edge(m, near['z'], -near['w'] / 2 - .1, -.16, .03, 'kerb', .24)
    for i, r in enumerate(RUNS):
        q, h = r['z'], r['w'] / 2; strip(m, q, -h, h, -.13, 'road'); n = max(2, round((r['w'] - 1.2) / 3.4)); one = len(RUNS) == 1
        for s in (-1, 1):
            if not (i == 0 and s < 0): edge(m, q, s * (h + .1), -.16, .05, 'kerb', .24)
            strip(m, q, s * (h - .35) - .06, s * (h - .35) + .06, -.12, 'line')
        for j in range(1, n):
            o = -h + r['w'] * j / n
            for x in np.arange(-168, 168, 6. if not (one and j == n // 2) else 3.): m.poly([(x, -.12, at(q, x) + o + .07), (x + 3, -.12, at(q, x + 3) + o + .07), (x + 3, -.12, at(q, x + 3) + o - .07), (x, -.12, at(q, x) + o - .07)], M['line'])
        for j in range(9): a, b = -h + .5 + j * (2 * h - 1) / 9, -h + .5 + (j + .52) * (2 * h - 1) / 9; c = at(q, 14); m.poly([(12.5, -.119, c + a), (15.9, -.119, c + a), (15.9, -.119, c + b), (12.5, -.119, c + b)], M['line'])
    if len(RUNS) == 2:      # what lies between the carriageways
        o0, o1 = near['w'] / 2 + .2, -far['w'] / 2 - .2
        for a, b in zip(xs[:-1], xs[1:]):
            p0, p1, q0, q1 = at(near['z'], a) + o0, at(near['z'], b) + o0, at(far['z'], a) + o1, at(far['z'], b) + o1
            if q0 > p0 and q1 > p1: m.poly([(a, -.02 if RAIL else .02, q0), (b, -.02 if RAIL else .02, q1), (b, -.02 if RAIL else .02, p1), (a, -.02 if RAIL else .02, p0)], M['ballast' if RAIL else 'grass' if 'grass' in M else 'soil'])
    if len(RAIL) == 2:
        T1, T2 = RAIL
        for q in (T1, T2):
            strip(m, q, -1.25, 1.25, .03, 'concrete'); [edge(m, q, s * .72, .03, .15, 'rail', .075) for s in (-1, 1)]
            for x in np.arange(-120, 120, .7 * 2): m.poly([(x, .04, at(q, x) + 1.2), (x + .28, .04, at(q, x) + 1.2), (x + .28, .04, at(q, x) - 1.2), (x, .04, at(q, x) - 1.2)], M['kerb'])
        for q, o in ((near['z'], near['w'] / 2 + .75), (far['z'], -far['w'] / 2 - .75)):
            [edge(m, q, o, y, y + .035, 'white', .03) for y in (.55, 1.02)]
            for x in np.arange(-168, 168, 2.): m.box(x - .022, x + .022, -.02, 1.08, at(q, x) + o - .022, at(q, x) + o + .022, M['white'], 'b')
        for x in np.arange(-162, 170, 36.):
            c = (at(T1, x) + at(T2, x)) / 2; m.cyl(x, c, 0, 6.9, .11, M['metal'], 10, .07); m.box(x - .035, x + .035, 6.0, 6.07, c - 3.2, c + 3.2, M['metal']); m.box(x - .03, x + .03, 6.6, 6.65, c - 1.6, c + 1.6, M['metal'])
        for q in (T1, T2):
            for y in (5.35, 6.0): edge(m, q, 0, y, y + .02, 'black', .02)
    for x in np.arange(-153, 160, 25.5):    # street lamps
        for zz, s in ((k1(x) - .7, 1), (at(far['z'], x) + far['w'] / 2 + .7, -1)):
            if abs(x) < 9 and s > 0: continue
            m.cyl(x, zz, 0, .5, .11, M['dark'], 10, .09); m.cyl(x, zz, .5, 7.6, .075, M['dark'], 10, .05); a, b = sorted((zz, zz + s * 1.9)); m.box(x - .035, x + .035, 7.54, 7.62, a, b, M['dark']); a, b = sorted((zz + s * 1.1, zz + s * 1.95)); m.box(x - .13, x + .13, 7.52, 7.58, a, b, M['dark']); m.box(x - .1, x + .1, 7.50, 7.52, a + .05, b - .05, M['lamp'], 't')
    pots = []; z0 = min(5.1, k1(0) - 5.2); x = door + 8.
    while x < BX - 2 and len(pots) < 6:
        if z0 > 2.2:
            for s in (-1, 1):
                x_ = s * x; pots.append([round(x_, 2), round(z0 + .95, 2)]); m.box(x_ - 1.15, x_ + 1.15, 0, .46, z0, z0 + 1.9, M['panel'], 'bt'); m.box(x_ - 1.15, x_ + 1.15, .40, .46, z0, z0 + 1.9, M['panel'], 'b'); m.box(x_ - 1.0, x_ + 1.0, .46, .475, z0 + .15, z0 + 1.75, M['soil'], 'b'); m.box(x_ - 1.1, x_ + 1.1, .02, .05, z0 + 1.9, z0 + 1.92, M['cove'], 'k')
                if x + 8.4 < BX - 2: b = x_ + s * 4.2; [m.box(b - 1.0, b + 1.0, .42, .45, z0 + .6 + j * .11, z0 + .69 + j * .11, M['wood']) for j in range(5)]; [m.box(b + d - .04, b + d + .04, 0, .42, z0 + .62, z0 + 1.1, M['dark'], 'b') for d in (-.75, .75)]
        x += 8.4
    for x in np.arange(-door + 1, door - .9, 2.1): m.cyl(x, k1(x) - .55, 0, .78, .07, M['metal'], 12); m.cyl(x, k1(x) - .55, .66, .70, .073, M['cove'], 12)
    for a, b in zip(xs[:-1], xs[1:]): m.poly([(a, 0, 75), (b, 0, 75), (b, 0, at(far['z'], b) + far['w'] / 2), (a, 0, at(far['z'], a) + far['w'] / 2)], M['pave'])      # far pavement, where you are standing
    return pots

def ground(m, W=88., Z0=-62., Z1=82.):
    """The sheet of light on the ground. The street itself is built in the app and reads this sheet by place."""
    m.poly([(-W, 0, Z1), (W, 0, Z1), (W, 0, Z0), (-W, 0, Z0)], mat('ground', '#6a6763'))
def flatuv(o):
    l = o.data.uv_layers.new(name='light'); o.data.uv_layers.active = l; l.active_render = True; l.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])

def build():
    global M; M = mats(); mall, lid, lobby, site, glass, tower = (Mesh() for _ in range(6)); G = mat('glassm', '#223344'); rng = random.Random(7)
    for s in (-1, 1):
        wing(mall, glass, s, [(0, 4.7), (4.7, 9.2), (9.2, 13.7)]); wing(lid, glass, s, [(13.9, 18.4), (18.4, 22.9)], True)
        xs = s * BX; mall.box(min(xs, xs - s*.4), max(xs, xs - s*.4), 0, 14, BZ, .1, M['acp'], 'tb'); lid.box(min(xs, xs - s*.4), max(xs, xs - s*.4), 14, 23.5, BZ, .1, M['acp'], 'b')
        for m, y0, y1 in ((mall, .6, 14), (lid, 14, 19.2)):      # slats wrap both corners
            a, b = s * (BX - 2.2), s * (BX + .75); q0, q1 = min(a, b), max(a, b); m.poly([(q0, y0, 1.0), (q1, y0, 1.0), (q1, y1, 1.0), (q0, y1, 1.0)], M['slats']); q = [(b, y0, 1.0), (b, y0, -6), (b, y1, -6), (b, y1, 1.0)]; m.poly(q if s > 0 else q[::-1], M['slats']); q = [(a, y0, .34), (a, y0, 1.0), (a, y1, 1.0), (a, y1, .34)]; m.poly(q if s > 0 else q[::-1], M['slats'])
            if y1 > 15: m.poly([(q0, y1, 1.0), (q1, y1, 1.0), (q1, y1, -6), (q0, y1, -6)], M['dark'])
    mall.box(-BX, BX, 0, 14, BZ - .4, BZ, M['acp'], 'tb'); lid.box(-BX, BX, 14, 23.5, BZ - .4, BZ, M['acp'], 'b'); lid.poly([(-BX, 22.9, .1), (BX, 22.9, .1), (BX, 22.9, BZ), (-BX, 22.9, BZ)], M['roof'])
    X = np.linspace(-BX, BX, 51)      # panels that rise in one curve behind the slatted box, with the roof bent over them
    for a, b in zip(X[:-1], X[1:]):
        ya, yb = crest(a), crest(b); D = -11.; lid.poly([(a, 22.9, .34), (b, 22.9, .34), (b, yb, .34), (a, ya, .34)], M['band']); lid.poly([(b, 22.9, D), (a, 22.9, D), (a, ya, D), (b, yb, D)], M['acp']); lid.poly([(a, ya, .62), (b, yb, .62), (b, yb, D), (a, ya, D)], M['roof']); lid.poly([(a, ya - .30, .62), (b, yb - .30, .62), (b, yb, .62), (a, ya, .62)], M['metal']); lid.poly([(a, ya - .30, .34), (b, yb - .30, .34), (b, yb - .30, .62), (a, ya - .30, .62)], M['metal'])
    for i in range(27): x = -37.2 + i * 2.86; y = crest(x) - .75; lid.box(x - .035, x + .035, y, y + .07, .34, 1.55, M['metal'], 'k'); lid.box(x - 1.43, x + 1.43, y + .0, y + .05, 1.5, 1.56, M['metal']) if abs(crest(x + 1.43) - crest(x - 1.43)) < .25 else None
    lid.poly([(BX, 22.9, .34), (BX, 22.9, -11), (BX, crest(BX), -11), (BX, crest(BX), .34)], M['band']); lid.poly([(-BX, 22.9, -11), (-BX, 22.9, .34), (-BX, crest(-BX), .34), (-BX, crest(-BX), -11)], M['band'])
    for y, n, x0 in ((25.0, 5, 8.), (28.3, 3, 14.6)):
        for i in range(n): x = x0 + i * 3.3; lid.box(x - .85, x + .85, y - .08, y + .92, .34, .42, M['frame'], 'k'); rooms(lid, [(x - .78, .43), (x + .78, .43)], y, y + .84, .84, 'wind', i, 1.56)
    for i in range(9): a = -34 + i * 6.3; zz = -16 - (i * 37 % 19); lid.box(a, a + 2.6, 22.9, 24.3, zz - 1.9, zz, M['metal'], 'b'); lid.cyl(a + .8, zz - .95, 24.3, 24.36, .52, M['dark'], 20); lid.cyl(a + 1.85, zz - .95, 24.3, 24.36, .52, M['dark'], 20)
    for i in range(4): lid.cyl(-30 + i * 3.1, -30, 22.9, 25.2, 1.1, M['black'], 20)
    # ---- slatted box: dark horizontal bars before three bays of windows; the bars reach the pavement beside the portal
    x, y1, z = 13.12, 24.9, 3.2
    for m, y0, y_ in ((mall, 8.85, LV), (lid, LV, y1)): m.poly([(-x, y0, z), (x, y0, z), (x, y_, z), (-x, y_, z)], M['slats'])
    for s in (-1, 1):
        a, b = sorted((s * 10.1, s * x)); mall.poly([(a, .3, z), (b, .3, z), (b, 8.85, z), (a, 8.85, z)], M['slats'])
        for m, y0, y_ in ((mall, .3, LV), (lid, LV, y1)): q = [(s * x, y0, z), (s * x, y0, -.3), (s * x, y_, -.3), (s * x, y_, z)]; m.poly(q if s > 0 else q[::-1], M['slats'])
    lid.poly([(-x, y1, z), (x, y1, z), (x, y1, -.4), (-x, y1, -.4)], M['dark']); lid.box(-x - .1, x + .1, y1, y1 + .14, .3, z + .06, M['dark'], 'b'); mall.box(-10.2, 10.2, 8.80, 8.84, 3.6, 3.9, M['cove'], 'b')
    # ---- portal
    for s in (-1, 1):
        a, b = sorted((s * 8.5, s * 10.1)); mall.box(a, b, 0, 6.9, -.2, 4.5, M['acpw'], 'b'); a, b = sorted((s * 8.52, s * 8.44)); mall.box(a, b, .1, 6.6, 3.9, 4.0, M['cove'], '')
    mall.box(-10.1, 10.1, 6.9, 8.78, -.2, 4.6, M['acpw'], 'b'); mall.poly([(-8.5, 6.9, -.2), (8.5, 6.9, -.2), (8.5, 6.9, 4.55), (-8.5, 6.9, 4.55)], M['wood'])
    for xx in (-2.9, 2.9): mall.cyl(xx, 3.4, 0, 6.9, .34, M['panel'], 28, cap=False); mall.cyl(xx, 3.4, 0, .14, .42, M['metal'], 28)
    for i in range(7):
        for zz in (1.1, 3.0): xx = -7.2 + i * 2.4; mall.poly([(xx - .13, 6.89, zz - .13), (xx + .13, 6.89, zz - .13), (xx + .13, 6.89, zz + .13), (xx - .13, 6.89, zz + .13)], M['lamp'])
    for cx in (-5.6, 0, 5.6):      # clusters of small lamps hang in the portal
        for k in range(9): a = k * 2.4; q = .16 + .05 * k; xx, zz, yy = cx + math.cos(a) * q, 2.0 + math.sin(a) * q, 5.2 + (k * 7 % 9) * .11; mall.box(xx - .004, xx + .004, yy + .1, 6.9, zz - .004, zz + .004, M['dark'], 'tb'); mall.cyl(xx, zz, yy, yy + .11, .055, M['lamp'], 8, .03)
    mall.box(-13, 13, 8.9, 13.9, -.5, -.42, M['shopw'], 'tb')
    # ---- entrance hall
    H = 13.2; mall.poly([(-12.9, 0, -14), (12.9, 0, -14), (12.9, H, -14), (-12.9, H, -14)], M['shopw']); mall.poly([(-12.9, 0, -.2), (-12.9, 0, -14), (-12.9, H, -14), (-12.9, H, -.2)], M['shopw']); mall.poly([(12.9, 0, -14), (12.9, 0, -.2), (12.9, H, -.2), (12.9, H, -14)], M['shopw']); mall.poly([(-12.9, .02, .3), (12.9, .02, .3), (12.9, .02, -14), (-12.9, .02, -14)], M['stone']); mall.poly([(-12.9, 8.6, -5.5), (12.9, 8.6, -5.5), (12.9, 8.6, -.4), (-12.9, 8.6, -.4)], M['shopw']); mall.poly([(-12.9, H, -14), (12.9, H, -14), (12.9, H, -.4), (-12.9, H, -.4)], M['shopw'])
    for i in range(8): xx = -10.5 + i * 3; [mall.poly([(xx - .8, 8.59, zz - .1), (xx + .8, 8.59, zz - .1), (xx + .8, 8.59, zz + .1), (xx - .8, 8.59, zz + .1)], M['warm']) for zz in (-1.6, -4)]; mall.poly([(xx - .8, H - .01, -9.1), (xx + .8, H - .01, -9.1), (xx + .8, H - .01, -8.7), (xx - .8, H - .01, -8.7)], M['warm'])
    for s in (-1, 1): escalator(mall, s * 1.3, 0, 5.1, -4.4, 8.6)
    mall.box(-12.9, 12.9, 4.7, 5.12, -14, -12.9, M['white']); [mall.box(xx - .02, xx + .02, 5.12, 6.1, -12.95, -12.91, M['metal']) for xx in np.arange(-12.6, 12.7, 1.4)]; mall.box(-12.9, 12.9, 6.1, 6.15, -12.96, -12.9, M['metal'])
    mall.box(-7.6, -4.6, 0, 1.05, -4.9, -4.1, M['wood'], 'b'); mall.box(-7.7, -4.5, 1.05, 1.1, -5., -4., M['stone']); [poster(mall, x - .75, x + .75, 1.1, 3.4, -13.9) for x in (-8.2, -6.1, 5.2, 7.4, 9.6)]
    for s in (-1, 1): mall.box(s * 5.6 - .55, s * 5.6 + .55, 0, 2.05, -2.5, -2.38, M['black'], 'b'); poster(mall, s * 5.6 - .48, s * 5.6 + .48, .25, 1.98, -2.37)
    # glass doors with frames and long handles
    for i in range(8): xx = -8.5 + i * 17 / 7; mall.box(xx - .045, xx + .045, 0, 6.9, -.1, .06, M['dark'], 'tb')
    for y in (2.55, 4.7, 6.82): mall.box(-8.5, 8.5, y - .04, y + .04, -.1, .06, M['dark'])
    for i in range(7): c = -8.5 + (i + .5) * 17 / 7; mall.box(c - .015, c + .015, 0, 2.5, -.06, .02, M['dark'], 'tb'); [mall.box(c + d - .015, c + d + .015, .75, 1.75, .06, .09, M['brass']) for d in (-.12, .12)] if 1 < i < 5 else None
    pane(glass, -8.5, 8.5, 0, 6.9, 0, 1, 1, 'glassp'); mall.box(-3.4, 3.4, .016, .03, .3, 2.0, M['dark'], 'b')
    # ---- cinema floor, open to the sky once the lid is off
    hs = [(h, d, h['x'] - d['W'] / 2 - .02, h['x'] + d['W'] / 2 + .02, -12. - d['L'], -12.) for h in HALLS for d in [hall_dims(h)]]
    lobby.poly([(-BX+.4, LV, 0), (BX-.4, LV, 0), (BX-.4, LV, -12), (-BX+.4, LV, -12)], M['stone']); lobby.box(-BX, BX, LV, LV + .55, -.3, 0, M['white'], 'b')
    for s in (-1, 1): lobby.box(min(s*BX, s*(BX-.4)), max(s*BX, s*(BX-.4)), LV, CUT, BZ, 0, M['white'], 'b')
    cutm = mat('cut', '#d8d4cc'); M['cut'] = cutm; edges = [-BX + .4]
    for h, d, a, b, z0, z1 in sorted(hs, key=lambda q: q[2]): edges += [a, b]
    edges += [BX - .4]
    def block(a, b, z0, z1, skip): lobby.box(a, b, LV, CUT, z0, z1, M['white'], skip + 't'); lobby.poly([(a, CUT, z1), (b, CUT, z1), (b, CUT, z0), (a, CUT, z0)], cutm)
    for i in range(0, len(edges), 2): block(edges[i], edges[i+1], BZ, -12, 'bk')
    for h, d, a, b, z0, z1 in hs:
        block(a, b, BZ, z0 - .02, 'bkf'); xa = h['x'] - d['seatsW'] / 2; op = []
        for bl in h['blocks'][:-1]: xa += bl * h['pitch']; op.append((xa, xa + h['aisle'])); xa += h['aisle']
        cur = a
        for (p, q) in op + [(b, b)]:
            if p > cur: lobby.box(cur, p, LV, LV + 1.05, -12.02, -11.72, M['wood'], 'b'); lobby.box(cur, p, LV + 1.05, LV + 1.09, -12.04, -11.70, M['brass']); lobby.box(cur + .05, p - .05, LV + .05, LV + .08, -11.72, -11.70, M['cove'], 'k')
            cur = q
        for (p, q) in op: lobby.box(p + .05, q - .05, LV, LV + .012, -11.9, -9.4, M['carpet'], 'b'); [lobby.box(xx - .035, xx + .035, LV, LV + 1.0, -11.62, -11.55, M['brass'], 'b') for xx in (p, q)]
    lobby.box(-BX + 1.2, BX - 1.2, LV, LV + .012, -9.4, -7.9, M['carpet'], 'b')
    # concession: counter with glass front, popcorn, fridges, menus
    lobby.box(-6.4, 6.4, LV, LV + 1.0, -5.3, -4.5, M['counter'], 'b'); lobby.box(-6.5, 6.5, LV + 1.0, LV + 1.06, -5.4, -4.4, M['stone']); lobby.box(-6.3, 6.3, LV + .04, LV + .08, -4.5, -4.47, M['cove'], 'k')
    for i in range(24): lobby.box(-6.3 + i * .53, -6.25 + i * .53, LV + .12, LV + .95, -4.5, -4.46, M['brass'], 'k')
    lobby.box(-6, 6, LV, LV + 2.5, -7.6, -7.25, M['black'], 'b')
    for i in range(6): lobby.box(-5.8 + i * 1.97, -4.05 + i * 1.97, LV + 1.45, LV + 2.4, -7.25, -7.22, M['menu' if i % 3 != 1 else 'screen'], 'k'); [lobby.box(-5.7 + i * 1.97, -4.6 + i * 1.97 + (k % 2) * .3, LV + 1.62 + k * .17, LV + 1.67 + k * .17, -7.22, -7.215, M['black'], 'k') for k in range(4)]
    for i, xx in enumerate((-5.4, -1.2, 3.4)):
        lobby.box(xx - .45, xx + .45, LV + 1.06, LV + 1.14, -5.25, -4.65, M['red']); lobby.box(xx - .45, xx + .45, LV + 1.75, LV + 1.95, -5.25, -4.65, M['red']); lobby.box(xx - .40, xx + .40, LV + 1.14, LV + 1.48, -5.2, -4.7, M['cream'], 'b'); [lobby.box(xx + a * .43 - .015, xx + a * .43 + .015, LV + 1.14, LV + 1.75, -4.95 + b * .27 - .015, -4.95 + b * .27 + .015, M['brass'], 'tb') for a in (-1, 1) for b in (-1, 1)]; lobby.box(xx - .3, xx + .3, LV + 1.73, LV + 1.75, -5.1, -4.8, M['warm'], 't')
    for i in range(9): xx = .3 + i * .24; lobby.cyl(xx, -4.75, LV + 1.06, LV + 1.26, .05, M[['red', 'paper'][i % 2]], 10, .068)
    for i in range(4): xx = 7.2 + i * .82; lobby.box(xx, xx + .78, LV, LV + 1.95, -7.6, -6.95, M['black'], 'b'); lobby.box(xx + .05, xx + .73, LV + .2, LV + 1.85, -6.95, -6.94, M['cool'], 'k'); [lobby.box(xx + .08 + j * .105, xx + .16 + j * .105, LV + .28 + k * .32, LV + .50 + k * .32, -6.94, -6.92, pick(rng, 'red', 'mustard', 'teal', 'navy', 'olive'), 'k') for j in range(6) for k in range(5)]
    for xx in (-9.6, -8.4, 11.6, 12.8): lobby.box(xx - .25, xx + .25, LV, LV + .9, -3.3, -3.0, M['black'], 'b'); lobby.box(xx - .27, xx + .27, LV + .9, LV + 1.7, -3.2, -3.1, M['black']); lobby.box(xx - .24, xx + .24, LV + .94, LV + 1.66, -3.1, -3.09, M['screen'], 'k')
    for xx in (-31, -23.5, -16, 17, 24.5, 32):       # sofas and low tables on rugs
        lobby.box(xx - 2.3, xx + 2.3, LV, LV + .012, -6.6, -2.2, M['teal' if xx < 0 else 'plum'], 'b')
        for zz, s in ((-5.9, 1), (-2.9, -1)): lobby.box(xx - 1.4, xx + 1.4, LV + .12, LV + .42, zz - .42, zz + .42, M['fabric']); a, b = sorted((zz - s * .42, zz - s * .24)); lobby.box(xx - 1.4, xx + 1.4, LV + .42, LV + .80, a, b, M['fabric'], 'b'); [lobby.box(xx + q * 1.4 - (.14 if q > 0 else 0), xx + q * 1.4 + (.14 if q < 0 else 0), LV + .42, LV + .60, zz - .42, zz + .42, M['fabric'], 'b') for q in (-1, 1)]; [lobby.box(xx + q * .7 - .2, xx + q * .7 + .2, LV + .44, LV + .78, zz - s * .2 - .05, zz - s * .2 + .05, pick(rng, 'mustard', 'teal', 'red', 'navy')) for q in (-1, 1)]
        lobby.cyl(xx, -4.4, LV, LV + .38, .06, M['dark'], 10); lobby.cyl(xx, -4.4, LV + .38, LV + .42, .55, M['stone'], 28)
    for s in (-1, 1):       # ticket desks at both ends
        c = s * 35.2; lobby.box(c - 1.8, c + 1.8, LV, LV + 1.05, -8.6, -7.9, M['wood'], 'b'); lobby.box(c - 1.9, c + 1.9, LV + 1.05, LV + 1.1, -8.7, -7.8, M['stone']); lobby.box(c - 1.7, c + 1.7, LV + .05, LV + .08, -7.9, -7.88, M['cove'], 'k')
    # ---- blue glass tower on its real footprint
    xs, zs = zip(*TOWN['tower']); tx0, tx1, tz0, tz1 = min(xs) + 1, max(xs) - 1, min(zs) + 1, min(max(zs) - 1, BZ - 1.2); fl, FH = 17, 3.75; nb = int((tx1 - tx0) / 1.6); nd = int((tz1 - tz0) / 1.6)
    rooms(tower, [(tx0, tz0), (tx0, tz1), (tx1, tz1), (tx1, tz0)], 0, fl * FH, FH, 'wint', 0, 3.2)
    for f in (4, 8, 12, 16): y = f * FH; tower.box(tx0 + (tx1 - tx0) * .5, tx1 + .5, y - .5, y + .5, tz1, tz1 + .5, M['dark']); tower.box(tx1, tx1 + .5, y - .5, y + .5, tz1 - 9, tz1, M['dark'])
    tower.box((tx0 + tx1) / 2 - .35, (tx0 + tx1) / 2 + .35, 20, fl * FH, tz1, tz1 + .25, M['dark'], 'b'); tower.box(tx0 - .1, tx0 + .5, 20, fl * FH, tz1, tz1 + .2, M['dark'], 'b')
    tower.box(tx0 - .2, tx1 + .6, fl * FH, fl * FH + 1.3, tz0, tz1 + .6, M['white'], 'b'); tower.box(tx0 + 6, tx1 - 8, fl * FH + 1.3, fl * FH + 4.6, tz0 + 4, tz1 - 4, M['slab'], 'b')
    ground(site); return {k: v.build(k) for k, v in dict(mall=mall, lid=lid, lobby=lobby, site=site, tower=tower, glass=glass).items()}

def dusk(strength=1.5):
    """Just after sunset: a bright sky that still lights everything, warm in the west."""
    w = bpy.context.scene.world; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputWorld'); b = nt.nodes.new('ShaderNodeBackground'); g = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(g.outputs['Generated'], s.inputs[0]); nt.links.new(s.outputs['Z'], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs[0]); nt.links.new(b.outputs[0], o.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*hexlin('#ffb98c'), 1); e[1].position = .8; e[1].color = (*hexlin('#5a76c4'), 1); m = e.new(.24); m.color = (*hexlin('#c3a9cf'), 1); b.inputs[1].default_value = strength
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 1.1; sun.angle = .35; sun.color = (1, .62, .40); so = bpy.data.objects.new('sun', sun); bpy.context.collection.objects.link(so); so.rotation_euler = (V(-.86, -.28, -.42)).to_track_quat('-Z', 'Y').to_euler(); return b

def sign():
    """Ring of 13 segments and the word, on their own so the app can switch them on."""
    out = []; cx, cy, zz = -5.6, 17.4, 3.34; R0, R1 = 1.75, 3.35; seg = 13; a0, a1 = math.radians(48), math.radians(318)
    for i in range(seg):
        m = Mesh(); mm = mat('s%d' % i, '#ffffff', emit=3.2); u0 = a0 + (a1 - a0) * (i + .03) / seg; u1 = a0 + (a1 - a0) * (i + .97) / seg; n = 8; P = lambda r, u, z: (cx + math.cos(u) * r, cy + math.sin(u) * r, z)
        for k in range(n):
            p, q = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n; b = .05
            m.poly([P(R0 + b, p, zz + .34), P(R1 - b, p, zz + .34), P(R1 - b, q, zz + .34), P(R0 + b, q, zz + .34)], mm); m.poly([P(R1 - b, p, zz + .34), P(R1, p, zz + .28), P(R1, q, zz + .28), P(R1 - b, q, zz + .34)], mm); m.poly([P(R1, p, zz + .28), P(R1, p, zz), P(R1, q, zz), P(R1, q, zz + .28)], mm); m.poly([P(R0, q, zz + .3), P(R0, q, zz), P(R0, p, zz), P(R0, p, zz + .3)], mm)
        out.append(m.build('ring%02d' % i))
    f = bpy.data.fonts.load(TMP + '/sign.ttf')
    for body, size, x, y, name in (('Century', 3.5, -3.55, 16.45, 'word0'), ('mall', 1.6, 5.3, 14.85, 'word1')):
        c = bpy.data.curves.new(name, 'FONT'); c.body = body; c.font = f; c.size = size; c.extrude = .13; c.bevel_depth = .02; c.resolution_u = 6; o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); o.location = V(x, y, zz + .18); only(o); bpy.ops.object.convert(target='MESH'); o.data.materials.clear(); o.data.materials.append(mat('word', '#ff5a40', emit=4)); out.append(o)
    return out

if __name__ == '__main__':
    arg = sys.argv[1:]; reset(); O = build(); S = sign(); sky = dusk(); O['glass'].hide_render = True
    for k, o in O.items(): print(k, len(o.data.polygons), 'faces', flush=True)
    if '--front' in arg: O['lobby'].hide_render = O['site'].hide_render = True; front(*HERE['face']); sys.exit()
    if '--quick' in arg:
        if 'a' in arg: O['lobby'].hide_render = True; preview(TMP + '/m1.png', (13, 1.9, 47), (-1, 11.5, 0), 50, 1000, 750, 24)
        if 'c' in arg: O['lobby'].hide_render = True; preview(TMP + '/m3.png', (19, 1.8, 9.2), (6, 4.6, -2), 62, 1000, 750, 24)
        if 'b' in arg: O['lid'].hide_render = True; [setattr(o, 'hide_render', True) for o in S]; preview(TMP + '/m2.png', (6, 36, 20), (0, 13, -14), 50, 1000, 750, 24)
        sys.exit()
    for k in ('mall', 'lid', 'lobby', 'tower'): unwrap(O[k])     # always all of them, so the sheets match the geometry
    flatuv(O['site']); O['lobby'].hide_render = True; [setattr(o, 'hide_render', True) for o in S]
    if '--geo' not in arg:
        for k in [a for a in arg if a in ('mall', 'lid', 'site', 'tower')] or ('mall', 'lid', 'site', 'tower'): two(O[k], dict(mall=2048, lid=2048, site=1024, tower=512)[k], 10, k); print('DONE', k, flush=True)
    O.pop('site'); export(list(O.values()) + S, 'mall'); print('ALL DONE', flush=True)
