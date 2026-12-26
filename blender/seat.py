"""Seat (near + far), seated guest, tree, minibus and train.
Vertex colour: R ambient occlusion, G part id, B tip-up pan flag."""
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
def seat(near=True):
    # origin: floor, centre of seat. Faces -z (the screen).
    r = (.035, 2) if near else (.03, 1); b = .02 if near else 0
    P = []
    back = rbox('back', (0, .70, .20), (.47, .62, .10), r[0], r[1], taper=.93, bend=b); rotx(back, 12, (0, .42, .2)); P.append((back, FAB, 0))
    if near:
        shell = rbox('shell', (0, .66, .262), (.49, .72, .03), .012, 1, taper=.93); rotx(shell, 12, (0, .42, .2)); P.append((shell, SHELL, 0))
        head = rbox('head', (0, .985, .245), (.40, .15, .115), .04, 2, bend=.02); rotx(head, 9, (0, .985, .245)); P.append((head, ACC, 0))
        seam = rbox('lumbar', (0, .56, .150), (.36, .20, .04), .018, 1); rotx(seam, 12, (0, .42, .2)); P.append((seam, FAB, 0))
    pan = rbox('pan', (0, .425, -.055), (.45, .12, .46), .04 if near else .03, r[1]); P.append((pan, FAB, 1))
    if near: 
        u = rbox('under', (0, .362, -.03), (.40, .03, .36), .01, 1); P.append((u, SHELL, 1))
    for s in (-1, 1):
        x = s * .272
        arm = rbox('arm', (x, .635, -.03), (.062, .045, .40), .018 if near else .012, 1); P.append((arm, SHELL, 0))
        if near:
            leg = rbox('leg', (x, .31, .06), (.042, .62, .22), .01, 1); P.append((leg, SHELL, 0))
            foot = rbox('foot', (x, .02, .05), (.06, .04, .34), .008, 1); P.append((foot, METAL, 0))
        else:
            leg = rbox('leg', (x, .31, .06), (.042, .62, .2), 0); P.append((leg, SHELL, 0))
    return finish(P, 'seat' if near else 'seat_far', dist=.45)

def ell(c, s, sub=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1); o = bpy.context.object
    o.scale = (s[0], s[2], s[1]); o.location = V(*c)
    for f in o.data.polygons: f.use_smooth = True
    bpy.context.view_layer.update(); return o

SKIN, HAIR, CLOTH, LEGS = 0, .25, .5, .75
def limb(a, b, r):
    a, b = V(*a), V(*b); d = b - a
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=1); o = bpy.context.object
    for f in o.data.polygons: f.use_smooth = True
    o.matrix_world = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((r, r, d.length / 2 + r * .7, 1))
    bpy.context.view_layer.update(); return o

def guest(kind):
    # seated, facing the screen; eyes at 1.18 m
    P = [(ell((0, .80, .07), (.185, .30, .115)), CLOTH, 0), (ell((0, .96, .085), (.215, .11, .10)), CLOTH, 0),
         (limb((0, 1.0, .08), (0, 1.12, .05), .052), SKIN, 0), (ell((0, 1.19, .025), (.082, .112, .098)), SKIN, 0)]
    if kind == 0: P.append((ell((0, 1.225, .043), (.092, .094, .102)), HAIR, 0))                                   # short
    if kind == 1: P += [(ell((0, 1.225, .045), (.098, .098, .108)), HAIR, 0), (ell((0, 1.08, .10), (.10, .17, .06)), HAIR, 0)]   # long
    if kind == 2: P.append((ell((0, 1.245, .055), (.145, .135, .135)), HAIR, 0))                                  # afro
    if kind == 3: P += [(ell((0, 1.205, .042), (.105, .125, .118)), HAIR, 0), (ell((0, 1.0, .06), (.165, .13, .13)), HAIR, 0)]   # headscarf
    for s in (-1, 1):
        P += [(limb((s*.2, .95, .07), (s*.26, .70, .02), .05), CLOTH, 0), (limb((s*.26, .70, .02), (s*.20, .66, -.2), .042), CLOTH, 0),
              (limb((s*.09, .52, .03), (s*.10, .52, -.38), .082), LEGS, 0), (limb((s*.10, .50, -.40), (s*.10, .10, -.38), .06), LEGS, 0)]
    return finish(P, f'guest{kind}', dist=.4)

