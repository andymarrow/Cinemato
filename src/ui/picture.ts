/** Pictures from a film's own trailer, fetched live and never kept. A film without one, or without a connection, stands as a plain title card of ours. */
import { el } from './dom';
import { lang } from '../lib/i18n';
import { hue, type Reel } from '../lib/films';
import { thrifty } from '../lib/again';

/** Which of a trailer's three published moments shows best on a small picture. */ const MOMENT: Record<string, number> = { mayaye: 1 }, /** Words burnt into the foot of the picture stay out of it. */ CUT: Record<string, number> = { mayaye: 0.8 };
export const named = (f: Reel) => (lang === 'am' && f.am) || f.title;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const work = new WeakMap<Element, (near: boolean) => void>();
/** Only what is on the display, or about to be, is fetched and kept in memory. */
const eyes = new IntersectionObserver((l) => l.forEach((x) => work.get(x.target)?.(x.isIntersecting)), { rootMargin: '160px 160px' });

/** Puts one moment of the trailer into `e`, cut to the film itself. */
function fetchTo(e: HTMLElement, f: Reel, n: number, big: boolean, done: (ok: boolean) => void) {
  const im = new Image(), sizes = thrifty() ? ['hq'] : big ? ['maxres', 'sd', 'hq'] : ['sd', 'hq']; let i = 0; im.crossOrigin = 'anonymous'; im.decoding = 'async'; const next = () => { if (i >= sizes.length) { im.onload = im.onerror = null; done(false); return; } im.src = `https://i.ytimg.com/vi/${f.trailer}/${sizes[i++]}${n}.jpg`; };
  im.onerror = next; im.onload = () => { if (im.naturalWidth < 200) { next(); return; } const [kw, kh] = f.keep ?? [1, 0.742], k = kh * (im.naturalWidth / im.naturalHeight > 1.5 ? 1 : 0.75) * (CUT[f.id] ?? 1), box = e.offsetWidth / Math.max(1, e.offsetHeight), film = (im.naturalWidth * kw) / (im.naturalHeight * k); e.style.backgroundImage = `url(${im.src})`; e.style.backgroundSize = box > film ? `${(102 / kw).toFixed(1)}% auto` : `auto ${(102 / k).toFixed(1)}%`; if (CUT[f.id]) e.style.backgroundPosition = '50% 38%'; e.classList.add('in'); done(true); };
  next(); return () => { im.onload = im.onerror = null; im.src = ''; };
}
const sheet = (f: Reel) => el('b', { class: 'sheet-name' + (named(f).length > 22 ? ' long' : '') }, el('span', {}, named(f)));
/** A small picture for shelves and grids. The title waits underneath and shows whenever the picture cannot. */
export function still(f: Reel) {
  const shot = el('u', {}), i = el('i', { class: 'still' + (f.trailer ? '' : ' bare'), style: `--film:${hue(f)}`, 'aria-hidden': 'true' }, sheet(f), shot); if (!f.trailer) return i; let stop: (() => void) | undefined, on = false;
  work.set(i, (near) => { if (near === on) return; on = near; if (near) stop = fetchTo(shot, f, MOMENT[f.id] ?? 2, false, (ok) => { i.classList.toggle('bare', !ok); if (!ok) on = false; }); else { stop?.(); shot.classList.remove('in'); shot.style.backgroundImage = ''; } }); eyes.observe(i); return i;
}
/** The large one: the trailer's moments pass slowly, one into the next. */
export function living(f: Reel) {
  const a = el('u', {}), b = el('u', {}), i = el('i', { class: 'still large' + (f.trailer ? '' : ' bare'), style: `--film:${hue(f)}`, 'aria-hidden': 'true' }, sheet(f), a, b); if (!f.trailer) return i;
  let k = 0, n = MOMENT[f.id] ?? 2, timer = 0, was = false; const step = () => { if (was && !i.isConnected) return; was = i.isConnected; if (document.hidden || i.classList.contains('hush')) { timer = window.setTimeout(step, 1200); return; } const to = k++ % 2 ? b : a, off = to === a ? b : a; to.classList.remove('in'); fetchTo(to, f, n, innerWidth * devicePixelRatio > 700, (ok) => { if (ok) { i.classList.remove('bare'); off.classList.remove('in'); to.classList.toggle('drift', !calm.matches); } else if (k === 1) i.classList.add('bare'); n = (n % 3) + 1; clearTimeout(timer); if (!calm.matches || !ok) timer = window.setTimeout(step, ok ? 5200 : 12000); }); };
  requestAnimationFrame(step); return i;
}
