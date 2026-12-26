"""Alem Cinema: orange posters in Amharic with white lines ('ቅዳሜ  በ8:00 ፤ በ10:10') and the same as plain text posts. Ethiopian days and clock."""
import re
from collections import Counter
from difflib import SequenceMatcher
from posters import Doubt, agree, mid, read_all

DAYS = [('ሰኞ',), ('ማክሰኞ',), ('ዕሮብ', 'ረቡዕ', 'እሮብ'), ('ሐሙስ',), ('አርብ', 'ዓርብ'), ('ቅዳሜ',), ('እሁድ', 'እሑድ')]   # Monday first
MONTHS = [('መስከረም',), ('ጥቅምት',), ('ኅዳር', 'ህዳር'), ('ታኅሣሥ', 'ታህሳስ'), ('ጥር',), ('የካቲት',), ('መጋቢት',), ('ሚያዝያ',), ('ግንቦት',), ('ሰኔ',), ('ሐምሌ',), ('ነሐሴ',), ('ጳጉሜን',)]
SAME = str.maketrans({b + i: a + i for a, b in ()}) if False else {ord(b) + i: ord(a) + i for a, b in (('ሀ', 'ሐ'), ('ሀ', 'ኀ'), ('ሰ', 'ሠ'), ('አ', 'ዐ'), ('ጸ', 'ፀ')) for i in range(7)}


def bare(s):
    """Letters only, with the ones that sound the same written the same way, and each vowel mark dropped: 'ቅዳሜ' and 'ቅደሜ' come out equal."""
    s = re.sub(r'[^\u1200-\u1357]', '', s.translate(SAME)); return ''.join(chr(ord(c) - (ord(c) - 0x1200) % 8) for c in s)


def closest(s, names, least=.6, lead=.15):
    """Which of the names a smudged word is, or None when two are nearly as close."""
    k = bare(s); full = re.sub(r'[^\u1200-\u1357]', '', s.translate(SAME)); score = []
    if not k: return None
    for i, all_ in enumerate(names): score.append((max(.5 * SequenceMatcher(None, k, bare(n), False).ratio() + .5 * SequenceMatcher(None, full, n.translate(SAME), False).ratio() for n in all_), i))
    score.sort(reverse=True); return score[0][1] if score[0][0] >= least and (len(score) < 2 or score[0][0] - score[1][0] >= lead) else None


def clock(h, m):
    """Ethiopian afternoon and evening hours: 7:00 is 13:00, 12:20 is 18:20, 2:30 is 20:30. A cinema's 4 to 6 would be morning hours."""
    if not 1 <= h <= 12 or m % 5 or m > 55: return None
    return f'{h + 18 if h <= 3 else 18 if h == 12 else h + 6:02d}:{m:02d}'


def a_time(s):
    m = re.fullmatch(r'\D{0,2}?(\d{1,2}) ?[:.]? ?(\d\d)[ :.]*', s.strip()); return clock(int(m[1]), int(m[2])) if m else None


def a_time_old(s):
    """The classic reader may take the two dots for a figure, or miss them: '1310' can be 1:10, '1110' can be 11:10 or 1:10. The first reader chooses, this one confirms."""
    d = re.sub(r'\D', '', s); cut = [(d[:-2], d[-2:])] + ([(d[:-3], d[-2:])] if len(d) > 3 else []); return {v for h, m in cut if h and len(h) < 3 and not h.startswith('0') for v in [clock(int(h), int(m))] if v}


def most(said, parse, least=5):
    """What both readers of Amharic see most often, five looks each: never two different answers."""
    a, b = (Counter(v for v in map(parse, x) if v is not None).most_common(2) for x in said); n = Counter(v for x in said for v in map(parse, x) if v is not None).most_common(2)
    return n[0][0] if n and n[0][1] >= least and (len(n) < 2 or n[1][1] * 3 <= n[0][1]) and (not a or a[0][0] == n[0][0]) and (not b or b[0][0] == n[0][0]) else None


def quoted(texts):
    """Names the cinema writes between quotation marks in its posts, and whether it calls them a play."""
    out = {}
    for t in texts:
        for m in re.finditer(r'[«"“”]\s*([\u1200-\u1357][\u1200-\u135a ]{1,30}?)\s*[»"“”]([^\n«"“]{0,24})', t): out[m[1]] = out.get(m[1], False) or bool(re.search('ያትር|ኣትር|አትር', m[2]))
    return out


def film_named(said, films, names):
    """A film of ours, or one the cinema has named in writing. Spelling read from a picture alone is never shown."""
    ours = [f for f in films if f.get('am')]; i = most(said, lambda s: closest(s, [(f['am'], *f.get('read', [])) for f in ours], .62, .12))
    if i is not None: return ours[i]['id'], None, ours[i].get('play', False)
    names = sorted(names.items()); i = most(said, lambda s: closest(s, [(n,) for n, _ in names], .62, .12)) if names else None
    if i is not None: return '~' + names[i][0].replace(' ', '-'), names[i][0], names[i][1]
    raise Doubt('a title is not clear')


