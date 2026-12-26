"""Century Mall, modelled from the facade: black louvred box with the ring sign,
white entrance portal, white-gridded glass wings, blue glass tower behind.
Split so the lid can lift off and show the cinema floor."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
rng = random.Random(7)
LV = 14.0            # cinema floor
BX, BZ = 33., -42.   # half width, back
CUT = 17.4           # wall height left standing when the lid is off

def mats():
    return dict(
        white=mat('white', '#dedbd4', noise=.05), slab=mat('slab', '#cfccc5'), louv=mat('louv', '#3a3c45'), louvb=mat('louvb', '#121317'),
        dark=mat('darkm', '#26272c'), pave=mat('pave', '#8d8880', noise=.16), pave2=mat('pave2', '#6d6963', noise=.16), road=mat('road', '#2b2c30', noise=.18),
        line=mat('line', '#c9c7bd'), kerb=mat('kerb', '#a5a19a'), grass=mat('grass', '#3f5a30', noise=.35), wood=mat('wood', '#8a5a38', noise=.12),
        shopw=mat('shopw', '#e9e1d4'), warm=mat('warm', '#ffcf94', emit=9), cool=mat('cool', '#eaf1ff', emit=6), red=mat('redm', '#d8321f'), redl=mat('redl', '#ff4a30', emit=2.4),
        blue=mat('blueg', '#1d4f7a'), tower=mat('tower', '#153a5e'), tw=mat('tw', '#ffd9a0', emit=1.6), tc=mat('tc', '#9cc4ff', emit=.7),
        stone=mat('stone', '#d9d2c6', noise=.05), counter=mat('counter', '#c9402c'), brass=mat('brass', '#b98a3a'), roof=mat('roof', '#7d7b78', noise=.12), violet=mat('violet', '#5b3aa0'))

def facade_wing(m, M, x0, x1, y0, y1, levels, zf=0.):
    """White slab bands and mullions; the panes themselves are a separate mesh."""
    for y in levels: m.box(x0, x1, y - .42, y + .42, zf - .5, zf + .35, M['white'])
    n = round(abs(x1 - x0) / 2.6)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; big = i % 3 == 0
        w = .2 if big else .055
        m.box(x - w, x + w, y0, y1, zf - .3, zf + (.2 if big else .08), M['white'], 'tb')
    for a, b in zip(levels[:-1], levels[1:]):
        y = a + (b - a) * .68; m.box(x0, x1, y - .05, y + .05, zf - .2, zf + .08, M['white'])

def shops(m, M, x0, x1, y0, y1, seed):
    r = random.Random(seed); depth = 7.5
    m.box(x0, x1, y0 + .42, y1 - .42, -depth, -.5, M['shopw'], 'ftbk'); 
    m.poly([(x0, y0+.43, -.4), (x1, y0+.43, -.4), (x1, y0+.43, -depth), (x0, y0+.43, -depth)], M['stone'])
    m.poly([(x0, y0+.4, -depth), (x1, y0+.4, -depth), (x1, y1-.4, -depth), (x0, y1-.4, -depth)], M['shopw'])
    m.poly([(x0, y1-.43, -depth), (x1, y1-.43, -depth), (x1, y1-.43, -.4), (x0, y1-.43, -.4)], M['slab'])
    x = x0 + .4
    while x < x1 - 2:
        w = min(r.uniform(3, 5.5), x1 - x - .3); c = r.choice(['red', 'violet', 'wood', 'blue', 'dark', 'brass'])
        m.box(x + w, x + w + .15, y0 + .43, y1 - .43, -depth, -1.4, M['shopw'], 'k')
        m.box(x + .4, x + w - .4, y0 + .43, y0 + .43 + r.uniform(1.4, 2.6), -depth + .05, -depth + .6, M[c], 'k')
        for _ in range(3):
            a = r.uniform(x + .3, x + w - 1); m.box(a, a + r.uniform(.4, 1.1), y0 + .43, y0 + .43 + r.uniform(.6, 1.7), -r.uniform(3, 5.6), -r.uniform(1.6, 2.6), M[r.choice(['wood', 'white', 'dark', 'red', 'brass'])], 'b')
        for k in range(2): m.box(x + .5, x + w - .5, y1 - .52, y1 - .46, -2.4 - k * 2.6, -2.1 - k * 2.6, M['warm' if r.random() < .75 else 'cool'], 't')
        x += w + .15

def build():
    M = mats(); mall, lid, lobby, site, glass, tower = Mesh(), Mesh(), Mesh(), Mesh(), Mesh(), Mesh()
    G = mat('glassm', '#223344')
    # ---- wings, below the cinema floor
    for s in (-1, 1):
        x0, x1 = sorted((s * 13, s * BX)); lv = [5., 9.5, 13.6]
        facade_wing(mall, M, x0, x1, 0, 13.6, [.1] + lv)
        for a, b, k in ((0, 5, 1), (5, 9.5, 2), (9.5, 13.6, 3)): shops(mall, M, x0, x1, a, b, k * 7 + s)
        for a, b in ((.5, 4.6), (5.4, 9.1), (9.9, 13.2)): glass.poly([(x0, a, -.06), (x1, a, -.06), (x1, b, -.06), (x0, b, -.06)], G)
        facade_wing(lid, M, x0, x1, 14, 22.6, [18.4, 22.9])
        lid.box(x0, x1, 14, 14.35, -.5, .35, M['white'], 'b')
        for a, b in ((14.35, 18), (18.8, 22.5)): glass.poly([(x0, a, -.06), (x1, a, -.06), (x1, b, -.06), (x0, b, -.06)], G)
        lid.poly([(x0, 14, -2.6), (x1, 14, -2.6), (x1, 22.6, -2.6), (x0, 22.6, -2.6)], M['shopw'])
        for k in range(6):
            xx = x0 + 1.5 + k * 3.2; lid.box(xx, xx + 2.2, 17.8, 17.86, -1.8, -1.5, M['warm']); lid.box(xx, xx + 2.2, 22.2, 22.26, -1.8, -1.5, M['warm'])
        # outer side and back walls
        xs = s * BX; mall.box(min(xs, xs - s*.4), max(xs, xs - s*.4), 0, 14, BZ, 0, M['white'], 'tb'); lid.box(min(xs, xs - s*.4), max(xs, xs - s*.4), 14, 23.3, BZ, 0, M['white'], 'b')
    mall.box(-BX, BX, 0, 14, BZ - .4, BZ, M['white'], 'tb'); lid.box(-BX, BX, 14, 23.3, BZ - .4, BZ, M['white'], 'b')
    lid.poly([(-BX, 22.9, -.3), (BX, 22.9, -.3), (BX, 22.9, BZ), (-BX, 22.9, BZ)], M['roof'])
    for i in range(9):
        a = -28 + i * 6.6; z = -12 - (i * 37 % 17); lid.box(a, a + 3.2, 22.9, 24.4, z - 2.4, z, M['slab'], 'b')
    for i in range(34):   # roof railing seen in the photo
        a = -BX + i * 2; lid.box(a - .03, a + .03, 23.3, 24.3, -.1, -.04, M['slab'])
    lid.box(-BX, BX, 24.25, 24.31, -.1, -.04, M['slab'])
    # ---- black louvre box
    x, y0, y1, z = 13., 8.7, 24.6, 3.2
    lid.box(-x, x, y0, y1, -.4, z - .25, M['louvb'])
    n = 66
    for i in range(n):
        y = y0 + (i + .5) * (y1 - y0) / n
        lid.poly([(-x-.12, y - .045, z), (x+.12, y - .045, z), (x+.12, y + .075, z - .2), (-x-.12, y + .075, z - .2)], M['louv'])
        lid.poly([(-x-.12, y - .045, z - .2), (x+.12, y - .045, z - .2), (x+.12, y - .045, z), (-x-.12, y - .045, z)], M['louv'])
        for s in (-1, 1):
            q = [(s*(x+.12), y-.045, z), (s*(x+.12), y-.045, -.3), (s*(x+.02), y+.075, -.3), (s*(x+.02), y+.075, z-.1)]
            lid.poly(q if s > 0 else q[::-1], M['louv'])
    # ---- white portal
    for s in (-1, 1): mall.box(min(s*9.6, s*12.4), max(s*9.6, s*12.4), 0, 8.7, -.2, 4.4, M['white'], 'b')
    mall.box(-12.4, 12.4, 6.7, 8.72, -.2, 4.6, M['white'])
    for xx in (-3.4, 3.4): mall.box(xx - .45, xx + .45, 0, 6.7, 2.6, 3.5, M['white'], 'tb')
    for i in range(6): mall.box(-8.4 + i * 3.1, -8.4 + i * 3.1 + 1.2, 6.64, 6.69, .8, 2., M['warm'], 't')
    mall.box(-13, 13, 8.6, 13.6, -.5, -.1, M['white'], 'tb')
    # entrance hall behind the doors: escalators climb to the light
    mall.box(-9.6, 9.6, 0, 8.6, -10, -.2, M['shopw'], 'fb'); mall.poly([(-9.6, .03, 0), (9.6, .03, 0), (9.6, .03, -10), (-9.6, .03, -10)], M['stone'])
    for i in range(5): mall.box(-7.6 + i * 3.4, -6.4 + i * 3.4, 8.45, 8.55, -7, -1.4, M['warm'], 't')
    for s in (-1, 1):
        for i in range(12): mall.box(s*3.2 - .8, s*3.2 + .8, 0, .2 + i * .42, -4.6 - i * .42, -4.2 - i * .42, M['dark'], 'b')
        mall.box(s*3.2 - .95, s*3.2 - .85, 0, 1., -9.6, -4, M['redl']); 
    for i in range(9): mall.box(-9.6 + i * 2.4 - .05, -9.6 + i * 2.4 + .05, 0, 6.7, -.1, .05, M['dark'], 'tb')
    mall.box(-9.6, 9.6, 2.9, 3.05, -.1, .05, M['dark']); glass.poly([(-9.6, 0, 0), (9.6, 0, 0), (9.6, 6.7, 0), (-9.6, 6.7, 0)], G)
    # ---- cinema floor, open to the sky once the lid is off
    hs = []
    for h in HALLS:
        d = hall_dims(h); hs.append((h, d, h['x'] - d['W'] / 2 - .02, h['x'] + d['W'] / 2 + .02, -12. - d['L'], -12.))
    lobby.poly([(-BX+.4, LV, 0), (BX-.4, LV, 0), (BX-.4, LV, -12), (-BX+.4, LV, -12)], M['stone'])
    lobby.box(-BX, BX, LV, LV + .55, -.3, 0, M['white'], 'b')
    for s in (-1, 1): lobby.box(min(s*BX, s*(BX-.4)), max(s*BX, s*(BX-.4)), LV, CUT, BZ, 0, M['white'], 'b')
    lobby.box(-BX, BX, LV, CUT, BZ - .4, BZ, M['white'], 'b')
    # solid mass between and behind the halls, cut flat like an architect's model
    edges = [-BX + .4]
    for h, d, a, b, z0, z1 in sorted(hs, key=lambda q: q[2]): edges += [a, b]
    edges += [BX - .4]
    for i in range(0, len(edges), 2): lobby.box(edges[i], edges[i+1], LV, CUT, BZ, -12, M['white'], 'bk')
    for h, d, a, b, z0, z1 in hs:
        lobby.box(a, b, LV, CUT, BZ, z0 - .02, M['white'], 'bkf')
        # low cut partition with door openings on the aisles
        xa = h['x'] - d['seatsW'] / 2; op = []
        for bl in h['blocks'][:-1]: xa += bl * h['pitch']; op.append((xa, xa + h['aisle'])); xa += h['aisle']
        cur = a
        for (p, q) in op + [(b, b)]:
            if p > cur: lobby.box(cur, p, LV, LV + 1.05, -12.02, -11.72, M['white'], 'b')
            cur = q
        for (p, q) in op: lobby.box(p + .1, q - .1, LV, LV + .02, -11.7, -10.9, M['redl'])
    # concession counter, benches, planters, runner of light
    lobby.box(-6, 6, LV, LV + 1.1, -5.2, -4.2, M['counter'], 'b'); lobby.box(-6.1, 6.1, LV + 1.1, LV + 1.18, -5.3, -4.1, M['stone'])
    lobby.box(-5, 5, LV, LV + 1.9, -7.4, -6.9, M['dark'], 'b')
    for i in range(7): lobby.box(-4.8 + i * 1.4, -3.7 + i * 1.4, LV + 1.0, LV + 1.8, -6.9, -6.86, M['warm'], 'k')
    for i in range(5): lobby.box(-4.6 + i * 2.2, -3.8 + i * 2.2, LV + 1.18, LV + 1.62, -4.9, -4.5, M['brass' if i % 2 else 'red'], 'b')
    for xx in (-24, -17, 17, 24):
        lobby.box(xx - 1.6, xx + 1.6, LV, LV + .45, -3.6, -2.8, M['wood'], 'b'); lobby.box(xx - 1.6, xx + 1.6, LV + .45, LV + .95, -2.95, -2.8, M['wood'], 'b')
    for xx in (-28.5, -20.5, -10, 10, 20.5, 28.5):
        lobby.cyl(xx, -2.6, LV, LV + .8, .42, M['white'], 12, .5); 
        for k in range(9):
            a = k * .7; lobby.poly([(xx + .1, LV + .8, -2.6), (xx + math.cos(a)*.35+.1, LV + 1.5, -2.6 + math.sin(a)*.35), (xx + math.cos(a)*.7, LV + 1.75, -2.6 + math.sin(a)*.7), (xx + math.cos(a)*.35-.1, LV + 1.4, -2.6 + math.sin(a)*.4)], M['grass'])
    # ---- blue glass tower
    tx0, tx1, tz0, tz1 = -62, -38, -38, -14
    fl = 17
    for f in range(fl):
        y = f * 3.9; tower.box(tx0 - .15, tx1 + .15, y, y + .8, tz0, tz1 + .15, M['slab' if f % 6 == 0 else 'blue'], 'k')
        for i in range(12):
            for side in 'fr':
                r = rng.random(); mm = M['tw'] if r > .82 else M['tc'] if r > .74 else M['tower']
                if side == 'f': a = tx0 + i * 2; tower.poly([(a, y+.8, tz1), (a+1.9, y+.8, tz1), (a+1.9, y+3.9, tz1), (a, y+3.9, tz1)], mm); tower.box(a + 1.9, a + 2, y + .8, y + 3.9, tz1 - .05, tz1 + .1, M['blue'], 'tbk')
                else: a = tz1 - i * 2; tower.poly([(tx1, y+.8, a), (tx1, y+.8, a-1.9), (tx1, y+3.9, a-1.9), (tx1, y+3.9, a)], mm); tower.box(tx1 - .05, tx1 + .1, y + .8, y + 3.9, a - 2, a - 1.9, M['blue'], 'tbl')
    tower.box(tx0, tx1, fl * 3.9, fl * 3.9 + 1.4, tz0, tz1, M['slab'], 'b')
    # ---- ground
    def slabg(a, b, z0, z1, y, mm): site.poly([(a, y, z1), (b, y, z1), (b, y, z0), (a, y, z0)], M[mm])
    for i in range(24):
        a = -72 + i * 6; slabg(a, a + 5.94, 0 if abs(a + 3) < 36 else -45, 13, 0, 'pave'); slabg(a + 5.94, a + 6, -45, 13, 0, 'pave2')
    for z in (4.6, 8.8): site.box(-72, 72, -.01, .012, z, z + .4, M['pave2'], 'b')
    slabg(-4.8, 4.8, 4.4, 13, .02, 'stone')
    site.box(-72, 72, -.15, .02, 13, 13.4, M['kerb'], 'b')
    slabg(-140, 140, 13.4, 29, -.14, 'road'); slabg(-140, 140, 29.4, 80, 0, 'pave2'); site.box(-140, 140, -.15, .02, 29, 29.4, M['kerb'], 'b')
    for i in range(46): slabg(-138 + i * 6, -135 + i * 6, 21.1, 21.28, -.13, 'line')
    for s in (-1, 1):
        for k in range(2):
            a, b = sorted((s * (15 + k * 9), s * (22 + k * 9))); site.box(a, b, 0, .5, 9.6, 11.8, M['white'], 'b'); site.box(a + .15, b - .15, .5, .56, 9.75, 11.65, M['grass'], 'b')
        for k in range(3):   # street lamps
            xx = s * (12 + k * 17); site.cyl(xx, 12.4, 0, 6.4, .07, M['dark'], 8, .05); site.box(xx - .1, xx + .1, 6.35, 6.45, 11.2, 12.5, M['dark']); site.box(xx - .09, xx + .09, 6.3, 6.35, 11.2, 12.1, M['warm'])
    slabg(-140, -72, -60, 13, -.01, 'pave2'); slabg(72, 140, -60, 13, -.01, 'pave2'); slabg(-140, 140, -90, -45, -.01, 'pave2')
    return {k: v.build(k) for k, v in dict(mall=mall, lid=lid, lobby=lobby, site=site, tower=tower, glass=glass).items()}

def dusk():
    w = bpy.context.scene.world; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputWorld'); b = nt.nodes.new('ShaderNodeBackground'); g = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(g.outputs['Generated'], s.inputs[0]); nt.links.new(s.outputs['Z'], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs[0]); nt.links.new(b.outputs[0], o.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*hexlin('#f0a27c'), 1); e[1].position = .75; e[1].color = (*hexlin('#2c3f7e'), 1); m = e.new(.22); m.color = (*hexlin('#8f86b8'), 1)
    b.inputs[1].default_value = .8

def sign():
    """Ring of 14 segments and the word, exported on their own so the app can switch them on."""
    out = []; cx, cy, zz = -5.6, 16.9, 3.5; R0, R1 = 1.75, 3.35; seg = 13; a0, a1 = math.radians(48), math.radians(318)
    for i in range(seg):
        m = Mesh(); mm = mat('s%d' % i, '#ffffff', emit=2.2); u0 = a0 + (a1 - a0) * (i + .03) / seg; u1 = a0 + (a1 - a0) * (i + .97) / seg; n = 5
        P = lambda r, u, z: (cx + math.cos(u) * r, cy + math.sin(u) * r, z)
        for k in range(n):
            p, q = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
            m.poly([P(R0, p, zz + .3), P(R1, p, zz + .3), P(R1, q, zz + .3), P(R0, q, zz + .3)], mm)
            m.poly([P(R1, p, zz + .3), P(R1, p, zz), P(R1, q, zz), P(R1, q, zz + .3)], mm); m.poly([P(R0, q, zz + .3), P(R0, q, zz), P(R0, p, zz), P(R0, p, zz + .3)], mm)
        out.append(m.build('ring%02d' % i))
    f = bpy.data.fonts.load(TMP + '/sign.ttf')
    for body, size, x, y, name in (('Century', 3.5, -3.55, 15.95, 'word0'), ('mall', 1.6, 5.3, 14.35, 'word1')):
        c = bpy.data.curves.new(name, 'FONT'); c.body = body; c.font = f; c.size = size; c.extrude = .12; c.resolution_u = 3
        o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); o.location = V(x, y, zz + .16)
        only(o); bpy.ops.object.convert(target='MESH'); o.data.materials.clear(); o.data.materials.append(mat('word', '#ff5a40', emit=3)); out.append(o)
    return out

if __name__ == '__main__':
    reset(); O = build(); S = sign(); dusk(); O['glass'].hide_render = True
    if '--quick' in sys.argv:
        preview(TMP + '/m1.png', (13, 1.7, 40), (-3, 13.5, 0), 58, 620, 900, 40)
        O['lid'].hide_render = True; [setattr(o, 'hide_render', True) for o in S]
        preview(TMP + '/m2.png', (0, 62, 34), (0, 10, -16), 52, 900, 760, 40); sys.exit()
    hide = lambda on: [setattr(o, 'hide_render', on) for o in S]
    jobs = [('mall', 2560, 32, 2048), ('site', 1536, 40, None), ('tower', 1024, 24, None)]
    for o in O.values(): unwrap(o)
    hide(True); O['lobby'].hide_render = True
    for k, sz, sp, o in jobs: save(bake(O[k], sz, sp, k), k, exposure=1., out=o); print('DONE', k, flush=True)
    save(bake(O['lid'], 2560, 28, 'lid'), 'lid', out=2048); print('DONE lid', flush=True)
    dw = bpy.context.scene.world.node_tree.nodes['Background'].inputs[1]
    # the sign's own light on the louvres
    keep = dw.default_value; dw.default_value = 0; hide(False)
    for m in bpy.data.materials:
        e = m.node_tree and m.node_tree.nodes.get('EMIT')
        if e and not m.name.startswith('s') and m.name != 'word': e['b'] = e.inputs[1].default_value; e.inputs[1].default_value = 0
    save(bake(O['lid'], 1024, 32, 'lid_sign'), 'lid_sign', exposure=1.6, out=1024); print('DONE sign', flush=True)
    for m in bpy.data.materials:
        e = m.node_tree and m.node_tree.nodes.get('EMIT')
        if e and 'b' in e: e.inputs[1].default_value = e['b']
    dw.default_value = keep; hide(True); O['lid'].hide_render = True; O['lobby'].hide_render = False
    for x in (-24, -8, 8, 24):   # the lobby's own warm light, felt but never seen
        l = bpy.data.lights.new('l', 'AREA'); l.energy = 1500; l.size = 11; l.color = (1, .78, .55); lo = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(lo); lo.location = V(x, 26, -5)
    save(bake(O['lobby'], 1536, 40, 'lobby'), 'lobby', exposure=.95); print('DONE lobby', flush=True)
    export(list(O.values()) + S, 'mall'); print('ALL DONE', flush=True)
