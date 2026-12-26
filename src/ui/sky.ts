/** High above Addis: a shelf of films, and the cinemas showing the one in the middle light up, each with its next time. */
import type { App } from '../app';
import { el, icon } from './dom';
import { named, still } from './picture';
import { fx, wake } from '../sound';
import { lang, t, tc } from '../lib/i18n';
import { dateLabel, timeLabel } from '../lib/time';
import { dayWord, nextShow } from '../lib/next';
import { spread } from '../lib/above';
import { board, left, places, shelf, taste, type Reel } from '../lib/films';
import { FILMS, filmOf, type Show } from '../lib/programme';
import { CINEMAS } from '../lib/layout';

export const clock = (s: Show) => { const c = timeLabel(s.time, lang); return lang === 'am' ? `${c.part} ${c.clock}` : `${c.clock} ${c.part}`; };
/** "Tomorrow 12:00 PM": the day is only left out when it is today. */
export const whenNext = (s: Show) => [dayWord(s.day, lang), clock(s)].filter(Boolean).join(' ');
/** "1 Jan", for a film that is not here yet. */
export const dayShort = (day: string) => { const d = dateLabel(day, lang); return lang === 'am' ? `${d.month} ${d.num}` : `${d.num} ${d.month}`; };
export const kindOf = (f: Reel) => (f.kind === 'play' ? t().play : f.genre && t().genre[f.genre]);

