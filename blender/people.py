"""Guests, passers-by and shop mannequins, built with MakeHuman's free (CC0) people and clothes.
Needs the MPFB add-on and the MakeHuman system assets: SRC points at the unpacked assets.
Each person gets one 1024 sheet with the face largest. Output: people.glb and person-<n>.webp. python3 blender/people.py [--look n ...]
Seated ones come as sit<n>_<pose> with lighter sitmid and sitfar. Colour: r shade, g skin hair cloth shoe eye in quarters, b how much it follows the head."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
import glob, cv2, addon_utils
SRC = os.environ.get('MH', '/tmp/century-src/mh')
#        name   sex age  wgt  clothes               hair        shoes    skin
SHIRT = {0: (72, 96, 88), 1: (188, 206, 226), 3: (52, 120, 196), 4: (214, 218, 222), 7: (62, 74, 150), 9: (70, 140, 190)}   # plain shirts, BGR, in place of the printed ones
CAST = [('abel', 1, .50, .50, 'male_casualsuit04', 'short04', 'shoes04', 'young_african_male', ('lap', 'rest')),
        ('hana', 0, .46, .45, 'female_casualsuit01', 'braid01', 'shoes02', 'young_african_female', ('corn', 'turn')),
        ('dawit', 1, .62, .62, 'male_casualsuit05', 'short04', 'shoes01', 'middleage_african_male', ('chin', 'rest')),
        ('sara', 0, .48, .48, 'female_casualsuit01', 'afro01', 'shoes05', 'young_african_female', ('rest', 'chin')),
        ('yonas', 1, .47, .42, 'male_casualsuit06', 'afro01', 'shoes06', 'young_african_male', ('slouch', 'corn')),
        ('liya', 0, .58, .55, 'female_elegantsuit01', 'bob02', 'shoes03', 'middleage_african_female', ('lap', 'turn')),
        ('samuel', 1, .52, .56, 'male_casualsuit01', 'short02', 'shoes01', 'young_african_male', ('turn', 'slouch')),
        ('tigist', 0, .44, .40, 'female_casualsuit01', 'ponytail01', 'shoes06', 'young_african_female', ('slouch', 'lap')),
        ('bekele', 1, .82, .58, 'male_casualsuit03', 'short01', 'shoes04', 'old_african_male', ('rest', 'lap')),
        ('selam', 0, .52, .60, 'female_casualsuit01', 'long01', 'shoes02', 'young_african_female', ('corn', 'rest'))]
BOX = dict(face=(0, 0, 400, 757), body=(0, 757, 267, 267), cloth=(400, 0, 624, 624), hair=(400, 624, 400, 400), shoe=(800, 624, 224, 224), eye=(800, 848, 176, 176), brow=(267, 757, 133, 133), tub=(267, 890, 133, 134))      # places on the sheet, pixels
FACE = (.628, .152, .372, .705)      # where head and neck are on MakeHuman's skin sheet

def boot():
    bpy.ops.preferences.extension_repo_add(name='User Default', type='LOCAL') if 'user_default' not in [r.module for r in bpy.context.preferences.extensions.repos] else None
    bpy.ops.extensions.repo_refresh_all(); addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    return HumanService

def tex(path):
    d = os.path.dirname(path); t = next((l.split(None, 1)[1].strip() for l in open(path, errors='ignore') if l.startswith('diffuseTexture')), None)
    return cv2.imread(os.path.join(d, t), cv2.IMREAD_UNCHANGED)

def dress(im, col):
    # the shirt half of the sheet: drop prints and piping, keep the folds, dye it
    h, w = im.shape[:2]; reg = np.zeros((h, w), bool); reg[:int(h * .425)] = True; reg[int(h * .55):int(h * .9), int(w * .745):] = True
    g = cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2GRAY).astype(np.float32); med = np.median(g[int(h * .15):int(h * .3), int(w * .1):int(w * .3)])
    bad = (np.abs(cv2.GaussianBlur(g, (0, 0), 1.2) - med) > 14).astype(np.uint8); hsv = cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2HSV); bad |= ((hsv[:, :, 0] < 60) & (hsv[:, :, 1] > 60)).astype(np.uint8)
    bad = cv2.dilate(bad, np.ones((5, 5), np.uint8)); fold = np.where(bad > 0, med, g); fold = np.where(bad > 0, cv2.GaussianBlur(fold, (0, 0), 6), fold) / med
    out = im.copy(); out[:, :, :3][reg] = np.clip(fold[..., None] * np.array(col, np.float32), 0, 255)[reg]; return out

def folds(path, im):
    """Creases of the cloth, taken from its own relief, so that they show even in flat light."""
    n = next(iter(glob.glob(os.path.dirname(path) + '/*_normal.png')), None)
    if not n: return im
    n = cv2.resize(cv2.imread(n)[:, :, :3], im.shape[1::-1], interpolation=cv2.INTER_AREA).astype(np.float32) / 127.5 - 1; d = cv2.Sobel(n[:, :, 2], cv2.CV_32F, 1, 0) - cv2.Sobel(n[:, :, 1], cv2.CV_32F, 0, 1); f = sum(cv2.GaussianBlur(d, (0, 0), q) * q for q in (1.2, 3, 7)); f = np.clip(1 - f / (np.abs(f).mean() + 1e-6) * .026, .76, 1.14)
    ao = next(iter(glob.glob(os.path.dirname(path) + '/*_ao.png')), None)
    if ao: f *= .45 + .55 * cv2.resize(cv2.imread(ao, 0), im.shape[1::-1], interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    out = im.copy(); out[:, :, :3] = np.clip(im[:, :, :3] * f[..., None], 0, 255); return out

def person(H, i):
    name, sex, age, wgt, clo, hair, shoe, skin, _ = CAST[i]; q_ = random.Random(i * 7 + 1)
    b = H.create_human(macro_detail_dict=dict(gender=sex, age=age, muscle=q_.uniform(.4, .6), weight=wgt, proportions=q_.uniform(.5, .75), height=(.52 if sex else .48) + q_.uniform(-.03, .03), cupsize=.45, firmness=.5, race=dict(african=.70 - .1 * (i % 3), asian=.06, caucasian=.24 + .1 * (i % 3))))
    rig = H.add_builtin_rig(b, 'game_engine'); parts = [(b, 'skin', glob.glob(f'{SRC}/skins/{skin}/*.mhmat')[0])]
    for kind, n, q in (('clothes', clo, 'cloth'), ('hair', hair, 'hair'), ('clothes', shoe, 'shoe'), ('eyes', 'low-poly', 'eye'), ('eyebrows', (('eyebrow001', 'eyebrow012') if sex else ('eyebrow006', 'eyebrow010'))[i // 2 % 2], 'brow')):
        f = glob.glob(f'{SRC}/{kind}/{n}/*.mhclo')[0]; o = H.add_mhclo_asset(f, b, asset_type=kind.capitalize(), subdiv_levels=0, material_type='MAKESKIN', set_up_rigging=True)
        parts.append((o, q, f'{SRC}/eyes/materials/brown.mhmat' if q == 'eye' else glob.glob(f'{SRC}/{kind}/{n}/*.mhmat')[0]))
    for o, *_ in parts:
        for m in list(o.modifiers):
            if m.type == 'SUBSURF': o.modifiers.remove(m)
    S = np.zeros((1024, 1024, 4), np.uint8)
    for o, q, f in parts:
        im = tex(f)
        if im is None: im = np.full((8, 8, 3), 60, np.uint8)
        if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
        if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
        im = im.copy()
        if q not in ('hair', 'brow'): im[:, :, 3] = 255
        if q == 'brow': im[:, :, :3] = 24; im[:, :, 3] = (im[:, :, 3] * .8).astype(np.uint8)
        if q == 'hair':      # near black, with the strands kept and the painted shine taken out
            l = im[:, :, :3].astype(np.float32).mean(2); a_ = (im[:, :, 3] > 100).astype(np.float32); sm = cv2.GaussianBlur(l * a_, (0, 0), im.shape[0] / 50) / (cv2.GaussianBlur(a_, (0, 0), im.shape[0] / 50) + .02); d = np.clip(l / (sm + 9), .35, 1.5)[..., None]; im[:, :, :3] = np.clip(d * np.array([92, 96, 100.] if i == 8 else [24, 27, 33.]), 0, 190); im[:, :, 3] = np.where(im[:, :, 3] > 8, np.clip(im[:, :, 3] * 1.15, 0, 255), 0)
        if q == 'hair' and hair == 'afro01': n_ = max(5, im.shape[0] // 60) | 1; im[:, :, 3] = cv2.max(im[:, :, 3], cv2.morphologyEx(im[:, :, 3], cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n_, n_))))      # tight curls, not a net
        if q == 'cloth' and i in SHIRT: im = dress(cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA), SHIRT[i])
        if q == 'cloth': bl = (im[:, :, 0].astype(int) - im[:, :, 2] > 25) & (np.arange(im.shape[0])[:, None] > im.shape[0] * .42) if i != 6 else np.zeros(im.shape[:2], bool); im[:, :, :3][bl] = (im[:, :, :3][bl] * [.62, .60, .66, .5, .7, .5, 1, .45, .55, .75][i]).astype(np.uint8); im = folds(f, cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA))
        if q == 'skin':
            h, w = im.shape[:2]; fx, fy_, fw, fh = FACE; tone = np.array([(1., 1., 1.), (.86, .93, 1.), (1.02, 1., .97), (.95, .98, 1.03), (.84, .88, .92), (1., 1.03, 1.05), (.90, .93, .97), (.98, 1.02, 1.07), (1., 1., 1.), (.88, .92, .96)][i]); g = im[:, :, :3].astype(np.float32) * tone; lo = cv2.GaussianBlur(g, (0, 0), w / 160); im[:, :, :3] = np.clip(lo + (g - lo) * 1.35, 0, 255)       # a little more of the skin's own unevenness
            for k, c in (('face', im[int(fy_ * h):int((fy_ + fh) * h), int(fx * w):int((fx + fw) * w)]), ('body', im)): x, y, W_, H_ = BOX[k]; S[y:y+H_, x:x+W_] = cv2.resize(c, (W_, H_), interpolation=cv2.INTER_AREA)
            continue
        if q == 'shoe': k_ = im[:, :, :3].astype(int); so = (k_.min(2) > 95) & (k_[:, :, 0] > k_[:, :, 2] + 6); im[:, :, :3][so] = (im[:, :, :3][so] * .16).astype(np.uint8)      # dark socks
        x, y, W_, H_ = BOX[q]; S[y:y+H_, x:x+W_] = cv2.resize(im, (W_, H_), interpolation=cv2.INTER_AREA)
    x, y, W_, H_ = BOX['tub']; S[y:y+H_, x:x+W_] = (232, 238, 240, 255)      # popcorn: a striped tub below, the corn above
    for k in range(4): S[y+50:y+H_, x + k * 34:x + k * 34 + 17] = (38, 34, 168, 255)
    r = np.random.default_rng(2); [cv2.circle(S, (int(x + a_), int(y + c)), int(e), tuple(int(t) for t in (q__ * np.array([150, 214, 236]))) + (255,), -1) for a_, c, e, q__ in zip(r.integers(4, W_ - 4, 260), r.integers(3, 44, 260), r.integers(2, 6, 260), r.uniform(.72, 1.05, 260))]
    cv2.imwrite(f'{OUT}/person-{i}.webp', S, [cv2.IMWRITE_WEBP_QUALITY, 86]); return rig, parts

def turn(rig, bone, axis, deg):
    """Rotate a bone about a world axis, keeping its joint where it is."""
    p = rig.pose.bones[bone]; M = rig.matrix_world @ p.matrix; o = M.to_translation()
    p.matrix = rig.matrix_world.inverted() @ (Matrix.Translation(o) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-o) @ M); bpy.context.view_layer.update()
def bend(rig, bone, to):
    """Turn a bone the shortest way so that its end points at a place."""
    p = rig.pose.bones[bone]; M = rig.matrix_world @ p.matrix; o = M.to_translation(); d = (rig.matrix_world @ p.tail) - o; q = d.rotation_difference(to - o).to_matrix().to_4x4(); p.matrix = rig.matrix_world.inverted() @ (Matrix.Translation(o) @ q @ Matrix.Translation(-o) @ M); bpy.context.view_layer.update()
def reach(rig, s, to, pole):
    """Hand to a place, elbow towards the pole."""
    at = lambda b, e='head': rig.matrix_world @ getattr(rig.pose.bones[f'{b}_{s}'], e); A, E, W = at('upperarm'), at('lowerarm'), at('hand'); a, b = (E - A).length, (W - E).length; d = to - A; L = min(d.length, (a + b) * .985); n = d.normalized(); x = (a * a - b * b + L * L) / (2 * L); y = math.sqrt(max(0, a * a - x * x)); u = pole - A; u = (u - n * u.dot(n)).normalized(); bend(rig, f'upperarm_{s}', A + n * x + u * y); bend(rig, f'lowerarm_{s}', A + n * L)
def pose(rig, kind, k=0.):
    for p in rig.pose.bones: p.matrix_basis = Matrix()
    bpy.context.view_layer.update(); T = lambda *a: turn(rig, *a)    # the person faces -Y in Blender; X is their left
    if kind in ('stand', 'walk'):
        for s, g in (('l', 1), ('r', -1)):
            T(f'upperarm_{s}', 'Y', g * 50)
            if kind == 'walk':
                T(f'thigh_{s}', 'Y', g * 8); a = math.sin(k + (0 if g > 0 else math.pi)); b = math.cos(k + (0 if g > 0 else math.pi)); T(f'thigh_{s}', 'X', -26 * a - 3); T(f'calf_{s}', 'X', 8 + 46 * max(0., b) ** 1.4); T(f'foot_{s}', 'X', -8 * a); T(f'upperarm_{s}', 'X', 24 * a); T(f'lowerarm_{s}', 'X', -22 - 8 * a)
            else: T(f'lowerarm_{s}', 'X', -16 if g > 0 else -70); T(f'thigh_{s}', 'Y', g * 7)
        return
    # seated: back against the cushion, eyes on the screen. Places are given as on the chair, x right, y up, z back
    slide = .09 if kind == 'slouch' else 0.; back = {'slouch': -21, 'turn': -9, 'chin': -8}.get(kind, -13); side = 1 if k < .5 else -1
    T('pelvis', 'X', back * .55); T('spine_01', 'X', back * .3); T('spine_02', 'X', back * .15); hip = rig.matrix_world @ rig.pose.bones['pelvis'].head; P = lambda x, y, z: Vector((x, hip.y + z - .06 + slide, hip.z + y - .52))
    if kind == 'turn': T('spine_01', 'Z', side * 9); T('spine_02', 'Z', side * 10); T('neck_01', 'Z', side * 14); T('head', 'Z', side * 20); T('spine_02', 'Y', -side * 4)
    if kind == 'chin': T('spine_01', 'Y', side * 7); T('spine_02', 'Y', side * 5); T('head', 'Y', side * 6)
    for s, g in (('l', 1), ('r', -1)):
        far = {'slouch': 30, 'lap': 6}.get(kind, 0) + (10 if g > 0 else -4); T(f'thigh_{s}', 'X', -80 - back * .55 + (4 if kind == 'slouch' else 0)); T(f'calf_{s}', 'X', 84 - far); T(f'thigh_{s}', 'Z', g * (4 if kind == 'lap' else -5 if kind == 'slouch' else -8)); T(f'foot_{s}', 'X', far * .6)
    T('neck_01', 'X', -back * .5 + 2); T('head', 'X', -back * .55 - 2)
    rest = lambda s, g, z=-.10: reach(rig, s, P(g * .283, .708, z), P(g * .48, .45, .5)) or bend(rig, f'hand_{s}', P(g * .280, .688, z - .30)); lap = lambda s, g, x=.05: reach(rig, s, P(g * x, .665, -.20), P(g * .50, .5, .3))
    m_, o_ = (('l', 1), ('r', -1)) if side > 0 else (('r', -1), ('l', 1))
    if kind == 'rest': rest('l', 1); rest('r', -1, -.04)
    if kind == 'lap': lap('l', 1, .035); lap('r', -1, .07); T('hand_l', 'Z', -20); T('hand_r', 'Z', 20)
    if kind == 'slouch': lap('l', 1, .10); rest('r', -1, -.02)
    if kind == 'turn': rest(*m_, -.06); lap(*o_, .02)
    if kind == 'chin': c = rig.matrix_world @ rig.pose.bones['head'].head; reach(rig, m_[0], c + Vector((m_[1] * .040, -.120, -.125)), P(m_[1] * .30, .60, -.05)); bend(rig, f'hand_{m_[0]}', c + Vector((m_[1] * .012, -.105, -.02))); rest(*o_, -.08)
    if kind == 'corn': lap(*m_, .085); reach(rig, o_[0], P(o_[1] * .03, .80, -.20), P(o_[1] * .45, .5, .25)); T(f'hand_{o_[0]}', 'X', 30)
    for s in 'lr':      # hands are never flat boards
        for f, a in (('index', 18), ('middle', 24), ('ring', 28), ('pinky', 32)):
            for j, q in ((1, .8), (2, 1.2), (3, .8)):
                b = rig.pose.bones.get(f'{f}_0{j}_{s}')
                if b: b.rotation_mode = 'XYZ'; b.rotation_euler = (math.radians(a * q), 0, 0)
    bpy.context.view_layer.update()

def shade(me, body, rays=40, dist=.35):
    """How much open air every corner sees, chair included."""
    from mathutils.bvhtree import BVHTree
    v = [x.co.copy() for x in me.vertices]; f = [list(p.vertices) for p in me.polygons]; hz = body
    for (x0, x1, y0, y1, z0, z1) in ((-.24, .24, .36, .47, -.30, .20), (-.24, .24, .47, 1.05, .20, .30), (-.31, -.26, .3, .66, -.2, .2), (.26, .31, .3, .66, -.2, .2)): b = len(v); v += [V(x, y, z - .06) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; f += [[b + i for i in q] for q in ((0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5))]
    t = BVHTree.FromPolygons(v, f); g = random.Random(5); D = [Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() for _ in range(rays)]; out = []
    for x in me.vertices:
        n = x.normal; h = 0
        for d in D:
            q = (d + n * 1.05).normalized()
            if t.ray_cast(x.co + n * .006, q, dist)[0] is not None: h += 1
        out.append(1 - .92 * h / rays)
    return out

def freeze(rig, parts, name, tris, tub=False):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); objs = []
    for o, q, _ in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.transform(o.matrix_world); n = bpy.data.objects.new(name + q, me); bpy.context.collection.objects.link(n); [n.vertex_groups.new(name=g.name) for g in o.vertex_groups]
        if q == 'brow':      # a calm look: the inner ends a little higher
            hd = rig.matrix_world @ rig.pose.bones['head'].matrix; hi = hd.inverted(); c = [hi @ v.co for v in me.vertices]; ax = max(range(3), key=lambda k: max(p[k] for p in c) - min(p[k] for p in c)); mid = (max(p[ax] for p in c) + min(p[ax] for p in c)) / 2; up = hd.to_3x3() @ Vector((0, 1, 0))
            for v, p in zip(me.vertices, c): v.co += up * .0065 * max(0, 1 - abs(p[ax] - mid) / .05)
        while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
        uv = me.uv_layers[0]; uv.name = 'UVMap'; key = {g.index: g.name for g in n.vertex_groups}; W_ = [0.] * len(me.vertices)
        for v in me.vertices: W_[v.index] = 1. if q in ('eye', 'brow', 'hair') else min(1, sum(e.weight * (1 if key.get(e.group) == 'head' else .5 if key.get(e.group) == 'neck_01' else 0) for e in v.groups)) if q == 'skin' else 0.
        for p in me.polygons:
            u = [uv.data[l].uv.copy() for l in p.loop_indices]; k = q
            if q == 'skin': cx, cy = sum(a.x for a in u) / len(u), 1 - sum(a.y for a in u) / len(u); k = 'face' if cx > FACE[0] and FACE[1] < cy < FACE[1] + FACE[3] else 'body'
            x, y, w, h = BOX[k]
            for l, a in zip(p.loop_indices, u): X, Y = a.x % 1.0001, 1 - a.y % 1.0001; (X, Y) = ((X - FACE[0]) / FACE[2], (Y - FACE[1]) / FACE[3]) if k == 'face' else (X, Y); uv.data[l].uv = ((x + X * w) / 1024, 1 - (y + Y * h) / 1024)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); g = dict(skin=0, hair=.25, brow=.25, cloth=.5, shoe=.75, eye=1.)[q]
        for d, w in zip(ca.data, W_): d.color = (1, g, w, 1)
        me.color_attributes.active_color = ca; me.materials.clear(); objs.append(n); vg = n.vertex_groups.new(name='keep'); hand = {v.index for v in me.vertices if q == 'skin' and any(e.weight > .3 and any(k in key.get(e.group, '') for k in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')) for e in v.groups)}; [vg.add([j], .30 if j in hand else .14 + .86 * (1 - min(1, w * 1.6)) if q == 'skin' else 1., 'REPLACE') for j, w in enumerate(W_)]
    for o, (_, q, _) in zip(objs, parts):   # faces keep nearly all their shape, legs do not need it
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); share = dict(skin=.46, hair=.20, cloth=.27, shoe=.05, eye=.01, brow=.01)[q]; r = min(1, tris * share / max(n, 1))
        if r < 1: only(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = r; d.vertex_group = 'keep' if q == 'skin' else ''; bpy.ops.object.modifier_apply(modifier='d')
    if tub:
        hand = sum((rig.matrix_world @ rig.pose.bones[f'hand_{s}'].tail for s in 'lr'), Vector()) / 2; me = bpy.data.meshes.new('tub'); n = 16; c = Vector((0, hand.y - .02, hand.z)); base = (rig.matrix_world @ rig.pose.bones['pelvis'].head).z + .09; ring = [(0, .062, 1.), (.17, .088, .42), (.17, .086, .30), (.195, .05, .15), (.205, .0, .02)]; v = [(c.x + math.cos(j / n * 6.2832) * r, c.y + math.sin(j / n * 6.2832) * r, base + z + (.008 * math.sin(j * 5.1) if 0 < r < .08 and z > .18 else 0)) for z, r, _ in ring for j in range(n)]; me.from_pydata(v, [], [(a * n + j, a * n + (j + 1) % n, (a + 1) * n + (j + 1) % n, (a + 1) * n + j) for a in range(4) for j in range(n)]); l = me.uv_layers.new(name='UVMap'); x, y, w, h = BOX['tub']
        for p in me.polygons:
            for li in p.loop_indices: vi = me.loops[li].vertex_index; j = vi % n; j = n if j == 0 and p.index % n == n - 1 else j; l.data[li].uv = ((x + 2 + (j / n * 2 % 1.0001 if j < n else 1) * (w - 4)) / 1024, 1 - (y + ring[vi // n][2] * (h - 4) + 2) / 1024)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); [setattr(d, 'color', (1, .75, 0, 1)) for d in ca.data]; me.color_attributes.active_color = ca; o = bpy.data.objects.new(name + 'tub', me); bpy.context.collection.objects.link(o); objs.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.vertex_groups.clear()
    bpy.ops.object.shade_smooth(); return o

if __name__ == '__main__':
    look = '--look' in sys.argv; who = [int(a) for a in sys.argv if a.isdigit()] or range(len(CAST)); reset(); H = boot(); out = []; far = []
    for i in who:
        rig, parts = person(H, i); h = max((parts[0][0].matrix_world @ v.co).z for v in parts[0][0].data.vertices[:13380])
        for j, kind in enumerate(CAST[i][8]):
            pose(rig, kind, (i + j) % 2); o = freeze(rig, parts, f'sit{i}_{j}', 7800, kind == 'corn'); hip = (rig.matrix_world @ rig.pose.bones['pelvis'].head); sl = .09 if kind == 'slouch' else 0
            for v in o.data.vertices: v.co = (v.co.x, -(v.co.y - hip.y) + sl, v.co.z - hip.z + .52)   # faces +Y, that is -z in the app
            o.data.flip_normals(); s_ = shade(o.data, hip); ca = o.data.color_attributes['Col'].data; [setattr(d, 'color', (a, d.color[1], d.color[2], 1)) for d, a in zip(ca, s_)]; out.append(o)
            for nm, r in (('sitmid', .24), ('sitfar', .085)): f = o.copy(); f.data = o.data.copy(); f.name = f'{nm}{i}_{j}'; bpy.context.collection.objects.link(f); only(f); d = f.modifiers.new('d', 'DECIMATE'); d.ratio = r; bpy.ops.object.modifier_apply(modifier='d'); out.append(f)
            print(CAST[i][0], kind, [sum(len(p.vertices) - 2 for p in q.data.polygons) for q in out[-3:]], flush=True)
        if i < 6 and not look: pose(rig, 'stand'); out.append(freeze(rig, parts, f'stand{i}', 6400))
        if i < 4 and not look:   # a walk is eight frames, played back in the app
            for k in range(8): pose(rig, 'walk', k / 8 * 2 * math.pi); out.append(freeze(rig, parts, f'walk{i}_{k}', 3000))
        for q, *_ in parts: bpy.data.objects.remove(q)
        bpy.data.objects.remove(rig)
    if look:
        for n, o in enumerate([o for o in out if not o.name.startswith(('sitmid', 'sitfar'))]):
            i = int(o.name[3:].split('_')[0]); m = bpy.data.materials.new(o.name); m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{OUT}/person-{i}.webp'); bs = nt.nodes['Principled BSDF']; nt.links.new(t.outputs[0], bs.inputs['Base Color']); nt.links.new(t.outputs[1], bs.inputs['Alpha']); bs.inputs['Roughness'].default_value = .6; o.data.materials.clear(); o.data.materials.append(m); o.location.x = (n % 4 - 1.5) * .95; o.location.y = -(n // 4) * 1.6
        [setattr(o, 'hide_render', True) for o in out if o.name.startswith(('sitmid', 'sitfar'))]; g = Mesh(); g.poly([(-9, 0, 9), (9, 0, 9), (9, 0, -9), (-9, 0, -9)], mat('gr', '#6a6a6e')); g.build('g'); world((1, 1, 1), .5); l = bpy.data.lights.new('l', 'AREA'); l.energy = 160; l.size = 1.5; lo = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(lo); lo.location = V(-2.5, 3., -3); lo.rotation_euler = (V(0, .8, 0) - lo.location).to_track_quat('-Z', 'Y').to_euler(); preview(TMP + '/people.png', (.6, 1.55, -3.9), (0, .72, 0), 50, 1500, 760, 32); preview(TMP + '/people2.png', (1.2, 1.7, 2.6), (0, .72, 0), 60, 1500, 760, 32); sys.exit()
    export(out, 'people', colors=True); bpy.ops.wm.save_as_mainfile(filepath=TMP + '/people.blend')
