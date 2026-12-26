/** Every film, in an order worth reading: what is on tonight, what is new, what is ours, and what is still to come. All of it from the cinemas' own times; nothing is counted that nobody posted. */
import { DAYS_AHEAD, FILMS, findShow, isOpen, showsOn, type Film, type Show } from './programme.ts';
import { CINEMAS, type CinemaId } from './layout.ts';
import { addDays, addisDay, showStart } from './time.ts';
import { store } from './store.ts';

export type Reel = Omit<Film, 'trailer'> & { trailer?: string; play?: boolean; ethiopian?: boolean; /** First day it was shown here, when a cinema said so. */ opened?: string; soon?: { day?: string; at: CinemaId[] } };
export type Want = 'now' | 'ethiopian' | 'family' | 'plays' | 'soon';
export type Board = Map<string, Show[]>;

export const all = () => FILMS as unknown as Reel[];
export const ours = (f: Reel) => f.ethiopian ?? !!f.am; export const family = (f: Reel) => /^(animation|family)$/.test(f.genre) && !/^(R|NC-17|18)/.test(f.rating ?? '');
const start = (s: Show) => showStart(s.day, s.time);
/** Every showing still open, by film, soonest first. */
export function board(now = Date.now()): Board {
  const b: Board = new Map(), t = addisDay(now); for (let i = 0; i < DAYS_AHEAD; i++) for (const c of CINEMAS) for (const s of showsOn(addDays(t, i), c.id)) if (isOpen(s, now)) { const l = b.get(s.film); if (l) l.push(s); else b.set(s.film, [s]); }
  for (const l of b.values()) l.sort((x, y) => start(x) - start(y)); return b;
}
/** The next showing at each cinema that has it, soonest first. */
export const places = (shows: Show[] = []) => { const seen = new Set<CinemaId>(); return shows.filter((s) => !seen.has(s.cinema) && !!seen.add(s.cinema)); };
export const daysOf = (shows: Show[] = []) => [...new Set(shows.map((s) => s.day))].sort();

/** What this phone remembers of what you looked at: it stays here, fades within weeks, and only ever nudges. */
export type Taste = Record<string, { n: number; at: number }>; const KEY = 'century.taste', DAY = 864e5;
const fade = (x: { n: number; at: number }, now: number) => x.n * 0.5 ** (Math.max(0, now - x.at) / (14 * DAY));
export const taste = {
  read: (): Taste => store.read<Taste>(KEY, {}),
  /** 1 opened, 2 watched the trailer, 3 took seats. */ saw(id: string, n: 1 | 2 | 3, now = Date.now()) { const t = taste.read(), was = t[id]; t[id] = { n: Math.min(6, (was ? fade(was, now) : 0) + n), at: now }; store.set(KEY, JSON.stringify(Object.fromEntries(Object.entries(t).sort((a, b) => b[1].at - a[1].at).slice(0, 40)))); },
};
/** 0 to 1: this very film, or films like the ones you looked at. */
export function liking(f: Reel, films: Reel[], t: Taste, now: number) {
  let same = 0, alike = 0, sum = 0; for (const [id, x] of Object.entries(t)) { const g = films.find((y) => y.id === id), w = fade(x, now); if (!g) continue; sum += w; if (id === f.id) same = w; else if (g.genre === f.genre || (ours(g) && ours(f))) alike += w; } return sum ? Math.min(1, same / 6 + (0.5 * alike) / sum) : 0;
}

