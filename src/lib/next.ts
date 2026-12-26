/** What is on next, and on which day. A time without its day is a promise nobody can keep. */
import { addDays, addisDay, showStart, type Lang } from './time.ts';
import { DAYS_AHEAD, isOpen, showsOn, type Show } from './programme.ts';
import { CINEMAS, type CinemaId } from './layout.ts';

const EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], AM = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];

/** The first showing still open at a cinema, of one film if you name it, however many days ahead that is. */
export function nextShow(cinema: CinemaId, now = Date.now(), film?: string): Show | undefined {
  const t = addisDay(now); for (let i = 0; i < DAYS_AHEAD; i++) { const s = showsOn(addDays(t, i), cinema).find((x) => (!film || x.film === film) && isOpen(x, now)); if (s) return s; }
}
/** Nothing for today, "Tomorrow", or the weekday. Past midnight, today already means the new day. */
export function dayWord(day: string, lang: Lang, now = Date.now()) {
  const t = addisDay(now); if (day === t) return ''; if (day === addDays(t, 1)) return lang === 'am' ? 'ነገ' : 'Tomorrow'; return (lang === 'am' ? AM : EN)[new Date(day + 'T00:00Z').getUTCDay()];
}
/** Where a film is on: its next showing at each cinema that has it, soonest first. */
export const whereOn = (film: string, now = Date.now()) => CINEMAS.flatMap((c) => { const s = nextShow(c.id, now, film); return s ? [s] : []; }).sort((a, b) => showStart(a.day, a.time) - showStart(b.day, b.time));
