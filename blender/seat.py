"""The four chairs of the city, each in three weights: python3 blender/seat.py [--look]
Vertex colour: R shade, G what it is made of, B tips up. uv holds the distance to the nearest seam and the way along it, in metres; the app sews them."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *

def rbox(name, c, s, r, seg=2, taper=None, bend=0):
    """Rounded, optionally tapered and bent box. c centre, s size (three space)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0)); o = bpy.context.object; o.name = name
    me = o.data; bm = bmesh.new(); bm.from_mesh(me)
    for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[2], v.co.z * s[1]))
    if bend: bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > .01], cuts=3)
    if r: 
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .5]
        bmesh.ops.bevel(bm, geom=ed, offset=r, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    for v in bm.verts:
        t = v.co.z / s[1] + .5
        if taper: v.co.x *= 1 + (taper - 1) * t
        if bend: v.co.y -= bend * (v.co.x / (s[0] / 2)) ** 2
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free()
    o.location = V(*c); bpy.context.view_layer.update(); return o

def rotx(o, deg, pivot):
    p = V(*pivot); o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(math.radians(deg), 4, 'X') @ Matrix.Translation(-p) @ o.matrix_world
    bpy.context.view_layer.update()

def finish(parts, name, ao_samples=64, dist=.6, floor=True):
    """parts: [(object, partId, panFlag)] -> joined mesh with baked AO in R."""
    ids = []
    for o, g, b in parts:
        only(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        ids.append((o, g, b, len(o.data.vertices)))
    bpy.ops.object.select_all(action='DESELECT')
    for o, *_ in ids: o.select_set(True)
    bpy.context.view_layer.objects.active = ids[0][0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name
    order = [x for x in ids]
    # AO by ray casting: hemisphere samples per vertex
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); bvh = BVHTree.FromObject(o, dg)
    me = o.data; rng = random.Random(4); ao = []
    for v in me.vertices:
        hit = 0; n = v.normal
        for _ in range(ao_samples):
            d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
            d = (d + n).normalized()
            p = v.co + n * .004
            if bvh.ray_cast(p, d, dist)[0] is not None or (floor and d.z < 0 and p.z / -d.z < dist): hit += 1
        ao.append(1 - hit / ao_samples)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca
    i = 0
    for _, g, b, cnt in order:
        for k in range(cnt): ca.data[i].color = (ao[i], g, b, 1); i += 1
    print(name, len(me.polygons), 'faces', sum(len(p.vertices) - 2 for p in me.polygons), 'tris', flush=True)
    return o

FAB, SHELL, METAL, ACC = 0, .25, .5, .75
def tube(pts, r, n=8, flat_=1.):
    """Piping: a thin round bead along a line of points."""
    P = [V(*p) for p in pts]; bm = bmesh.new(); R = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = d.cross(Vector((0, 1, .01))).normalized(); w = d.cross(u); R.append([bm.verts.new(p + (u * math.cos(t / n * 6.2832) + w * math.sin(t / n * 6.2832) * flat_) * r) for t in range(n)])
    for a, b in zip(R[:-1], R[1:]):
        for i in range(n): bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]]).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('tube'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('tube', me); bpy.context.collection.objects.link(o); return o

def loft(c, w, h, t, r=.03, front=(), back=(), level=(), bulge=.012, belly=0., q=2, taper=0., corner=None, waist=0., nap=0., arch=0.):
    """An upholstered block, centre c, w by h by t metres: round corners, a filled front, and seams that pull the cloth in.
    front and back are the x of upright seams, level the y (from the middle) of the ones that run round. q: 2 near, 1 middle, 0 far."""
    W, T, K = w / 2, t / 2, corner or min(r * 1.3, t * .45); seg = (1, 2, 4)[q]; edge = []; arc = lambda cx, cz, a0: [(cx + K * math.cos(math.radians(a0 + 90 * i / seg)), cz + K * math.sin(math.radians(a0 + 90 * i / seg))) for i in range(seg + 1)]
    def xs(seams):
        if q == 0: return []
        if q == 1: return sorted({x for s_ in seams for x in (s_ - .02, s_, s_ + .02)} or {-W * .4, W * .4})
        return sorted({round(x, 4) for s_ in seams for x in (s_ - .022, s_ - .007, s_, s_ + .007, s_ + .022)} | ({-W * .5, 0., W * .5} if not seams else {0.}))
    fit = lambda l: [x for x in l if abs(x) < W - K - .002]
    P = arc(W - K, T - K, 0) + [(x, T) for x in reversed(fit(xs(back)))] + arc(-W + K, T - K, 90) + ([(-W, 0)] if q else []) + arc(-W + K, -T + K, 180) + [(x, -T) for x in fit(xs(front))] + arc(W - K, -T + K, 270) + ([(W, 0)] if q else [])
    H = h / 2; cap = [(0., 0.), (.35, .24), (1., 1.)] if q == 2 else [(0., .1), (1., 1.)]; ys = [(-H + a * r, r - r * math.sqrt(1 - (1 - a) ** 2)) for a, _ in cap]; mid = [y for l in level for y in ((l - .022, l - .007, l, l + .007, l + .022) if q == 2 else (l - .02, l, l + .02) if q else ())]; mid += [H * k for k in ((-.5, 0, .5) if q == 2 else (0,) if q == 1 and h > .2 else ())]; mid = [y for y in sorted(set(round(y, 4) for y in mid)) if -H + r < y < H - r]
    rows = ys + [(y, 0.) for y in mid] + [(-y, i) for y, i in reversed(ys)]; bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); R = []; info = {}
    for y, ins in rows:
        k = y / H; row = []
        for x, z in P:
            X = x * (1 - ins / W) * (1 + taper * k) * (1 - waist * (1 - k * k)); Z = z * (1 - ins / T); f = z < -T * .6; e = max(0, 1 - (x / W) ** 4) * max(0, 1 - k ** 6)
            ds = min([abs(x - s_) for s_ in (front if f else back if z > T * .6 else ())] + [abs(y - l) for l in level] + [1.]); along = y if ds == min([abs(x - s_) for s_ in (front if f else back)] + [2.]) else x + z
            Z += (-1 if f else 1 if z > T * .6 else 0) * (bulge * e * (1 if f else .35) - .0075 * math.exp(-(ds / .010) ** 2) * (q > 0)); Z += belly * (x / W) ** 2 * (-1 if f else 0)
            if q == 2 and nap: Z += nap * math.sin(x * 21 + y * 13) * math.sin(y * 17 - x * 9) * e
            v = bm.verts.new(V(X, y + arch * (1 - (x / W) ** 2) * max(0, k), Z)); info[v] = (ds, along) if q else (1., 0.); row.append(v)
        R.append(row)
    n = len(P)
    for a, b in zip(R, R[1:]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bm.faces.new(R[0]); bm.faces.new(list(reversed(R[-1]))); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
        for l in f.loops: l[uv].uv = info[l.vert]
    me = bpy.data.meshes.new('loft'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('loft', me); bpy.context.collection.objects.link(o); o.location = V(*c); bpy.context.view_layer.update(); return o
def flat(o):
    """No seams here."""
    me = o.data; l = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); [setattr(l, 'name', 'UVMap')]; l.data.foreach_set('uv', [1., 0.] * len(l.data)); [me.uv_layers.remove(x) for x in list(me.uv_layers) if x.name != 'UVMap']; return o
def plate(c, w, h, n=(0, 0, 1)):
    """The little number plate."""
    me = bpy.data.meshes.new('plate'); s_ = n[2]; me.from_pydata([V(c[0] - s_ * w / 2, c[1] - h / 2, c[2]), V(c[0] + s_ * w / 2, c[1] - h / 2, c[2]), V(c[0] + s_ * w / 2, c[1] + h / 2, c[2]), V(c[0] - s_ * w / 2, c[1] + h / 2, c[2])], [], [(0, 1, 2, 3)]); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); o = bpy.data.objects.new('plate', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); return o