export function vSky(app: App) {
  const L = tc(), st = app.stage, layer = el('div', { class: 'marks' }), NS = 'http://www.w3.org/2000/svg', stems = document.createElementNS(NS, 'svg'); stems.setAttribute('class', 'stems'); stems.setAttribute('aria-hidden', 'true'); layer.append(stems);
  const b = board(), { top, rest, soon } = shelf(FILMS, b, Date.now(), taste.read()), films = [...top, ...rest, ...soon], on = top.length + rest.length, carry = left.last(); if (!films.some((f) => f.id === app.wish)) app.wish = undefined;
  let shows = new Map<string, Show>(), mine = 0, touched = false; const chosen = () => films.find((x) => x.id === app.wish), open = (f: Reel) => app.openFilm(f, cards[films.indexOf(f)].firstElementChild!);
  const head = el('h1', {}), sub = el('p', { class: 'meta' }), title = el('button', { class: 'title', onclick: () => { const f = chosen(); if (f) open(f); } }, head, sub);
  const tags = CINEMAS.map((c) => { const name = el('b', {}), when = el('small', {}), e = el('button', { class: 'mark-tag', onclick: () => app.goTo(c, shows.get(c.id)) }, name, when), stem = document.createElementNS(NS, 'path'); stems.append(stem); return { c, e, name, when, stem, x: 0, y: 0, w: 0, h: 44, on: false }; });
  layer.append(...tags.map((x) => x.e));
  const cards = films.map((f, i) => { const now = i < on, day = f.soon?.day; return el('button', { class: 'film' + (i < top.length ? ' first' : now ? '' : ' later'), style: `--film:${f.tint}`, 'aria-label': [named(f), now ? whenNext(b.get(f.id)![0]) : day ? L.opens(dayShort(day)) : L.soon].join(', '), onclick: () => tap(f) }, still(f), !now && day && el('em', {}, dayShort(day)), el('span', {}, named(f))); });
  const marks = cards.map(() => el('s', {})), part = (name: string, l: HTMLElement[], cls = '') => l.length > 0 && el('section', { class: 'part ' + cls, 'aria-label': name }, el('h2', {}, el('span', {}, name)), el('div', {}, l));
  const row = el('div', { class: 'reels', role: 'group', 'aria-label': L.films }, marks, carry && part(L.carry, [el('button', { class: 'carry', onclick: () => app.carryOn(carry) }, icon('ticket'), el('b', {}, clock(carry.at)), el('small', {}, named(filmOf(carry.at.film))))]), part(L.now, cards.slice(0, on)), part(L.soon, cards.slice(on), 'later'));
  /** The film in the middle is the one the city shows. Near both ends the middle leans outwards, so the first and the last get their turn too. */
  const line = (s: number) => { const W = row.clientWidth, max = row.scrollWidth - W, h = Math.min(W / 2, max / 2) || 1; return s + (s < h ? (W / 2) * (s / h) : s > max - h ? W / 2 + (W / 2) * ((s - max + h) / h) : W / 2); };
  const mid = (i: number) => { const r = cards[i].getBoundingClientRect(); return r.left - row.getBoundingClientRect().left + row.scrollLeft + r.width / 2; };
  const spot = (i: number) => { let a = 0, z = Math.max(0, row.scrollWidth - row.clientWidth); const m = mid(i); for (let n = 0; n < 16; n++) { const c = (a + z) / 2; if (line(c) < m) a = c; else z = c; } return (a + z) / 2; };
  const measure = () => { const at = cards.map((_, i) => spot(i)); marks.forEach((m, i) => (m.style.left = (i ? at[i] : 0).toFixed(1) + 'px')); row.classList.toggle('short', row.scrollWidth <= row.clientWidth + 2); };
  const fill = (dir = 0) => {
    const f = chosen(), up = f && !b.get(f.id)?.length ? f.soon : undefined, at = up && new Set<string>(up.at); shows = new Map(up ? [] : (f ? places(b.get(f.id)) : CINEMAS.flatMap((c) => nextShow(c.id) ?? [])).map((s) => [s.cinema, s]));
    head.replaceChildren(el('span', {}, f ? named(f) : L.seven)); if (f) head.append(icon('right')); head.className = (dir > 0 ? 'in-r ' : dir < 0 ? 'in-l ' : '') + (f && named(f).length > 34 ? 'longer' : f && named(f).length > 13 ? 'long' : ''); title.disabled = !f;
    sub.textContent = !on && !f ? L.none : !f ? L.place : (up ? [up.day ? L.opens(dayShort(up.day)) : L.soon, kindOf(f)] : [f.minutes && t().mins(f.minutes), kindOf(f)]).filter(Boolean).join('   '); cards.forEach((c, i) => c.setAttribute('aria-pressed', String(films[i] === f))); row.classList.toggle('some', !!f); back.hidden = !f; credit.classList.toggle('beside', !!f);
    for (const g of tags) { const s = shows.get(g.c.id); g.on = !f || !!s || !!at?.has(g.c.id); g.name.textContent = lang === 'am' ? g.c.am : g.c.short ?? g.c.name; g.when.textContent = f && s ? whenNext(s) : at ? (up!.day ? dayShort(up!.day) : L.soon) : lang === 'am' ? g.c.areaAm : g.c.area; g.e.classList.toggle('off', !g.on); g.e.classList.toggle('lit', !!s && !!f); g.e.tabIndex = g.on ? 0 : -1; g.e.setAttribute('aria-hidden', String(!g.on)); g.w = 0; }
    layer.style.setProperty('--film', f ? f.tint : '#fff'); st.city.light(f ? [...(at ?? shows.keys())] as never : null, f?.tint);
  };
  const lit = (f?: Reel, loud = true) => { const was = films.findIndex((x) => x.id === app.wish), i = f ? films.indexOf(f) : -1; app.wish = f?.id; if (f && b.get(f.id)?.length) app.take(f); fill(f ? (i >= was ? 1 : -1) : 0); const n = f && loud ? places(b.get(f.id)).length : 0; for (let k = 0; k < n; k++) fx.lamp(k); if (!n) fx.tick(); };
  const slideTo = (i: number, now = false) => { mine = performance.now() + (now ? 300 : 900); row.scrollTo({ left: spot(i), behavior: now || st.reduced ? 'auto' : 'smooth' }); };
  /** The first touch lights the city, the second opens the film. */
  const tap = (f: Reel) => { if (performance.now() - swiped < 80) return; wake(); if (app.wish === f.id) { open(f); return; } lit(f); slideTo(films.indexOf(f)); };
  let quick = 0, swiped = -1e9; const follow = () => { if (performance.now() < mine || !touched) return; const x = line(row.scrollLeft); let k = -1, d = 1e9; cards.forEach((_, i) => { const e = Math.abs(mid(i) - x); if (e < d) { d = e; k = i; } }); const f = films[k]; if (f && f.id !== app.wish) lit(f, false); };
  row.addEventListener('scroll', () => { app.shelfX = row.scrollLeft; if (!quick) quick = window.setTimeout(() => { quick = 0; follow(); }, 90); }, { passive: true }); for (const n of ['pointerdown', 'wheel', 'touchstart']) row.addEventListener(n, () => { if (!touched) row.style.scrollSnapType = ''; touched = true; mine = 0; }, { passive: true }); row.style.scrollSnapType = 'none';
  row.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); row.scrollBy({ left: e.deltaY }); } }, { passive: false });
  const back = el('button', { class: 'ib orb', 'aria-label': t().a.back, onclick: () => app.back() }, icon('back')), credit = app.credit(), bar = app.top({ tools: true }); bar.prepend(back);
  const every = el('button', { class: 'pill every', onclick: () => app.openFilms() }, icon('grid'), el('span', {}, L.allFilms)), panel = el('section', { class: 'slab films' + (films.length === 1 ? ' one' : '') }, films.length > 0 && el('i', { class: 'grip', onclick: () => app.openFilms() }), el('div', { class: 'head' }, title, films.length > 0 && every), films.length > 0 && row);
  // the panel follows a finger upwards and opens into the whole page; a mouse, which cannot flick, pulls the row along
  let y0 = 0, x0 = 0, hold = -1, way: '' | 'up' | 'side' = '', from = 0; const pull = (e: PointerEvent) => {
    if (e.pointerId !== hold) return; const dy = e.clientY - y0, dx = e.clientX - x0; if (!way && Math.hypot(dx, dy) > 9) { way = Math.abs(dy) > Math.abs(dx) ? 'up' : 'side'; if (way === 'up') panel.classList.add('held'); }
    if (way === 'up') { panel.style.transform = `translateY(${(dy < 0 ? dy * 0.6 : Math.min(26, dy * 0.2)).toFixed(1)}px)`; swiped = performance.now(); } else if (way === 'side' && e.pointerType === 'mouse') { row.style.scrollSnapType = 'none'; row.scrollLeft = from - dx; swiped = performance.now(); }
  }, drop = (e: PointerEvent) => {
    if (e.pointerId !== hold) return; const up = way === 'up' && y0 - e.clientY > 44 && e.type === 'pointerup', side = way === 'side' && e.pointerType === 'mouse'; if (way) swiped = performance.now(); hold = -1; way = ''; panel.classList.remove('held'); panel.style.transform = ''; for (const n of ['pointerup', 'pointercancel']) removeEventListener(n, drop as EventListener); removeEventListener('pointermove', pull);
    if (side) { follow(); const i = films.findIndex((f) => f.id === app.wish); if (i >= 0) slideTo(i); setTimeout(() => (row.style.scrollSnapType = ''), 700); } if (up) app.openFilms();
  };
  panel.addEventListener('pointerdown', (e) => { if (!films.length || hold >= 0) return; hold = e.pointerId; y0 = e.clientY; x0 = e.clientX; from = row.scrollLeft; way = ''; for (const n of ['pointerup', 'pointercancel']) addEventListener(n, drop as EventListener); addEventListener('pointermove', pull); });
  row.addEventListener('keydown', (e) => { const i = cards.indexOf(document.activeElement as HTMLButtonElement), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1; if (i >= 0 && cards[n]) { e.preventDefault(); cards[n].focus({ preventScroll: true }); lit(films[n], false); slideTo(n); } });
  app.unlight = () => { if (!app.wish) return false; lit(undefined, false); return true; }; new ResizeObserver(() => { if (row.isConnected) measure(); }).observe(row); requestAnimationFrame(() => { measure(); const i = films.findIndex((f) => f.id === app.wish); if (i >= 0 && carry?.at.film !== app.wish) slideTo(i, true); else { mine = performance.now() + 300; row.scrollLeft = carry ? 0 : app.shelfX; } }); fill(); let ready = 0;
  /** Tags hang over their buildings and give way to each other; a thin line shows whose they are. */
  app.pins = () => {
    if (app.busy) return; const fr = st.free, on = tags.filter((g) => g.on), box = { x: fr.x + 10, y: Math.max(fr.y, 64), w: fr.w - 20, h: 0 }; box.h = fr.y + fr.h - 8 - box.y; for (const g of tags) if (!g.w) { g.w = Math.max(44, g.e.offsetWidth); g.h = Math.max(44, g.e.offsetHeight); }
    const at = on.map((g) => { const p = st.roof(g.c.id); return { ...p, w: g.w, h: g.h }; }), p = spread(at, box, 18, 6); stems.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`); const k = ready++ < 3 || st.reduced ? 1 : 0.22;
    on.forEach((g, i) => { g.x += (p[i].x - g.x) * k; g.y += (p[i].y - g.y) * k; g.e.style.transform = `translate(${(g.x - g.w / 2).toFixed(1)}px, ${(g.y - g.h / 2).toFixed(1)}px)`; const a = at[i], inside = Math.abs(a.x - g.x) < g.w / 2 && Math.abs(a.y - g.y) < g.h / 2; const down = a.y > g.y, sx = Math.max(g.x - g.w / 2 + 16, Math.min(g.x + g.w / 2 - 16, a.x)), sy = Math.abs(a.y - g.y) < g.h / 2 + 2 ? g.y : g.y + (down ? 1 : -1) * (g.h / 2 - 1); g.stem.setAttribute('d', inside ? '' : `M${(Math.abs(a.y - g.y) < g.h / 2 + 2 ? g.x + (Math.sign(a.x - g.x) * g.w) / 2 : sx).toFixed(1)} ${sy.toFixed(1)}L${a.x.toFixed(1)} ${a.y.toFixed(1)}`); });
    for (const g of tags) g.stem.classList.toggle('off', !g.on); layer.classList.toggle('ready', !st.flying || ready > 40);
  };
  return el('main', { class: 'over-city' }, app.spin({ out: undefined, deep: () => app.dropTo(), tap: () => app.unlight?.() }), layer, bar, panel, credit);
}
