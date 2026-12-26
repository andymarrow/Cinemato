"""Looks at a picture: finds words on the whole poster, then reads small cut-outs several times, each prepared differently.
Pictures come from strangers: they are only ever opened as pixels, and nothing read from them is run or used as a file name."""
import io, os, subprocess, tempfile
import numpy as np
from PIL import Image, ImageFilter, ImageOps

Image.MAX_IMAGE_PIXELS = 12_000_000
LETTERS = {'row': '0123456789:APMCD ', 'way': '23D ', 'hall': 'C0123456789 ', 'head': '0123456789ACDEGILMNO ', 'date': '0123456789ABCDEFGJLMNOPRSTUVY- ', 'clock': '0123456789:', 'span': '0123456789- ', 'title': '', 'amh': None}

WAYS = 5
OLD = os.environ.get('OLD_TESSDATA', os.path.join(os.path.dirname(os.path.abspath(__file__)), '.old'))   # eng.traineddata of tesseract-ocr/tessdata 4.1.0


def tesseract(pictures, *args, lang='eng', old=False):
    """One run for many pictures; gives a list of [x, y, w, h, sureness, text] for each. `old`: the classic engine, which looks at the
    shape of each letter, where the new one is a neural net. Two readers that go wrong in different ways."""
    if not pictures: return []
    with tempfile.TemporaryDirectory() as d:
        names = []
        for i, p in enumerate(pictures):
            names.append(os.path.join(d, f'{i}.png')); p.save(names[-1], dpi=(300, 300))
        listing = os.path.join(d, 'all.txt'); open(listing, 'w').write('\n'.join(names) + '\n')
        r = subprocess.run(['tesseract', listing, 'stdout', *(['--tessdata-dir', OLD, '--oem', '0'] if old else []), '-l', lang, *args, '-c', 'tessedit_create_tsv=1'], capture_output=True, timeout=300, env={'PATH': '/usr/local/bin:/usr/bin:/bin', 'OMP_THREAD_LIMIT': '1'})
    if r.returncode:   # the classic engine trips over a rare picture and takes the others down with it
        if len(pictures) == 1: return [[]]
        h = len(pictures) // 2; return tesseract(pictures[:h], *args, lang=lang, old=old) + tesseract(pictures[h:], *args, lang=lang, old=old)
    out = [[] for _ in pictures]
    for line in r.stdout.decode('utf8', 'replace').splitlines():
        c = line.split('\t')
        if len(c) > 11 and c[0] == '5' and c[11].strip(): out[int(c[1]) - 1].append([int(c[6]), int(c[7]), int(c[8]), int(c[9]), float(c[10]), c[11].strip()])
    return out


def ready(data):
    im = Image.open(io.BytesIO(data))
    if im.format not in ('JPEG', 'PNG', 'WEBP'): raise ValueError('not a picture')
    im = im.convert('RGB')
    return im if im.height == 800 else im.resize((round(im.width * 800 / im.height), 800), Image.LANCZOS) if im.height > 800 or im.height < 500 else im


