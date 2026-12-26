/** Every film on one page: a day, a few ways to narrow it, and pictures. */
import type { App } from '../app';
import { el } from './dom';
import { slider } from './glass';
import { named, still } from './picture';
import { dayShort, kindOf, whenNext } from './sky';
import { fx, wake } from '../sound';
import { lang, tc } from '../lib/i18n';
import { addDays, addisDay, dateLabel } from '../lib/time';
import { board, daysOf, page, places, taste, wants, type Reel, type Want } from '../lib/films';
import { FILMS } from '../lib/programme';

/** A week of days at most, under one sliding lens. */
export function dayStrip(days: string[], at: () => string, pick: (d: string) => void) {
  const L = tc(), today = addisDay(), row = el('div', { class: 'days few', role: 'group', 'aria-label': L.days }, days.map((d) => { const l = dateLabel(d, lang); return el('button', { onclick: () => pick(d) }, el('small', {}, d === today ? L.today : d === addDays(today, 1) ? L.tomorrow : l.week), el('b', {}, l.num)); }));
  const kids = [...row.children], slide = slider(row, () => Math.max(0, days.indexOf(at())), (i) => pick(days[i])); return { row, mark: () => { kids.forEach((c, i) => c.setAttribute('aria-pressed', String(days[i] === at()))); slide(); } };
}
export function vFilms(app: App) {
  const L = tc(), now = Date.now(), b = board(now), t = taste.read(), days = daysOf([...b.values()].flat()).slice(0, 7), can = wants(FILMS, b, now); if (!can.includes(app.filter)) app.filter = can[0] ?? 'now'; let shown = days[0] ?? addisDay(now);
  const chips = el('div', { class: 'chips', role: 'group', 'aria-label': L.films }, can.length > 1 && can.map((w) => el('button', { class: 'chip', onclick: () => pick(w) }, L.want[w]))), body = el('div', { class: 'wall' });
  const tile = (f: Reel, day?: string) => { const shows = day ? b.get(f.id)!.filter((s) => s.day === day) : [], at = places(shows).length; return el('button', { class: 'tile' + (shows.length ? '' : ' later'), 'aria-label': [named(f), shows.length ? `${whenNext(shows[0])}, ${L.at(at)}` : f.soon?.day ? L.opens(dayShort(f.soon.day)) : L.soon].join(', '), onclick: (e: Event) => app.openFilm(f, (e.currentTarget as HTMLElement).firstElementChild!) }, still(f), el('b', {}, named(f)), el('small', {}, shows.length ? whenNext(shows[0]) : f.soon?.day ? L.opens(dayShort(f.soon.day)) : kindOf(f)), at > 1 && el('small', {}, L.at(at))); };
  const fill = () => {
    const p = page(FILMS, b, app.filter, app.filmDay ?? shown, now, t); shown = p.day; [...chips.children].forEach((c, i) => c.setAttribute('aria-pressed', String(can[i] === app.filter))); strip.row.hidden = !p.list.length || days.length < 2; strip.mark();
    body.replaceChildren(...[p.list.length > 0 && el('div', { class: 'tiles' }, p.list.map((f) => tile(f, p.day))), p.soon.length > 0 && p.list.length > 0 && el('h2', {}, L.soon), p.soon.length > 0 && el('div', { class: 'tiles' }, p.soon.map((f) => tile(f))), !p.list.length && !p.soon.length && el('p', { class: 'none' }, L.none)].filter((x) => x) as Node[]);
  };
  const pick = (w: Want) => { if (w === app.filter) return; wake(); fx.tick(); app.filter = w; fill(); sheet.scrollTop = 0; }, strip = dayStrip(days, () => shown, (d) => { if (d === shown) return; wake(); fx.tick(); app.filmDay = d; fill(); sheet.scrollTop = 0; });
  const sheet = el('section', { class: 'sheet' }, el('h1', {}, L.films), el('div', { class: 'sieve' }, chips, strip.row), body); fill(); const y = app.filmsY; sheet.addEventListener('scroll', () => { if (sheet.isConnected) app.filmsY = sheet.scrollTop; }, { passive: true }); requestAnimationFrame(() => { sheet.scrollTop = y; });
  // pulled down at the very top, the page goes back to being a shelf
  let y0 = 0, held = false; sheet.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; held = sheet.scrollTop <= 0 && !strip.row.contains(e.target as Node); }, { passive: true }); sheet.addEventListener('touchmove', (e) => { if (!held) return; const d = e.touches[0].clientY - y0; if (d < 0) held = false; sheet.style.transform = d > 0 ? `translateY(${(d * 0.35).toFixed(1)}px)` : ''; }, { passive: true }); const end = (e: TouchEvent) => { if (!held) return; held = false; sheet.style.transform = ''; if (e.type === 'touchend' && e.changedTouches[0].clientY - y0 > 110) app.back(); }; sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
  return el('main', { class: 'over' }, el('i', { class: 'skin' }), app.top({ back: true, tools: true }), sheet);
}