def ring(c, r, t, q): bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, major_segments=(8, 10, 22)[q], minor_segments=(3, 4, 8)[q]); o = bpy.context.object; [setattr(f, 'use_smooth', True) for f in o.data.polygons]; o.location = V(*c); bpy.context.view_layer.update(); return flat(o)
def cup(c, r, d, q):
    """The inside of a cup holder."""
    me = bpy.data.meshes.new('cup'); n = (0, 10, 20)[q]; p = [V(c[0] + math.cos(i / n * 6.2832) * r * k, c[1] - y, c[2] + math.sin(i / n * 6.2832) * r * k) for y, k in ((0, 1), (d, .86)) for i in range(n)]; me.from_pydata(p, [], [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)] + [tuple(range(n, 2 * n))]); o = bpy.data.objects.new('cup', me); bpy.context.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(me); [bmesh.ops.reverse_faces(bm, faces=[f]) for f in bm.faces if (f.calc_center_median() - V(c[0], c[1] - d * .3, c[2])).dot(f.normal) > 0]; bm.to_mesh(me); bm.free(); [setattr(f, 'use_smooth', True) for f in me.polygons]; bpy.context.view_layer.update(); return flat(o)
B_ = lambda c, s, r, q, **k: flat(rbox('b', c, s, r if q else 0, (1, 1, 3)[q], **k))
PLATE = 1.
def chair(kind, q):
    # origin: floor, middle of the chair. It faces -z, the screen
    P = []; lean = lambda o, a=11: (rotx(o, a, (0, .42, .2)), o)[1]; A = lambda o, g, b=0: P.append((o, g, b))
    if kind == 'modern':       # the padded leatherette chair of the malls: a wrapped back, a sewn headrest, cup rings at the end of the arms
        A(lean(loft((0, .655, .215), .485, .56, .115, .030, front=(-.135, .135), back=(), level=(-.08,), bulge=.030, belly=.030, q=q, nap=.0025)), FAB); A(lean(loft((0, .985, .200), .500, .175, .150, .040, front=(-.105, .105), back=(-.105, .105), bulge=.016, belly=.012, q=q, nap=.002)), ACC)
        A(loft((0, .432, -.045), .470, .125, .50, .038, front=(), level=(.030,), bulge=.012, q=q, nap=.002), FAB, 1); q and A(loft((0, .493, -.055), .40, .032, .40, .014, bulge=.0, q=min(q, 1) if q < 2 else 2), FAB, 1); q == 2 and A(B_((0, .357, -.03), (.42, .03, .40), .010, 2), SHELL, 1)
        for s in (-1, 1):
            x = s * .285; A(loft((x, .652, .030), .066, .052, .30, .018, q=q, bulge=0, corner=.02), ACC); A(loft((x, .375, .055), .052, .47, .34, .014, q=min(q, 1), bulge=0, corner=.014), FAB if q else SHELL)
            if q: A(ring((x, .652, -.165), .045, .0085, q), METAL); A(cup((x, .652, -.165), .043, .055, q), SHELL); A(B_((x, .614, -.115), (.050, .040, .16), .010, q), SHELL)
            if q == 2: A(B_((x, .06, .055), (.045, .16, .22), .008, 2), SHELL); A(B_((x, .010, .055), (.085, .020, .30), .006, 2), METAL); [A(flat(tube([(x + s2 * .030, .017, z), (x + s2 * .030, .024, z)], .008, 6)), METAL) for s2 in (-1, 1) for z in (-.06, .17)]
        q and A(lean(plate((0, .795, .2745), .062, .024)), PLATE)
    if kind == 'shell':        # moulded plastic back with cloth pads, the hard-working one
        A(lean(loft((0, .720, .262), .485, .72, .036, .016, bulge=.004, q=q, corner=.016, taper=-.03)), SHELL); A(lean(loft((0, .640, .205), .445, .46, .085, .034, front=(-.12, .12), level=(), bulge=.030, belly=.024, q=q, nap=.002, taper=.02)), FAB); A(lean(loft((0, .955, .200), .440, .17, .095, .036, bulge=.018, belly=.012, q=q, nap=.002)), ACC)
        A(loft((0, .435, -.045), .450, .105, .47, .040, front=(), bulge=.012, q=q, nap=.002), FAB, 1); q and A(loft((0, .368, -.03), .43, .055, .43, .022, bulge=0, q=1), SHELL, 1)
        for s in (-1, 1):
            x = s * .262; A(loft((x, .640, -.030), .062, .040, .42, .014, q=q, bulge=0, corner=.024), SHELL); A(loft((x, .330, .060), .044, .60, .28, .012, q=min(q, 1), bulge=0, corner=.012), SHELL)
            if q == 2: A(ring((x, .661, -.17), .037, .005, 2), SHELL); A(cup((x, .6615, -.17), .035, .05, 2), SHELL); A(B_((x, .012, .06), (.080, .024, .34), .006, 2), METAL)
        q and A(lean(plate((0, .985, .2835), .060, .023)), PLATE)
        if q == 2: [A(lean(B_((0, .50 + i * .035, .283), (.30, .010, .008), .003, 2)), SHELL) for i in range(5)]
    if kind == 'club':         # velvet between polished wooden arms, the grand old houses
        A(lean(loft((0, .690, .274), .490, .62, .022, .010, bulge=.002, q=q, corner=.010, taper=-.02, arch=.055)), SHELL); A(lean(loft((0, .715, .200), .465, .60, .092, .046, front=(), level=(), bulge=.040, belly=.020, q=q, nap=.003, taper=-.02, arch=.055)), FAB); A(loft((0, .440, -.050), .465, .135, .48, .056, bulge=.016, q=q, nap=.003), FAB, 1); q and A(loft((0, .368, -.03), .44, .022, .42, .008, bulge=0, q=1), SHELL, 1)
        for s in (-1, 1):
            x = s * .262; A(loft((x, .652, -.045), .056, .032, .44, .014, q=q, bulge=0, corner=.026), SHELL); A(loft((x, .330, .060), .036, .62, .30, .008, q=min(q, 1), bulge=0, corner=.008), SHELL); q == 2 and A(B_((x, .011, .06), (.075, .022, .36), .006, 2), METAL); q == 2 and A(loft((x, .33, .060), .044, .34, .20, .012, q=1, bulge=0, corner=.01), FAB)
        q and A(lean(flat(tube([(-.232 + .464 * i / 14, 1.000 + .053 * (1 - (i / 7 - 1) ** 2), .286) for i in range(15)], .0055, 6))), METAL); q and A(lean(plate((0, .955, .2865), .058, .022)), PLATE)
    if kind == 'recliner':     # a wide leather armchair with a footrest
        for i, (y, hh, d) in enumerate(((.60, .26, .17), (.835, .23, .175), (1.055, .21, .165))): A(lean(loft((0, y, .235), .600, hh, d, .060, front=(), back=(), bulge=.030, belly=.030, q=q, nap=.004), 15), FAB if i < 2 else ACC)
        A(lean(loft((0, .74, .325), .63, .86, .05, .022, back=(), level=(.10,), bulge=.012, q=q, corner=.022), 15), FAB); A(loft((0, .425, -.075), .600, .175, .56, .062, front=(), bulge=.018, q=q, nap=.004), FAB); A(loft((0, .235, -.365), .580, .30, .070, .030, bulge=.018, q=q), FAB); A(loft((0, .20, .02), .60, .26, .56, .02, bulge=0, q=min(q, 1)), SHELL)
        for s in (-1, 1):
            x = s * .358; A(loft((x, .36, -.02), .115, .52, .70, .034, q=q, bulge=0, corner=.034), FAB); A(loft((x, .632, .050), .118, .060, .52, .028, q=q, bulge=0, corner=.034, nap=.002), ACC)
            if q: A(ring((x, .655, -.275), .042, .009, q), METAL); A(cup((x, .656, -.275), .041, .07, q), SHELL); A(B_((x, .625, -.27), (.115, .052, .13), .012, q), SHELL)
            q == 2 and A(B_((x, .03, .0), (.10, .06, .60), .01, 2), SHELL)
        q and A(lean(plate((0, 1.085, .3525), .062, .024), 15), PLATE)
    return finish(P, 'seat_' + kind + ('_far', '_mid', '')[q], ao_samples=(48, 48, 96)[q], dist=.5)

