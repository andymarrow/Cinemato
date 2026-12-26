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


def read_all(eye, boxes, kind, parse, what, parse_old=None, need=3):
    """What stands in each box, or the Doubt about it. What is not clear is looked at again another way, and may then not turn out to be something else."""
    first = eye.lines(boxes, kind); out = []
    for b, said in zip(boxes, first):
        try: v = agree(said, parse, what(b), parse_old, need)
        except Doubt as d: v = d
        out.append(v)
    again = [i for i, v in enumerate(out) if v is None or isinstance(v, Doubt)]
    for i, said in zip(again, eye.lines([boxes[i] for i in again], kind + '+')):
        n = Counter(v for v in map(parse, first[i][0]) if v is not None).most_common(1)
        try: v = agree(said, parse, what(boxes[i]), parse_old, need)
        except Doubt as d: v = d
        if not isinstance(v, Doubt) and v is not None: out[i] = Doubt(f'{what(boxes[i])} looks different the second time') if n and n[0][1] > 1 and n[0][0] != v else v
        elif isinstance(v, Doubt): out[i] = v
    return out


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
    t = plain(re.sub(r'\(.*?\)', '', text)); best = (0, '')
    for f in films:
        for name in [f['title'], *f.get('also', [])]:
            n = plain(name)
            if n and re.findall(r'\d', n) == re.findall(r'\d', t): best = max(best, (SequenceMatcher(None, n, t, False).ratio(), f['id']))
    return best[1] if best[0] >= .86 else None


def near(a, b): return abs(a[1] + a[3] / 2 - b[1] - b[3] / 2) < 6 and min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]) > .5 * min(a[2], b[2])
def mid(b): return b[1] + b[3] / 2


