import type { Hall, Seat } from '../lib/layout';
import { plan } from './plan';

const INK = '#14131a', PAPER = '#f6f3ee', RED = '#d6301b', SOFT = 'rgb(20 19 26 / .62)';
/** The picture you send: what you see from your chair, and a strip of paper that says where that is. */
export async function card(view: HTMLCanvasElement, o: { hall: Hall; seats: Seat[]; ask: string; film: string; where: string; when: string; label: string; note: string }) {
  const W = 1080, H = 1350, top = H - 1350 + view.height, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!; const F = `'Archivo Variable', 'Noto Sans Ethiopic Variable', sans-serif`; await Promise.all([700, 560].map((w) => document.fonts.load(`${w} 40px ${F}`, 'Aአ').catch(() => {})));
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H); x.drawImage(view, 0, 0); const fit = (s: string, w: number, size: number, wt: number) => { do x.font = `${wt} ${size}px ${F}`; while (x.measureText(s).width > w && (size -= 2) > 18); };
  const L = 64, room = 610; x.textBaseline = 'alphabetic'; x.fillStyle = RED; fit(o.ask, room, 40, 680); x.fillText(o.ask, L, top + 84); x.fillStyle = INK; fit(o.film, room, 62, 730); x.fillText(o.film, L, top + 158); x.fillStyle = SOFT; fit(o.where, room, 36, 560); x.fillText(o.where, L, top + 216); fit(o.when, room, 36, 560); x.fillText(o.when, L, top + 264); x.fillStyle = INK; fit(o.label, room, 104, 740); x.fillText(o.label, L, top + 392); if (o.note) { x.fillStyle = SOFT; fit(o.note, room, 28, 560); x.fillText(o.note, L, top + 446); }
  const p = plan(o.hall, o.seats), box = [W - 64 - 300, top + 58, 300, H - top - 116], k = Math.min(box[2] / p.w, box[3] / p.h); x.save(); x.translate(box[0] + box[2] - p.w * k, box[1] + (box[3] - p.h * k) / 2); x.scale(k, k); x.lineCap = 'round'; x.strokeStyle = INK; x.lineWidth = p.r * 0.7; x.stroke(new Path2D(p.screen)); x.lineCap = 'butt'; x.strokeStyle = 'rgb(20 19 26 / .2)'; x.lineWidth = p.thick; x.stroke(new Path2D(p.rows)); x.fillStyle = RED; for (const [a, b] of p.dots) { x.beginPath(); x.arc(a, b, p.r * 1.15, 0, 7); x.fill(); } x.restore(); return c;
}
