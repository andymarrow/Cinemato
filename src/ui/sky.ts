/** High above Addis: touch a film and the cinemas showing it light up, each with its next time. */
import type { App } from '../app';
import { el } from './dom';
import { fx, wake } from '../sound';
import { lang, t, tc } from '../lib/i18n';
import { timeLabel } from '../lib/time';
import { dayWord, nextShow, whereOn } from '../lib/next';
import { spread } from '../lib/above';
import { FILMS, type Film, type Show } from '../lib/programme';
import { CINEMAS } from '../lib/layout';

/** Which of a trailer's three published moments shows best on a small upright picture. */ const MOMENT: Record<string, number> = { mayaye: 1 }, /** Words burnt into the foot of the picture stay out of it. */ CUT: Record<string, number> = { mayaye: 0.8 };
const SHORT: Record<string, string> = { doomsday: 'Avengers', jumanji: 'Jumanji', birds: 'Angry Birds', mayaye: 'Mayaye', kifle: 'Yekifle Tarik' };
const named = (f: Film) => (lang === 'am' && f.am) || f.title, short = (f: Film) => (lang === 'am' && f.am) || SHORT[f.id] || f.title;
export const clock = (s: Show) => { const c = timeLabel(s.time, lang); return lang === 'am' ? `${c.part} ${c.clock}` : `${c.clock} ${c.part}`; };
/** "Tomorrow 12:00 PM": the day is only left out when it is today. */
export const whenNext = (s: Show) => [dayWord(s.day, lang), clock(s)].filter(Boolean).join(' ');

/** A picture from the film's own trailer, fetched live and never kept. Without a connection the title stands alone. */
function still(f: Film) {
  const n = MOMENT[f.id] ?? 2, i = el('i', { class: 'still' }), im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = () => { if (im.naturalWidth < 200) return; const k = (f.keep?.[1] ?? 0.742) * 0.75 * (CUT[f.id] ?? 1); i.style.backgroundImage = `url(${im.src})`; i.style.backgroundSize = `auto ${(102 / k).toFixed(1)}%`; if (CUT[f.id]) i.style.backgroundPosition = '50% 38%'; i.classList.add('in'); };
  im.onerror = () => { im.onerror = null; im.src = `https://i.ytimg.com/vi/${f.trailer}/hq${n}.jpg`; }; im.src = `https://i.ytimg.com/vi/${f.trailer}/sd${n}.jpg`; return i;
}

export function vSky(app: App) {
  const L = tc(), st = app.stage, layer = el('div', { class: 'marks' }), NS = 'http://www.w3.org/2000/svg', stems = document.createElementNS(NS, 'svg'); stems.setAttribute('class', 'stems'); stems.setAttribute('aria-hidden', 'true'); layer.append(stems);
  const head = el('h1', {}), sub = el('p', { class: 'meta' }); let shows = new Map<string, Show>();
  const tags = CINEMAS.map((c) => { const name = el('b', {}), when = el('small', {}), e = el('button', { class: 'mark-tag', onclick: () => app.goTo(c, shows.get(c.id)) }, name, when), stem = document.createElementNS(NS, 'path'); stems.append(stem); return { c, e, name, when, stem, x: 0, y: 0, w: 0, h: 44, on: false }; });
  layer.append(...tags.map((x) => x.e)); const films = FILMS.filter((f) => whereOn(f.id).length);
  const row = el('div', { class: 'reels', role: 'group', 'aria-label': L.films }, films.map((f) => el('button', { class: 'film', style: `--film:${f.tint}`, 'aria-label': named(f), onclick: () => choose(f) }, still(f), el('span', {}, short(f)))));
  const fill = (dir = 0) => {
    const f = films.find((x) => x.id === app.wish); shows = new Map((f ? whereOn(f.id) : CINEMAS.flatMap((c) => nextShow(c.id) ?? [])).map((s) => [s.cinema, s]));
    head.replaceChildren(el('span', {}, f ? named(f) : L.seven)); head.className = (dir ? 'in-r ' : '') + (f && named(f).length > 17 ? 'long' : ''); sub.textContent = f ? [f.minutes && t().mins(f.minutes), f.genre && t().genre[f.genre]].filter(Boolean).join('   ') : L.place; [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(films[i] === f))); row.classList.toggle('some', !!f);
    for (const g of tags) { const s = shows.get(g.c.id); g.on = !f || !!s; g.name.textContent = lang === 'am' ? g.c.am : g.c.short ?? g.c.name; g.when.textContent = f && s ? whenNext(s) : lang === 'am' ? g.c.areaAm : g.c.area; g.e.classList.toggle('off', !g.on); g.e.classList.toggle('lit', !!f); g.e.tabIndex = g.on ? 0 : -1; g.e.setAttribute('aria-hidden', String(!g.on)); g.w = 0; }
    layer.style.setProperty('--film', f ? f.tint : '#fff'); st.city.light(f ? [...shows.keys()] as never : null, f?.tint);
  };
  const choose = (f: Film) => { wake(); app.wish = app.wish === f.id ? undefined : f.id; if (app.wish) app.take(f); const lit = app.wish ? whereOn(f.id).length : 0; for (let i = 0; i < lit; i++) fx.lamp(i); if (!lit) fx.tick(); fill(1); };
  fill(); let ready = 0;
  /** Tags hang over their buildings and give way to each other; a thin line shows whose they are. */
  app.pins = () => {
    if (app.busy) return; const fr = st.free, on = tags.filter((g) => g.on), box = { x: fr.x + 10, y: Math.max(fr.y, 64), w: fr.w - 20, h: 0 }; box.h = fr.y + fr.h - 8 - box.y; for (const g of tags) if (!g.w) { g.w = Math.max(44, g.e.offsetWidth); g.h = Math.max(44, g.e.offsetHeight); }
    const at = on.map((g) => { const p = st.roof(g.c.id); return { ...p, w: g.w, h: g.h }; }), p = spread(at, box, 18, 6); stems.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`); const k = ready++ < 3 || st.reduced ? 1 : 0.22;
    on.forEach((g, i) => { g.x += (p[i].x - g.x) * k; g.y += (p[i].y - g.y) * k; g.e.style.transform = `translate(${(g.x - g.w / 2).toFixed(1)}px, ${(g.y - g.h / 2).toFixed(1)}px)`; const a = at[i], inside = Math.abs(a.x - g.x) < g.w / 2 && Math.abs(a.y - g.y) < g.h / 2; const down = a.y > g.y, sx = Math.max(g.x - g.w / 2 + 16, Math.min(g.x + g.w / 2 - 16, a.x)), sy = Math.abs(a.y - g.y) < g.h / 2 + 2 ? g.y : g.y + (down ? 1 : -1) * (g.h / 2 - 1); g.stem.setAttribute('d', inside ? '' : `M${(Math.abs(a.y - g.y) < g.h / 2 + 2 ? g.x + (Math.sign(a.x - g.x) * g.w) / 2 : sx).toFixed(1)} ${sy.toFixed(1)}L${a.x.toFixed(1)} ${a.y.toFixed(1)}`); });
    for (const g of tags) g.stem.classList.toggle('off', !g.on); layer.classList.toggle('ready', !st.flying || ready > 40);
  };
  return el('main', { class: 'over-city' }, app.spin({ out: undefined, deep: () => app.dropTo() }), layer, app.top({ tools: true }), el('section', { class: 'slab films' }, el('div', { class: 'head' }, el('div', { class: 'title' }, head), sub), row), app.credit());
}
