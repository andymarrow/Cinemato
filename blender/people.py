"""Guests, passers-by and shop mannequins, built with MakeHuman's free (CC0) people and clothes.
Needs the MPFB add-on and the MakeHuman system assets: SRC points at the unpacked assets.
Each person gets one 1024 sheet: skin, clothes, hair, shoes. Output: people.glb and person-<n>.webp"""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
import glob, cv2, addon_utils
SRC = os.environ.get('MH', '/tmp/century-src/mh')
#        name   sex age  wgt  clothes               hair        shoes    skin
SHIRT = {0: (72, 96, 88), 1: (188, 206, 226), 3: (52, 120, 196), 4: (214, 218, 222)}   # plain shirts, BGR, in place of the printed ones
CAST = [('abel', 1, .50, .50, 'male_casualsuit04', 'short04', 'shoes04', 'young_african_male'),
        ('hana', 0, .46, .45, 'female_casualsuit01', 'braid01', 'shoes02', 'young_african_female'),
        ('dawit', 1, .62, .62, 'male_casualsuit05', 'short03', 'shoes01', 'middleage_african_male'),
        ('sara', 0, .48, .48, 'female_casualsuit01', 'afro01', 'shoes05', 'young_african_female'),
        ('yonas', 1, .47, .42, 'male_casualsuit06', 'afro01', 'shoes06', 'young_african_male'),
        ('liya', 0, .58, .55, 'female_elegantsuit01', 'bob02', 'shoes03', 'middleage_african_female')]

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

def person(H, i):
    name, sex, age, wgt, clo, hair, shoe, skin = CAST[i]
    b = H.create_human(macro_detail_dict=dict(gender=sex, age=age, muscle=.5, weight=wgt, proportions=.6, height=.52 if sex else .48, cupsize=.45, firmness=.5, race=dict(african=.72, asian=.06, caucasian=.22)))
    rig = H.add_builtin_rig(b, 'game_engine'); parts = [(b, 'skin', glob.glob(f'{SRC}/skins/{skin}/*.mhmat')[0])]
    for kind, n, q in (('clothes', clo, 'cloth'), ('hair', hair, 'hair'), ('clothes', shoe, 'shoe')):
        f = glob.glob(f'{SRC}/{kind}/{n}/*.mhclo')[0]; o = H.add_mhclo_asset(f, b, asset_type=kind.capitalize(), subdiv_levels=0, material_type='MAKESKIN', set_up_rigging=True)
        parts.append((o, q, glob.glob(f'{SRC}/{kind}/{n}/*.mhmat')[0]))
    for o, *_ in parts:
        for m in list(o.modifiers):
            if m.type == 'SUBSURF': o.modifiers.remove(m)
    S = np.zeros((1024, 1024, 4), np.uint8)
    for (o, q, f), (x, y, w) in zip(parts, ((0, 0, 512), (512, 0, 512), (0, 512, 512), (512, 512, 512))):
        im = tex(f)
        if im is None: im = np.full((8, 8, 3), 60, np.uint8)
        if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
        if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
        if q != 'hair': im = im.copy(); im[:, :, 3] = 255
        else: l = im[:, :, :3].mean(2, keepdims=True); m_ = max(l[im[:, :, 3] > 128].mean(), 1); im = im.copy(); im[:, :, :3] = np.clip(l / m_ * np.array([20, 23, 28.]), 0, 90)
        if q == 'cloth' and i in SHIRT: im = dress(cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA), SHIRT[i])
        if q == 'cloth': bl = (im[:, :, 0].astype(int) - im[:, :, 2] > 25) & (np.arange(im.shape[0])[:, None] > im.shape[0] * .42); im[:, :, :3][bl] = (im[:, :, :3][bl] * [.62, .60, .66, .5, .7, .5][i]).astype(np.uint8)
        S[y:y+w, x:x+w] = cv2.resize(im, (w, w), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{OUT}/person-{i}.webp', S, [cv2.IMWRITE_WEBP_QUALITY, 82])
    return rig, parts

BOX = dict(skin=(0, .5, .5), cloth=(.5, .5, .5), hair=(0, 0, .5), shoe=(.5, 0, .5))   # sheet corner in uv space
def turn(rig, bone, axis, deg):
    """Rotate a bone about a world axis, keeping its joint where it is."""
    p = rig.pose.bones[bone]; M = rig.matrix_world @ p.matrix; o = M.to_translation()
    p.matrix = rig.matrix_world.inverted() @ (Matrix.Translation(o) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-o) @ M); bpy.context.view_layer.update()
