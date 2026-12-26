"""Shared helpers. Everything is authored in three.js space (Y up, metres);
V() converts to Blender's Z-up, and the glTF exporter converts back."""
import bpy, bmesh, json, math, os, sys, random
import numpy as np
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ID = os.environ.get('CINEMA', '')          # which cinema; empty for things they all share
OUT = os.path.join(ROOT, 'public', 'assets', ID)
TMP = os.environ.get('BAKE_TMP', '/tmp/century-bake')
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
CINEMAS = json.load(open(os.path.join(ROOT, 'shared', 'cinemas.json'))); HERE = next((c for c in CINEMAS if c['id'] == ID), None)
HALLS = HERE['halls'] if HERE else [h for c in CINEMAS for h in c['halls']]
SCREEN_RATIO = 2.39

def V(x, y, z): return Vector((x, -z, y))

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.max_bounces = 6
    s.cycles.diffuse_bounces = 5
    s.cycles.sample_clamp_indirect = 4
    w = bpy.data.worlds.new('w'); s.world = w
    world((0, 0, 0), 0)
    return s

def world(col, strength):
    w = bpy.context.scene.world
    w.use_nodes = True
    n = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    n.inputs[0].default_value = (*col, 1); n.inputs[1].default_value = strength

def hexlin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

_m = {}
def mat(name, col='#808080', emit=0, noise=0):
    """Diffuse (bakes need nothing view-dependent) with optional emission and grain."""
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    c = hexlin(col) if isinstance(col, str) else col
    if emit:
        e = nt.nodes.new('ShaderNodeEmission'); e.name = 'EMIT'
        e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = emit
        nt.links.new(e.outputs[0], out.inputs[0])
    else:
        d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*c, 1)
        if noise:
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 5; t.inputs['Detail'].default_value = 8
            g = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(g.outputs['Position'], t.inputs['Vector'])
            r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value = 1 - noise; r.inputs[4].default_value = 1 + noise
            nt.links.new(t.outputs[0], r.inputs[0])
            mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; mx.inputs[0].default_value = c
            nt.links.new(r.outputs[0], mx.inputs['Scale']); nt.links.new(mx.outputs[0], d.inputs[0])
        nt.links.new(d.outputs[0], out.inputs[0])
    return m

class Mesh:
    """Tiny polygon builder with a material per face."""
    def __init__(s): s.v = []; s.f = []; s.fm = []; s.mats = []; s.uv = []
    def mi(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def poly(s, pts, m, uv=None):
        b = len(s.v); s.v += [V(*p) for p in pts]; s.f.append(list(range(b, b + len(pts)))); s.fm.append(s.mi(m))
        a, c, d = pts[0], pts[1], pts[2]; e, g = [c[i] - a[i] for i in range(3)], [d[i] - a[i] for i in range(3)]; n = [abs(e[1]*g[2]-e[2]*g[1]), abs(e[2]*g[0]-e[0]*g[2]), abs(e[0]*g[1]-e[1]*g[0])]; k = n.index(max(n))
        s.uv += uv or [(p[2], p[1]) if k == 0 else (p[0], p[2]) if k == 1 else (p[0], p[1]) for p in pts]   # surface patterns are laid in metres
    def box(s, x0, x1, y0, y1, z0, z1, m, skip=''):
        # skip: any of l r b t k f (left right bottom top back front)
        P = lambda a, b, c: (a, b, c)
        q = {'l': [P(x0,y0,z0),P(x0,y0,z1),P(x0,y1,z1),P(x0,y1,z0)], 'r': [P(x1,y0,z1),P(x1,y0,z0),P(x1,y1,z0),P(x1,y1,z1)],
             'b': [P(x0,y0,z0),P(x1,y0,z0),P(x1,y0,z1),P(x0,y0,z1)], 't': [P(x0,y1,z1),P(x1,y1,z1),P(x1,y1,z0),P(x0,y1,z0)],
             'k': [P(x1,y0,z0),P(x0,y0,z0),P(x0,y1,z0),P(x1,y1,z0)], 'f': [P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1)]}
        for k, p in q.items():
            if k not in skip: s.poly(p, m)
    def cyl(s, x, z, y0, y1, r, m, n=16, r2=None, cap=True):
        r2 = r if r2 is None else r2
        a = [(math.cos(i / n * 2 * math.pi), math.sin(i / n * 2 * math.pi)) for i in range(n)]
        for i in range(n):
            j = (i + 1) % n
            s.poly([(x+a[j][0]*r,y0,z+a[j][1]*r),(x+a[i][0]*r,y0,z+a[i][1]*r),(x+a[i][0]*r2,y1,z+a[i][1]*r2),(x+a[j][0]*r2,y1,z+a[j][1]*r2)], m)
        if cap: s.poly([(x+c*r2,y1,z+d*r2) for c, d in reversed(a)], m)
    def build(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f)
        for m in s.mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', s.fm); t = me.uv_layers.new(name='tile'); t.data.foreach_set('uv', [q for p in s.uv for q in p]); me.update()
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def unwrap(o, margin=.0015, angle=66):
    only(o)
    l = o.data.uv_layers.new(name='light'); o.data.uv_layers.active = l; l.active_render = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.object.mode_set(mode='OBJECT')

