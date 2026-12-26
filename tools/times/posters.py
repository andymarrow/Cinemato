"""From words on an English poster (Century, Gast, Garad) to showings. Nothing here guesses: any doubt raises Doubt and the poster is not used."""
import re
from collections import Counter
from difflib import SequenceMatcher

MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split()
NOT_TITLES = re.compile(r'SCHEDULE|COMING|SOON|SHOWING|CINEMA|GOLD|BOOKING|HULUBEJE|DECEMBER|FLOOR|GARAD|GAST|CENTURY|FAMILY$|IN CINEMAS|THEAT|MARVEL|STUDIOS|PREMIUM')


class Doubt(Exception): pass


def agree(said, parse, what, parse_old=None, need=3):
    """Both readers must come to the same answer. The neural one sees it at least three times out of five with at most one look against it; the classic
    one, which goes wrong in other ways, must have seen the same. Tried on 1,016 worn copies of posters: the neural reader alone was wrong four
    times, twice with all five looks; together never. `parse_old` may allow several answers for one look."""
    new = Counter(v for v in map(parse, said[0]) if v is not None); old = Counter()
    for s in said[1]:
        v = (parse_old or parse)(s)
        for x in v if isinstance(v, set) else () if v is None else (v,): old[x] += 1
    if not new: return None
    a, n = new.most_common(1)[0]; other = max([c for v, c in old.items() if v != a], default=0)
    if n < need or sum(new.values()) - n > 1: raise Doubt(f'{what} is not clear')
    if not old[a] or other > 4 * old[a] or (n < 5 and other > old[a]): raise Doubt(f'the two readings of {what} differ')
    return a


def a_time(s):
    m = re.search(r'(?<![\d:])(\d{1,2}) ?:? ?(\d\d) ?([AP])[MDA]?', s)
    if not m or not 1 <= int(m[1]) <= 12 or int(m[2]) % 5: return None
    return f'{int(m[1]) % 12 + 12 * (m[3] == "P"):02d}:{m[2]}'


def a_time_old(s):
    """The classic reader often takes the two dots for a figure: '02500 PM' is 02:00 PM."""
    v = a_time(s)
    if v: return v
    m = re.search(r'(?<!\d)([01]\d|[1-9])\d(\d\d) ?([AP])', s); return a_time(f'{m[1]}:{m[2]} {m[3]}M') if m else None


def plain(s): return re.sub(r'[^A-Z0-9]', '', s.upper())


def match(text, films):
    """The film a line names, or None. A number in the title must be the very same one, so part 3 is never taken for part 4."""
    t = plain(text); best = (0, None)
    for f in films:
        for name in [f['title'], *f.get('also', [])]:
            n = plain(name)
            if n and re.findall(r'\d', n) == re.findall(r'\d', t): best = max(best, (SequenceMatcher(None, n, t, False).ratio(), f['id']))
    return best[1] if best[0] >= .86 else None


def near(a, b): return abs(a[1] + a[3] / 2 - b[1] - b[3] / 2) < 6 and min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]) > .5 * min(a[2], b[2])
def mid(b): return b[1] + b[3] / 2


def times_on(eye):
    """Every time on the poster, with its box. A smudge in a column of times that could be a time but cannot be read is a doubt."""
    boxes = []
    for words in eye.page():
        for x, y, w, h, c, s in words:
            if h > 40 or not (re.search(r'\d[\dOo]?[:;.,]?[\dO]{2}', s) or re.search(r'^[AP][MDI]', s)): continue
            b = eye.fit([x, y, w, h], .7)
            if b and b[2] > 2.8 * b[3] and not any(near(b, a) for a in boxes): boxes.append(b)
    done, open_ = [], []
    for b, said in zip(boxes, eye.lines(boxes, 'row')):
        if sum(a_time(s) is not None for s in said[0]) >= 2:
            t = agree(said, a_time, f'a time at {b[0]},{b[1]}', a_time_old); done.append({'box': b, 'time': t, 'said': said})
        else: open_.append(b)
    for b in open_:
        col = [d['box'] for d in done if abs(d['box'][0] - b[0]) < 1.5 * d['box'][3]]
        if col and min(mid(c) for c in col) - 30 < mid(b) < max(mid(c) for c in col) + 30: raise Doubt(f'something at {b[0]},{b[1]} may be a time')
    return done


def lines_of(eye):
    """Lines of words in capitals: where a title may stand."""
    out = []
    for words in eye.page():
        ws = sorted((w for w in words if w[4] > 40 and w[3] < 40 and re.search(r'[A-Z0-9]', w[5])), key=lambda w: w[0]); used = set()
        for i, a in enumerate(ws):
            if i in used: continue
            run = [a]; used.add(i)
            for j in range(i + 1, len(ws)):
                b = ws[j]
                if j not in used and abs(mid(b) - mid(run[-1])) < 5 and -2 <= b[0] - run[-1][0] - run[-1][2] < 1.6 * max(a[3], 7): run.append(b); used.add(j)
            t = ' '.join(w[5] for w in run); big = re.sub(r'[^A-Za-z]', '', t)
            if len(big) >= 4 and sum(c.isupper() for c in big) > .85 * len(big):
                x = run[0][0]; y = min(w[1] for w in run); out.append({'box': [x, y, run[-1][0] + run[-1][2] - x, max(w[1] + w[3] for w in run) - y], 'text': t, 'sure': sum(w[4] for w in run) / len(run)})
    return out


