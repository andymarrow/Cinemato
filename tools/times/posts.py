"""What a post says in writing: its parts, its dates, whole programmes typed out in Amharic, showings called off, and films announced."""
import html, re
from datetime import date, datetime, timedelta, timezone
from posters import MONTHS, dates_in, plain
from alem import DAYS, bare, clock, closest

ADDIS = timezone(timedelta(hours=3))
WEEK = 'MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY SATURDAY SUNDAY'.split()


def posts_in(page, channel):
    """Posts on a channel's public page, oldest first."""
    out = []
    for b in re.split(r'(?=<div class="tgme_widget_message_wrap)', page)[1:]:
        m = re.search(r'data-post="([A-Za-z]\w{3,40})/(\d{1,9})"', b); at = re.findall(r'<time[^>]*datetime="(20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d)\+00:00"', b)
        if not m or not at or m[1].lower() != channel.lower() or 'service_message' in b[:400]: continue
        t = re.search(r'js-message_text[^>]*>(.*?)</div>', b, re.S); text = html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'<br ?/?>', '\n', t[1]))) if t else ''
        pics = re.findall(r'tgme_widget_message_photo_wrap[^>]*?background-image:url\(\'(https://[a-z0-9.-]+\.(?:telesco\.pe|telegram-cdn\.org|cdn-telegram\.org)/[\w/.~=+-]+)\'\)', b)
        out.append({'post': int(m[2]), 'at': at[-1] + 'Z', 'text': text.replace('\xa0', ' ')[:4000], 'pictures': pics[:10]})
    return sorted(out, key=lambda p: p['post'])


def day_of(at): return datetime.fromisoformat(at.replace('Z', '+00:00')).astimezone(ADDIS).date()


def in_year(md, near):
    """The month and day nearest to the post."""
    try: return min((date(y, *md) for y in (near.year - 1, near.year, near.year + 1)), key=lambda d: abs((d - near).days))
    except ValueError: return None


def from_ethiopian(month, day, near):
    """Meskerem 1 is 11 September, or the 12th before a leap year; months have thirty days."""
    out = []
    for y in (near.year - 1, near.year):
        first = date(y, 9, 12 if (y + 1) % 4 == 0 else 11); out.append(first + timedelta(days=30 * (month - 1) + day - 1))
    return min(out, key=lambda d: abs((d - near).days))


def span(a, b): return [a + timedelta(days=i) for i in range((b - a).days + 1)] if a and b and 0 <= (b - a).days < 7 else None


def caption_days(text, posted):
    """The dates a caption names when it announces a schedule."""
    if not re.search(r'schedule', text, re.I): return None
    d = dates_in(text); return d and span(in_year(d[0], posted), in_year(d[1], posted))


def week_days(text):
    """'ከአርብ - እሁድ' as the days of the week it covers."""
    m = re.search(r'ከ([\u1200-\u1357]+) ?(?:-|–|እስከ) ?([\u1200-\u1357]+)', text); w = m and [closest(x, DAYS, .8) for x in m.groups()]
    if w and None not in w: return {(w[0] + i) % 7 for i in range((w[1] - w[0]) % 7 + 1)}
    return {5, 6} if re.search('ቅዳሜ እና [እዕ][ሁሑ]ድ', text) else None


def typed(text, posted, films, names):
    """'የዛሬ አርብ ፊልም ፕሮግራም' or 'ነገ ማክሰኞ የሚታዩ ፊልሞች', then lines of a name in quotation marks and its times. (day, [(film, title, play, time)]) or None."""
    head = next((l for l in text.splitlines() if l.strip()), ''); m = re.search(r'(የዛሬ|ዛሬ|የነገ|ነገ) ([\u1200-\u1357]+)', head)
    if not m or not re.search('ፕሮግራም|የሚታዩ', head): return None
    day = posted + timedelta(days='ነገ' in m[1]); shows = []
    if closest(m[2], DAYS, .8) != day.weekday(): return day, None
    for l in text.splitlines():
        t = re.search(r'[«"“”]\s*([\u1200-\u1357][\u1200-\u135a ]*?)\s*[»"“”](.*)', l)
        if not t: 
            if re.search(r'በ ?\d{1,2}[:.]\d\d', l): return day, None
            continue
        ours = [f for f in films if f.get('am') and bare(f['am']) == bare(t[1])]; times = [clock(int(h), int(x)) for h, x in re.findall(r'(?<!\d)(\d{1,2}) ?[:.] ?(\d\d)(?!\d)', t[2])]
        if not times or None in times: return day, None
        f = (ours[0]['id'], None, ours[0]['kind'] == 'play') if ours else ('~' + t[1].replace(' ', '-'), t[1], bool(re.search('ያትር|ኣትር|አትር', t[2])) or names.get(t[1], False)); shows += [(*f, x) for x in times]
    return day, shows or None


