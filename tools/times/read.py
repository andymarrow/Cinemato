#!/usr/bin/env python3
"""Reads what the cinemas post on their public channels and writes shared/times.json. Newest post wins for each day; anything in doubt is left out and said in the log.
    python3 tools/times/read.py [--pages folder] [--now 2026-12-26T15:00:00Z] [--out file]"""
import argparse, json, os, re, sys, time, urllib.request
from collections import Counter
from datetime import date, datetime, timedelta, timezone
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import alem, posters
from posters import Doubt
from posts import ADDIS, altered, announced, caption_days, day_of, from_ethiopian, in_year, posts_in, span, typed, week_days

HERE = os.path.dirname(os.path.abspath(__file__)); SHARED = os.path.join(HERE, '..', '..', 'shared'); AGENT = 'Mozilla/5.0 (compatible; channel-reader/1.0)'
CHANNELS = json.load(open(os.path.join(HERE, 'channels.json')))
LOOK_BACK, SLACK, UNKNOWN = 9, 10, 75   # days of posts looked at; minutes two showings in one hall may touch by; running time taken when nobody has said


def fetch(url, most):
    for wait in (0, 5, 20):
        time.sleep(wait or 1)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=40) as r:
                data = r.read(most + 1)
                if len(data) > most: raise ValueError('too large')
                return data
        except ValueError: raise
        except OSError as e: last = e
    raise last


def recent(channel, since, folder=None):
    """A channel's posts since a day, and the oldest number the pages reach back to."""
    out, before = {}, ''
    for _ in range(4):
        page = open(os.path.join(folder, channel + '.html'), encoding='utf8').read() if folder else fetch(f'https://t.me/s/{channel}{before}', 4_000_000).decode('utf8', 'replace')
        new = posts_in(page, channel)
        if not new: break
        out.update({p['post']: p for p in new})
        if folder or day_of(new[0]['at']) < since: break
        before = f'?before={new[0]["post"]}'
    if not out: raise OSError('no posts on the page')
    return [out[k] for k in sorted(out)], min(out)