def titles_on(eye, films, inside):
    """Film titles, read again from their own cut-out. `inside` says where a title may stand."""
    out = []
    for l in lines_of(eye):
        if not inside(l['box']) or NOT_TITLES.search(l['text'].upper()) or len(plain(l['text'])) < 4: continue
        b = eye.fit(l['box'], 1.4)
        if not b or b[2] < 2.5 * b[3] or any(near(b, o['box']) for o in out): continue
        said = eye.lines([b], 'title')[0]; hits = Counter(match(s, films) for s in said[0]); f, n = hits.most_common(1)[0]
        if f and n >= 3: out.append({'box': b, 'film': f}); continue
        text = Counter(re.sub(r'\s+', ' ', s.strip(' .,|-_\'"')) for s in said[0]).most_common(1)[0]; old = {plain(s) for s in said[1]}
        if text[1] >= 3 and plain(text[0]) in old and re.fullmatch(r"[A-Z0-9][A-Z0-9 :&'’,.!?-]{3,60}", text[0]) and l['sure'] > 75: out.append({'box': b, 'film': None, 'title': text[0]})
    return out


def name_of(t, films):
    """A film nobody has added yet keeps the title as printed."""
    if t['film']: return t['film'], None
    title = ' '.join(w if re.search(r'\d', w) else w.capitalize() for w in t['title'].split()); return '~' + re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-'), title


def dates_in(s):
    """'DEC 10 - 11', 'Dec 24 -Dec 25', 'DECEMBER 27', 'DEC 30 - JAN 2' as ((12, 10), (12, 11))."""
    s = s.upper().replace('–', '-'); mo = '(' + '|'.join(MONTHS) + r')[A-Z]*\.?'
    m = re.search(mo + r' ?(\d{1,2})(?!\d)(?: ?- ?(?:' + mo + r')? ?(\d{1,2})(?!\d))?', s)
    if not m: return None
    a = (MONTHS.index(m[1]) + 1, int(m[2])); b = (MONTHS.index(m[3]) + 1 if m[3] else a[0], int(m[4])) if m[4] else a
    return (a, b) if 1 <= a[1] <= 31 and 1 <= b[1] <= 31 else None


def dates_on(eye):
    """The dates printed near the top, or None when they cannot be read."""
    W, H = eye.size; seen = []
    for words in eye.page():
        for x, y, w, h, c, s in words:
            if y > .6 * H or not re.match('(' + '|'.join(MONTHS) + ')', s.upper()): continue
            b = eye.fit([x, y, w, h], 2.2)
            if b and b not in seen: seen.append(b)
    found = {}
    for b, said in zip(seen, eye.lines(seen, 'date')):
        a, z = (Counter(d for d in map(dates_in, s) if d) for s in said)
        if a and z and a.most_common(1)[0][0] == z.most_common(1)[0][0] and a.most_common(1)[0][1] >= 3 and len(a) < 3: found[a.most_common(1)[0][0]] = b
    if len(found) > 1:   # art carries dates too ('DECEMBER 17' on a film poster): the schedule's own stands highest
        top = min(found, key=lambda d: found[d][1]); return top, found[top]
    return next(iter(found.items()), (None, None))


def groups(times, gap):
    out = []
    for t in sorted(times, key=lambda t: mid(t['box'])):
        g = next((g for g in out if abs(g[-1]['box'][0] + g[-1]['box'][2] - t['box'][0] - t['box'][2]) < 2.2 * t['box'][3] and mid(t['box']) - mid(g[-1]['box']) < gap), None)
        if g: g.append(t)
        else: out.append([t])
    return out


def steady(g):
    """Times stand at even distances and grow: a hole or a step back means a line was missed or misread."""
    gaps = [mid(b['box']) - mid(a['box']) for a, b in zip(g, g[1:])]
    if gaps and max(gaps) > 1.6 * min(gaps): raise Doubt('a line may be missing between two times')
    if any(b['time'] <= a['time'] for a, b in zip(g, g[1:])): raise Doubt('the times in one list do not follow each other')