if __name__ == '__main__':
    reset(); objs = [chair(k, q) for k in ('modern', 'shell', 'club', 'recliner') for q in (2, 1, 0)]
    if '--look' not in sys.argv: export(objs, 'props', colors=True)
    M = [mat(f'p{i}', c) for i, c in enumerate(('#40578f', '#1b1c21', '#90939a', '#40578f', '#e8e4da'))]
    for i, o in enumerate(objs):
        o.data.materials.clear(); [o.data.materials.append(m) for m in M]; ca = o.data.color_attributes['Col'].data
        for f in o.data.polygons: f.material_index = min(4, int(round(ca[f.vertices[0]].color[1] * 4)))
        o.location = V((i // 3 - 1.5) * 1.5, 0, 0 if i % 3 == 0 else 1.6 if i % 3 == 1 else 3)
        if i % 3 == 0: c = o.copy(); bpy.context.collection.objects.link(c); c.location = V((i // 3 - 1.5) * 1.5 + .72, 0, .1); c.rotation_euler = (0, 0, math.pi)
    g = Mesh(); g.poly([(-9, 0, 9), (9, 0, 9), (9, 0, -9), (-9, 0, -9)], mat('gr', '#6a6a6e')); g.build('g'); world((1, 1, 1), .25); l = bpy.data.lights.new('l', 'AREA'); l.energy = 260; l.size = 1.5; lo = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(lo); lo.location = V(-2.5, 3.5, -2.5); lo.rotation_euler = (V(0, .5, 0) - lo.location).to_track_quat('-Z', 'Y').to_euler(); preview(TMP + '/props.png', (-.2, 1.9, -5.2), (0, .55, .3), 46, 1500, 800, 32)
