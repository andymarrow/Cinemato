"""python3 tools/times/test_read.py: the reader against what a person read off the same posts. No pictures are kept here, only what the text reader said about them (samples.json).
To add posts, put the pictures in a folder as channel-number.jpg, their words in samples.json and the truth in truth.json, then run with --record folder."""
import json, os, sys, unittest
from collections import Counter
from datetime import date, datetime, timedelta, timezone
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import alem, posts, read
from memory import Memory
from posters import Doubt

load = lambda f: json.load(open(os.path.join(HERE, f), encoding='utf8'))
TRUTH, SAMPLES = load('truth.json'), load('samples.json')
FILMS = [f for f in json.load(open(os.path.join(read.SHARED, 'films.json')))['films']]
PLACE = {v['channel']: k for k, v in reversed(read.CHANNELS.items())}


def right(v):
    """{day: {(film, hall, time)}} as read by eye. Alem names no halls."""
    if 'by' in v: return {d: {(f, None, t) for f, s in b.items() for t in s.split()} for d, b in v['by'].items()}
    out, h = set(), None
    for f, s in v['shows'].items():
        for w in s.split():
            if ':' in w: out.add((f, h, w))
            else: h = w
    return {d: out for d in v['days'].split()}


def got(e): return {(s['film'], None if e.get('split') else s['hall'], s['time']) for s in e['shows']} | {(s['film'], s['room'].replace(' ', ''), s['time']) for s in e.get('aside', [])}


def one(key, eye=None):
    """One post on its own through the whole reader."""
    s = SAMPLES[key]; ch, n = key.split('/'); c = PLACE[ch]; p = {'post': int(n), 'at': s['at'], 'text': s['text'], 'pictures': ['x'] if 'seen' in s or eye else []}; log = []
    others = [{**p, 'post': 0, 'at': '2026-01-01T00:00:00Z', 'text': x['text'], 'pictures': []} for k, x in SAMPLES.items() if k.startswith('alem') and k != key]
    now = datetime.fromisoformat(s['at'].replace('Z', '+00:00')) + timedelta(hours=1)
    days, titles, soon = read.read_channel(c, read.CHANNELS[c], others + [p], lambda *_: eye or Memory(s), FILMS, now, lambda p, m: log.append(m)); return days, titles, soon, log


class Reading(unittest.TestCase):
    def test_never_wrong(self):
        table = Counter()
        for key, v in TRUTH.items():
            days, _, _, log = one(key); want = right(v); ch = key.split('/')[0]
            if any(e.get('unread') for e in days.values()) or not days:
                self.assertTrue(days and set(want) <= {str(d) for d in days}, f'{key}: the days it was about are not held back'); table[ch, 'refused'] += 1; continue
            self.assertNotIn('bad', v, f'{key} should be refused: {v.get("bad")}')
            self.assertEqual({str(d): got(e) for d, e in days.items()}, want, key); table[ch, 'right'] += 1
        for ch in PLACE:
            if table[ch, 'right'] + table[ch, 'refused']: print(f'{ch}: {table[ch, "right"]} right, {table[ch, "refused"]} refused, 0 wrong'); self.assertGreaterEqual(table[ch, 'right'], table[ch, 'refused'] - 1, ch)

    def test_newest_post_wins_and_a_doubtful_one_holds_its_days(self):
        a = one('century_cinema/2386')[0]; b = one('century_cinema/2389')[0]; self.assertEqual(a[date(2026, 12, 24)]['post'], 2386); self.assertEqual(b[date(2026, 12, 24)]['post'], 2389)
        c = one('garadmulticinema/531')[0]; self.assertTrue(all(e['unread'] and not e['shows'] for e in c.values())); self.assertEqual(sorted(map(str, c)), ['2026-12-24', '2026-12-25'])

    def test_settle(self):
        place = read.CHANNELS['century']; none = lambda _: None; s = lambda f, h, t: (f, None, False, h, t, None)
        self.assertEqual(len(read.settle([s('doomsday', 'C1', '12:00'), s('doomsday', 'C1', '15:00')], place, {'doomsday': 150}, none)[0]), 2)
        for bad in ([s('doomsday', 'C1', '12:00'), s('birds', 'C1', '13:00')], [s('doomsday', 'C1', '09:00'), s('birds', 'C3', '13:00')], [s('doomsday', 'C1', '12:00'), s('birds', 'C3', '23:30')], [s('birds', 'C1', '12:00')]):
            with self.assertRaises(Doubt): read.settle(bad, place, {'doomsday': 150}, none)


