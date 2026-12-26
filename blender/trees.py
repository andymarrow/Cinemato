"""Street trees and pot plants. Leaves are photographs of scanned branches (Poly Haven, CC0) on light cards.
SRC holds the unpacked models. Output: foliage.webp (2x2 sheet: small-leaf branch, blossom branch, pot plant, shrub), trees.glb"""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
SRC = os.environ.get('PH', '/tmp/century-src/mod')

def shoot(n, box, name, keep=None, cut=None):
    """Orthographic, evenly lit photograph on a clear ground. box: centre x,z(up), half size."""
    reset(); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{n}/{n}.gltf'); s = bpy.context.scene
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.hide_render = bool(keep and not any(o.name.endswith(k) for k in keep))
            if cut: # keep only a slice of the crown, so a card reads as one branch
                me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not cut(f.calc_center_median())], context='FACES'); bm.to_mesh(me); bm.free()
    if not cut:
        vs = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render for v in o.data.vertices]; lo, hi = [min(v.x for v in vs), min(v.z for v in vs)], [max(v.x for v in vs), max(v.z for v in vs)]; h = max(hi[0] - lo[0], hi[1] - lo[1]) / 2 * 1.02; box = ((lo[0] + hi[0]) / 2, lo[1] + h * .99, h)
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); cam.type = 'ORTHO'; cam.ortho_scale = box[2] * 2; cam.clip_end = 100
    co.location = Vector((box[0], -30, box[1])); co.rotation_euler = (math.pi / 2, 0, 0); s.camera = co; world((1, 1, 1), 1.); sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 2.2; so = bpy.data.objects.new('s', sun); s.collection.objects.link(so); so.rotation_euler = (.5, .3, 0)
    s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.render.resolution_x = s.render.resolution_y = 512; s.cycles.samples = 24; s.cycles.use_denoising = False; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = f'{TMP}/{name}.png'; bpy.ops.render.render(write_still=True)