def times_on(eye):
    """Every time on the poster, with its box. Times stand in columns and rows, so the places where another could stand are looked at too: a line that
    is there and cannot be read is a doubt, never a line left out without a word."""
    boxes = []
    for words in eye.page():
        for x, y, w, h, c, s in words:
            if h > 40 or re.search('GOL|OLD', s.upper()) or not (re.search(r'\d[\dOo]?[:;.,]?[\dO]{2}', s) or re.search(r'^[AP][MDI]', s)): continue
            b = eye.fit([x, y, w, h], .7)
            if b and b[2] > 2.8 * b[3] and not any(near(b, a) for a in boxes): boxes.append(b)
    done, open_ = [], []
    def read(bs): return [{'box': b, 'time': t} if isinstance(t, str) else t for b, t in zip(bs, read_all(eye, bs, 'row', a_time, lambda b: f'a time at {b[0]},{b[1]}', a_time_old))]
    def seems(b): return sum(a_time(s) is not None for k in ('row', 'row+') for s in eye.lines([b], k)[0][0]) >= 2
    for b, t in zip(boxes, read(boxes)):
        if isinstance(t, dict): done.append(t)
        elif t or max(map(len, eye.lines([b], 'row')[0][0])) < 12 and sum(bool(re.search(r'D \d 2\D?\d?$', s)) for s in eye.lines([b], 'row')[0][0]) < 3: open_.append((b, t))   # neither a telephone number nor 'GOLD 1 2D' is a time
    if len(done) < 2: raise Doubt('no times' if not open_ else 'the times are not clear')
    cols = []
    for d in sorted(done, key=lambda d: d['box'][0]):
        c = next((c for c in cols if overlap(c[0]['box'], d['box']) > .6), None)
        if c: c.append(d)
        else: cols.append([d])
    def slot(b):
        """Where the time in this box should stand, going by its neighbours above, below and beside."""
        c = max(cols, key=lambda c: overlap(c[0]['box'], b)); row = [d['box'] for d in done if abs(mid(d['box']) - mid(b)) < 8]
        if overlap(c[0]['box'], b) < .4: return None
        x = min(d['box'][0] for d in c); h = sorted(d['box'][3] for d in c)[len(c) // 2]; y = min(row, key=lambda r: abs(mid(r) - mid(b)))[1] if row else round(mid(b) - h / 2)
        return [x, y, max(d['box'][0] + min(d['box'][2], 7 * d['box'][3]) for d in c) - x, h]
    for b, d in open_:
        for again in (eye.fit(b, .3), slot(b)):
            t = again and again[2] > 2.8 * again[3] and read([again])[0]
            if isinstance(t, dict): break
        if isinstance(t, dict):
            if not any(near(t['box'], x['box']) for x in done): done.append(t)
        elif slot(b) and (d or any(abs(mid(x['box']) - mid(b)) < 1.7 * max(b[3], 9) and abs(x['box'][0] - b[0]) < 6 * x['box'][2] for x in done)): raise d or Doubt(f'something at {b[0]},{b[1]} may be a time')
    probes = []
    for c in cols:
        ys = sorted(mid(d['box']) for d in done if overlap(c[0]['box'], d['box']) > .4); steps = [q - p for p, q in zip(ys, ys[1:]) if q - p > 10]; step = min(steps, default=0)
        places = [mid(d['box']) for d in done] + ([y + step * k for y in ys for k in (-1, 1)] if step and step < 60 else []); b = slot(c[0]['box'])
        for y in places:
            p = [b[0], round(y - b[3] / 2), b[2], b[3]]
            if p[1] > 0 and p[1] + p[3] < eye.size[1] and not any(abs(mid(p) - mid(d['box'])) < 10 and overlap(p, d['box']) > .3 for d in [*done, *({'box': q} for q in probes)]): probes.append(p)
    for p, t in zip(probes, read(probes)):
        if not isinstance(t, dict):
            if not seems(p): continue
            q = eye.fit(p, .5); t = q and q[2] > 2.8 * q[3] and read([q])[0]
        if not isinstance(t, dict): raise Doubt(f'something at {p[0]},{p[1]} may be a time')
        done.append(t)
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
    out = []; found = [l for l in lines_of(eye) if inside(l['box'])]
    for a in found:   # a title over two lines
        for b in found:
            x, y = a['box'], b['box']
            if 0 < y[1] - x[1] - x[3] < 1.6 * x[3] and overlap(x, y) > .8 and abs(x[3] - y[3]) < .35 * x[3] and not any(near(x, o['box']) for o in out):
                p, q = (Counter(re.sub(r'\(.*?\)', '', s) for s in eye.lines([z], 'title')[0][0]).most_common(1)[0] for z in (x, y)); f = p[1] >= 3 and q[1] >= 3 and not match(p[0], films) and not match(q[0], films) and match(p[0] + ' ' + q[0], films)
                if f: out += [{'box': x, 'film': f}, {'box': y, 'film': f}]
    for l in found:
        if not inside(l['box']) or NOT_TITLES.search(l['text'].upper()) or len(plain(l['text'])) < 4 or re.search(r'\d ?[AP]M\b|\b[23]D\b', l['text']) or SequenceMatcher(None, plain(l['text']), 'DECEMBER').ratio() > .7: continue
        own = l['box']; b = eye.fit(own, 1.4)
        for b in ([b] if b and b[2] >= 2.5 * b[3] else []) + [own]:   # the frame or picture beside a title may have been taken for letters: then only the words themselves
            if any(near(b, o['box']) for o in out): break
            said = eye.lines([b], 'title')[0]; f, n = Counter(match(s, films) for s in said[0]).most_common(1)[0]
            if f and n >= 3 and any(match(s, films) == f for s in said[1]): out.append({'box': b, 'film': f}); break
            text = Counter(re.sub(r'\s+', ' ', s.strip(' .,|-_\'"')) for s in said[0]).most_common(1)[0]; old = {plain(s) for s in said[1]}
            if text[1] >= 3 and plain(text[0]) in old and re.fullmatch(r"[A-Z0-9][A-Z0-9 :&'’,.!?-]{3,60}", text[0]) and l['sure'] > 75:
                out.append({'box': b, 'film': None, 'title': text[0]}); break
    return out


def part_of(t, films, by):
    """Words on a picture that only repeat a title already found: 'AVENGERS' above 'AVENGERS: DOOMSDAY'."""
    a = plain(t.get('title') or ''); whole = plain(by.get('title') or next((f['title'] for f in films if f['id'] == by['film']), ''))
    return t['film'] == by['film'] if t['film'] else bool(a) and any(SequenceMatcher(None, a, whole[i:i + len(a)], False).ratio() > .8 for i in range(max(1, len(whole) - len(a) + 1)))


def name_of(t, films):
    """A film nobody has added yet keeps the title as printed. Half of a title we know is a line that was lost."""
    if t['film']: return t['film'], None
    if any(part_of(t, films, {'film': f['id']}) for f in films): raise Doubt('only part of a title')
    title = ' '.join(w if re.search(r'\d', w) else w.capitalize() for w in t['title'].split()); return '~' + re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-'), title


def dates_in(s):
    """'DEC 10 - 11', 'Dec 24 -Dec 25', 'DECEMBER 27', 'DEC 30 - JAN 2' as ((12, 10), (12, 11))."""
    s = s.upper().replace('–', '-'); mo = '(' + '|'.join(MONTHS) + r')[A-Z]*\.?'
    m = re.search(mo + r' ?(\d{1,2})(?!\d)(?: ?- ?(?:' + mo + r')? ?(\d{1,2})(?!\d))?', s)
    if not m: return None
    a = (MONTHS.index(m[1]) + 1, int(m[2])); b = (MONTHS.index(m[3]) + 1 if m[3] else a[0], int(m[4])) if m[4] else a
    return (a, b) if 1 <= a[1] <= 31 and 1 <= b[1] <= 31 else None


def dates_on(eye):
    """The dates printed near the top, or None when they cannot be read for certain."""
    W, H = eye.size; seen = []
    def same(said):
        a, z = (Counter(d for d in map(dates_in, s) if d).most_common(2) for s in said); return a[0][0] if a and z and a[0][0] == z[0][0] and a[0][1] >= 3 and len(a) < 2 else None
    for words in eye.page():
        for w in words:
            if w[1] < .6 * H and w[3] > 8 and re.fullmatch('(' + '|'.join(MONTHS) + ')[A-Z]{0,6}', w[5].upper()) and not any(near(w, s) for s in seen): seen.append(w)
    for w in sorted(seen, key=lambda w: w[1]):   # the schedule's own dates stand highest; art lower down carries dates too
        found = []
        for gap in (2.2, 1.6, 1.1):
            b = eye.fit(w[:4], gap)
            if not b or b[2] < 2 * b[3]: continue
            for kind in ('date', 'date+'):
                d = same(eye.lines([b], kind)[0])
                if d and d not in found: found.append(d)
        if found and len({d[0] for d in found}) == 1: return max(found, key=lambda d: d[1])   # a tighter cut may only have lost the end
    top, low = (eye.fit([round(.885 * W), round(y * H), 30, 14], 1.1) for y in (.1, .131))   # Gast writes the month in the corner and the days under it
    if not top or not low: return None
    looks = lambda b: [eye.lines([b], k)[0] for k in ('date', 'date+')]; days = lambda s: (lambda m: m and m[0])(re.search(r'(?<!\d)\d{1,2} ?- ?(?:[A-Z]{3} ?)?\d{1,2}(?!\d)|(?<!\d)\d{1,2}(?!\d)', s.upper()))
    def one(b, parse):
        for said in looks(b):
            try: v = agree(said, parse, 'a date')
            except Doubt: continue
            if v: return v
    m, d = one(top, lambda s: s.strip(' .').upper() if s.strip(' .').upper() in MONTHS else None), one(low, days); return dates_in(f'{m} {d}') if m and d else None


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
    ways, rooms = eye.lines([w for w, _ in halls], 'way'), read_all(eye, [h for _, h in halls], 'hall', lambda s: (lambda m: m and m[1])(re.fullmatch(r'C ?(\d)', s.strip())), lambda b: 'a hall')
    for t, w, r in zip(got, ways, rooms):
        t['hall'] = r
        if not isinstance(r, str): raise Doubt(f'the hall of {t["time"]} is not clear')
        t['way'] = format_of(w)
    top = min(t['box'][1] for t in got) - 60; titles = titles_on(eye, films, lambda b: b[1] > top); shows = []; used = set()
    for g in groups(got, 60):
        steady_order(g)
        if any(mid(b['box']) - mid(a['box']) > 3.6 * a['box'][3] for a, b in zip(g, g[1:])): raise Doubt('two films may stand together')
        c = sum(mid(t['box']) for t in g) / len(g); x = g[0]['box'][0]
        near_ = sorted((t for t in titles if -10 <= c - mid(t['box']) <= 48), key=lambda t: abs(t['box'][0] + t['box'][2] / 2 - x)); names = {t['film'] or t['title'] for t in near_}
        if not near_: raise Doubt(f'no title beside {g[0]["time"]}')
        if len(names) > 1 and abs(near_[0]['box'][0] + near_[0]['box'][2] / 2 - x) * 2 > abs(next(t for t in near_ if (t['film'] or t['title']) != (near_[0]['film'] or near_[0]['title']))['box'][0] - x): raise Doubt(f'two titles beside {g[0]["time"]}')
        used.add(near_[0]['film'] or near_[0]['title']); f, title = name_of(near_[0], films); shows += [(f, title, t['hall'], t['time'], t['way']) for t in g]
    if any((t['film'] or t['title']) not in used for t in titles): raise Doubt('a title has no times')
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
    parse = lambda s: (lambda m: m and (m[1][0], m[2]))(re.search(r'(CINEMA|GOLD) ?(\d)(?!\d)', s.replace('2D', ' ').replace('3D', ' ')))
    boxes = [h['box'] for h in heads]
    for h, v, said in zip(heads, read_all(eye, boxes, 'head', parse, lambda b: f'a hall name at {b[0]},{b[1]}'), eye.lines(boxes, 'head')):
        near_ = [t for t in got if 0 < mid(t['box']) - mid(h['box']) < 40 and overlap(t['box'], h['box']) > .3]
        h['hall'] = v if isinstance(v, tuple) else None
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
        over = [mid(x['box']) for x in got if mid(x['box']) < mid(h['box']) and overlap(x['box'], h['box']) > .3]
        above = [t for t in titles if mid(t['box']) < mid(h['box'])]
        if not above: raise Doubt('no title above the times')
        t = max(above, key=lambda t: mid(t['box'])); first_ = min(mid(o['box']) for o, _ in lists.values() if mid(o['box']) > mid(t['box']))
        if first_ - mid(t['box']) > 90: raise Doubt('no title right above a hall')
        if mid(h['box']) - first_ > 8 and (not over or mid(h['box']) - max(over) > 32): raise Doubt('a title may be missing')   # a hall further down belongs to the same film only when it follows the last time directly
        side = [o for o in above if o is not t and mid(t['box']) - mid(o['box']) < 40 and (o['film'], o.get('title')) != (t['film'], t.get('title'))]
        if side: raise Doubt('two titles side by side')
        used.add(t['film'] or t['title']); f, title = name_of(t, films); shows += [(f, title, h['hall'][0] + h['hall'][1], x['time'], h['way']) for x in g]
    for t in titles:
        if (t['film'] or t['title']) not in used and not any(part_of(t, films, o) and mid(o['box']) > mid(t['box']) for o in titles if (o['film'] or o['title']) in used): raise Doubt('a title has no times')
    if any(id(h) not in lists for h in heads): raise Doubt('a hall has no times')
    return shows


def overlap(a, b): return (min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0])) / min(a[2], b[2])
