"""Five original, seamless mood loops for the screens. No studio artwork is used:
drop a licensed trailer in public/assets/film-<id>.webm to replace one."""
import sys, subprocess; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
N = 144; W, H = 960, 402

def fmat(name, col, fog, near, far, emit=0, rough=None, power=1.):
    """Diffuse, dissolving into fog colour with distance. fog: (hex, strength)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    o = nt.nodes.new('ShaderNodeOutputMaterial'); mix = nt.nodes.new('ShaderNodeMixShader'); f = nt.nodes.new('ShaderNodeEmission'); f.inputs[0].default_value = (*hexlin(fog[0]), 1); f.inputs[1].default_value = fog[1]
    if emit: s = nt.nodes.new('ShaderNodeEmission'); s.inputs[0].default_value = (*hexlin(col), 1); s.inputs[1].default_value = emit
    elif rough is not None: s = nt.nodes.new('ShaderNodeBsdfPrincipled'); s.inputs['Base Color'].default_value = (*hexlin(col), 1); s.inputs['Roughness'].default_value = rough
    else: s = nt.nodes.new('ShaderNodeBsdfDiffuse'); s.inputs[0].default_value = (*hexlin(col), 1)
    c = nt.nodes.new('ShaderNodeCameraData'); r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = near; r.inputs[2].default_value = far
    p = nt.nodes.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = power
    L(c.outputs['View Distance'], r.inputs[0]); L(r.outputs[0], p.inputs[0]); L(p.outputs[0], mix.inputs[0]); L(s.outputs[0], mix.inputs[1]); L(f.outputs[0], mix.inputs[2]); L(mix.outputs[0], o.inputs[0]); return m

def cam(fov, dof=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); c.angle = math.radians(fov); c.clip_end = 600; bpy.context.scene.camera = o
    if dof: c.dof.use_dof = True; c.dof.focus_distance = dof[0]; c.dof.aperture_fstop = dof[1]
    return o
def aim(o, eye, look, roll=0): o.location = V(*eye); o.rotation_euler = ((V(*look) - V(*eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Z')).to_euler()
def sun(col, e, rot, size=.1):
    l = bpy.data.lights.new('sun', 'SUN'); l.color = hexlin(col); l.energy = e; l.angle = size; o = bpy.data.objects.new('sun', l); bpy.context.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in rot]
def ico(r, sub, m, jag=0, rng=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r); o = bpy.context.object
    if jag:
        for v in o.data.vertices: v.co *= 1 + rng.uniform(-jag, jag)
    else:
        for f in o.data.polygons: f.use_smooth = True
    o.data.materials.append(m); return o
def inst(o, loc, rot=(0, 0, 0), sc=1):
    q = o.copy(); q.location = V(*loc); q.rotation_euler = rot; q.scale = (sc,) * 3 if not hasattr(sc, '__len__') else sc; bpy.context.collection.objects.link(q); return q

def doomsday():
    """A colossal ruined colonnade, green storm light, shards hanging in the air."""
    r = random.Random(5); fog = ('#4fae78', .62); world(hexlin('#4fae78'), .5); S = 12.
    st = fmat('stone', '#23272b', fog, 6, 92, power=1.25); wet = fmat('wet', '#14181a', fog, 6, 92, rough=.18, power=1.25); em = fmat('em', '#d9ffb0', fog, 30, 120, emit=9)
    m = Mesh()
    for k in range(-2, 12):
        z = -k * S
        for s in (-1, 1):
            x = s * 7.6
            m.box(x - 2.1, x + 2.1, 0, 1.1, z - 2.1, z + 2.1, st); m.box(x - 1.8, x + 1.8, 1.1, 1.7, z - 1.8, z + 1.8, st)
            for i in range(12):
                a = i / 12 * 6.283; m.box(x + math.cos(a) * 1.22 - .24, x + math.cos(a) * 1.22 + .24, 1.7, 26, z + math.sin(a) * 1.22 - .24, z + math.sin(a) * 1.22 + .24, st)
            m.cyl(x, z, 1.7, 26, 1.22, st, 16); m.box(x - 2.4, x + 2.4, 24, 26, z - 2.4, z + 2.4, st)
        m.box(-11, 11, 26, 29, z - 1.2, z + 1.2, st)
    m.poly([(-60, 0, 40), (60, 0, 40), (60, 0, -180), (-60, 0, -180)], wet); m.build('hall')
    sh = [ico(1, 1, st, .34, r) for _ in range(4)]; ob = []
    for i in range(26):
        x, y, z = r.uniform(-5.5, 5.5), r.uniform(1.8, 11), r.uniform(0, S)
        if abs(x) < 1.6 and y < 5.5: y += 4.5
        s = r.uniform(.12, .62); ax = (r.uniform(0, 6), r.uniform(0, 6), 0)
        for k in range(-1, 8): q = inst(sh[i % 4], (x, y, z - k * S), ax, (s * .7, s, s * 1.6)); ob.append((q, x, y, z - k * S, r.random() * 0 + i * .7, ax))
    for o in sh: o.location = V(0, -50, 0)
    e = ico(.022, 1, em); e.location = V(0, -50, 0); emb = []
    for i in range(46):
        x, y, z = r.uniform(-6, 6), r.uniform(0, 8), r.uniform(0, S); ph = r.random()
        for k in range(-1, 5): emb.append((inst(e, (x, y, z - k * S)), x, z - k * S, ph, r.choice([0]) + i))
    sun('#c9ffd2', 2.2, (62, 0, 16), .2); c = cam(62, (16, 1.4))
    def frame(t):
        z = 14 - t * S; aim(c, (.55 * math.sin(t * 6.283), 2.3, z), (0, 5.4, z - 26), .012 * math.sin(t * 6.283))
        for q, x, y, zz, p, ax in ob: q.location = V(x, y + .28 * math.sin(6.283 * t + p), zz); q.rotation_euler = (ax[0], ax[1], 6.283 * t * (1 if p % 1.4 < .7 else -1))
        for q, x, zz, p, i in emb: h = (p + t * (1 + i % 2)) % 1; q.location = V(x + .5 * math.sin(6.283 * (h + p)), h * 9, zz)
    return frame

def jumanji():
    """Pushing through deep jungle towards the light."""
    r = random.Random(3); fog = ('#e8d27e', .86); world(hexlin('#e8d27e'), .86); S = 9.
    leafs = [fmat('l%d' % i, c, fog, 4, 78, power=.85) for i, c in enumerate(['#0f4a24', '#1f7030', '#4f8f2a', '#0b3d2c', '#7fa832'])]; bark = fmat('bark', '#3a2a1e', fog, 4, 78, power=.85); earth = fmat('earth', '#25331a', fog, 4, 78, power=.85); bloom = fmat('bl', '#e0472e', fog, 4, 90, power=.85)
    def blade(m, o, d, up, L, w, mm, fold=.25):   # one arched, folded leaf
        n = 5; side = d.cross(up).normalized(); prev = None
        for i in range(n + 1):
            t = i / n; p = o + d * (L * t) + up * (L * (.42 * t - .75 * t * t)); ww = w * math.sin(math.pi * min(1, .1 + t * .9)) ** .8; a, b, c = p + side * ww - up * (-fold * ww), p, p - side * ww - up * (-fold * ww)
            if prev:
                for q in ((prev[0], prev[1], b, a), (prev[1], prev[2], c, b)): m.poly([tuple(v) for v in q], mm)
            prev = (a, b, c)
    m = Mesh(); seg = Mesh()
    def plant(x, z, s, n, mm):
        for i in range(n):
            a = i / n * 6.283 + r.random(); el = r.uniform(.25, 1.0); d = Vector((math.cos(a) * math.cos(el), math.sin(el), math.sin(a) * math.cos(el))); blade(seg, Vector((x, .1, z)), d, Vector((0, 1, 0)), s * r.uniform(.7, 1.2), s * .13, mm)
    for i in range(46):
        x = r.choice([-1, 1]) * r.uniform(1.6, 9); plant(x, r.uniform(0, S), r.uniform(.9, 1.6) + abs(x) * .26, r.randint(7, 11), r.choice(leafs))
    for i in range(7):
        s = 1 if i % 2 else -1; x = s * r.uniform(2.6, 7); z = (i + r.random()) * S / 7; y = 0; rr = r.uniform(.1, .26)
        for k in range(8): x2 = x + r.uniform(-.25, .25); seg.cyl((x + x2) / 2, z, y, y + 1.9, rr, bark, 9, rr * .95, False); y += 1.85; x = x2
        for q in range(24):
            a = r.uniform(0, 6.283); blade(seg, Vector((x, y * r.uniform(.3, 1), z)), Vector((math.cos(a), .25, math.sin(a))).normalized(), Vector((0, 1, 0)), r.uniform(1.6, 4.), .5, r.choice(leafs))
    for i in range(30):   # hanging vines overhead
        x, z = r.uniform(-4.4, 4.4), r.uniform(0, S); L = r.uniform(1.4, 5.2); L = L * .45 if abs(x) < 1.5 else L
        for k in range(int(L / .3)): blade(seg, Vector((x + .1 * math.sin(k), 8.6 - k * .3, z)), Vector((r.uniform(-1, 1), -.35, r.uniform(-1, 1))).normalized(), Vector((0, 1, 0)), .42, .1, r.choice(leafs))
    for i in range(16):
        x = r.choice([-1, 1]) * r.uniform(1.5, 4.5); z = r.uniform(0, S)
        for k in range(6): a = k / 6 * 6.283; blade(seg, Vector((x, .95, z)), Vector((math.cos(a), .7, math.sin(a))).normalized(), Vector((0, 1, 0)), .3, .1, bloom)
    so = seg.build('seg'); 
    for k in range(-2, 8): inst(so, (0, 0, -k * S))
    so.location = V(0, 0, 400)
    m.poly([(-40, 0, 40), (40, 0, 40), (40, 0, -120), (-40, 0, -120)], earth); m.build('g')
    fl = ico(.028, 1, fmat('fly', '#fff0b0', fog, 40, 90, emit=7)); fl.location = V(0, -40, 0); fs = []
    for i in range(34):
        x, y, z = r.uniform(-3, 3), r.uniform(.5, 4.4), r.uniform(0, S); 
        for k in range(-1, 4): fs.append((inst(fl, (x, y, z - k * S)), x, y, z - k * S, i))
    sun('#ffd58c', 5, (-58, 0, 8), .06); sun('#9fd0c0', .7, (30, 20, 0), .5); c = cam(58, (7, 1.1))
    def frame(t):
        z = 9 - t * S; aim(c, (.28 * math.sin(t * 6.283), 1.75 + .06 * math.sin(t * 12.566), z), (.1, 2.35, z - 12), .01 * math.sin(6.283 * t))
        for q, x, y, zz, i in fs: q.location = V(x + .5 * math.sin(6.283 * t + i), y + .3 * math.sin(12.566 * t + i * 2), zz)
    return frame

def birds():
    """Bright candy islands, paper clouds, and a troupe of bouncing balls."""
    r = random.Random(8); fog = ('#9fe0ff', 1.); world(hexlin('#8fd6ff'), .95); S = 20.
    F = lambda n, c, **k: fmat(n, c, fog, 24, 120, power=1.3, **k)
    grass, dirt, cloud, trunk = F('grass', '#58c63e'), F('dirt', '#d98a4e'), F('cloud', '#ffffff'), F('trunk', '#8a5535'); balls = [F('b%d' % i, c, rough=.35) for i, c in enumerate(['#e5301f', '#ffc81f', '#2f7cf0', '#ff7ab0', '#26b59a'])]; tops = [F('t%d' % i, c) for i, c in enumerate(['#ff8f3c', '#ff5d73', '#ffd23e', '#3fb87a'])]
    proto = {}
    def P(name, f):
        if name not in proto: proto[name] = f(); proto[name].location = V(0, -90, 0)
        return proto[name]
    ball = P('i', lambda: ico(1, 4, grass)); bd = P('d', lambda: ico(1, 4, dirt)); cl = P('c', lambda: ico(1, 3, cloud)); tp = [P('t%d' % i, lambda i=i: ico(1, 3, tops[i])) for i in range(4)]
    t0 = Mesh(); t0.cyl(0, 0, 0, 1.6, .14, trunk, 8, .1); tk = t0.build('tk'); tk.location = V(0, -90, 0)
    isl = [(1.5, 0, 0, 3.1), (8.2, 1.2, 0, 2.6), (14.6, .3, 0, 2.9), (4.5, 3.8, -14, 4), (14, 5.2, -17, 4.6), (9, -2.6, -9, 4.2), (18, 2.4, -34, 7), (6, 7, -40, 8)]
    for x, y, z, s in isl:
        for k in range(-2, 4):
            X = x + k * S; inst(ball, (X, y - .32 * s, z), (0, 0, 0), (s, s, s * .34)); inst(bd, (X, y - .62 * s, z), (0, 0, 0), (s * .9, s * .9, s * .62))
        for j in range(3 if z else 2):
            a = r.uniform(0, 6.283); q = r.uniform(.45, .7) * s; dx, dz = math.cos(a) * q, -abs(math.sin(a) * q) - .4; h = r.uniform(.8, 1.35) * s / 3; o = tp[r.randrange(4)]
            for k in range(-2, 4): inst(tk, (x + k * S + dx, y - .1 * s, z + dz), (0, 0, 0), h); inst(o, (x + k * S + dx, y - .1 * s + 1.9 * h, z + dz), (0, 0, 0), (.85 * h, .85 * h, 1.05 * h))
    for i in range(15):
        x, y, z, s = r.uniform(0, S), r.uniform(-7, 13), r.uniform(-62, -20), r.uniform(1.2, 3)
        for k in range(-3, 5):
            for dx, dy, q in ((0, 0, 1), (1.1, -.18, .72), (-1.05, -.2, .66), (.4, .5, .7)): inst(cl, (x + k * S + dx * s, y + dy * s, z), (0, 0, 0), (q * s, q * s * .7, q * s * .72))
    stops = [(1.5, .16), (8.2, 1.36), (14.6, .46), (21.5, .16)]; tro = []
    for i, m in enumerate(balls):
        for k in range(-3, 3): tro.append((ico(.5 + .1 * (i % 3), 3, m), i, k))
    sun('#fff2d8', 4.2, (42, 0, -28), .05); c = cam(50, (19, 2.2))
    def frame(t):
        x0 = 6 + t * S; aim(c, (x0, 3.4 + .25 * math.sin(6.283 * t), 18.5), (x0 + 1.2, 1.9, 0))
        for o, i, k in tro:
            u = (t * 3 + i * .31); n = math.floor(u); f = u - n; X = (n // 3) * S; a, b = stops[n % 3], stops[n % 3 + 1]; rad = .5 + .1 * (i % 3); x = a[0] + (b[0] - a[0]) * f + X + k * S + 3; y = a[1] + (b[1] - a[1]) * f + 3.6 * 4 * f * (1 - f) + rad
            sq = 1 - .3 * math.exp(-((min(f, 1 - f)) / .035) ** 2); o.location = V(x - 3, y * 1 - rad * (1 - sq), .9 * math.sin(i * 2)); o.scale = (1 / math.sqrt(sq),) * 2 + (sq,)
    return frame

def kifle():
    """A street in the old town after rain: shuttered shops, string lights, a blue evening."""
    r = random.Random(12); fog = ('#3f5fa6', .34); world(hexlin('#4a68b4'), .16); S = 16.
    F = lambda n, c, **k: fmat(n, c, fog, 8, 84, power=1.1, **k); walls = [F('w%d' % i, c) for i, c in enumerate(['#6f8fae', '#b98a5e', '#8aa08a', '#c9b48c', '#9c5a48'])]; dark = F('dark', '#1a1c26'); wet = F('wet', '#11141d', rough=.12); tin = F('tin', '#565d6b'); wood = F('wood', '#4a3224'); warm = F('warm', '#ffa04a', emit=1.7); cool = F('cool', '#6fa4f0', emit=.9); bulb = F('bulb', '#ffd9a0', emit=16)
    m = Mesh(); z = 0.; k = 0; fronts = [4.4, 3.4, 4.9, 3.3]
    for s in (-1, 1):
        z = 0.; k = 0
        for w in fronts:
            h = r.uniform(3.6, 6.8); x = s * 4.1; w_ = walls[(k + (s > 0) * 2) % 5]; a, b = -z - w + .06, -z; m.box(*sorted((x, x + s * 5)), 0, h, a, b, w_); m.box(*sorted((x - s * .5, x + s * 5)), h, h + .16, a - .1, b + .1, tin)
            lit = (k * 3 + (s > 0)) % 4 != 1; c = (a + b) / 2; m.box(*sorted((x - s * .05, x)), .1, 2.5, c - w * .32, c + w * .32, warm if lit else dark); [m.box(*sorted((x - s * .1, x)), .1, 2.5, c + q * w * .32 - .06, c + q * w * .32 + .06, wood) for q in (-1, -.33, .33, 1)]; m.box(*sorted((x - s * 1.2, x)), 2.72, 2.8, c - w * .4, c + w * .4, tin)
            if h > 5: [m.box(*sorted((x - s * .05, x)), 3.6, 4.8, c + q - .4, c + q + .4, cool if (k + i) % 3 == 0 else warm if i else dark) for i, q in enumerate((-w * .24, w * .24))]
            z += w; k += 1
    m.box(-4.1, -2.9, 0, .16, -S, 0, tin); m.box(2.9, 4.1, 0, .16, -S, 0, tin)
    for i in range(3):
        zz = -2.5 - i * S / 3
        for j in range(15): u = j / 14; m.box(-4 + 8 * u - .035, -4 + 8 * u + .035, 5.0 - 1.1 * math.sin(math.pi * u) - .05, 5.0 - 1.1 * math.sin(math.pi * u) + .05, zz - .035, zz + .035, bulb)
        for j in range(14): u, v = j / 14, (j + 1) / 14; y0, y1 = 5.05 - 1.1 * math.sin(math.pi * u), 5.05 - 1.1 * math.sin(math.pi * v); m.poly([(-4 + 8 * u, y0, zz), (-4 + 8 * v, y1, zz), (-4 + 8 * v, y1 + .02, zz), (-4 + 8 * u, y0 + .02, zz)], dark)
    o = m.build('seg'); [inst(o, (0, 0, -j * S)) for j in range(-1, 7)]; g = Mesh(); g.poly([(-20, 0, 30), (20, 0, 30), (20, 0, -130), (-20, 0, -130)], wet); g.build('g')
    drop = Mesh(); drop.box(-.004, .004, 0, .34, -.004, .004, F('rain', '#a8c4ff', emit=.9)); d = drop.build('drop'); d.location = V(0, -40, 0); rain = [(inst(d, (0, 0, 0)), r.uniform(-4, 4), r.random(), r.uniform(2, 13)) for _ in range(170)]
    c = cam(56, (13, 1.6)); sun('#7f9cff', 1.1, (38, 0, 12), .5)
    def frame(t):
        z = -t * S; aim(c, (.5 * math.sin(6.283 * t), 1.65, z), (.2, 2.3, z - 14), .006 * math.sin(6.283 * t))
        for q, x, p, dz in rain: q.location = V(x, 6 * (1 - (p + t * 6) % 1), z - dz)
    return frame

def mayaye():
    """Highland ridges at the golden hour, flat-topped trees and grass in the wind."""
    r = random.Random(21); fog = ('#ffb870', .74); world(hexlin('#ffc98c'), .7); S = 40.
    F = lambda n, c, a=26, b=330, **k: fmat(n, c, fog, a, b, power=.62, **k); ridge = [F('r%d' % i, c) for i, c in enumerate(['#7a5a34', '#6d5540', '#5d5566', '#566080'])]; field = F('field', '#b98a34'); leaf = F('leaf', '#4b5a26'); bark = F('bark', '#3a271a'); straw = [F('s%d' % i, c) for i, c in enumerate(['#e0b04c', '#c98f34', '#8f7a34'])]; disc = fmat('disc', '#fff0c4', fog, 900, 1000, emit=3.2)
    m = Mesh()
    for i, (z, y, amp, T_) in enumerate(((-60, .5, 5, 1), (-110, 5, 11, 2), (-180, 12, 20, 2), (-270, 24, 30, 1))):      # every ridge repeats, at a pace that makes the loop close
        W_ = S * (1 + i) * 1.0; ph = [r.uniform(0, 6.283) for _ in range(5)]; f = lambda x: y + amp * (.5 * math.sin(6.283 * x / W_ + ph[0]) + .3 * math.sin(2 * 6.283 * x / W_ + ph[1]) + .14 * math.sin(5 * 6.283 * x / W_ + ph[2]) + .06 * math.sin(11 * 6.283 * x / W_ + ph[3])); R_ = Mesh(); X = np.linspace(-400, 400, 801)
        for a, b in zip(X[:-1], X[1:]): R_.poly([(a, -20, z), (b, -20, z), (b, f(b), z), (a, f(a), z)], ridge[i])
        globals().setdefault('_rid', {})[i] = (R_.build('ridge%d' % i), W_)
    gr = Mesh(); gr.poly([(-300, 0, 30), (300, 0, 30), (300, 0, -70), (-300, 0, -70)], field); gr.build('field'); t0 = Mesh(); t0.cyl(0, 0, 0, 3.4, .2, bark, 9, .13)
    for a in range(6): u = a / 6 * 6.283; t0.poly([(-.08, 3.2, 0), (.08, 3.2, 0), (math.cos(u) * 2.4 + .05, 5.0, math.sin(u) * 1.6), (math.cos(u) * 2.4 - .05, 5.0, math.sin(u) * 1.6)], bark)
    tr = t0.build('trunk'); tr.location = V(0, -60, 0); cr = ico(1, 3, leaf, .10, r); cr.location = V(0, -60, 0)
    for x, z, s in ((4, -13, 1.35), (21, -27, 1.5), (30, -20, 1.1), (13, -44, 1.9)):
        for k in range(-3, 5):
            X = x + k * S; inst(tr, (X, 0, z), (0, 0, 0), s)
            for dx, dy, dz, a, b in ((0, 5.3, 0, 3.2, .62), (1.9, 4.9, .5, 1.9, .5), (-2.0, 5.0, -.3, 1.8, .48)): inst(cr, (X + dx * s, dy * s, z + dz * s), (0, 0, 0), (a * s, a * s * .8, b * s))
    bl = []
    for i in range(3): b = Mesh(); [b.poly([(q - .018, 0, 0), (q + .018, 0, 0), (q + e, h, .1), (q + e, h, .1)], straw[i]) for q, h, e in [(r.uniform(-.35, .35), r.uniform(.6, 1.25), r.uniform(-.2, .3)) for _ in range(26)]]; o = b.build('b%d' % i); o.location = V(0, -60, 0); bl.append(o)
    gs = []
    for i in range(420):
        x, z = r.uniform(0, S), 7 - 26 * r.random() ** 1.7
        for k in range(-1, 2): gs.append((inst(bl[i % 3], (x + k * S, 0, z), (0, 0, 0), r.uniform(.7, 1.3)), x))
    q = ico(9, 4, disc); q.location = V(0, 30, -330); sun('#ffc37a', 5, (-74, 0, 12), .04); sun('#8fa6ff', .5, (30, 0, 0), .6); c = cam(44, (17, 1.8)); rid = globals()['_rid']; back = [(o, w) for o, w in rid.values()]
    def frame(t):
        x = t * S; aim(c, (x, 1.75 + .08 * math.sin(6.283 * t), 14), (x + 2.5, 4.6, -20)); q.location = V(x + 34, 38, -330)
        for i, (o, w) in enumerate(back): o.location = V(x * (1 - [1, 0, 0, 0][i]) if i else 0, 0, 0)
        for o, x0 in gs: o.rotation_euler = (0, .16 * math.sin(6.283 * (t * 2 - x0 / S * 2)), 0)
    return frame

FILMS = ['doomsday', 'jumanji', 'birds', 'kifle', 'mayaye']
if __name__ == '__main__':
    for name in [a for a in sys.argv if a in FILMS] or FILMS:
        reset(); frame = globals()[name](); s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = W, H; s.cycles.samples = 10; s.cycles.max_bounces = 3; s.cycles.diffuse_bounces = 2; s.cycles.use_denoising = True; s.render.use_persistent_data = True
        s.view_settings.view_transform = 'Standard'; quick = '--quick' in sys.argv; d = f'{TMP}/{name}'; os.makedirs(d, exist_ok=True)
        for f in ([0, 72] if quick else range(N)):
            frame(f / N); s.render.filepath = f'{d}/{f:04d}.png'; bpy.ops.render.render(write_still=True)
        if quick: continue
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', f'{d}/%04d.png', '-c:v', 'libvpx-vp9', '-crf', '33', '-b:v', '0', '-row-mt', '1', '-g', '24', '-pix_fmt', 'yuv420p', '-an', f'{OUT}/film-{name}.webm'], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/0000.png', '-quality', '86', f'{OUT}/film-{name}.webp'], check=True); print('DONE', name, flush=True)