def tree(seed):
    rng = random.Random(seed); P = []
    trunk = limb((0, 0, 0), (.1, 3.1, 0), .11); P.append((trunk, 0, 0))
    tips = []
    for i in range(7):
        a = i / 7 * 6.28 + rng.random(); r = rng.uniform(1., 1.9); y = rng.uniform(3.9, 5.6)
        P.append((limb((.1, 2.6, 0), (math.cos(a) * r, y, math.sin(a) * r), .045), 0, 0)); tips.append((math.cos(a) * r, y, math.sin(a) * r))
    tips.append((0, 5.6, 0))
    bm = bmesh.new()
    for t in tips:
        for _ in range(95):
            d = Vector((rng.gauss(0, 1), rng.gauss(0, .62), rng.gauss(0, 1))) * .62
            p = Vector((t[0], t[1], t[2])) + d; s = rng.uniform(.13, .27)
            u = Vector((rng.gauss(0, 1), rng.gauss(0, .5), rng.gauss(0, 1))).normalized(); w = u.cross(Vector((rng.gauss(0, .4), 1, rng.gauss(0, .4)))).normalized()
            q = [p - u * s, p + w * s * .5, p + u * s, p - w * s * .5]
            bm.faces.new([bm.verts.new(V(*x)) for x in q])
    me = bpy.data.meshes.new('leaves'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('leaves', me); bpy.context.collection.objects.link(o)
    P.append((o, 1, 0)); return finish(P, f'tree{seed}', 32, 1.4)

def minibus():
    # the blue and white Addis minibus. G: 0 blue, .25 white, .5 glass, .75 black, 1 lamp
    P = [(rbox('low', (0, .85, 0), (1.72, .75, 4.6), .12, 2), 0, 0), (rbox('up', (0, 1.55, .12), (1.66, .95, 4.2), .22, 2, taper=.9), .25, 0)]
    for s in (-1, 1):
        for z in (-1.15, .05, 1.25): P.append((rbox('w', (s * .815, 1.52, z), (.05, .48, 1.02), .02, 1), .5, 0))
        for z in (-1.45, 1.45):
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.34, depth=.24, rotation=(0, math.pi / 2, 0)); w = bpy.context.object; w.location = V(s * .76, .34, z); bpy.context.view_layer.update(); P.append((w, .75, 0))
        P += [(rbox('l', (s * .62, .88, -2.31), (.28, .18, .05), .02, 1), 1, 0), (rbox('t', (s * .66, .95, 2.31), (.16, .28, .05), .02, 1), 1, 1)]
    P += [(rbox('ws', (0, 1.58, -1.93), (1.42, .56, .1), .03, 1), .5, 0), (rbox('rw', (0, 1.58, 2.16), (1.3, .5, .1), .03, 1), .5, 0)]
    return finish(P, 'minibus', 32, 1.)

if __name__ == '__main__':
    reset(); objs = [seat(True), seat(False)] + [guest(i) for i in range(4)] + [tree(1), tree(2), minibus()]
    export(objs, 'props', colors=True)
    # contact sheet
    vc = bpy.data.materials.new('vc'); vc.use_nodes = True; nt = vc.node_tree; nt.nodes.clear()
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; d = nt.nodes.new('ShaderNodeBsdfDiffuse'); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(a.outputs[0], d.inputs[0]); nt.links.new(d.outputs[0], o_.inputs[0])
    xs = [-2.4, -1.6, -.6, .2, 1., 1.8, -4.5, -8, 5]; 
    for o, x in zip(objs, xs):
        o.location.x = x; o.data.materials.clear(); o.data.materials.append(vc if x > 2 else mat('clay', '#c9c4bb'))
        if x < -4: o.location.y = 5
    s2 = objs[0].copy(); s2.location.x = -.6; bpy.context.collection.objects.link(s2); s3 = objs[0].copy(); s3.location.x = .2; bpy.context.collection.objects.link(s3)
    world((1, 1, 1), 1.); preview(TMP + '/props.png', (-1.5, 2.2, -5.4), (.2, .8, 0), 60, 1200, 640, 24)