def bake(o, size, samples, name):
    """Bake full lighting to a float image and return it as an array."""
    if '--geo' in sys.argv: return None   # geometry only
    if '--reuse' in sys.argv and os.path.exists(os.path.join(TMP, name + '.npy')):
        a = np.load(os.path.join(TMP, name + '.npy'))
        if a.shape[0] == size: return a
    s = bpy.context.scene; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = False
    img = bpy.data.images.new(name, size, size, float_buffer=True, alpha=False)
    for m in o.data.materials:
        nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'
        n.image = img; nt.nodes.active = n
    only(o)
    s.render.bake.margin = max(4, size // 256)
    s.render.bake.margin_type = 'EXTEND'
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})   # light alone: surfaces keep their own sharp textures
    a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)[::-1, :, :3].copy()
    np.save(os.path.join(TMP, name + '.npy'), a)
    bpy.data.images.remove(img)
    return a

def two(o, size, samples, name):
    """Light in two parts, so that any hour can be mixed from them: how much open sky a place sees (grey), and what the lamps give (colour)."""
    if '--geo' in sys.argv: return
    import cv2
    w = bpy.context.scene.world; w.use_nodes = True; w.node_tree.nodes.clear(); u = w.node_tree.nodes.new('ShaderNodeOutputWorld'); g = w.node_tree.nodes.new('ShaderNodeBackground'); g.inputs[0].default_value = (1, 1, 1, 1); w.node_tree.links.new(g.outputs[0], u.inputs[0])
    lamps = [(m.node_tree.nodes['EMIT'], m.node_tree.nodes['EMIT'].inputs[1].default_value) for m in bpy.data.materials if m.node_tree and m.node_tree.nodes.get('EMIT')]
    for e, v in lamps: e.inputs[1].default_value = 0
    g.inputs[1].default_value = 1; a = bake(o, size, samples, name + '_s'); g.inputs[1].default_value = 0
    for e, v in lamps: e.inputs[1].default_value = v
    b = bake(o, size // 2, samples * 2, name + '_l'); a, b = oidn(np.nan_to_num(a)), oidn(np.nan_to_num(b)); print(name, 'sky %.2f %.2f %.2f lamps %.2f %.2f %.2f' % (*np.percentile(a.max(2), (5, 50, 99)), *np.percentile(b.max(2), (50, 95, 99.5))), flush=True)
    Q = lambda x, s: (np.sqrt(np.clip(x / s, 0, 1)) * 255 + .5 + (np.random.rand(*x.shape) - .5) * .8).clip(0, 255).astype(np.uint8)
    cv2.imwrite(f'{OUT}/{name}_s.webp', Q(a.mean(2), 1.25), [cv2.IMWRITE_WEBP_QUALITY, 80]); cv2.imwrite(f'{OUT}/{name}_l.webp', Q(b, 16.)[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 86])

def oidn(a):
    """Intel Open Image Denoise from the copy bundled with Blender."""
    import ctypes as C, glob
    lib = C.CDLL(next(q for d in sys.path for q in glob.glob(os.path.join(d, 'bpy', 'lib', 'libOpenImageDenoise.so.2*')))); P = C.c_void_p
    for f, r, ar in (('oidnNewDevice', P, [C.c_int]), ('oidnCommitDevice', None, [P]), ('oidnNewFilter', P, [P, C.c_char_p]), ('oidnCommitFilter', None, [P]), ('oidnExecuteFilter', None, [P]),
                     ('oidnSetSharedFilterImage', None, [P, C.c_char_p, P, C.c_int, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t]), ('oidnGetDeviceError', C.c_int, [P, C.POINTER(C.c_char_p)])):
        g = getattr(lib, f); g.restype = r; g.argtypes = ar
    a = np.ascontiguousarray(np.nan_to_num(a), np.float32); out = np.zeros_like(a); h, w = a.shape[:2]
    d = lib.oidnNewDevice(1); lib.oidnCommitDevice(d); f = lib.oidnNewFilter(d, b'RT'); lib.oidnSetFilterBool.argtypes = [P, C.c_char_p, C.c_bool]; lib.oidnSetFilterBool(f, b'hdr', True)
    for n, b in ((b'color', a), (b'output', out)): lib.oidnSetSharedFilterImage(f, n, b.ctypes.data, 3, w, h, 0, 0, 0)
    lib.oidnCommitFilter(f); lib.oidnExecuteFilter(f); e = C.c_char_p(); c = lib.oidnGetDeviceError(d, C.byref(e))
    if c: raise RuntimeError(e.value)
    return out

def save(a, name, span=4., out=None, q=90):
    """Light map: value / span, sRGB encoded webp. The app multiplies the span back in."""
    if a is None: return
    import cv2
    a = oidn(np.nan_to_num(a)); print(name, 'light p50 %.2f p95 %.2f p99.5 %.2f' % tuple(np.percentile(a.max(2), (50, 95, 99.5))), flush=True); a = np.clip(a / span, 0, 1)
    c = np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-6), 1 / 2.4) - .055)
    if out and out != c.shape[0]: c = cv2.resize(c.astype(np.float32), (out, out), interpolation=cv2.INTER_AREA)
    im = (c * 255 + .5 + (np.random.rand(*c.shape) - .5) * .9).clip(0, 255).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, name + '.webp'), im[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, q])

