import { addDays, addisDay, showStart } from './time.ts';
import { CINEMAS, hallOf, type CinemaId, type HallId } from './layout.ts';
import timesFile from '../../shared/times.json' with { type: 'json' };
import filmsFile from '../../shared/films.json' with { type: 'json' };

export type Genre = 'action' | 'comedy' | 'animation' | 'drama' | 'family' | 'horror' | 'adventure' | 'thriller';
/** `soon`: a cinema has announced it, with the opening day only when it named one. */
export interface Soon { day?: string; at: CinemaId[]; /** Where it was said. */ post?: string }
export interface Film { id: string; title: string; /** The title over one or two lines. */ lines: string[]; /** Ethiopian films and plays carry their own name. */ am?: string; kind: 'film' | 'play'; ethiopian?: boolean; genre?: Genre; /** Age mark, only when known. */ age?: string; /** Left out when nobody has said. */ minutes?: number; tint: string; /** Official trailer on YouTube, when there is one. */ trailer?: string; /** Black borders to leave out of its frames: share of width and height kept. */ keep?: [number, number]; soon?: Soon }
export interface Show { id: string; cinema: CinemaId; film: string; day: string; time: string; hall: HallId; format?: '2D' | '3D'; price: number }
/** A day as a cinema posted it. `unread`: it posted something for this day that could not be read for certain, so no times are shown. `aside`: showings in halls we have no model of. */
export interface Posted { post: number; at: string; unread?: boolean; /** The cinema named no halls: the split is ours. */ split?: boolean; shows: { film: string; hall: HallId; time: string; format?: '2D' | '3D' }[]; aside: { film: string; room: string; time: string }[] }
interface Times { read: string; cinemas: Partial<Record<CinemaId, { channel: string; days: Record<string, Posted> }>>; titles: Record<string, { title: string; am?: string; play?: boolean; ethiopian?: boolean; minutes?: number }>; /** Everything that has been on: it is not coming any more. */ shown: string[]; soon: { film: string; at: CinemaId; day?: string; post: number }[] }

// ---- reading a file from outside: anything odd and the whole file is left alone -------------------------------
const DAY = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, TIME = /^([01]\d|2[0-3]):[0-5][05]$/, STAMP = /^20\d\d-\d\d-\d\dT\d\d:\d\d(:\d\d)?(Z|\+00:00)$/, ID = /^~?[\p{L}\p{M}\p{N}-]{1,60}$/u, WORDS = /^[^<>{}\\\u0000-\u001f]{1,80}$/;
function is(ok: unknown): asserts ok { if (!ok) throw new Error('unexpected'); }
const opt = <T>(v: unknown, ok: (v: any) => unknown): T | undefined => { if (v === undefined) return; is(ok(v)); return v as T; };
const kin = (v: unknown, max: number) => { is(v && typeof v === 'object' && !Array.isArray(v)); const e = Object.entries(v as object); is(e.length <= max); return e; };
const list = (v: unknown, max: number) => { is(Array.isArray(v) && v.length <= max); return v as any[]; };
const format = (v: unknown) => opt<'2D' | '3D'>(v, (x) => x === '2D' || x === '3D');

