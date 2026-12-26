/** Glass behaviour: light bends at the rim, a lens slides between choices, surfaces answer the finger. */
import { el } from './dom';

const NS = 'http://www.w3.org/2000/svg';
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** Only this engine can bend what lies behind an element. Others get plain frosted glass from the stylesheet. */
const bends = /Chrom(e|ium)\//.test(navigator.userAgent) && !matchMedia('(prefers-reduced-transparency: reduce)').matches;
let defs: SVGSVGElement | undefined; const made = new Map<string, string>();

/** A picture of which way light leans at every point of a rounded shape: flat in the middle, steep at the rim. */
function rim(w: number, h: number, r: number, depth: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; const im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const px = i + 0.5 - w / 2, py = j + 0.5 - h / 2; const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r); const ox = Math.max(qx, 0), oy = Math.max(qy, 0), o = Math.hypot(ox, oy);
    const d = r - o - Math.min(Math.max(qx, qy), 0); let nx = 0, ny = 0; if (o > 0) { nx = (ox / o) * Math.sign(px); ny = (oy / o) * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
    const t = Math.max(0, 1 - Math.max(d, 0) / depth); const m = 1 - Math.sqrt(1 - t * t * 0.98); const k = (j * w + i) * 4; im.data[k] = 128 - nx * m * 127; im.data[k + 1] = 128 - ny * m * 127; im.data[k + 2] = 128; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c.toDataURL();
}
/** Turns an element into a lens. `soft` frosts it as well. */
export function lens(e: HTMLElement, soft = 0, depth = 14, power = 46) {
  if (!bends) return; const w = Math.round(e.offsetWidth), h = Math.round(e.offsetHeight); if (w < 8 || h < 8) return;
  const r = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, w / 2, h / 2); const key = [w, h, r, soft, depth, power].join('_'); let id = made.get(key);
  if (!id) {
    if (!defs) { defs = document.createElementNS(NS, 'svg'); defs.setAttribute('style', 'position:fixed;width:0;height:0'); defs.setAttribute('aria-hidden', 'true'); document.body.append(defs); }
    id = 'lens' + made.size; made.set(key, id); const mk = (n: string, a: Record<string, string | number>, to: Element) => { const q = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) q.setAttribute(k, String(v)); to.append(q); return q; };
    const f = mk('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs);
    mk('feImage', { href: rim(w, h, r, depth), x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'm' }, f); if (soft) mk('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: soft, result: 's' }, f);
    mk('feDisplacementMap', { in: soft ? 's' : 'SourceGraphic', in2: 'm', scale: power, xChannelSelector: 'R', yChannelSelector: 'G' }, f);
  }
  e.style.setProperty('--lens', `url(#${id})`); e.classList.add('bent');
}
/** Bends every small glass control in a view. */
export function polish(v: HTMLElement) { v.querySelectorAll<HTMLElement>('.orb, .pill').forEach((e) => lens(e, 3)); }

/** A row of choices with one lens sliding over it. Tap, or hold and slide. */
export function slider(host: HTMLElement, at: () => number, pick: (i: number) => void) {
  const thumb = el('i', { class: 'thumb' }); host.classList.add('slider'); host.append(thumb); const kids = () => [...host.children].filter((x) => x !== thumb) as HTMLElement[];
  let x = 0, v = 0, to = 0, w = 0, run = 0, last = 0, drag = false, grab = 0;
  const put = () => { const s = Math.min(0.22, Math.abs(v) / 5200); thumb.style.transform = `translateX(${x.toFixed(2)}px) scale(${(1 + s + (drag ? 0.06 : 0)).toFixed(4)}, ${(1 - s * 0.55 + (drag ? 0.1 : 0)).toFixed(4)})`; };
  const step = (n: number) => { const dt = Math.min(0.032, (n - last) / 1000 || 0.016); last = n; const k = drag ? 900 : 340, c = drag ? 52 : 25; for (let i = 0; i < 4; i++) { v += ((to - x) * k - v * c) * (dt / 4); x += v * (dt / 4); } put(); if (Math.abs(to - x) < 0.2 && Math.abs(v) < 4 && !drag) { x = to; v = 0; run = 0; put(); host.classList.remove('moving'); return; } run = requestAnimationFrame(step); };
  // the lens only bends light on the move, so resting text stays crisp
  const move = (jump = false) => { const k = kids()[at()]; if (!k) return; w = k.offsetWidth; thumb.style.width = w + 'px'; thumb.hidden = false; if (!drag) to = k.offsetLeft; if (jump || still.matches) { x = to; v = 0; put(); return; } if (!run) { host.classList.add('moving'); last = performance.now(); run = requestAnimationFrame(step); } };
  new ResizeObserver(() => { move(true); lens(thumb, 0, 13, 34); }).observe(host);
  const near = (px: number) => { let b = 0, bd = 1e9; kids().forEach((k, i) => { const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - px); if (d < bd) { bd = d; b = i; } }); return b; };
  host.addEventListener('pointerdown', (e) => { const px = e.clientX - host.getBoundingClientRect().left; e.stopPropagation(); grab = e.pointerId; host.setPointerCapture(grab); drag = true; host.classList.add('held'); const i = near(px); if (i !== at()) pick(i); to = kids()[at()]?.offsetLeft ?? 0; move(); });
  host.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== grab) return; const px = e.clientX - host.getBoundingClientRect().left; const k = kids(); to = Math.max(k[0].offsetLeft, Math.min(k[k.length - 1].offsetLeft, px - w / 2)); const i = near(px); if (i !== at()) pick(i); });
  const up = (e: PointerEvent) => { if (e.pointerId !== grab) return; drag = false; grab = -1; host.classList.remove('held'); move(); }; host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  return move;
}

/** One panel for the whole app: it changes shape from step to step instead of being swapped. */
export function morph(slab: HTMLElement, was?: DOMRect) {
  const skin = slab.querySelector<HTMLElement>(':scope > .skin'); if (!skin || still.matches) return;
  slab.classList.add('swift'); const calm = () => slab.classList.remove('swift'); // frosted glass is dear while it moves
  if (!was) { slab.classList.add('enter'); slab.addEventListener('animationend', (e) => { if (e.target === slab) calm(); }); return; }
  const n = slab.getBoundingClientRect(); slab.classList.add('morph');
  skin.animate([{ left: was.left - n.left + 'px', top: was.top - n.top + 'px', width: was.width + 'px', height: was.height + 'px' }, { left: '0px', top: '0px', width: n.width + 'px', height: n.height + 'px' }], { duration: 620, easing: getComputedStyle(slab).getPropertyValue('--spring').trim() || 'ease-out' }).finished.then(calm, calm);
}

/** Light gathers where a finger touches glass. */
export function touchLight() {
  addEventListener('pointerdown', (e) => { const b = (e.target as Element).closest?.<HTMLElement>('.cta, .orb, .pane, .plain, .pill, .cell'); if (!b) return; const r = b.getBoundingClientRect(); b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px'); }, { passive: true, capture: true });
}
