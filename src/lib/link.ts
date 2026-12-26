import { hallOf, MAX_PARTY, seatsOf } from './layout.ts';
import { findShow, isOpen, openDays, showsOn, type Show } from './programme.ts';

/** The public address of the app. One setting, given when it is built: VITE_SITE_URL. Without it the app shares a picture and words, never a dead link. */
const SITE = (import.meta as { env?: Record<string, string> }).env?.VITE_SITE_URL ?? '';
/** Where links may point: the setting, or the web address we are running from, if other people can open it. */
export function home(site = SITE, here?: { protocol: string; hostname: string; origin: string; pathname: string }): string {
  if (/^https?:\/\//.test(site)) return site.replace(/[#?].*$/, ''); if (!here || here.protocol !== 'https:' || !here.hostname.includes('.') || /^[\d.]+$/.test(here.hostname)) return ''; return here.origin + here.pathname;
}
/** A link carries the showing and the seats, nothing else. They follow the #, so not even the web server sees them. */
export const linkTo = (base: string, show: string, seats: string[]) => (base ? `${base}#sit/${show}/${seats.join('-')}` : '');

export interface Invite { show: string; seats: string[] }
export function readLink(hash: string): Invite | null {
  const m = /^#sit\/(\d{4}-\d\d-\d\d_\d{4}_[A-Z]\d)\/([A-Z]\d{1,2}(?:-[A-Z]\d{1,2})*)$/.exec(hash); if (!m) return null; const h = hallOf(m[1].split('_')[2]); if (!h) return null;
  const real = new Set(seatsOf(h).map((s) => s.id)), seats = [...new Set(m[2].split('-'))]; return seats.length <= MAX_PARTY && seats.every((s) => real.has(s)) ? { show: m[1], seats } : null;
}
/** The showing a link leads to. When that one is over: the next time the same cinema shows the film, without the friend's seats. */
export function landing(i: Invite, now = Date.now()): { show: Show; friend: string[]; late: boolean } | null {
  const s = findShow(i.show, now); if (s && isOpen(s, now)) return { show: s, friend: i.seats, late: false };
  const [day, , hall] = i.show.split('_'), c = hallOf(hall).cinema, was = showsOn(day, c).find((x) => x.id === i.show); if (!was) return null;
  for (const d of openDays(c, now)) { const n = showsOn(d, c).filter((x) => x.film === was.film && isOpen(x, now)); if (n[0]) return { show: n[0], friend: [], late: true }; } return null;
}