class Words(unittest.TestCase):
    def test_dates(self):
        d = date(2026, 12, 28); self.assertEqual([str(x) for x in posts.caption_days('Gast Cinema Dec 30 - Jan 02 2027 Schedule', d)], ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
        self.assertEqual(posts.from_ethiopian(4, 17, d), date(2026, 12, 26)); self.assertEqual(posts.from_ethiopian(1, 1, date(2027, 9, 10)), date(2027, 9, 12)); self.assertIsNone(posts.in_year((2, 31), d))
        self.assertEqual([alem.clock(7, 0), alem.clock(12, 20), alem.clock(2, 30), alem.clock(5, 0), alem.clock(8, 7)], ['13:00', '18:20', '20:30', '11:00', None])

    def test_called_off_and_moved(self):
        days = lambda t, on: [str(d) for d in posts.altered(t, date.fromisoformat(on))]
        self.assertEqual(days('The previously scheduled for December 18 & 19 3:00 PM show has been rescheduled to 4:45 PM', '2026-12-07'), ['2026-12-18', '2026-12-19'])
        self.assertEqual(days("NEW SHOWTIME ADDED! we've added an extra screening Saturday, December 19, at 2:00 PM in Cinema 2!", '2026-12-07'), ['2026-12-19'])
        self.assertEqual(days('Tonight only: no shows today', '2026-12-07'), ['2026-12-07']); self.assertEqual(days('Garad Multi Cinema DECEMBER 27 Schedule', '2026-12-26'), [])
        held = one('alem_cinema/2387')[0]; self.assertTrue(held and all(e['unread'] for e in held.values()))

    def test_announced(self):
        on = date(2026, 12, 20); films = [{'id': 'dune3', 'title': 'Dune: Part Three'}]
        self.assertEqual(posts.announced('DUNE: PART THREE is coming to Garad, January 8', on, films), ('dune3', None, date(2027, 1, 8))); self.assertEqual(posts.announced('Something big is coming', on, films), (None, None, None))
        self.assertIsNone(posts.announced('Great popcorn', on, films)); self.assertEqual(posts.announced('Coming soon: "The Long Road"', on, films)[1], 'The Long Road')

    def test_page(self):
        page = '<div class="tgme_widget_message_wrap"><div data-post="gastcinema/7"><a class="tgme_widget_message_photo_wrap x" style="background-image:url(\'https://cdn4.telesco.pe/file/a.jpg\')"></a><a class="tgme_widget_message_photo_wrap x" style="background-image:url(\'http://10.0.0.1/a.jpg\')"></a><div class="js-message_text">A &amp; B<br/>C</div><time datetime="2026-12-25T18:00:00+00:00"></time></div></div>'
        self.assertEqual(posts.posts_in(page, 'gastcinema'), [{'post': 7, 'at': '2026-12-25T18:00:00Z', 'text': 'A & B\nC', 'pictures': ['https://cdn4.telesco.pe/file/a.jpg']}]); self.assertEqual(posts.posts_in(page, 'another'), [])


if __name__ == '__main__':
    if '--record' in sys.argv:
        from look import Eye
        folder = sys.argv[sys.argv.index('--record') + 1]
        for k, s in SAMPLES.items():
            f = os.path.join(folder, k.replace('/', '-') + '.jpg')
            if os.path.exists(f): e = Eye(open(f, 'rb').read()); one(k, e); s['size'] = list(e.size); s['seen'] = e.seen; print(k, flush=True)
        with open(os.path.join(HERE, 'samples.json'), 'w', encoding='utf8') as f: f.write('{\n' + ',\n'.join(json.dumps(k) + ': ' + json.dumps(s, ensure_ascii=False, separators=(',', ':')) for k, s in SAMPLES.items()) + '\n}\n')
    else: unittest.main()
