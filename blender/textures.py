"""Scanned surfaces (Poly Haven, CC0), evened out to middle grey so that the app can colour them. Run: python3 textures.py SRC"""
import sys, os, cv2, numpy as np
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'assets')
for name, src, keep, size in (('pavers', 'concrete_pavement_02', .6, 1024), ('asphalt', 'clean_asphalt', .15, 1024), ('tiles', 'marble_01', .35, 1024), ('plaster', 'grey_plaster', .1, 512), ('carpet', 'dirty_carpet', .1, 512), ('velvet', 'velour_velvet', .05, 512), ('wood', 'oak_veneer_01', .7, 1024), ('concrete', 'concrete_floor_02', .2, 512)):
    a = cv2.resize(cv2.imread(f'{SRC}/{src}/Diffuse.jpg'), (size, size), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; a = a ** 2.2; g = a.mean(2, keepdims=True); a = g + (a - g) * keep
    low = cv2.blur(cv2.copyMakeBorder(a, size//4, size//4, size//4, size//4, cv2.BORDER_WRAP), (size // 4, size // 4))[size//4:-size//4, size//4:-size//4]; a = a / (low * .7 + a.mean((0, 1)) * .3) * .4       # no dark patch that would give the repeat away
    if name in ('plaster', 'concrete', 'carpet'): a = .4 + (a - .4) * {'plaster': .16, 'concrete': .45, 'carpet': .6}[name]        # clean, looked-after building
    cv2.imwrite(f'{OUT}/t-{name}.webp', (np.clip(a, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    n = cv2.resize(cv2.imread(f'{SRC}/{src}/nor_gl.jpg'), (size, size), interpolation=cv2.INTER_AREA); cv2.imwrite(f'{OUT}/n-{name}.webp', n, [cv2.IMWRITE_WEBP_QUALITY, 80])
# ---- outside walls and ground: one sheet of shape (o-*n) and one of tone above roughness (o-*g) for each; the app stacks them (src/three/outdoors.ts)
B = cv2.BORDER_WRAP
for name, src, flat, con in (('plaster', 'painted_plaster_wall', .8, 1.3), ('render', 'grey_plaster', .75, 1.0), ('concrete', 'concrete_wall_008', .6, 1.25), ('asphalt', 'asphalt_02', .8, 1.0), ('slabs', 'concrete_pavement_02', .6, 1.0), ('blocks', 'concrete_pavers', .5, .9), ('stone', 'marble_01', .4, 1.0), ('soil', 'dirt_floor', .7, 1.2), ('iron', 'worn_corrugated_iron', .5, .9), ('wood', 'oak_veneer_01', .5, 1.)):
    rd = lambda k: cv2.resize(cv2.imread(f'{SRC}/{src}/{k}.jpg'), (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    g = (rd('Diffuse') ** 2.2).mean(2); low = cv2.GaussianBlur(np.tile(g, (2, 2)), (0, 0), 120)[512:1536, 512:1536]; low = np.roll(low, (512, 512), (0, 1)); g = g / (low * flat + g.mean() * (1 - flat)); g = g / g.mean(); g = np.clip(1 + (g - 1) * con, .05, 1.98) / 2
    r = rd('Rough').mean(2); r = np.clip(.5 + (r - r.mean()) * 1.6, 0, 1); cv2.imwrite(f'{OUT}/o-{name}g.webp', (np.vstack([np.sqrt(g), r]) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 58]); cv2.imwrite(f'{OUT}/o-{name}n.webp', (rd('nor_gl') * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 76]); print(name, round(float(g.std()), 3), os.path.getsize(f'{OUT}/o-{name}g.webp') // 1024, os.path.getsize(f'{OUT}/o-{name}n.webp') // 1024)