export function readTimes(j: any, films: Film[]): Times | null {
  try {
    is(STAMP.test(j.read)); const titles: Times['titles'] = {}; for (const [id, f] of kin(j.titles, 80)) { is(id[0] === '~' && ID.test(id) && WORDS.test(f.title)); titles[id] = { title: f.title, am: opt(f.am, (x) => WORDS.test(x)), play: opt(f.play, (x) => x === true), ethiopian: opt(f.ethiopian, (x) => x === true), minutes: opt(f.minutes, (x) => Number.isInteger(x) && x > 20 && x < 400) }; }
    const known = (id: unknown) => typeof id === 'string' && (id in titles || films.some((f) => f.id === id)); const cinemas: Times['cinemas'] = {};
    for (const [c, v] of kin(j.cinemas, 40)) {
      const place = CINEMAS.find((x) => x.id === c); if (!place) continue; is(/^[A-Za-z]\w{3,40}$/.test(v.channel)); const days: Record<string, Posted> = {};
      for (const [d, p] of kin(v.days, 60)) {
        is(DAY.test(d) && Number.isInteger(p.post) && p.post > 0 && STAMP.test(p.at)); const seen = new Set<string>();
        const shows = list(p.shows, 60).map((s) => { is(known(s.film) && place.halls.some((h) => h.id === s.hall) && TIME.test(s.time)); const k = s.hall + s.time; is(!seen.has(k)); seen.add(k); return { film: s.film, hall: s.hall, time: s.time, format: format(s.format) }; });
        const aside = list(p.aside ?? [], 30).map((s) => { is(known(s.film) && WORDS.test(s.room) && TIME.test(s.time)); return { film: s.film, room: s.room, time: s.time }; });
        days[d] = { post: p.post, at: p.at, unread: opt(p.unread, (x) => x === true), split: opt(p.split, (x) => x === true), shows, aside }; is(!days[d].unread || !shows.length);
      }
      cinemas[c as CinemaId] = { channel: v.channel, days };
    }
    const soon = list(j.soon, 80).flatMap((s) => { is(known(s.film) && Number.isInteger(s.post)); return CINEMAS.some((c) => c.id === s.at) ? [{ film: s.film, at: s.at, day: opt<string>(s.day, (x) => DAY.test(x)), post: s.post }] : []; }); const shown = list(j.shown ?? [], 400); is(shown.every((x) => typeof x === 'string' && ID.test(x))); return { read: j.read, cinemas, titles, soon, shown };
  } catch { return null; }
}
const GENRES: Genre[] = ['action', 'comedy', 'animation', 'drama', 'family', 'horror', 'adventure', 'thriller'], HUES = ['#4f7fd0', '#b8576a', '#3f9a8c', '#c08a3e', '#7a68c8', '#5a9a52'];
/** Over two lines where the title itself pauses, or near its middle. */
export function linesOf(title: string): string[] { const m = /^(.{3,}?:) (.+)$/.exec(title); if (m) return [m[1], m[2]]; if (title.length < 13 || !title.includes(' ')) return [title]; const w = title.split(' '); let best = 1; for (let i = 1; i < w.length; i++) { const off = (n: number) => Math.abs(w.slice(0, n).join(' ').length - title.length / 2); if (off(i) < off(best)) best = i; } return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; }
const hue = (id: string) => HUES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length];
export function readFilms(j: any): Film[] | null {
  try {
    const seen = new Set<string>();
    return list(j.films, 400).map((f) => { is(/^[a-z][a-z0-9-]{1,40}$/.test(f.id) && !seen.has(f.id) && WORDS.test(f.title) && (f.kind === 'film' || f.kind === 'play')); seen.add(f.id);
      return { id: f.id, title: f.title, lines: opt<string[]>(f.lines, (x) => Array.isArray(x) && x.join(' ') === f.title) ?? linesOf(f.title), am: opt<string>(f.am, (x) => WORDS.test(x)), kind: f.kind, ethiopian: opt<boolean>(f.ethiopian, (x) => x === true), genre: opt<Genre>(f.genre, (x) => GENRES.includes(x)), age: opt<string>(f.age, (x) => /^[A-Z0-9+-]{1,6}$/.test(x)), minutes: opt<number>(f.minutes, (x) => Number.isInteger(x) && x > 20 && x < 400), tint: opt<string>(f.tint, (x) => /^#[0-9a-f]{6}$/.test(x)) ?? hue(f.id), trailer: opt<string>(f.trailer, (x) => /^[\w-]{11}$/.test(x)), keep: opt<[number, number]>(f.keep, (x) => Array.isArray(x) && x.length === 2 && x.every((n) => n > 0.2 && n <= 1)),
        soon: f.soon && { day: opt<string>(f.soon.day, (x) => DAY.test(x)), at: list(f.soon.at, 40).filter((c) => CINEMAS.some((x) => x.id === c)), post: opt<string>(f.soon.post, (x) => /^https:\/\/t\.me\/[A-Za-z]\w+\/\d+$/.test(x)) } }; });
  } catch { return null; }
}

// ---- what is on ---------------------------------------------------------------------------------------------
/** Every film and play we know of, and those a cinema has posted that nobody has added yet. The same array always: a refresh changes what is in it. */
export const FILMS: Film[] = []; let times!: Times, base!: Film[];
export const filmOf = (id: string) => FILMS.find((f) => f.id === id)!;
/** Takes both files in, or neither. False when nothing changed or something was odd. */
export function use(t: unknown, f?: unknown): boolean {
  const films = f === undefined ? base : readFilms(f), next = films && readTimes(t, films); if (!films || !next) return false; const was = JSON.stringify([times?.cinemas, times?.titles, times?.soon, FILMS]); base = films; times = next;
  const all = films.map((x) => ({ ...x })); for (const [id, x] of Object.entries(times.titles)) all.push({ id, title: x.title, lines: linesOf(x.title), am: x.am, kind: x.play ? 'play' : 'film', ethiopian: x.ethiopian, minutes: x.minutes, tint: hue(id) });
  for (const s of times.soon) { const x = all.find((y) => y.id === s.film)!; x.soon = { day: s.day ?? x.soon?.day, at: [...new Set([...(x.soon?.at ?? []), s.at])], post: x.soon?.post ?? `https://t.me/${times.cinemas[s.at]?.channel}/${s.post}` }; }
  FILMS.splice(0, FILMS.length, ...all); return was !== JSON.stringify([times.cinemas, times.titles, times.soon, FILMS]);
}
/** When the times in use were read. */
export const readAt = () => Date.parse(times.read);
if (!use(timesFile, filmsFile)) throw new Error('shared/times.json or shared/films.json is not right');
export const DAYS_AHEAD = 10;
const posted = (day: string, cinema: CinemaId) => times.cinemas[cinema]?.days[day];

/** Only what the cinema posted for that very day. Prices are placeholders, in birr, until each cinema confirms its list. */
export const showsOn = (day: string, cinema: CinemaId = 'century'): Show[] => {
  const price = CINEMAS.find((c) => c.id === cinema)!.price;
  return (posted(day, cinema)?.shows ?? []).map(({ film, hall, time, format }) => ({ id: `${day}_${time.replace(':', '')}_${hall}`, cinema, film, day, time, hall, format, price: hallOf(hall).price ?? price })).sort((a, b) => a.time.localeCompare(b.time) || a.hall.localeCompare(b.hall));
};
/** The same film in halls the app has no model of. */
export const asideOn = (day: string, cinema: CinemaId, film: string) => (posted(day, cinema)?.aside ?? []).filter((s) => s.film === film).sort((a, b) => a.time.localeCompare(b.time));

export function findShow(id: string, now = Date.now()): Show | undefined {
  const day = id.slice(0, 10); const today = addisDay(now);
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < today || day >= addDays(today, DAYS_AHEAD)) return;
  const hall = hallOf(id.split('_')[2]); return hall && showsOn(day, hall.cinema).find((s) => s.id === id);
}
/** Booking closes ten minutes into the film. */
export const isOpen = (s: Show, now = Date.now()) => showStart(s.day, s.time) + 10 * 60e3 > now;

