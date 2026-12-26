"""The auditoriums of one cinema: CINEMA=century python3 blender/halls.py [hall ...]. Each gets two light bakes: house lights, and a pure
white screen. The app mixes them live, tinting the second with the film."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
T_ = tier

def build(h):
    st = h['look']; style = h.get('style'); tier = lambda r: T_(r, h); d = hall_dims(h); W, L, top = d['W'] / 2, d['L'], d['top']; H = h['height']; k = h['id']; r_ = random.Random(3)
    wall = mat('wall', st['wall']); panel = mat('panel', st['panel']); carpet = mat('carpet', st['carpet']); ceil = mat('ceil', st['ceil']); drape = mat('drape', st['drape'])
    black = mat('black', '#0c0c0f'); dark = mat('dark', '#202026'); metal = mat('metal', '#8b8f96'); brass = mat('brass', '#c49a4e'); cloud = mat('cloud', '#cfc9c0'); wood = mat('wood', '#8a5c3a')
    wash = mat('wash', st['wash'], emit=34); step = mat('step', '#ffd9ae', emit=14); down = mat('down', '#ffe9cf', emit=190); exit_ = mat('exit', '#46e08a', emit=5); cove = mat('hcove', '#ffd6a6', emit=30)
    m = Mesh(); R = h['curve']; cz = lambda x: x * x / (2 * R); n = 40; xs = [-W + 2 * W * i / n for i in range(n + 1)]; rows = h['rows']; rd = h['rowDepth']
    front = lambda r: h['firstRow'] + r * rd - .42    # z of the riser in front of row r (before curve)
    for i in range(n):      # stepped, gently curved floor with a metal nosing on every step
        a, b = xs[i], xs[i + 1]; m.poly([(a, 0, front(1) - cz(a)), (b, 0, front(1) - cz(b)), (b, 0, 0), (a, 0, 0)], carpet)
        for r in range(1, rows):
            y0, y1 = tier(r - 1), tier(r); za, zb = front(r) - cz(a), front(r) - cz(b); m.poly([(b, y0, zb), (a, y0, za), (a, y1, za), (b, y1, zb)], carpet); m.poly([(b, y1 - .03, zb - .008), (a, y1 - .03, za - .008), (a, y1 + .003, za - .008), (b, y1 + .003, zb - .008)], metal)
            last = r == rows - 1; ea = L if last else front(r + 1) - cz(a); eb = L if last else front(r + 1) - cz(b); m.poly([(a, y1, ea), (b, y1, eb), (b, y1, zb), (a, y1, za)], carpet)
    xa = -d['seatsW'] / 2; aisles = []
    for bi, bl in enumerate(h['blocks'][:-1]): xa += bl * h['pitch']; aisles.append((xa, xa + h['aisle'])); xa += h['aisle']
    for (a, b) in aisles:   # aisles: half steps, a light under every edge
        mid = (a + b) / 2
        for r in range(1, rows):
            y0, y1 = tier(r - 1), tier(r); z = front(r) - cz(mid)
            if y1 - y0 > .2: m.box(a + .06, b - .06, y0, (y0 + y1) / 2, z - .34, z, carpet, 'bk'); m.box(a + .1, b - .1, (y0 + y1) / 2 - .035, (y0 + y1) / 2 - .015, z - .36, z - .34, step, 'k')
            m.box(a + .1, b - .1, y1 - .05, y1 - .025, z - .025, z, step, 'k')
    # side walls: fabric panels stand off the wall and are lit from behind
    npan = 9
    for sx in (-1, 1):
        x = sx * W; q = [(x, -.05, 0), (x, -.05, L), (x, H, L), (x, H, 0)]; m.poly(q[::-1] if sx < 0 else q, wall); pl = (L - 2.6) / npan
        def rail(y_, z0, z1, y2):    # sloping hand rail
            a, b = sorted((x - sx * .30, x - sx * .25)); m.poly([(a, y_ + .04, z0), (a, y2 + .04, z1), (b, y2 + .04, z1), (b, y_ + .04, z0)], brass); m.poly([(a, y_, z0), (a, y2, z1), (a, y2 + .04, z1), (a, y_ + .04, z0)][::(1 if sx > 0 else -1)], brass); m.poly([(b, y_, z0), (b, y2, z1), (b, y2 + .04, z1), (b, y_ + .04, z0)][::(-1 if sx > 0 else 1)], brass)
        rail(tier(1) + .92, front(1), front(rows - 1), tier(rows - 1) + .92)
        for i in range(npan):
            z0 = 1.8 + i * pl; zc = z0 + pl / 2; fy = 0 if zc < front(1) else tier(min(rows - 1, int((zc - front(0)) / rd))); hi = min(H - .55, fy + 3.4 + 1.5 * (i % 3 == 1) + .7 * (i % 3 == 2)); a, b = sorted((x - sx * .10, x - sx * .26))
            if style == 'stripes':     # tall alternating strips, floor to ceiling
                m.box(*sorted((x - sx * .04, x - sx * .22)), fy + 1.0, H - .5, z0 + .05, z0 + pl * .46, panel, '')
                for j in range(3): m.box(*sorted((x - sx * .04, x - sx * .13)), fy + 1.0, H - .5, z0 + pl * .50 + j * pl * .16, z0 + pl * .63 + j * pl * .16, wall, '')
                hi = fy + 3.2
            elif style == 'angles':    # red shards that lean against each other on a black wall
                for (za, zb, zc_, y1_, y2_) in ((.02, .52, .10, 3.3, 1.9), (.40, .98, .92, 2.3, 4.1), (.30, .70, .52, 1.5, 3.0)):
                    X = x - sx * (.10 + .12 * (y1_ > 3)); P_ = [(X, fy + 1.0, z0 + za * pl), (X, fy + 1.0, z0 + zb * pl), (X - sx * .16, fy + 1.0 + max(y1_, y2_), z0 + zc_ * pl)]; m.poly(P_ if sx < 0 else P_[::-1], panel); m.poly((P_ if sx > 0 else P_[::-1]), panel)
                hi = fy + 3.0
            else:
                for j in range(3):   # each panel is three upholstered strips
                    za, zb = z0 + .06 + j * (pl - .30) / 3, z0 + .06 + (j + 1) * (pl - .30) / 3 - .025; m.box(a, b, fy + 1.15, hi, za + .02, zb - .02, panel, ''); a2, b2 = sorted((x - sx * .10, x - sx * .245)); m.box(a2, b2, fy + 1.13, hi + .02, za, zb, panel, '')
            m.box(*sorted((x, x - sx * .06)), fy + 1.2, hi - .05, z0 + pl - .17, z0 + pl - .10, wash, 'l' if sx < 0 else 'r'); m.box(*sorted((x - sx * .02, x - sx * .06)), hi + .05, hi + .09, z0 + .15, z0 + pl - .35, wash, ''); m.box(*sorted((x, x - sx * .05)), fy + .02, fy + .16, z0, z0 + pl, dark, 'l' if sx < 0 else 'r')
            if i % 2 == 0 and i > 0:     # surround speakers, tilted boxes with a grille and two cones
                yb = min(H - 1.25, hi + .22); m.box(*sorted((x - sx * .04, x - sx * .40)), yb, yb + .72, zc - .30, zc + .30, black); a, b = x - sx * .405, x - sx * .43
                for (cy, rr) in ((yb + .24, .17), (yb + .55, .075)):
                    P = [(a if q_ else b, cy + math.sin(t) * rr * (1 if q_ else .4), zc + math.cos(t) * rr * (1 if q_ else .4)) for q_ in (1, 0) for t in np.arange(0, 6.28, .524)]; nn = len(P) // 2
                    for t in range(nn): u = (t + 1) % nn; f_ = [P[t], P[u], P[nn + u], P[nn + t]]; m.poly(f_ if sx < 0 else f_[::-1], dark)
    # screen wall: frame, folds of drape at both sides, a low stage
    sw, sh = h['screenW'], h['screenW'] / SCREEN_RATIO; sy = h['screenY']; m.poly([(-W, 0, 0), (W, 0, 0), (W, H, 0), (-W, H, 0)], black); b = .16
    for bx in ((-sw/2-b, sw/2+b, sy-b, sy), (-sw/2-b, sw/2+b, sy+sh, sy+sh+b), (-sw/2-b, -sw/2, sy, sy+sh), (sw/2, sw/2+b, sy, sy+sh)): m.box(*bx, .02, .3, black)
    for s in (-1, 1):
        a, b_ = sw / 2 + b, W - .02; nf = max(8, int((b_ - a) / .035)); pts = [(s * (a + (b_ - a) * i / nf), .22 + .11 * math.sin(i * 1.15) + .03 * math.sin(i * 2.7)) for i in range(nf + 1)]
        for p, q in zip(pts[:-1], pts[1:]): f_ = [(p[0], .55, p[1]), (q[0], .55, q[1]), (q[0], H - .3, q[1]), (p[0], H - .3, p[1])]; m.poly(f_ if s > 0 else f_[::-1], drape)
    m.box(-W, W, H - .5, H, .02, .55, dark, 'kt'); m.box(-W, W, 0, .55, 0, .95, dark, 'bk'); m.box(-W, W, .55, .57, 0, .97, wood, 'bk'); m.box(-W + .3, W - .3, .44, .47, .95, .965, cove, 'k')
    # rear wall: doors, projection window, small lit signs
    m.poly([(W, top, L), (-W, top, L), (-W, H, L), (W, H, L)], wall)
    for (a, b_) in aisles:
        m.box(a - .12, b_ + .12, top, top + 2.35, L - .06, L, metal, 'f'); 
        for q0, q1 in ((a, (a + b_) / 2 - .01), ((a + b_) / 2 + .01, b_)): m.box(q0, q1, top, top + 2.25, L - .1, L - .05, wood, 'f'); m.box(q0 + .1, q0 + .13, top + .9, top + 1.3, L - .14, L - .1, brass, 'f')
        c = (a + b_) / 2; m.box(c - .26, c + .26, top + 2.45, top + 2.63, L - .1, L, exit_, 'f')
    m.box(-.75, .75, min(H - .95, top + 2.55), min(H - .45, top + 3.05), L - .1, L, black, 'f'); m.box(-.2, .2, min(H - .85, top + 2.65), min(H - .55, top + 2.95), L - .12, L - .1, cove, 'f')
    # ceiling: floating acoustic boards between lines of light
    m.poly([(-W, H, 0), (W, H, 0), (W, H, L), (-W, H, L)], ceil); nb = 5; bl = (L - 3.2) / nb
    for j in range(nb):
        z0 = 1.8 + j * bl; y = H - .42 + .10 * math.sin(j * 1.3)
        for i in range(3): x0 = -W + .7 + i * (2 * W - 1.4) / 3; x1 = x0 + (2 * W - 1.4) / 3 - .3; m.box(x0, x1, y, y + .07, z0, z0 + bl - .5, cloud); m.box(x0 + .1, x1 - .1, y + .075, y + .10, z0 + .06, z0 + .10, cove, 'b'); [m.poly([(xx - .11, y - .002, zz - .11), (xx + .11, y - .002, zz - .11), (xx + .11, y - .002, zz + .11), (xx - .11, y - .002, zz + .11)], down) for xx in (x0 + (x1 - x0) * .25, x0 + (x1 - x0) * .75) for zz in (z0 + bl * .42,)]
    o = m.build(k); s = Mesh(); s.poly([(-sw/2, sy, .06), (sw/2, sy, .06), (sw/2, sy + sh, .06), (-sw/2, sy + sh, .06)], mat('screen', '#ffffff', emit=2.6)); so = s.build('scr')
    # stand-ins so that light and shadow around the seats is right
    p = Mesh(); fab = mat('fab', h['seat'][0])
    for r in range(rows):
        x = -d['seatsW'] / 2
        for bl in h['blocks']:
            for c in range(bl): xc = x + (c + .5) * h['pitch']; z = h['firstRow'] + r * rd - cz(xc); y = tier(r); p.box(xc - .24, xc + .24, y + .3, y + 1.02, z + .2, z + .34, fab, 'b'); p.box(xc - .24, xc + .24, y + .3, y + .46, z - .1, z + .2, fab, 'k')
            x += bl * h['pitch'] + h['aisle']
    return o, so, p.build('proxies')

def emit(on, names):
    for m in bpy.data.materials:
        e = m.node_tree.nodes.get('EMIT') if m.node_tree else None
        if e and any(n in m.name for n in names):
            if 'base' not in e: e['base'] = e.inputs[1].default_value
            e.inputs[1].default_value = e['base'] if on else 0

if __name__ == '__main__':
    quick = '--quick' in sys.argv; ids = [a for a in sys.argv if a in [h['id'] for h in HALLS]] or [h['id'] for h in HALLS]; LIGHTS = ['wash', 'step', 'down', 'exit', 'hcove']
    for h in HALLS:
        if h['id'] not in ids: continue
        reset(); o, so, po = build(h); d = hall_dims(h); print(h['id'], len(o.data.polygons), 'faces', flush=True)
        if quick:
            so.hide_render = True; preview(f"{TMP}/{h['id']}_a.png", (0, d['top'] + 2.2, d['L'] - .8), (0, 1.9, 3), 72, 900, 600, 24); so.hide_render = False
            emit(False, LIGHTS); preview(f"{TMP}/{h['id']}_b.png", (d['W']*.3, 3.4, 1.6), (-1, 2.5, d['L']), 80, 900, 600, 24); continue
        unwrap(o)
        if '--geo' not in sys.argv:
            so.hide_render = True; save(bake(o, 1536, 40, h['id'] + '_house'), h['id'] + '_house', span=8.)
            so.hide_render = False; emit(False, LIGHTS); save(bake(o, 1024, 40, h['id'] + '_film'), h['id'] + '_film', span=2.)
        export([o], h['id']); print('DONE', h['id'], flush=True)
