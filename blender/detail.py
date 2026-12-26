"""Relief of everything inside, as small grey height sheets that tile: python3 blender/detail.py SRC. The app turns them into bumps when it loads.
Scans are Poly Haven (CC0): rough_linen, hessian_380, poly_wool_herringbone, polar_fleece, leather_white, velour_velvet. The rest is drawn here, and so is
signs.webp: letters for rows and seats, and the way out."""
import sys, os, cv2, numpy as np
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'assets'); R = np.random.default_rng(3)
wrap = lambda a, s: cv2.GaussianBlur(np.tile(a, (3, 3)), (0, 0), s)[a.shape[0]:2*a.shape[0], a.shape[1]:2*a.shape[1]]
def height(n):
    """Heights from a scanned normal map, added up in frequency space so that the edges still meet."""
    n = n[:, :, ::-1].astype(np.float32) / 127.5 - 1; gx, gy = -n[..., 0], n[..., 1]; h, w = gx.shape; u, v = np.fft.fftfreq(w)[None] * 6.2832, np.fft.fftfreq(h)[:, None] * 6.2832
    d = u * u + v * v; d[0, 0] = 1; return np.real(np.fft.ifft2((-1j * u * np.fft.fft2(gx) - 1j * v * np.fft.fft2(gy)) / d)).astype(np.float32)
def put(name, h, flat, q=80, k=.17):
    h = h - wrap(h, flat); h = np.clip(.5 + h / (h.std() + 1e-9) * k, 0, 1); cv2.imwrite(f'{OUT}/d-{name}.webp', (h * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); print(name, h.shape[0], os.path.getsize(f'{OUT}/d-{name}.webp') // 1024, 'KB')
def scan(name, src, size, flat, tone=.35, q=80):
    a, b = cv2.imread(f'{SRC}/{src}/Diffuse.jpg'), cv2.imread(f'{SRC}/{src}/nor_gl.jpg'); b = cv2.resize(b, a.shape[1::-1]); h = height(b); h = cv2.resize(h, (size, size), interpolation=cv2.INTER_AREA); g = cv2.resize(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY).astype(np.float32), (size, size), interpolation=cv2.INTER_AREA)
    f = lambda x: (x - wrap(x, flat)) / (x - wrap(x, flat)).std(); put(name, f(h) * (1 - tone) + f(g) * tone, flat, q)
scan('cloth', 'hessian_380', 512, 14, .3); scan('linen', 'rough_linen', 512, 14); scan('wool', 'poly_wool_herringbone', 512, 12, .2); scan('pile', 'polar_fleece', 512, 24, .15); scan('leather', 'leather_white', 512, 10, .1); scan('velvet', 'velour_velvet', 512, 40, .3)
# mineral fibre ceiling: one 600 mm tile with its metal grid, pin holes and worm marks
s = 512; h = np.zeros((s, s), np.float32); n = wrap(R.normal(size=(s, s)).astype(np.float32), 2.2); h += n / n.std() * .10; w = wrap(R.normal(size=(s, s)).astype(np.float32), 5); h -= (np.abs(w / w.std()) < .05) * .5
for x, y, r in zip(R.integers(8, s - 8, 900), R.integers(8, s - 8, 900), R.integers(1, 4, 900)): cv2.circle(h, (int(x), int(y)), int(r), -1.1, -1)
h = cv2.GaussianBlur(h, (0, 0), .8); e = np.minimum(np.minimum(*np.mgrid[0:s, 0:s]), s - 1 - np.maximum(*np.mgrid[0:s, 0:s])); h = np.where(e < 9, 1.2, np.where(e < 15, -1.3, h)); cv2.imwrite(f'{OUT}/d-tile.webp', (np.clip(.5 + h * .32, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
# brushed metal, and the round holes of a speaker grille (8 mm apart)
b = cv2.blur(np.tile(R.normal(size=(256, 256)).astype(np.float32), (1, 3)), (181, 1))[:, 256:512]; put('brush', b, 30, 70)
y, x = np.mgrid[0:256, 0:256] / 256 * 8; g = np.minimum(np.hypot(x % 1 - .5, y % 1 - .5), 9); g = np.minimum(g, np.hypot((x + .5) % 1 - .5, (y + .5) % 1 - .5)); cv2.imwrite(f'{OUT}/d-grille.webp', (np.clip((g - .22) * 7, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 85])
from PIL import Image, ImageDraw, ImageFont
F = next(p for p in ('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.exists(p)); k = 4; im = Image.new('RGB', (1024 * k, 512 * k)); d = ImageDraw.Draw(im); f = ImageFont.truetype(F, 50 * k)
for i, c in enumerate('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'): d.text(((i % 16) * 64 * k + 32 * k, (i // 16) * 64 * k + 33 * k), c, font=f, fill='white', anchor='mm')
X, Y = 0, 192 * k; d.rectangle((X, Y, X + 384 * k, Y + 192 * k), fill=(8, 120, 62)); P = lambda *q: [(X + a * k, Y + b * k) for a, b in q]; W = (236, 255, 242)      # someone on their way through a door
d.rectangle(P((248, 24), (356, 168)), fill=W); d.rectangle(P((264, 38), (340, 168)), fill=(8, 120, 62)); d.polygon(P((128, 96), (78, 52), (78, 78), (24, 78), (24, 114), (78, 114), (78, 140)), fill=W)
d.ellipse(P((206, 28), (232, 54)), fill=W)
for a, b, w in (((206, 62), (192, 104), 24), ((204, 64), (170, 76), 11), ((170, 76), (158, 98), 10), ((208, 66), (232, 88), 11), ((232, 88), (252, 82), 10), ((196, 104), (222, 126), 14), ((222, 126), (216, 160), 12), ((190, 104), (172, 132), 14), ((172, 132), (142, 138), 12)): d.line(P(a, b), fill=W, width=w * k); [d.ellipse((X + (p[0] - w / 2) * k, Y + (p[1] - w / 2) * k, X + (p[0] + w / 2) * k, Y + (p[1] + w / 2) * k), fill=W) for p in (a, b)]
im.resize((1024, 512), Image.LANCZOS).save(f'{OUT}/signs.webp', quality=88, method=6)