/** Days with posted times: today drops out once its last film has started. Empty when the cinema has posted nothing ahead. */
export function openDays(cinema: CinemaId = 'century', now = Date.now()) {
  const t = addisDay(now);
  return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(t, i)).filter((d) => showsOn(d, cinema).some((s) => isOpen(s, now)));
}
/** What a cinema shows on a day, in the order of the shared list. */
export const filmsAt = (day: string, cinema: CinemaId) => { const on = new Set(showsOn(day, cinema).map((s) => s.film)); return FILMS.filter((f) => on.has(f.id)); };

/** The cinema's own channel, and the post a day's times came from. */
export const channelOf = (cinema: CinemaId) => `https://t.me/${times.cinemas[cinema]?.channel ?? ''}`;
export const sourceOf = (day: string, cinema: CinemaId) => { const p = posted(day, cinema); return p && { link: `${channelOf(cinema)}/${p.post}`, at: Date.parse(p.at), split: !!p.split }; };
/** A post for today or later whose times could not be read for certain. */
export const unreadAt = (cinema: CinemaId, now = Date.now()) => { const t = addisDay(now); return Object.keys(times.cinemas[cinema]?.days ?? {}).filter((d) => d >= t && posted(d, cinema)!.unread).sort().map((d) => sourceOf(d, cinema)!)[0]; };
/** On at a cinema now or on a posted day ahead. A film nobody shows any more drops out by itself. */
export const showing = (now = Date.now()) => { const on = new Set(CINEMAS.flatMap((c) => openDays(c.id, now).flatMap((d) => showsOn(d, c.id).filter((s) => isOpen(s, now)).map((s) => s.film)))); return FILMS.filter((f) => on.has(f.id)); };
/** Announced and not on yet, soonest known day first. */
export const coming = (now = Date.now()) => { const on = new Set(showing(now).map((f) => f.id)), t = addisDay(now); return FILMS.filter((f) => f.soon && !on.has(f.id) && !times.shown.includes(f.id) && !(f.soon.day && f.soon.day < t)).sort((a, b) => (a.soon!.day ?? '9').localeCompare(b.soon!.day ?? '9')); };

/** What became of a showing somebody holds a ticket for. `none`: nothing new has been posted about that day. */
export type Standing = { state: 'same' | 'none' | 'gone' | 'unsure' } | { state: 'moved'; to: Show };
export function standing(s: Show): Standing {
  const p = posted(s.day, s.cinema); if (!p) return { state: 'none' }; if (p.unread) return { state: 'unsure' }; const film = showsOn(s.day, s.cinema).filter((x) => x.film === s.film); if (film.some((x) => x.id === s.id)) return { state: 'same' };
  const min = (x: Show) => Math.abs(showStart(x.day, x.time) - showStart(s.day, s.time)); const at = film.filter((x) => x.time === s.time); if (at.length && p.split) return { state: 'same' };
  const to = [...film].sort((a, b) => min(a) - min(b) || Number(b.hall === s.hall) - Number(a.hall === s.hall))[0]; return to ? { state: 'moved', to } : p.aside.some((x) => x.film === s.film) ? { state: 'unsure' } : { state: 'gone' };
}
