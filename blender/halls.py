"""The three auditoriums. Each gets two light bakes: house lights, and a pure
white screen. The app mixes them live, tinting the second with the film."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *

STYLE = {  # wall, wall panel, carpet, step light, fin light, ceiling
  'C1': dict(wall='#26389c', panel='#3247bd', carpet='#a03324', fin='#cfdcff', step='#ffd9ae', ceil='#12142a'),
  'C2': dict(wall='#5e1a22', panel='#8a2a2c', carpet='#23202a', fin='#ffd2b0', step='#ffd9ae', ceil='#170f14'),
  'C3': dict(wall='#3a2270', panel='#523098', carpet='#2c2348', fin='#e7d3ff', step='#ffd9ae', ceil='#151024'),
}

def build(h):
    st = STYLE[h['id']]; d = hall_dims(h); W, L, top = d['W'] / 2, d['L'], d['top']; H = h['height']
    k = h['id']
    wall = mat(k+'wall', st['wall'], noise=.12); panel = mat(k+'panel', st['panel'], noise=.12); carpet = mat(k+'carpet', st['carpet'], noise=.3)
    ceil = mat(k+'ceil', st['ceil']); black = mat('black', '#08080a'); dark = mat('dark', '#1a1a20'); 
    fin = mat(k+'fin', st['fin'], emit=13); step = mat(k+'step', st['step'], emit=9); down = mat('down', '#ffe6c8', emit=60)
    metal = mat('metal', '#3a3a42')
    m = Mesh()
    R = h['curve']; cz = lambda x: x * x / (2 * R)
    n = 28; xs = [-W + 2 * W * i / n for i in range(n + 1)]
    rows = h['rows']; rd = h['rowDepth']
    front = lambda r: h['firstRow'] + r * rd - .42    # z of the riser in front of row r (before curve)
    # stepped, gently curved floor
    for i in range(n):
        a, b = xs[i], xs[i + 1]
        z1 = [0, 0] ; 
        m.poly([(a, 0, front(1) - cz(a)), (b, 0, front(1) - cz(b)), (b, 0, 0), (a, 0, 0)], carpet)
        for r in range(1, rows):
            y0, y1 = tier(r - 1), tier(r); za, zb = front(r) - cz(a), front(r) - cz(b)
            m.poly([(b, y0, zb), (a, y0, za), (a, y1, za), (b, y1, zb)], carpet)
            last = r == rows - 1
            ea = L if last else front(r + 1) - cz(a); eb = L if last else front(r + 1) - cz(b)
            m.poly([(a, y1, ea), (b, y1, eb), (b, y1, zb), (a, y1, za)], carpet)
    # aisles: half steps and step lights
    xa = -d['seatsW'] / 2; aisles = []
    for bi, bl in enumerate(h['blocks'][:-1]):
        xa += bl * h['pitch']; aisles.append((xa, xa + h['aisle'])); xa += h['aisle']
    for (a, b) in aisles:
        mid = (a + b) / 2
        for r in range(1, rows):
            y0, y1 = tier(r - 1), tier(r); z = front(r) - cz(mid)
            if y1 - y0 > .2: m.box(a + .06, b - .06, y0, (y0 + y1) / 2, z - .34, z, carpet, 'bk')
            m.box(a + .1, b - .1, y1 - .045, y1 - .015, z - .02, z, step, 'k')
    # side walls: raked acoustic panels with slim light fins that climb with the seats
    npan = 9; 
    for sx in (-1, 1):
        x = sx * W
        q = [(x, -.05, 0), (x, -.05, L), (x, H, L), (x, H, 0)]
        m.poly(q[::-1] if sx < 0 else q, wall)
        pl = (L - 2.4) / npan
        for i in range(npan):
            z0 = 1.6 + i * pl; zc = z0 + pl / 2
            fy = 0 if zc < front(1) else tier(min(rows - 1, int((zc - front(0)) / rd)))
            hi = min(H - .5, fy + 3.1 + 1.5 * (i % 3 == 1) + .6 * (i % 3 == 2)); 
            x0, x1 = sorted((x, x - sx * .16))
            m.box(x0, x1, fy + .45, hi, z0 + .1, z0 + pl - .22, panel, 'l' if sx < 0 else 'r')
            xf0, xf1 = sorted((x, x - sx * .07))
            m.box(xf0, xf1, fy + .75, hi - .1, z0 + pl - .13, z0 + pl - .07, fin, 'l' if sx < 0 else 'r')
            if i % 2 == 0 and i > 0:
                yb = min(H - 1.2, hi + .25); xb0, xb1 = sorted((x - sx * .04, x - sx * .4))
                m.box(xb0, xb1, yb, yb + .62, zc - .28, zc + .28, black)
    # front wall, masking, plinth
    sw, sh = h['screenW'], h['screenW'] / SCREEN_RATIO; sy = h['screenY']
    m.poly([(-W, 0, 0), (W, 0, 0), (W, H, 0), (-W, H, 0)], black)
    b = .22
    for bx in ((-sw/2-b, sw/2+b, sy-b, sy), (-sw/2-b, sw/2+b, sy+sh, sy+sh+b), (-sw/2-b, -sw/2, sy, sy+sh), (sw/2, sw/2+b, sy, sy+sh)):
        m.box(*bx, .02, .3, black)
    m.box(-W, W, 0, .5, 0, .55, dark, 'bk')
    # rear wall with doors on the aisles and the projection window
    m.poly([(W, top, L), (-W, top, L), (-W, H, L), (W, H, L)], wall)
    for (a, b_) in aisles:
        m.box(a - .12, b_ + .12, top, top + 2.35, L - .06, L, metal, 'f'); m.box(a, b_, top, top + 2.25, L - .08, L - .05, black, 'f')
    m.box(-.7, .7, min(H - .95, top + 2.55), min(H - .45, top + 3.05), L - .1, L, black, 'f')
    # ceiling: dark, with long recessed slots running to the screen
    m.poly([(-W, H, 0), (W, H, 0), (W, H, L), (-W, H, L)], ceil)
    for i in range(5):
        x = -W * .72 + i * W * .36
        for j in range(4):
            z = 3.2 + j * (L - 4.5) / 3.6
            m.box(x - .05, x + .05, H - .03, H, z, z + (L / 5.5), down, 't')
    o = m.build('hall_' + k)
    # light-emitting screen for the second bake only
    s = Mesh(); s.poly([(-sw/2, sy, .06), (sw/2, sy, .06), (sw/2, sy + sh, .06), (-sw/2, sy + sh, .06)], mat('screen', '#ffffff', emit=2.6)); so = s.build('scr')
    # stand-ins so that light and shadow around the seats is right
    p = Mesh(); fab = mat(k+'fab', {'C1':'#1c2f9e','C2':'#a01c1c','C3':'#4a2a90'}[k])
    for r in range(rows):
        x = -d['seatsW'] / 2
        for bl in h['blocks']:
            for c in range(bl):
                xc = x + (c + .5) * h['pitch']; z = h['firstRow'] + r * rd - cz(xc); y = tier(r)
                p.box(xc - .24, xc + .24, y + .3, y + 1.02, z + .2, z + .34, fab, 'b'); p.box(xc - .24, xc + .24, y + .3, y + .46, z - .1, z + .2, fab, 'k')
            x += bl * h['pitch'] + h['aisle']
    po = p.build('proxies')
    return o, so, po

def emit(on, names):
    for m in bpy.data.materials:
        e = m.node_tree.nodes.get('EMIT') if m.node_tree else None
        if e and any(n in m.name for n in names):
            if 'base' not in e: e['base'] = e.inputs[1].default_value
            e.inputs[1].default_value = e['base'] if on else 0

if __name__ == '__main__':
    quick = '--quick' in sys.argv; ids = [a for a in sys.argv if a in STYLE] or list(STYLE)
    size, spp = (512, 24) if quick else (1536, 40)
    for h in HALLS:
        if h['id'] not in ids: continue
        reset(); o, so, po = build(h); d = hall_dims(h); unwrap(o)
        LIGHTS = ['fin', 'step', 'down']
        if quick:
            so.hide_render = False
            preview(f"{TMP}/{h['id']}_a.png", (0, d['top'] + 3.2, d['L'] - .6), (0, 1.5, 3), 70)
            emit(False, LIGHTS); preview(f"{TMP}/{h['id']}_b.png", (d['W']*.3, 3.4, 1.4), (-1, 2.5, d['L']), 80); continue
        so.hide_render = True
        a = bake(o, size, spp, h['id'] + '_house'); save(a, h['id'] + '_house', exposure=1.25, out=None)
        so.hide_render = False; emit(False, LIGHTS)
        a = bake(o, size, spp, h['id'] + '_film'); save(a, h['id'] + '_film', exposure=1.6, out=1024)
        export([o], h['id']); print('DONE', h['id'], d, flush=True)