def sheet():
    import cv2
    jobs = [('tree_small_02', (0, 3.3, 1.15), 'leaf0', None, lambda c: abs(c.y) < .55 and abs(c.x) < 1.12 and 2.2 < c.z < 4.45), ('island_tree_02', (0, 2.6, 1.0), 'leaf1', None, lambda c: abs(c.y) < .6 and abs(c.x) < .98 and 1.7 < c.z < 3.6),
            ('pachira_aquatica_01', (0, .88, .92), 'leaf2', ('_d',), None), ('shrub_02', (0, .85, .9), 'leaf3', ('_c', ), None)]
    S = np.zeros((1024, 1024, 4), np.uint8)
    for i, j in enumerate(jobs):
        if '--reuse' not in sys.argv or i in map(int, [a for a in sys.argv if a.isdigit()]): shoot(*j)
        im = cv2.imread(f'{TMP}/{j[2]}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); a = im[:, :, 3]
        # carry colour outwards under the clear part so that edges never go dark
        c = im[:, :, :3]; w = (a > 200).astype(np.float32); acc = c * w[..., None]
        for k in (3, 9, 27, 81): b, ww = cv2.blur(acc, (k, k)), cv2.blur(w, (k, k)); f = (w < .5) & (ww > 1e-3); acc[f] = b[f] / ww[f][:, None]; w[f] = 1
        y, x = i // 2 * 512, i % 2 * 512; S[y:y+512, x:x+512] = np.dstack([acc, a]).clip(0, 255).astype(np.uint8); print(j[2], 'cover', round(float((a > 127).mean()), 2), flush=True)
    m = np.zeros((1024, 1024), np.uint8); m[4:508, 4:508] = m[4:508, 516:1020] = m[516:1020, 4:508] = m[516:1020, 516:1020] = 1; S[:, :, 3] *= m
    cv2.imwrite(f'{OUT}/foliage.webp', S, [cv2.IMWRITE_WEBP_QUALITY, 86]); cv2.imwrite(f'{TMP}/foliage.png', S)

def tree(seed, name, slot, height, spread, fork, cards, size):
    r = random.Random(seed); bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); col = bm.verts.layers.float_color.new('Col'); nor = {}; tips = []
    def tube(a, b, ra, rb, n=8):
        d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); R = [[bm.verts.new(p + (u * math.cos(t / n * 6.2832) + w * math.sin(t / n * 6.2832)) * q) for t in range(n)] for p, q in ((a, ra), (b, rb))]
        for v in R[0] + R[1]: v[col] = (.75, 0, 0, 1)
        for i in range(n): f = bm.faces.new([R[0][i], R[0][(i + 1) % n], R[1][(i + 1) % n], R[1][i]]); f.smooth = True
    def grow(p, d, L, rad, depth):
        q = p
        for k in range(3):
            d = (d + Vector((r.gauss(0, .10), r.gauss(0, .10), .07 if depth else .02))).normalized(); e = q + d * L / 3; tube(q, e, rad * (1 - k * .14), rad * (1 - (k + 1) * .14), 9 if depth < 2 else 5); q = e
            if depth >= 2: tips.append((q, d, depth))
        if depth < 3:
            m = fork if depth == 0 else 3; a0 = r.random() * 6.28
            for i in range(m): a = a0 + i / m * 6.2832 + r.uniform(-.3, .3); t = spread * r.uniform(.75, 1.2); n = (d * math.cos(t) + (d.orthogonal().normalized() * math.cos(a) + d.cross(d.orthogonal()).normalized() * math.sin(a)) * math.sin(t)).normalized(); grow(q, n, L * r.uniform(.60, .80), rad * .56, depth + 1)
    grow(Vector((0, 0, 0)), Vector((0, 0, 1)), height, height * .034, 0); c = sum((t[0] for t in tips), Vector()) / len(tips); rad = max((t[0] - c).length for t in tips); r.shuffle(tips); N_ = []
    for i in range(cards):
        p, d, _ = tips[i % len(tips)]; p = p + Vector((r.gauss(0, .14), r.gauss(0, .14), r.gauss(0, .10))) * size; s = size * r.uniform(.75, 1.2); out = (p - c); f = (out.normalized() * .7 + Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .7))).normalized()).normalized()
        up = (Vector((0, 0, 1)) - f * f.z).normalized() if abs(f.z) < .95 else Vector((1, 0, 0)); rot = Matrix.Rotation(r.uniform(-.7, .7), 3, f); up = rot @ up; sd = up.cross(f); vs = [bm.verts.new(p + sd * a * s + up * b * s) for a, b in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]
        ao = min(1, .34 + .66 * (out.length / rad) ** 1.4) * (.82 + .18 * min(1, max(0, out.z / rad + .5)))
        for v in vs: v[col] = (ao, 1, r.random(), 1); nor[v.index if False else id(v)] = None
        fc = bm.faces.new(vs); x0, y0 = slot % 2 * .5, .5 - slot // 2 * .5
        for l, q in zip(fc.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = (x0 + q[0] * .5, y0 + q[1] * .5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    # leaves are lit as one round crown, not as flat cards
    me.color_attributes.active_color = me.color_attributes['Col']; ca = me.color_attributes['Col'].data; N_ = [((v.co - c).normalized() * .85 + Vector((0, 0, .3))).normalized() if ca[v.index].color[1] > .5 else v.normal for v in me.vertices]; me.normals_split_custom_set_from_vertices(N_); print(name, sum(len(p.vertices) - 2 for p in me.polygons), 'tris', 'top', round(max(v.co.z for v in me.vertices), 1), flush=True); return o

def cross(name, slot, w, h, pot):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); col = bm.verts.layers.float_color.new('Col'); x0, y0 = slot % 2 * .5, .5 - slot // 2 * .5
    for k in range(4):
        a = k * math.pi / 4 + .2; d = Vector((math.cos(a), math.sin(a), 0)); vs = [bm.verts.new(d * q * w / 2 + Vector((0, 0, z + pot))) for q, z in ((-1, 0), (1, 0), (1, h), (-1, h))]
        for v in vs: v[col] = (.55 + .45 * (v.co.z - pot) / h, 1, .5, 1)
        f = bm.faces.new(vs)
        for l, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = (x0 + .004 + q[0] * .492, y0 + .004 + q[1] * .492)
    if pot:
        n = 28; prof = [(.20, 0), (.29, .12), (.32, pot), (.29, pot), (.28, pot - .06), (0, pot - .06)]; R = [[bm.verts.new((math.cos(i / n * 6.2832) * q, math.sin(i / n * 6.2832) * q, z)) for i in range(n)] for q, z in prof]
        for row in R:
            for v in row: v[col] = (1, 0, 1, 1)
        for a, b in zip(R[:-1], R[1:]):
            for i in range(n):
                try: bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]]).smooth = True
                except ValueError: pass
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.color_attributes.active_color = me.color_attributes['Col']; return o

if __name__ == '__main__':
    if '--geo' not in sys.argv: sheet()
    reset(); O = [tree(3, 'tree0', 0, 2.3, .52, 4, 150, 1.35), tree(8, 'tree1', 0, 2.7, .46, 3, 130, 1.45), tree(5, 'tree2', 1, 2.5, .70, 4, 170, 1.4), cross('plant', 2, 1.7, 1.7, .5), cross('shrub', 3, 1.2, 1.2, 0)]
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in O]
    bpy.ops.export_scene.gltf(filepath=OUT + '/trees.glb', use_selection=True, export_yup=True, export_apply=False, export_materials='NONE', export_normals=True, export_texcoords=True, export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False)
    M = bpy.data.materials.new('f'); M.use_nodes = True; nt = M.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TMP + '/foliage.png'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(at.outputs[0], sp.inputs[0]); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; nt.links.new(sp.outputs[1], mx.inputs[0]); mx.inputs[6].default_value = (.12, .09, .07, 1); nt.links.new(t.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    al = nt.nodes.new('ShaderNodeMix'); nt.links.new(sp.outputs[1], al.inputs[0]); al.inputs[2].default_value = 1; nt.links.new(t.outputs[1], al.inputs[3]); nt.links.new(al.outputs[0], b.inputs['Alpha'])
    for o, x in zip(O, (-6, 0, 6.5, 2.6, 3.9)): o.data.materials.clear(); o.data.materials.append(M); o.location = V(x, 0, 0 if x in (-6, 0, 6.5) else 4)
    bpy.context.scene.cycles.transparent_max_bounces = 60; world((1, 1, 1), 1.); preview(TMP + '/trees.png', (0, 1.7, 15), (0, 3.4, 0), 52, 1400, 800, 12)