class Eye:
    """Everything the rules may ask of a picture. `Memory` answers the same questions from a saved list, for tests."""
    def __init__(self, data): self.im = ready(data); self.size = self.im.size; self.px = np.asarray(self.im).astype(np.float32); self.seen = {}

    def page(self):
        """Words found on the whole poster, twice: by lightness and by the brightest colour."""
        if 'page' not in self.seen:
            s = 4; both = []
            for g in (np.asarray(ImageOps.grayscale(self.im)), np.asarray(self.im).max(2)):
                big = ImageOps.invert(Image.fromarray(g).resize((self.im.width * s, self.im.height * s), Image.LANCZOS)).filter(ImageFilter.SHARPEN)
                both.append([[round(x / s), round(y / s), round(w / s), round(h / s), round(c), t] for x, y, w, h, c, t in tesseract([big], '--psm', '11')[0]])
            self.seen['page'] = both
        return self.seen['page']

    def ink(self, x0, y0, x1, y1):
        """How far each point is from the ground behind the words."""
        p = self.px[y0:y1, x0:x1]; return np.sqrt(((p - np.median(p.reshape(-1, 3), 0)) ** 2).sum(2))

    def fit(self, box, gap=1.0):
        k = f'fit{list(box)}{gap}'
        if k not in self.seen: self.seen[k] = self.close(box, gap)
        return self.seen[k]

    def close(self, box, gap):
        """Closes a rough box round the whole piece of text it touches: exact top and bottom, and left and right as far as the words go on."""
        W, H = self.im.size; x, y, w, h = box; cy = y + h // 2; r = max(9, min(16, h)) if h < 20 else h; x, w = max(0, x), min(W, x + w) - max(0, x); x0, x1 = max(0, x - 8 * r), min(W, x + w + 8 * r); y0, y1 = max(0, cy - r), min(H, cy + r)
        if w < 3 or x1 - x0 < 8 or y1 - y0 < 8: return None
        g = self.ink(x0, y0, x1, y1); on = g > max(48, np.percentile(g[:, max(0, x - x0):x + w - x0], 95) * .45); rows = on[:, max(0, x - x0):x + w - x0].sum(1) > 0
        c = cy - y0
        if not rows[max(0, c - 2):c + 3].any(): return None
        t = c
        while t > 0 and rows[t - 1:t + 1].any(): t -= 1
        b = c
        while b < len(rows) - 1 and rows[b:b + 2].any(): b += 1
        if b - t < 4 or b - t > max(24, 1.3 * r): return None
        solid = on.mean(0) > .92; cols = on[t:b + 1].any(0) & ~solid; far = max(3, round(gap * (b - t))); l = max(0, x + w // 2 - x0); m = l; empty = 0; i = l
        while i > 0 and empty <= far and not solid[i - 1]: i -= 1; empty = 0 if cols[i] else empty + 1; l = i if cols[i] else l
        i = m; empty = 0
        while i < len(cols) - 1 and empty <= far and not solid[i + 1]: i += 1; empty = 0 if cols[i] else empty + 1; m = i if cols[i] else m
        return [int(x0 + l), int(y0 + t), int(m - l + 1), int(b - t + 1)]

    def after(self, box):
        """The next piece of text to the right on the same line."""
        k = f'after{list(box)}'
        if k not in self.seen:
            x, y, w, h = box; W = self.im.size[0]; x0 = x + w + 2; g = self.ink(x0, y, min(W, x0 + 9 * h), y + h) if x0 + 6 < W else np.zeros((h, 1)); on = (g > max(48, np.percentile(g, 96) * .5)).any(0); at = np.flatnonzero(on[2:])
            self.seen[k] = self.fit([int(x0 + 2 + at[0]), y, max(4, h), h], .45) if len(at) else None
        return self.seen[k]

    def white(self):
        """What is written in white on a coloured poster: words by the Amharic reader, and the exact place of every piece of every line."""
        if 'white' not in self.seen:
            m = np.clip((self.px.min(2) - 110) / 110, 0, 1); big = Image.fromarray(255 - (m * 255).astype(np.uint8)).resize((self.im.width * 4, self.im.height * 4), Image.LANCZOS)
            self.seen['white'] = [[round(x / 4), round(y / 4), round(w / 4), round(h / 4), round(c), t] for x, y, w, h, c, t in tesseract([big], '--psm', '6', lang='amh')[0]]
        return self.seen['white']

    def bands(self, x0, x1, y0, y1):
        """Lines of white text between x0 and x1: each [top, height, pieces], a piece being [left, width, starts with the letter for 'at']."""
        k = f'bands{x0},{x1},{y0},{y1}'
        if k not in self.seen:
            on = np.clip((self.px[y0:y1, x0:x1].min(2) - 110) / 110, 0, 1) > .27; out = []; t = None
            for y, r in enumerate([*on.any(1), False]):
                if r and t is None: t = y
                if not r and t is not None:
                    if y - t >= 5: out.append([y0 + t, y - t, self.pieces(on[t:y], x0)])
                    t = None
            self.seen[k] = out
        return self.seen[k]

    @staticmethod
    def pieces(on, x0):
        H = on.shape[0]; at = np.flatnonzero(on.any(0)); out = []; runs = np.split(at, np.flatnonzero(np.diff(at) > max(3, .42 * min(H, 12))) + 1)
        for run in list(runs):
            if len(run) and 51 < run[-1] - run[0] + 1 < 66:   # no time is this wide: 'and' stands too close behind it
                i = np.flatnonzero(np.diff(run) > 2); i = i[(run[-1] - run[i] > 11) & (run[-1] - run[i] < 21)]
                if len(i): k = next(j for j, r in enumerate(runs) if r is run); j = i[np.argmax(np.diff(run)[i])] + 1; runs[k:k + 1] = [run[:j], run[j:]]
        for run in runs:
            if not len(run): continue
            a, b = int(run[0]), int(run[-1]) + 1; cut = 0
            for w in (7, 8, 9, 10):   # the letter for 'at' is an arch: two full legs with nothing between them at the foot
                g = on[:, a:a + w]
                if b - a < w + 12 or not g.any(): break
                y = np.flatnonzero(g.any(1)); g = g[y[0]:y[-1] + 1]; n = len(g)
                if n > 6 and g[:, :3].any(1).mean() > .75 and g[:, -3:].any(1).mean() > .75 and g[-max(2, n // 3):, 3:-3].sum() <= 1 and on[:, a + w].sum() <= 1: cut = x0 + a + w; break
            out.append([x0 + a, b - a, cut])
        return out

    def cut(self, box, way, left=3):
        """Ways 0 to 4 go by how far a point is from the ground, 5 to 9 by how close it is to the colour of the letters, which leaves stars and film strips behind them out."""
        x, y, w, h = box; W, H = self.im.size; e = 3; x0, y0, x1, y1 = max(0, x - left), max(0, y - e), min(W, x + w + e), min(H, y + h + e)
        p = self.px[y0:y1, x0:x1]; ground = np.median(p.reshape(-1, 3), 0); d = p - ground; far = np.sqrt((d ** 2).sum(2))
        if way > 4:
            t = d[far >= np.percentile(far, 92)].mean(0); a = d @ (t / max(np.linalg.norm(t), 1)); ink = np.median(p[a >= np.percentile(a, 90)], 0); g = 1 - np.sqrt(((p - ink) ** 2).sum(2)) / max(np.linalg.norm(ink - ground) * (.75, .9, .6, .75, 1)[way - 5], 1)
        elif way in (0, 3, 4): t = d[far >= np.percentile(far, 92)].mean(0); g = d @ (t / max(np.linalg.norm(t), 1))   # along the line from ground colour to letter colour
        elif way == 1: g = np.abs(d @ np.array([.299, .587, .114], np.float32))
        else: g = p.max(2) - ground.max()
        lo, hi = (0, .85) if way > 4 else (np.percentile(g, 45), np.percentile(g, 97)); g = np.clip((g - lo) / max(hi - lo, .01), 0, 1); tall = (40, 52, 34, 28, 34, 40, 52, 34, 28, 46)[way]; s = tall / max(h, 6)
        im = Image.fromarray(255 - (g * 255).astype(np.uint8)).resize((round((x1 - x0) * s), round((y1 - y0) * s)), Image.LANCZOS)
        if way == 1: im = im.filter(ImageFilter.GaussianBlur(1.5)).point(lambda v: 255 if v > 128 else 0)
        if way == 4: im = im.filter(ImageFilter.UnsharpMask(3, 150, 0))
        return ImageOps.expand(im, 20, 255)

    def lines(self, boxes, kind):
        """Each box read as one line by both readers, five ways each: [new engine's five, old engine's five]. A kind ending in '+' uses the other five ways."""
        want = [b for b in dict.fromkeys(tuple(b) for b in boxes) if f'{kind}{list(b)}' not in self.seen]
        more = kind[-1] == '+'; letters = LETTERS[kind.rstrip('+')]; cuts = [self.cut(b, way + WAYS * more, 0 if kind.startswith('clock') else 3) for b in want for way in range(WAYS)]
        for i, b in enumerate(want): self.seen[f'{kind}{list(b)}'] = []
        for second in (False, True):
            said = tesseract(cuts, '--psm', '7', *(['-c', 'tessedit_char_whitelist=' + letters] if letters else []), lang='eng' if letters is not None else 'Ethiopic' if second else 'amh', old=second and letters is not None)
            for i, b in enumerate(want): self.seen[f'{kind}{list(b)}'].append([' '.join(w[5] for w in sorted(said[i * WAYS + k])) for k in range(WAYS)])
        return [self.seen[f'{kind}{list(b)}'] for b in boxes]
