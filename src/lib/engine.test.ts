import test from 'node:test';
import assert from 'node:assert/strict';
import { Loop } from './loop.ts';

/** A display that refreshes when told to. */
const display = () => { let n = 0, t = 1000; const waiting = new Map<number, (t: number) => void>(); return { waiting, request: (f: (t: number) => void) => { waiting.set(++n, f); return n; }, cancel: (id: number) => void waiting.delete(id), refresh(ms = 16.7) { t += ms; const q = [...waiting]; q.forEach(([id, f]) => { if (waiting.delete(id)) f(t); }); } }; };

test('switching apps never leaves a second render loop behind', () => {
  const d = display(); let ticks = 0; const loop = new Loop(() => ticks++, d); loop.start(); for (let i = 0; i < 3; i++) d.refresh();
  for (let k = 0; k < 6; k++) { loop.stop(); assert.equal(d.waiting.size, 0); loop.start(); loop.start(); ticks = 0; d.refresh(); assert.equal(ticks, 1); }
});