def export(objs, name, colors=False, uv=True):
    """Surfaces keep only the name of their material; the app knows what each one is made of."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
        for i, m in enumerate(o.data.materials):
            if m and not m.name.startswith('x:'): o.data.materials[i] = bpy.data.materials.get('x:' + m.name) or bpy.data.materials.new('x:' + m.name)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), use_selection=True, export_yup=True,
        export_apply=True, export_materials='EXPORT', export_image_format='NONE', export_normals=True, export_texcoords=uv,
        export_vertex_color='ACTIVE' if colors else 'NONE', export_all_vertex_colors=False, export_animations=False)

def preview(path, eye, look, fov=50, w=900, h=600, samples=48):
    s = bpy.context.scene
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); s.collection.objects.link(co)
    co.location = V(*eye); co.rotation_euler = (V(*look) - V(*eye)).to_track_quat('-Z', 'Y').to_euler()
    cam.angle = math.radians(fov); cam.clip_end = 1000; s.camera = co
    s.render.resolution_x = w; s.render.resolution_y = h; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.filepath = path; bpy.ops.render.render(write_still=True)

def front(half, top):
    """The face of the building without perspective, cut out of the sky: it dresses the small model on the city map."""
    s = bpy.context.scene; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); cam.type = 'ORTHO'; cam.ortho_scale = max(half * 2, top); co.location = V(0, top / 2, 200); co.rotation_euler = (math.pi / 2, 0, 0); cam.clip_end = 1000; s.camera = co
    k = 640 / cam.ortho_scale; s.render.resolution_x = round(half * 2 * k); s.render.resolution_y = round(top * k); s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = f'{TMP}/{ID}_front.png'; bpy.ops.render.render(write_still=True)
    from PIL import Image; Image.open(f'{TMP}/{ID}_front.png').save(f'{OUT}/front.webp', quality=82, method=6)

# ---- hall layout, mirrored in src/lib/layout.ts ----
def rise(r, h={}): return 0 if r == 0 else min(h.get('rake', .36), .10 + .035 * r)
def tier(r, h={}): return sum(rise(i, h) for i in range(1, r + 1))
def hall_dims(h):
    seats = sum(h['blocks']); w = seats * h['pitch'] + (len(h['blocks']) - 1) * h['aisle']
    L = h['firstRow'] + (h['rows'] - 1) * h['rowDepth'] + .75 + h['rearWalk']
    return dict(seatsW=w, W=w + 1.5, L=L, top=tier(h['rows'] - 1, h))
def lamps(h):
    """Downlights in the ceiling: columns, rows. Must match lamps() in src/three/inside.ts, which mirrors them in polished things."""
    d = hall_dims(h); n = max(2, round((d['L'] - 3.6) / 3.3)); c = 2 if d['W'] < 9 else 4 if d['W'] < 20 else 6
    return [(-d['W'] / 2 + (i + .5) * d['W'] / c) for i in range(c)], [2.6 + (j + .5) * (d['L'] - 3.6) / n for j in range(n)]