def pose(rig, kind, k=0.):
    for p in rig.pose.bones: p.matrix_basis = Matrix()
    bpy.context.view_layer.update(); T = lambda *a: turn(rig, *a)    # person faces -Y in Blender; X is their left
    for s, g in (('l', 1), ('r', -1)):
        T(f'upperarm_{s}', 'Y', g * (50 if kind != 'sit' else 44))
        if kind == 'sit':
            T(f'thigh_{s}', 'X', -84); T(f'calf_{s}', 'X', 84 + g * 4); T(f'thigh_{s}', 'Z', -g * 7); T(f'upperarm_{s}', 'X', -16); T(f'lowerarm_{s}', 'X', -24); T(f'lowerarm_{s}', 'Z', -g * 16)
        if kind == 'walk':
            T(f'thigh_{s}', 'Y', g * 8)
            a = math.sin(k + (0 if g > 0 else math.pi)); b = math.cos(k + (0 if g > 0 else math.pi)); T(f'thigh_{s}', 'X', -26 * a - 3); T(f'calf_{s}', 'X', 8 + 46 * max(0., b) ** 1.4); T(f'foot_{s}', 'X', -8 * a); T(f'upperarm_{s}', 'X', 24 * a); T(f'lowerarm_{s}', 'X', -22 - 8 * a)
        if kind == 'stand': T(f'lowerarm_{s}', 'X', -16 if g > 0 else -70); T(f'thigh_{s}', 'Y', g * 7)
    if kind == 'sit': T('spine_02', 'X', 7); T('head', 'X', -9)

def freeze(rig, parts, name, tris):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); objs = []
    for o, q, _ in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.transform(o.matrix_world); n = bpy.data.objects.new(name + q, me); bpy.context.collection.objects.link(n)
        while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
        uv = me.uv_layers[0]; uv.name = 'UVMap'; x, y, w = BOX[q]
        for d in uv.data: d.uv = (x + (d.uv[0] % 1.0001) * w, y + (d.uv[1] % 1.0001) * w)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); v = dict(skin=0, hair=.25, cloth=.5, shoe=.75)[q]
        for d in ca.data: d.color = (1, v, 0, 1)
        me.color_attributes.active_color = ca; me.materials.clear(); objs.append(n)
    for o in objs:   # hair cards and faces keep more of their shape than trouser legs
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); share = dict(skin=.34, hair=.22, cloth=.34, shoe=.10)[next(k for k in BOX if o.name.split('.')[0].endswith(k))]; only(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris * share / max(n, 1)); bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name
    bpy.ops.object.shade_smooth(); return o

if __name__ == '__main__':
    reset(); H = boot(); out = []
    for i in range(len(CAST)):
        rig, parts = person(H, i); h = max((parts[0][0].matrix_world @ v.co).z for v in parts[0][0].data.vertices[:13380])
        pose(rig, 'sit'); o = freeze(rig, parts, f'sit{i}', 5200); hip = (rig.matrix_world @ rig.pose.bones['pelvis'].head)
        for v in o.data.vertices: v.co = (v.co.x, -(v.co.y - hip.y) , v.co.z)   # faces +Y, that is -z in the app
        o.data.flip_normals(); o['hip'] = hip.z; out.append(o)
        f = o.copy(); f.data = o.data.copy(); f.name = f'sitfar{i}'; bpy.context.collection.objects.link(f); only(f); d = f.modifiers.new('d', 'DECIMATE'); d.ratio = .2; bpy.ops.object.modifier_apply(modifier='d'); out.append(f)
        for o_, dz in ((o, .52 - hip.z), (f, .52 - hip.z)):
            for v in o_.data.vertices: v.co.z += dz
        pose(rig, 'stand'); out.append(freeze(rig, parts, f'stand{i}', 4200))
        if i < 4:   # a walk is eight frames, played back in the app
            for k in range(8): pose(rig, 'walk', k / 8 * 2 * math.pi); out.append(freeze(rig, parts, f'walk{i}_{k}', 999999 if 0 else 2600))
        print(CAST[i][0], 'height', round(h, 2), 'hip', round(hip.z, 2), 'tris', len(o.data.polygons), flush=True)
        for q, *_ in parts: bpy.data.objects.remove(q)
        bpy.data.objects.remove(rig)
    export(out, 'people', colors=True); bpy.ops.wm.save_as_mainfile(filepath=TMP + '/people.blend')
