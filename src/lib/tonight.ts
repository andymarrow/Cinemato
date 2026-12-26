import { saved, type Booking } from './booking.ts';
import { filmOf } from './programme.ts';
import { showStart, type Lang } from './time.ts';
import type { Cinema } from './layout.ts';

const MIN = 60e3, HOUR = 60 * MIN;
export const startOf = (b: Booking) => showStart(b.show.day, b.show.time);
/** When people come out again: the film, or two hours when its length is not known, after ten minutes of trailers. */
export const endOf = (b: Booking) => startOf(b) + ((filmOf(b.show.film)?.minutes ?? 110) + 10) * MIN;

/** early: get there. soon: find your chair. now: show the ticket. */
export type When = 'early' | 'soon' | 'now';
export interface Tonight { ticket: Booking; stage: When; /** Minutes until the film, 0 once it has begun. */ minutes: number }
/** The ticket for the next twelve hours, if there is one, and how far off it is. */
export function tonight(now = Date.now(), all: Booking[] = saved()): Tonight | null {
  const b = all.filter((x) => startOf(x) - now <= 12 * HOUR && endOf(x) > now).sort((x, y) => startOf(x) - startOf(y))[0]; if (!b) return null;
  const left = startOf(b) - now; return { ticket: b, stage: left <= 0 ? 'now' : left <= 45 * MIN ? 'soon' : 'early', minutes: Math.max(0, Math.ceil(left / MIN)) };
}
/** "In 2 h 10". */
export function inWords(minutes: number, lang: Lang) {
  const h = Math.floor(minutes / 60), m = minutes % 60; if (lang === 'am') return `${[h && `${h} ሰዓት`, m && `${m} ደቂቃ`].filter(Boolean).join(' ከ')} ቀርቶታል`; return h ? `In ${h} h${m ? ` ${m}` : ''}` : `In ${m} min`;
}

/** What is still to come, soonest first. What is over, latest first: evenings that happened, and previews that never did. */
export function sorted(all: Booking[], now = Date.now()) {
  const over = (b: Booking) => endOf(b) + 2 * HOUR < now; const last = all.filter(over).sort((a, b) => startOf(b) - startOf(a));
  return { next: all.filter((b) => !over(b)).sort((a, b) => startOf(a) - startOf(b)), evenings: last.filter((b) => !b.preview), previews: last.filter((b) => b.preview) };
}

/** Hands the way there to the phone's own map. */
export function mapLink(c: Cinema, android: boolean) { const at = `${c.at[1]},${c.at[0]}`; return android ? `geo:0,0?q=${at}(${encodeURIComponent(c.name)})` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(at)}`; }

const esc = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n'); const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
/** Long lines are folded at 75 bytes, never inside a letter. */
const fold = (s: string) => { const out: string[] = []; let line = '', n = 0; for (const c of s) { const k = new TextEncoder().encode(c).length; if (n + k > 74) { out.push(line); line = ' '; n = 1; } line += c; n += k; } return [...out, line].join('\r\n'); };
/** One evening, for any calendar, with a nudge an hour and a half before. */
export function calendar(b: Booking, o: { title: string; place: string; note: string }, now = Date.now()) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cinemato//EN', 'BEGIN:VEVENT', `UID:${b.code}@cinemato`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(startOf(b))}`, `DTEND:${stamp(endOf(b))}`, `SUMMARY:${esc(o.title)}`, `LOCATION:${esc(o.place)}`, `DESCRIPTION:${esc(o.note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT90M', `DESCRIPTION:${esc(o.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
/** The day a film opens, as an all-day note for any calendar. */
export const opening = (id: string, day: string, title: string, note: string, now = Date.now()) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cinemato//EN', 'BEGIN:VEVENT', `UID:film-${id}@cinemato`, `DTSTAMP:${stamp(now)}`, `DTSTART;VALUE=DATE:${day.replaceAll('-', '')}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT9H', `DESCRIPTION:${esc(title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