/** A few first, by rule: most showings on the first day, new this week, and always one of our own. Then the rest, then what is coming. */
export function shelf(films: Reel[], b: Board, now = Date.now(), t: Taste = {}) {
  const on = films.filter((f) => b.get(f.id)?.length), today = addisDay(now), first = [...b.values()].flat().reduce((d, s) => (s.day < d ? s.day : d), '9999'), many = (f: Reel) => b.get(f.id)!.filter((s) => s.day === first).length;
  const busy = [...on].sort((x, y) => many(y) - many(x)), fresh = on.filter((f) => f.opened && f.opened <= today && f.opened > addDays(today, -7)).sort((x, y) => (x.opened! < y.opened! ? 1 : -1)), n = on.length < 3 ? on.length : on.length < 7 ? 2 : 3;
  const top: Reel[] = []; for (const f of [busy[0], fresh.find((x) => x !== busy[0]), ...busy]) if (f && top.length < n && !top.includes(f)) top.push(f); const own = busy.find(ours); if (own && top.length && !top.some(ours)) top.length > 1 ? (top[top.length - 1] = own) : on.length > 1 && top.push(own);
  const score = new Map(on.map((f) => [f, Math.log2(1 + many(f)) + 1.5 * liking(f, films, t, now)])), rest = on.filter((f) => !top.includes(f)).sort((x, y) => score.get(y)! - score.get(x)!); return { top, rest, soon: coming(films, b, now) };
}
/** Announced and not on yet. A day that has passed without a showing is a promise nobody kept: it goes. */
export const coming = (films: Reel[], b: Board, now = Date.now()) => films.filter((f) => f.soon && !b.get(f.id)?.length && !(f.soon.day && f.soon.day < addisDay(now))).sort((x, y) => ((x.soon!.day ?? '9') < (y.soon!.day ?? '9') ? -1 : 1));
export const suits = (f: Reel, w: Want) => (w === 'ethiopian' ? ours(f) && !f.play : w === 'family' ? family(f) : w === 'plays' ? !!f.play : true);
/** Only filters that narrow something down. */
export function wants(films: Reel[], b: Board, now = Date.now()): Want[] {
  const on = films.filter((f) => b.get(f.id)?.length), soon = coming(films, b, now), some = [...on, ...soon]; return (['now', 'ethiopian', 'family', 'plays', 'soon'] as Want[]).filter((w) => (w === 'now' ? on.length : w === 'soon' ? soon.length && on.length : some.some((f) => suits(f, w)) && !some.every((f) => suits(f, w))));
}
/** The films of one day. When that day has none, the nearest day that does, so the page always leads somewhere. */
export function page(films: Reel[], b: Board, w: Want, day: string, now = Date.now(), t: Taste = {}) {
  const s = shelf(films, b, now, t), order = [...s.top, ...s.rest].filter((f) => suits(f, w)), on = (d: string) => order.filter((f) => b.get(f.id)!.some((x) => x.day === d)), days = daysOf(order.flatMap((f) => b.get(f.id)!)); let use = day, list = w === 'soon' ? [] : on(day);
  if (!list.length && days.length && w !== 'soon') { use = days.find((d) => d > day) ?? days[days.length - 1]; list = on(use); }
  const least = new Map(list.map((f) => [f, b.get(f.id)!.filter((x) => x.day === use).length])); if (w !== 'soon') list.sort((x, y) => least.get(y)! + 2 * liking(y, films, t, now) - least.get(x)! - 2 * liking(x, films, t, now)); return { day: use, list, soon: w === 'now' || w === 'soon' ? s.soon : s.soon.filter((f) => suits(f, w)) };
}

/** Seats you were choosing when you went away, until that film has begun. */
export interface Left { show: string; seats: string[]; focus?: string }
const LEFT = 'century.left';
export const left = {
  keep(l: Left) { store.set(LEFT, JSON.stringify(l)); }, drop() { store.drop(LEFT); },
  last(now = Date.now()): (Left & { at: Show }) | null { const l = store.read<Left | null>(LEFT, null), s = l && typeof l.show === 'string' && Array.isArray(l.seats) && l.seats.length ? findShow(l.show, now) : undefined; return s && isOpen(s, now) ? { ...l!, at: s } : null; },
};

/** Muted colours for films nobody has given one, the same one every time. */
const HUES = ['#b8553a', '#3f7f77', '#a8823a', '#5a6fa8', '#8a5a86', '#6f8a4a', '#a85a63', '#4a7f9c'];
export const hue = (f: Reel) => f.tint || HUES[[...f.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];
/** Films with a drawing of our own to put on the screen when there is no connection. */ export const DRAWN = ['doomsday', 'jumanji', 'birds', 'mayaye', 'kifle'];
