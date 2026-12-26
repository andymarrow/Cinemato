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
def tube(pts, r, n=8, flat_=1.):
    """Piping: a thin round bead along a line of points."""
    P = [V(*p) for p in pts]; bm = bmesh.new(); R = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = d.cross(Vector((0, 1, .01))).normalized(); w = d.cross(u); R.append([bm.verts.new(p + (u * math.cos(t / n * 6.2832) + w * math.sin(t / n * 6.2832) * flat_) * r) for t in range(n)])
    for a, b in zip(R[:-1], R[1:]):
        for i in range(n): bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]]).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('tube'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('tube', me); bpy.context.collection.objects.link(o); return o

def seat(near=True):
    # origin: floor, centre of seat. Faces -z (the screen). A recliner-style chair: ribbed back, wings, headrest, cup holder
    P = []; T = lambda o, a=12: (rotx(o, a, (0, .42, .2)), o)[1]
    if not near:
        P.append((T(rbox('back', (0, .72, .20), (.48, .66, .11), .035, 1, taper=.94)), FAB, 0)); P.append((T(rbox('head', (0, .985, .165), (.38, .15, .06), .02, 1)), ACC, 0)); P.append((rbox('pan', (0, .425, -.055), (.46, .13, .47), .035, 1), FAB, 1))
        for s in (-1, 1): P += [(rbox('arm', (s * .272, .635, -.03), (.07, .05, .42), .015, 1), SHELL, 0), (rbox('leg', (s * .272, .31, .06), (.045, .62, .24), 0), SHELL, 0)]
        return finish(P, 'seat_far', dist=.45)
    P.append((T(rbox('shell', (0, .69, .270), (.50, .76, .05), .024, 3, taper=.94)), SHELL, 0)); P.append((T(rbox('core', (0, .70, .215), (.475, .70, .08), .035, 4, taper=.94, bend=.02)), FAB, 0))
    for i in range(4): P.append((T(rbox('rib', (0, .505 + i * .098, .158), (.33, .092, .055), .024, 4, bend=.016)), FAB, 0))       # soft horizontal ribs
    for s in (-1, 1): P.append((T(rbox('wing', (s * .200, .655, .150), (.075, .40, .085), .032, 4)), FAB, 0))
    P.append((T(rbox('head', (0, .985, .150), (.40, .165, .085), .038, 5, bend=.022)), ACC, 0)); P.append((T(tube([(-.21 + .42 * i / 12, 1.045 + .012 * math.sin(i / 12 * math.pi), .232) for i in range(13)], .0065)), METAL, 0))
    P.append((rbox('pan', (0, .432, -.055), (.455, .12, .48), .048, 5, bend=.0), FAB, 1)); P.append((rbox('padl', (0, .486, -.07), (.33, .04, .38), .018, 3), FAB, 1)); P.append((rbox('under', (0, .362, -.03), (.41, .035, .38), .012, 2), SHELL, 1)); P.append((tube([(-.2 + .4 * i / 10, .43, -.297) for i in range(11)], .006), METAL, 1))
    for s in (-1, 1):
        x = s * .272; P.append((rbox('arm', (x, .640, -.035), (.072, .055, .42), .022, 4), SHELL, 0)); P.append((rbox('pad', (x, .668, .035), (.058, .018, .25), .008, 3), ACC, 0)); P.append((rbox('leg', (x, .33, .055), (.05, .58, .26), .016, 2), SHELL, 0)); P.append((rbox('foot', (x, .02, .05), (.07, .04, .38), .010, 2), METAL, 0))
        bpy.ops.mesh.primitive_torus_add(major_radius=.040, minor_radius=.0065, major_segments=20, minor_segments=6); t = bpy.context.object; [setattr(f, 'use_smooth', True) for f in t.data.polygons]; t.location = V(x, .668, -.185); bpy.context.view_layer.update(); P.append((t, METAL, 0))
    return finish(P, 'seat', dist=.45)

if __name__ == '__main__':
    reset(); objs = [seat(True), seat(False)]; export(objs, 'props', colors=True, uv=False)
    from common import *
    a, b = objs; M = [mat(f'p{i}', c) for i, c in enumerate(('#2c49c8', '#1a1b22', '#b9bcc2', '#5570ea'))]
    for o in objs:
        o.data.materials.clear(); [o.data.materials.append(m) for m in M]; ca = o.data.color_attributes['Col'].data
        for f in o.data.polygons: f.material_index = min(3, int(round(ca[f.vertices[0]].color[1] * 4)))
    a.location.x = -.62; c = a.copy(); c.location.x = 0; c.rotation_euler = (0, 0, math.pi); bpy.context.collection.objects.link(c); b.location.x = .7
    g = Mesh(); g.poly([(-9, 0, 9), (9, 0, 9), (9, 0, -9), (-9, 0, -9)], mat('gr', '#8a8a8e')); g.build('g'); world((1, 1, 1), .8); preview(TMP + '/props.png', (-.7, 1.35, -2.3), (.05, .55, 0), 42, 900, 560, 24)
