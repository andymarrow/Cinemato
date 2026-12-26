import test from 'node:test';
import assert from 'node:assert/strict';
import { bestSide, spread, stand, type P3 } from './above.ts';
import { CINEMAS } from './layout.ts';

const KX = 111320 * Math.cos((9.008 * Math.PI) / 180), pts = CINEMAS.map((c): P3 => [(c.at[0] - 38.79) * KX, 60, -(c.at[1] - 9.008) * 110600]);
const eye = (s: ReturnType<typeof stand>, az: number, el: number, f: number) => pts.map((p) => { const u = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], r = [Math.cos(az), 0, -Math.sin(az)], v = [-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el)], q = p.map((x, i) => x - s.c[i]); const d = (a: number[]) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2], k = f / (s.d - d(u)); return { x: d(r) * k, y: -d(v) * k }; });
const views = [[390, 500], [360, 340], [500, 390], [840, 760], [1200, 1000]]; const el = 0.96, m = { l: 62, r: 62, t: 74, b: 26 };
test('all seven cinemas fit, on every shape of display', () => {
  for (const [w, h] of views) { const f = h * 1.4, az = bestSide(pts, el, f, w, h, m), s = stand(pts, az, el, f, w, h, m); for (const q of eye(s, az, el, f)) { assert.ok(q.x >= -w / 2 + m.l - 2 && q.x <= w / 2 - m.r + 2, `${w}x${h} x ${q.x}`); assert.ok(q.y >= -h / 2 + m.t - 2 && q.y <= h / 2 - m.b + 2, `${w}x${h} y ${q.y}`); } }
  assert.ok(bestSide(pts, el, 700, 1000, 500, m) > -0.7); assert.ok(bestSide(pts, el, 700, 390, 560, m) < -1.2);
});
test('name tags never cover each other and stay in sight, from any side', () => {
  for (const [w, h] of views) for (let a = -3; a <= 3; a += 0.25) { const f = h * 1.4, az = bestSide(pts, el, f, w, h, m), s = stand(pts, az, el, f, w, h, m); const at = eye(s, az + a, el, f).map((q, i) => ({ x: q.x + w / 2, y: q.y + h / 2, w: 96 + (i % 3) * 14, h: 44 })), p = spread(at, { x: 8, y: 8, w: w - 16, h: h - 16 });
    p.forEach((q, i) => { assert.ok(q.x >= 8 + at[i].w / 2 - 0.1 && q.x <= w - 8 - at[i].w / 2 + 0.1 && q.y >= 30 - 0.1 && q.y <= h - 30 + 0.1); for (let j = i + 1; j < p.length; j++) assert.ok(Math.abs(q.x - p[j].x) >= (at[i].w + at[j].w) / 2 - 0.5 || Math.abs(q.y - p[j].y) >= 43.5, `${w}x${h} turned ${a}: ${i} on ${j}`); }); }
});
