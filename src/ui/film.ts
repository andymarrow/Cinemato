/** One film: its trailer moving, what it is, and every posted time for it, nearest first. */
import type { App } from '../app';
import { el, icon } from './dom';
import { living, named } from './picture';
import { Trailer } from './trailer';
import { dayShort, kindOf } from './sky';
import { dayStrip } from './films';
import { canRing, ring, rung } from './bell';
import { fx, hush, soundOn, wake } from '../sound';
import { lang, t, tc, tl } from '../lib/i18n';
import { addDays, addisDay, dateLabel, timeLabel } from '../lib/time';
import { board, daysOf, places, taste } from '../lib/films';
import { asideOn, type Film } from '../lib/programme';
import { cinemaOf, hallNo, type Cinema } from '../lib/layout';
import { hourOf } from '../lib/hour';

export function vFilm(app: App, f: Film, from?: DOMRect) {
  const L = tc(), W = t(), now = Date.now(), shows = board(now).get(f.id) ?? [], days = daysOf(shows).slice(0, 7), today = addisDay(now), place = (c: Cinema) => (lang === 'am' ? c.am : c.name), area = (c: Cinema) => (lang === 'am' ? c.areaAm : c.area); let day = app.filmDay && days.includes(app.filmDay) ? app.filmDay : days[0]; taste.saw(f.id, 1);
  // the trailer: moments of it drift by until you ask for all of it
  const art = living(f), hero = el('div', { class: 'hero' }, art); let reel: Trailer | undefined; const fit = () => reel?.place(`scale(${(hero.offsetWidth / Trailer.W).toFixed(4)})`), face = (n: 'play' | 'close') => { play!.setAttribute('aria-label', n === 'play' ? L.trailer : L.stop); play!.replaceChildren(icon(n)); };
  const stop = () => { const r = reel; if (!r) return; reel = undefined; r.close(); stage.classList.remove('on'); art.classList.remove('hush'); face('play'); hush(false); };
  const play = f.trailer ? el('button', { class: 'orb play', 'aria-label': L.trailer, onclick: () => { wake(); if (reel) { stop(); return; } if (!navigator.onLine) { app.toast(W.offline); return; } taste.saw(f.id, 2); hush(true); art.classList.add('hush'); stage.classList.add('on'); reel = new Trailer(f.trailer!, lang, { start: () => {}, end: () => stop() }); hero.append(reel.el); fit(); reel.play(!soundOn()); face('close'); } }, icon('play')) : null, stage = el('div', { class: 'screen' }, hero, play);
  new ResizeObserver(() => { if (hero.isConnected) fit(); }).observe(hero); app.quiet = stop; const wide = new Set<string>();
  const lines = lang === 'am' && f.am ? [f.am] : f.lines, long = Math.max(...lines.map((x) => x.length)) > 16, meta = [f.minutes && W.mins(f.minutes), kindOf(f), f.age].filter(Boolean).join('   ');
  const to = (c: Cinema, go: () => void) => el('button', { class: 'to', onclick: go }, el('span', {}, el('b', {}, place(c)), el('small', {}, area(c))), icon('pin'));
  // every cinema with it, soonest first
  const houses = el('div', { class: 'houses' }), fill = (calm = false) => {
    const on = shows.filter((s) => s.day === day); let k = 0; strip?.mark();
    houses.replaceChildren(...places(on).map((first) => { const c = cinemaOf(first.cinema), more = asideOn(day, c.id, f.id), mine = on.filter((s) => s.cinema === c.id), few = mine.length > 6 && !wide.has(c.id) ? mine.slice(0, 5) : mine; return el('section', { class: 'house' }, to(c, () => { app.wish = f.id; app.goTo(c, first); }),
      el('div', { class: 'panes' + (calm ? ' calm' : '') }, few.map((s) => { const m = timeLabel(s.time, lang); return el('button', { class: 'pane', style: `--i:${Math.min(k++, 9)}`, onclick: () => app.seatsAt(s), onpointerdown: () => app.light.hold(hourOf(s.time)) }, el('b', {}, m.clock), el('small', {}, m.part), hallNo(s.hall) && el('span', {}, W.hall(hallNo(s.hall)!))); }), few.length < mine.length && el('button', { class: 'pane rest', 'aria-label': L.later(mine.length - few.length), onclick: () => { wide.add(c.id); fx.tick(); fill(true); } }, el('b', {}, `+${mine.length - few.length}`))), more.length > 0 && el('p', { class: 'aside-times' }, more.map((x) => { const m = timeLabel(x.time, lang); return `${x.room}  ${lang === 'am' ? `${m.part} ${m.clock}` : `${m.clock} ${m.part}`}`; }).join('   '))); }));
  }, strip = days.length > 1 ? dayStrip(days, () => day, (d) => { if (d === day) return; day = app.filmDay = d; fx.tick(); fill(true); }) : null; fill();
  // not here yet: the day, who announced it, one bell
  const soon = shows.length ? undefined : f.soon, D = soon?.day ? dateLabel(soon.day, lang) : undefined;
  const bell = soon && canRing(f, now) ? el('button', { class: 'cta mid', 'aria-pressed': String(rung(f)), onclick: async () => { const r = await ring(f, named(f), L.ringBody).catch(() => 'no' as const); bell!.setAttribute('aria-pressed', String(rung(f))); if (r === 'on') { fx.yes(); app.toast(L.ringOn(dayShort(soon.day!))); } else if (r === 'off') app.toast(tl().bellOff); else if (r === 'no') app.toast(tl().bellNo); } }, icon('bell'), el('span', {}, L.ring)) : null;
  const ahead = !shows.length && el('div', { class: 'ahead' }, D ? el('div', { class: 'leaf' }, el('small', {}, D.week), el('b', {}, D.num), el('small', {}, D.month)) : el('h2', {}, soon ? L.soon : L.none), el('ul', {}, (soon?.at ?? []).map((id) => el('li', {}, to(cinemaOf(id), () => { app.wish = undefined; app.goTo(cinemaOf(id)); })))), bell);
  const sheet = el('section', { class: 'sheet filmpage' }, stage, el('div', { class: 'facts' }, el('h1', { class: long ? 'long' : '' }, lines.map((x) => el('span', {}, x))), el('p', { class: 'meta' }, meta), strip ? strip.row : days.length === 1 && el('p', { class: 'only' }, day === today ? L.today : day === addDays(today, 1) ? L.tomorrow : `${dateLabel(day, lang).week} ${dayShort(day)}`), houses, ahead));
  const v = el('main', { class: 'over', style: `--film:${f.tint}` }, el('i', { class: 'skin' }), el('div', { class: 'crown', 'aria-hidden': 'true' }, el('b', {}, named(f))), app.top({ back: true }), sheet); sheet.addEventListener('scroll', () => v.classList.toggle('deep', sheet.scrollTop > stage.offsetHeight + 34), { passive: true });
  if (from?.width && !app.stage.reduced) requestAnimationFrame(() => { const n = hero.getBoundingClientRect(); if (!n.width) return; const k = from.width / n.width; hero.animate([{ transform: `translate(${from.left - n.left}px, ${from.top - n.top}px) scale(${k})`, clipPath: `inset(0 0 ${Math.max(0, 100 - (from.height / k / n.height) * 100)}% 0 round ${14 / k}px)` }, { transform: 'none', clipPath: 'inset(0 round 0px)' }], { duration: 520, easing: 'cubic-bezier(.16, 1, .3, 1)' }); });
  return v;
}