def heading(eye):
    """((month, day), (month, day)) from 'ከታህሳስ 12 - ታህሳስ 15' in the top line; 'weekend' when it only says Saturday and Sunday. It must name Bole: there is another branch."""
    top = [w for w in eye.white() if w[1] < 28 and w[3] < 40]
    if not top: raise Doubt('no heading')
    x0 = min(w[0] for w in top); y0 = min(w[1] for w in top); box = [x0, y0, max(w[0] + w[2] for w in top) - x0, max(w[1] + w[3] for w in top) - y0]
    said = eye.lines([box], 'amh')[0]; bole = lambda s: 1 if any(closest(w, [('በቦሌ', 'ቦሌ')], .6) == 0 for w in s.split()) else None
    if most(said, bole) is None: raise Doubt('the heading does not say Bole')
    if most(said, lambda s: closest(s.split()[0], [('ቅዳሜ',)], .6) if s.split() else None, 4) == 0: return 'weekend'
    def span(s):
        m = [i for i in (closest(re.sub('^ከ', '', w), MONTHS, .62, .1) for w in re.findall(r'[\u1200-\u1357]+', s)) if i is not None]; return tuple(m[-2:]) if len(m) >= 2 else None
    months = most(said, span); bands = [b for b in eye.bands(max(0, x0 - 2), eye.size[0], 0, 32) if b[1] > 7]
    if not months or len(bands) != 1: raise Doubt('the dates are not clear')
    ps = [[p[0], bands[0][0], p[1], bands[0][1]] for p in bands[0][2]]; dash = [i for i, p in enumerate(ps) if i and 3 < p[2] < 12 and i < len(ps) - 2]
    out = []
    for i, b in ((0, next((ps[i - 1] for i in reversed(dash)), None)), (1, ps[-1])):
        n = b and agree(eye.lines([b], 'span')[0], lambda s: int(s) if re.fullmatch(r'[1-9]\d?', s.strip()) and int(s) <= 30 else None, 'a date')
        if not n: raise Doubt('the dates are not clear')
        out.append((months[i] + 1, n))
    return tuple(out)


def poster(eye, films, names):
    """{weekday: [(film, title, play, time)]} and the heading."""
    W, H = eye.size; head = heading(eye); words = [w for w in eye.white() if w[1] > 30]
    labels = [w for w in words if closest(w[5], DAYS) is not None and 14 < w[2] < 48 and w[0] > .3 * W]
    figures = [w for w in words if re.search(r'\d\D{0,2}\d\d', w[5].replace('ዐ', '0'))]
    if len(labels) < 1 or not figures: raise Doubt('no days')
    L = sorted(w[0] for w in labels)[len(labels) // 2]; right = [w[0] for w in figures if w[0] > L + 25]
    if not right: raise Doubt('no times')
    T = min(right) - 4; low = max(w[1] + w[3] for w in figures) + 24; days = {}; now = None; want = []; block = None; last = None
    marks = [b for b in eye.bands(L - 3, T, 30, low) if b[1] < 17 and b[2][0][0] < L + 6]; boxes = [[b[2][0][0], b[0], b[2][-1][0] + b[2][-1][1] - b[2][0][0], b[1]] for b in marks]
    marks = [(b[1] + b[3] / 2, most(said, lambda s: closest(s, DAYS))) for b, said in zip(boxes, eye.lines(boxes, 'amh'))]
    if any(d is None for _, d in marks): raise Doubt('a day is not clear')
    titles, used = [], set()
    for y, h, ps in eye.bands(T, W, 30, low):
        c = y + h / 2
        if h >= 16:
            line = [b for b in eye.bands(L - 3, W, 30, low) if abs(b[0] + b[1] / 2 - c) < 4]
            if not line: raise Doubt('a title is not clear')
            p = line[0][2]; block = [p[0][0], line[0][0], p[-1][0] + p[-1][1] - p[0][0], line[0][1]]; titles.append(block); now = None; last = None; continue
        times = [p for p in ps if p[1] > 18]
        if not times: 
            if any(p[1] > 5 for p in ps) and block: raise Doubt(f'something at line {round(c)} is not clear')
            continue
        if not block: raise Doubt('times stand above the first title')
        for i, p in enumerate(ps):   # beside times there may be only a dividing mark, or 'and' with a time after it; anything else is a time in pieces
            if p[0] > T + 8 and 3 < p[1] <= 18 and not (p[1] > 11 and i + 1 < len(ps) and ps[i + 1][1] > 18 and ps[i + 1][0] - p[0] - p[1] < 16): raise Doubt(f'something at line {round(c)} is not clear')
        if any(p[1] > 51 or (p[1] > 32 and not p[2]) for p in times): 
            times = [p for p in times if p[0] > T + 8]   # the tail of a long day name
            if not times or any(p[1] > 51 or (p[1] > 32 and not p[2]) for p in times): raise Doubt(f'a time at line {round(c)} is not clear')
        day = [(abs(m - c), i) for i, (m, _) in enumerate(marks) if abs(m - c) < 9]
        if day: now = min(day)[1]; used.add(now)
        elif now is None or c - last > 26: raise Doubt(f'no day for the times at line {round(c)}')
        last = c; want += [(tuple(block), marks[now][1], [p[2] + 1 if p[2] else p[0] - 2, y, p[0] + p[1] - (p[2] + 1 if p[2] else p[0] - 2), h]) for p in times]
    if len(used) < len(marks): raise Doubt('a day has no times')
    named = {}
    for t, said in zip(titles, eye.lines(titles, 'amh')): named[tuple(t)] = film_named(said, films, names)
    if len({n[0] for n in named.values()}) < len(titles) or {t for t, _, _ in want} != set(named): raise Doubt('a title has no times, or stands twice')
    for (t, d, _), v in zip(want, read_all(eye, [b for _, _, b in want], 'clock', a_time, lambda b: f'a time at {b[0]},{b[1]}', a_time_old, 4)):
        if not isinstance(v, str): raise v or Doubt('a time is not clear')
        days.setdefault(d, []).append((*named[t], v))
    return head, days
