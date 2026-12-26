import { dims, seatsOf, type Hall, type Seat } from '../lib/layout';

/** The hall from above in a few strokes: the screen, the rows, your chairs. Metres. */
export function plan(h: Hall, mine: Seat[]) {
  const d = dims(h), all = seatsOf(h), per = h.blocks.reduce((a, b) => a + b, 0), w = d.width, hh = d.length; let rows = ''; const X = (v: number) => (v + w / 2).toFixed(2), z = (x: number, r: number) => (h.firstRow + r * h.rowDepth - (x * x) / (2 * h.curve)).toFixed(2);
  for (let r = 0; r < h.rows; r++) for (let b = 0, c = 0; b < h.blocks.length; c += h.blocks[b++]) { const p = all[r * per + c], q = all[r * per + c + h.blocks[b] - 1], a = p.x - h.pitch * 0.35, e = q.x + h.pitch * 0.35, m = (a + e) / 2; rows += `M${X(a)} ${z(a, r)}Q${X(m)} ${(2 * +z(m, r) - (+z(a, r) + +z(e, r)) / 2).toFixed(2)} ${X(e)} ${z(e, r)}`; }
  return { w, h: hh, rows, thick: h.rowDepth * 0.42, screen: `M${X(-h.screenW / 2)} 1.2Q${(w / 2).toFixed(2)} .3 ${X(h.screenW / 2)} 1.2`, dots: mine.map((s) => [+X(s.x), +z(s.x, s.row)]), r: Math.max(h.pitch * 0.62, Math.max(w, hh) / 34) };
}
export function planSvg(h: Hall, mine: Seat[]) {
  const NS = 'http://www.w3.org/2000/svg', p = plan(h, mine), s = document.createElementNS(NS, 'svg'), add = (n: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); s.append(e); };
  s.setAttribute('viewBox', `0 0 ${p.w.toFixed(2)} ${p.h.toFixed(2)}`); s.setAttribute('class', 'plan'); s.setAttribute('aria-hidden', 'true'); add('path', { d: p.screen, class: 'scr', 'stroke-width': p.r * 0.7 }); add('path', { d: p.rows, class: 'row', 'stroke-width': p.thick }); for (const [x, y] of p.dots) add('circle', { cx: x, cy: y, r: p.r }); return s;
}