# ---- one picture --------------------------------------------------------------------------------------------------
def a_programme(eye, kind):
    """Does this look like a list of showings at all? Judged broadly: what looks like one and cannot be read holds days back."""
    words = [w[5] for p in eye.page() for w in p]; times = {w[1] // 8 for p in eye.page() for w in p if re.search(r'\d[:.]\d\d|^[AP]M$', w[5])}; text = ' '.join(words).upper()
    if kind == 'amharic':
        w = [x[5] for x in eye.white()]; figures = sum(bool(re.search(r'\d\D{0,2}\d\d', x)) for x in w); return figures >= 6 or figures >= 3 and sum(alem.closest(x, alem.DAYS) is not None for x in w) >= 2
    return len(times) >= 3 and bool(re.search(r'CINEMA ?\d|GOLD ?\d|\bC[1-4]\b|NEMA|SCHEDULE|DULE', text))


def picture(eye, kind, post, films, names):
    """{day: [(film, title, play, hall or None, time, format)]} from one poster, or a Doubt that carries the days it is about, when those could be read."""
    posted = day_of(post['at']); days = None
    try:
        if kind == 'amharic':
            head, by = None, None
            try: head, by = alem.poster(eye, films, names)
            except Doubt:
                try: head = alem.heading(eye)
                except Doubt: pass
                if head: days = weekend(posted) if head == 'weekend' else span(*(from_ethiopian(*d, posted) for d in head))
                raise
            days = weekend(posted) if head == 'weekend' else span(*(from_ethiopian(*d, posted) for d in head)); said = week_days(post['text'])
            if not days: raise Doubt('the dates make no sense')
            if set(by) != {d.weekday() for d in days}: raise Doubt('the days of the week do not fit the dates')
            if said and said != set(by): raise Doubt('the caption names other days')
            out = {d: [(f, t, p, None, x, None) for f, t, p, x in by[d.weekday()]] for d in days}
        else:
            said = caption_days(post['text'], posted); d = posters.dates_on(eye); days = said or (d and span(*(in_year(x, posted) for x in d)))
            if d and said and span(*(in_year(x, posted) for x in d)) != said: days = sorted({*said, *(span(*(in_year(x, posted) for x in d)) or [])}); raise Doubt('the caption and the picture name different dates')
            shows = (posters.beside if kind == 'beside' else posters.below)(eye, films)
            if not d: raise Doubt('the dates are not clear')
            if not days: raise Doubt('the dates make no sense')
            out = {x: [(f, t, False, h if kind == 'below' else 'C' + h, at, w) for f, t, h, at, w in shows] for x in days}
        if not -1 <= (days[0] - posted).days <= 7: raise Doubt('the dates do not fit the day it was posted')
        return out
    except Doubt as e: e.days = days or getattr(e, 'days', None); raise


def weekend(d): s = d + timedelta(days=(5 - d.weekday()) % 7 if d.weekday() != 6 else 6); return [s, s + timedelta(days=1)]


# ---- checks ----------------------------------------------------------------------------------------------------------
def minutes(t): return int(t[:2]) * 60 + int(t[3:])


def settle(shows, place, lengths, log):
    """One day's showings as they will be published, after every check. Raises Doubt when anything cannot be so."""
    out, aside, late = [], [], [s for s in shows if s[4] < '05:00']
    for s in late: log(f'left out {s[4]} in {s[3]}: which night is not said')
    shows = sorted((s for s in shows if s not in late), key=lambda s: (s[4], s[3] or ''))
    if len(shows) < 2: raise Doubt('hardly any showings')
    for s in shows:
        if not '10:00' <= s[4] <= place['last']: raise Doubt(f'{s[4]} is outside opening hours')
    if any(s[3] is None for s in shows):   # Alem names no halls: at most two films run at once, so they are put in whichever is free
        free = dict.fromkeys(place['halls'], 0); split = []
        for s in shows:
            h = next((h for h in free if free[h] <= minutes(s[4]) + SLACK), None)
            if not h: raise Doubt(f'more films at {s[4]} than there are halls')
            free[h] = minutes(s[4]) + lengths.get(s[0], UNKNOWN); split.append((*s[:3], h, *s[4:]))
        shows = split
    ends = {}
    for f, _, _, h, t, w in shows:
        if h in ends and minutes(t) < ends[h][0] - SLACK: raise Doubt(f'{t} in {h} starts before {ends[h][1]} has ended')
        ends[h] = (minutes(t) + lengths.get(f, UNKNOWN), t); s = {'film': f, 'hall': place['halls'].get(h), 'time': t, **({'format': w} if w else {})}
        if s['hall']: out.append(s)
        else: aside.append({'film': f, 'room': ('Gold ' if h[0] == 'G' else 'Cinema ') + h[1:], 'time': t})
    return out, aside


def read_channel(cinema, place, posts, open_eye, films, now, log):
    """({day: entry}, titles, soon) from one channel's posts, oldest first."""
    days, titles, soon = {}, {}, []; lengths = {f['id']: f['minutes'] for f in films if f.get('minutes')}; today = now.astimezone(ADDIS).date(); names = alem.quoted(p['text'] for p in posts)
    def hold(which, p):
        for d in which: days[d] = {'post': p['post'], 'at': p['at'], 'unread': True, 'shows': []}
    def put(by, p):
        for d, shows in by.items():
            notes = []
            try: out, aside = settle(shows, place, lengths, notes.append)
            except Doubt as e: e.days = list(by); raise
            finally:
                for n in notes: log(p, n)
            days[d] = {'post': p['post'], 'at': p['at'], **({'split': True} if shows[0][3] is None else {}), 'shows': out, **({'aside': aside} if aside else {})}
            for f, t, play, *_ in shows:
                if t: titles[f] = {'title': t, **({'am': t} if re.match('[\u1200-\u1357]', t) else {}), **({'play': True} if play else {}), **({'ethiopian': True} if re.match('[\u1200-\u1357]', t) else {})}
    for p in posts:
        posted = day_of(p['at'])
        if (today - posted).days > LOOK_BACK: continue
        if off := altered(p['text'], posted): log(p, f'something is called off or moved: {", ".join(map(str, off))} held back'); hold([d for d in off if d >= posted], p); continue
        if a := announced(p['text'], posted, films):
            if a[0]: soon.append({'film': a[0], 'at': cinema, **({'day': a[2].isoformat()} if a[2] and a[2] >= posted else {}), 'post': p['post']})
            elif a[1]:
                amharic = bool(re.match('[\u1200-\u1357]', a[1])); k = '~' + re.sub(r'[^\w\u1200-\u1357]+', '-', a[1].lower()).strip('-'); titles[k] = {'title': a[1], **({'am': a[1], 'ethiopian': True} if amharic else {})}; soon.append({'film': k, 'at': cinema, 'post': p['post']})
            else: log(p, 'announces something, but which film is not clear')
        if place['kind'] == 'table':
            if p['pictures']: log(p, 'a photographed table: not read')
            continue
        if place['kind'] == 'amharic' and (t := typed(p['text'], posted, films, names)):
            try:
                if not t[1]: raise Doubt('the typed programme is not clear')
                put({t[0]: [(*s[:3], None, s[3], None) for s in t[1]]}, p); log(p, f'typed programme for {t[0]}: {len(t[1])} showings')
            except Doubt as e: log(p, f'REFUSED: {e}'); hold([t[0]], p)
            continue
        for i, _ in enumerate(p['pictures']):
            try: eye = open_eye(cinema, p, i)
            except Exception as e:
                if re.search('schedule|ፕሮግራም', p['text'], re.I): hold(caption_days(p['text'], posted) or [d for d in days if d >= posted], p)
                log(p, f'the picture could not be opened: {type(e).__name__}'); continue
            if not a_programme(eye, place['kind']):
                if re.search(r'schedule|ፊልም እና ቴአትር ፕሮግራም', p['text'], re.I): c = caption_days(p['text'], posted) or [d for d in days if d >= posted]; log(p, 'REFUSED: a schedule that cannot be made out'); hold(c, p)
                else: log(p, 'the picture is no programme')
                continue
            try: by = picture(eye, place['kind'], p, films, names); put(by, p); log(p, 'read: ' + ', '.join(f'{d} {len(s)}' for d, s in by.items()))
            except Doubt as e:
                which = getattr(e, 'days', None); log(p, f'REFUSED: {e} ({", ".join(map(str, which)) if which else "days unknown: later days are held back"})'); hold(which or [d for d in days if d >= posted], p)
    return days, titles, soon


def main():
    a = argparse.ArgumentParser(); a.add_argument('--pages'); a.add_argument('--now'); a.add_argument('--out', default=os.path.join(SHARED, 'times.json')); a = a.parse_args()
    from look import Eye
    now = datetime.fromisoformat(a.now.replace('Z', '+00:00')) if a.now else datetime.now(timezone.utc); today = now.astimezone(ADDIS).date(); films = json.load(open(os.path.join(SHARED, 'films.json')))['films']
    try: old = json.load(open(os.path.join(SHARED, 'times.json')))
    except (OSError, ValueError): old = {'cinemas': {}, 'titles': {}, 'soon': [], 'shown': []}
    lines = []; new = {'read': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'cinemas': {}, 'titles': {}, 'soon': [], 'shown': []}; pages, eyes, failed = {}, {}, 0
    def say(s): lines.append(s); print(s, flush=True)
    def open_eye(cinema, p, i):
        k = (CHANNELS[cinema]['channel'], p['post'], i)
        if k not in eyes:
            url = p['pictures'][i]; f = a.pages and os.path.join(a.pages, f'{k[0]}-{k[1]}.jpg'); eyes[k] = Eye(open(f, 'rb').read() if f and os.path.exists(f) else fetch(url, 6_000_000))
        return eyes[k]
    found, soon = dict(old['titles']), [s for s in old['soon']]
    for cinema, place in CHANNELS.items():
        ch = place['channel']; was = old['cinemas'].get(cinema, {}).get('days', {})
        try:
            if ch not in pages: pages[ch] = recent(ch, today - timedelta(days=LOOK_BACK), a.pages)
            posts, first = pages[ch]; days, t, s = read_channel(cinema, place, posts, open_eye, films, now, lambda p, m: say(f'{ch}/{p["post"]}: {m}'))
        except (OSError, ValueError) as e: failed += 1; say(f'{ch}: not reached ({type(e).__name__}): what was read before stays'); new['cinemas'][cinema] = {'channel': ch, 'days': was}; continue
        for d, e in was.items():   # a post that has moved off the page still counts; one taken down does not
            if e['post'] < first and date.fromisoformat(d) not in days: days[date.fromisoformat(d)] = e
        new['cinemas'][cinema] = {'channel': ch, 'days': {d if isinstance(d, str) else d.isoformat(): e for d, e in sorted(days.items(), key=lambda x: str(x[0])) if (today - (date.fromisoformat(d) if isinstance(d, str) else d)).days <= 2}}
        found.update(t); soon = [x for x in soon if not (x['at'] == cinema and x['post'] >= first)] + s
    on = {s['film'] for c in new['cinemas'].values() for e in c['days'].values() for s in [*e['shows'], *e.get('aside', [])]}
    new['shown'] = sorted({*old.get('shown', []), *on})[-300:]; seen = set()
    for s in reversed(soon):   # newest word first; gone once it is on, or its day has passed
        if s['film'] in new['shown'] or s.get('day', '9') < today.isoformat() or (s['film'], s['at']) in seen or not (s['film'] in found or any(f['id'] == s['film'] for f in films)): continue
        seen.add((s['film'], s['at'])); new['soon'].append(s)
    new['soon'].sort(key=lambda s: (s['film'], s['at'])); new['soon'] = new['soon'][:80]; used = on | {s['film'] for s in new['soon']}; new['titles'] = {k: v for k, v in sorted(found.items()) if k in used}
    ahead = lambda j: json.dumps([{c: {d: e for d, e in v['days'].items() if d >= today.isoformat()} for c, v in j['cinemas'].items()}, j['titles'], j['soon'], j.get('shown')], sort_keys=True, ensure_ascii=False)
    changed = ahead(new) != ahead(old)
    if changed or a.out != os.path.join(SHARED, 'times.json'):
        with open(a.out + '.new', 'w', encoding='utf8') as f: json.dump(new, f, ensure_ascii=False, indent=1); f.write('\n')
        os.replace(a.out + '.new', a.out)
    say('showings changed' if changed else 'nothing new')
    if os.environ.get('GITHUB_STEP_SUMMARY'): open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf8').write('\n'.join('- ' + re.sub(r'[<>`|\[\]]', '', l) for l in lines) + '\n')
    sys.exit(1 if failed == len(CHANNELS) else 0)


if __name__ == '__main__': main()
