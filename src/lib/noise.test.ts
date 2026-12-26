import test from 'node:test';
import assert from 'node:assert/strict';
import { clap, ring, sizeOf, voices } from './noise.ts';
import { HALLS, seatsOf } from './layout.ts';

test('a gold hall is dry and the largest rings for over a second', () => {
  const s = HALLS.map((h) => sizeOf(seatsOf(h).length)); assert.ok(s.every((x) => x >= 0 && x <= 1)); const big = Math.max(...s), small = Math.min(...s); assert.ok(ring(big) > 1.25 && ring(big) <= 1.41, String(ring(big))); assert.ok(ring(small) < 0.35, String(ring(small)));
});
test('an echo dies away', () => { const c = clap(16000, 1), e = (a: number, b: number) => Math.sqrt(c.subarray(a, b).reduce((n, x) => n + x * x, 0) / (b - a)); assert.ok(e(0, 4000) > 8 * e(16000, 20000)); assert.ok(Math.abs(c.at(-1)!) < 0.01); });
test('voices never clip, never fall silent, and loop without a click', () => {
  const g = voices(8000, 4, 8); let x = g.next(), n = 0; while (!x.done) { n++; x = g.next(); } assert.equal(n, 8); const v = x.value; assert.ok(Math.abs(v[0]) < 0.01 && Math.abs(v.at(-1)!) < 0.01); let top = 0; for (const q of v) { assert.ok(Number.isFinite(q)); top = Math.max(top, Math.abs(q)); } assert.ok(top <= 1.0001 && top > 0.99);
  for (let i = 1600; i < v.length - 4000; i += 4000) assert.ok(v.subarray(i, i + 4000).reduce((a, q) => a + q * q, 0) / 4000 > 1e-4, String(i));
});