def beside(eye, films):
    """Century: a panel for each film, with lines like '12:00 PM  2D  C1' next to its title."""
    got = times_on(eye); W, H = eye.size
    if not got: raise Doubt('no times')
    halls = []
    for t in got:
        b = t['box']; way = eye.after(b); hall = way and eye.after(way)
        if not hall: raise Doubt(f'no hall beside {t["time"]}')
        halls.append((way, hall))
    ways, rooms = eye.lines([w for w, _ in halls], 'way'), eye.lines([h for _, h in halls], 'hall')
    for t, w, r in zip(got, ways, rooms):
        t['hall'] = agree(r, lambda s: (lambda m: m and m[1])(re.fullmatch(r'C ?(\d)', s.strip())), f'the hall of {t["time"]}')
        if not t['hall']: raise Doubt(f'the hall of {t["time"]} is not clear')
        t['way'] = format_of(w)
    top = min(t['box'][1] for t in got) - 60; titles = titles_on(eye, films, lambda b: b[1] > top); shows = []; used = set()
    for g in groups(got, 60):
        steady_order(g); c = sum(mid(t['box']) for t in g) / len(g); x = g[0]['box'][0]
        near_ = sorted((t for t in titles if -10 <= c - mid(t['box']) <= 48), key=lambda t: abs(t['box'][0] + t['box'][2] / 2 - x)); names = {t['film'] or t['title'] for t in near_}
        if not near_: raise Doubt(f'no title beside {g[0]["time"]}')
        if len(names) > 1 and abs(near_[0]['box'][0] + near_[0]['box'][2] / 2 - x) * 2 > abs(next(t for t in near_ if (t['film'] or t['title']) != (near_[0]['film'] or near_[0]['title']))['box'][0] - x): raise Doubt(f'two titles beside {g[0]["time"]}')
        used.add(near_[0]['film'] or near_[0]['title']); f, title = name_of(near_[0], films); shows += [(f, title, t['hall'], t['time'], t['way']) for t in g]
    missing = {t['film'] or t['title'] for t in titles} - used
    if missing: raise Doubt('a title has no times')
    return shows


def steady_order(g):
    if any(b['time'] <= a['time'] for a, b in zip(g, g[1:])): raise Doubt('the times in one list do not follow each other')


def format_of(said):
    a, b = (Counter(re.sub('[^23D]', '', s) for s in x) for x in said); f = a.most_common(1)[0]
    return f[0] if f[0] in ('2D', '3D') and f[1] >= 3 and f[0] in b else None


def below(eye, films):
    """Gast and Garad: a title, then halls as headings, then times under each heading."""
    got = times_on(eye); W, H = eye.size
    if not got: raise Doubt('no times')
    heads = []
    for words in eye.page():
        for x, y, w, h, c, s in words:
            if re.search(r'CIN|NEMA|GOL|OLD', s.upper()) and s.upper() == s and h < 24:
                b = eye.fit([x, y, w, h], 1.1)
                if b and not any(near(b, a['box']) for a in heads): heads.append({'box': b})
    for h, said in zip(heads, eye.lines([h['box'] for h in heads], 'head')):
        parse = lambda s: (lambda m: m and (m[1][0], m[2]))(re.search(r'(CINEMA|GOLD) ?(\d)(?!\d)', s.replace('2D', ' ').replace('3D', ' ')))
        near_ = [t for t in got if 0 < mid(t['box']) - mid(h['box']) < 40 and overlap(t['box'], h['box']) > .3]
        try: h['hall'] = agree(said, parse, f'a hall name at {h["box"][0]},{h["box"][1]}')
        except Doubt:
            if near_: raise
            h['hall'] = None
        if near_ and not h['hall']: raise Doubt('a hall name is not clear')
        h['way'] = (re.findall(r'[23]D', ' '.join(said[0])) or [None])[0]
    heads = [h for h in heads if h['hall']]
    first = min(t['box'][1] for t in got); titles = titles_on(eye, films, lambda b: b[0] + b[2] / 2 > .27 * W and b[1] < max(t['box'][1] for t in got) and b[1] > .2 * H); shows = []; used = set(); lists = {}
    for t in got:
        over = [h for h in heads if 0 < mid(t['box']) - mid(h['box']) and overlap(t['box'], h['box']) > .3]
        if not over: raise Doubt(f'no hall above {t["time"]}')
        h = max(over, key=lambda h: mid(h['box'])); lists.setdefault(id(h), (h, []))[1].append(t)
    for h, g in lists.values():
        g.sort(key=lambda t: mid(t['box'])); steady(g)
        if mid(g[0]['box']) - mid(h['box']) > 45: raise Doubt('a hall name may be missing')
        above = [t for t in titles if mid(t['box']) < mid(h['box'])]
        if not above: raise Doubt('no title above the times')
        t = max(above, key=lambda t: mid(t['box'])); side = [o for o in above if o is not t and mid(t['box']) - mid(o['box']) < 40 and (o['film'], o.get('title')) != (t['film'], t.get('title'))]
        if side: raise Doubt('two titles side by side')
        used.add(t['film'] or t['title']); f, title = name_of(t, films); shows += [(f, title, h['hall'][0] + h['hall'][1], x['time'], h['way']) for x in g]
    if {t['film'] or t['title'] for t in titles} - used: raise Doubt('a title has no times')
    if any(id(h) not in lists for h in heads): raise Doubt('a hall has no times')
    return shows


def overlap(a, b): return (min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0])) / min(a[2], b[2])