CALLED_OFF = re.compile(r'አይታይም|አይኖርም|የማይታይ|የማይተይ|ተሰር[ዟዞ]|ተሰረዘ|cancel+ed|postponed|will not be (shown|screened)|no (shows?|screenings?) (today|tomorrow)', re.I)
ALTERED = re.compile(r'show ?times? (update|change|added)|time (update|change)|rescheduled|(extra|additional) (screening|show)|new show ?time|ሰዓት (ለውጥ|ተቀይሯል)|ተቀይሯል|ተለውጧል', re.I)
def altered(text, posted):
    """The days a post in words calls something off or moves it. What exactly is not worked out: those days are held back until a new list is posted."""
    if re.search('schedule *🎬', text, re.I) or not (CALLED_OFF.search(text) or ALTERED.search(text)): return []
    days = set()
    for m in re.finditer(r'\b(' + '|'.join(MONTHS) + r')[A-Z]*\.? ?(\d{1,2})(?!\d)((?: ?(?:&|,|-|AND) ?\d{1,2}(?![\d:]))*)', text.upper()):
        n = [int(m[2]), *map(int, re.findall(r'\d+', m[3]))]; n = list(range(n[0], n[1] + 1)) if '-' in m[3] and len(n) == 2 else n; days |= {in_year((MONTHS.index(m[1]) + 1, x), posted) for x in n if 0 < x < 32}
    if re.search(r'ነገ|tomorrow', text, re.I): days.add(posted + timedelta(days=1))
    if not days or re.search(r'ዛሬ|\btoday\b', text, re.I): days.add(posted)
    return sorted(days - {None})


COMING = re.compile(r'coming soon|\bis coming\b|\bcoming to\b|\bstarts\b|\bbegins? screening\b|\bhits\b|\bhitting\b|\barrives?\b|\bopens?\b|\bpremieres?\b|days? away from|showing tomorrow|\bin theaters\b|በቅርብ ቀን|በቅርቡ', re.I)
def announced(text, posted, films):
    """(film or None, title, opening day or None) from words that say a film is on its way; None when the post says nothing of the kind. `film` None means it could not be told which."""
    if not COMING.search(text) or re.search(r'now showing|schedule', text, re.I): return None
    t = plain(text.replace('_', ' ')); on = [f for f in films if any(len(plain(n)) > 7 and plain(n) in t for n in [f['title'], *f.get('also', [])]) or f.get('am') and re.search('[«"“”] ?' + f['am'] + ' ?[»"“”]', text)]
    if len(on) != 1:
        m = re.findall(r'(?:coming soon|በቅርቡ|በቅርብ ቀን)[^\w\n«"“]{0,8}[«"“]([^«»"“”\n]{3,48})[»"”]', text, re.I) if not on else []
        return (None, m[0].strip(), None) if len(m) == 1 and re.fullmatch(r"[A-Z0-9\u1200-\u1357][\w\u1200-\u135a :&'’.!?-]+", m[0].strip()) else (None, None, None)
    named = set()
    for m in re.finditer(r'\b(' + '|'.join(MONTHS) + r')[A-Z]*\.? ?(\d{1,2})(?!\d)', text.upper()): named.add(in_year((MONTHS.index(m[1]) + 1, int(m[2])), posted))
    for m in re.finditer(r'\bTHIS (' + '|'.join(WEEK) + r')\b', text.upper()): named.add(posted + timedelta(days=(WEEK.index(m[1]) - posted.weekday()) % 7))
    if re.search(r'\bTOMORROW\b', text.upper()): named.add(posted + timedelta(days=1))
    return on[0]['id'], None, named.pop() if len(named) == 1 and None not in named else None
