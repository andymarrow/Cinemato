import test from 'node:test';
import assert from 'node:assert/strict';
import { Loop } from './loop.ts';
import { Trip } from './trip.ts';
import { Attempt } from './attempt.ts';
import { store } from './store.ts';
import { keep, saved } from './booking.ts';
import { showsOn } from './programme.ts';

/** A display that refreshes when told to. */
const display = () => { let n = 0, t = 1000; const waiting = new Map<number, (t: number) => void>(); return { waiting, request: (f: (t: number) => void) => { waiting.set(++n, f); return n; }, cancel: (id: number) => void waiting.delete(id), refresh(ms = 16.7) { t += ms; const q = [...waiting]; q.forEach(([id, f]) => { if (waiting.delete(id)) f(t); }); } }; };

test('switching apps never leaves a second render loop behind', () => {
  const d = display(); let ticks = 0; const loop = new Loop(() => ticks++, d); loop.start(); for (let i = 0; i < 3; i++) d.refresh();
  for (let k = 0; k < 6; k++) { loop.stop(); assert.equal(d.waiting.size, 0); loop.start(); loop.start(); ticks = 0; d.refresh(); assert.equal(ticks, 1); }
});
test('a slow answer notices that the person has moved on', () => {
  const trip = new Trip(), a = trip.here(); assert.ok(a()); trip.move(); const b = trip.here(); assert.ok(!a()); assert.ok(b());
});
test('the same wish keeps its name until it is answered', () => {
  const a = new Attempt(), x = a.for('H1 H2'); assert.equal(a.for('H1 H2'), x); assert.notEqual(a.for('H3'), x); const y = a.for('H3'); a.done(); assert.notEqual(a.for('H3'), y);
});
const ticket = (code: string, view?: string) => ({ code, show: showsOn('2026-12-27')[0], seats: ['A1'], name: 'Hana', phone: '', total: 350, at: 1, view, preview: true });
/** A phone with room for so many characters. */
const phone = (room: number) => { const m = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > room) throw new Error('full'); m.set(k, v); }, removeItem: (k: string) => void m.delete(k) }; return m; };
test('a full phone gives up pictures before tickets, and tickets never', () => {
  const m = phone(1200); keep(ticket('AAA', 'x'.repeat(5000))); assert.equal(JSON.parse(m.get('century.tickets')!)[0].code, 'AAA'); assert.equal(saved()[0].view, undefined);
  phone(10); keep(ticket('BBB', 'y'.repeat(5000))); assert.equal(saved()[0].code, 'BBB', 'still there while the app is open'); assert.equal(saved()[0].view?.length, 5000);
  phone(1e6); keep(ticket('CCC')); assert.deepEqual(saved().map((b) => b.code), ['CCC', 'BBB']);
});
test('storage that is switched off does not stop anything', () => {
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('denied'); }, configurable: true }); assert.equal(store.get('nothing'), null); assert.equal(store.set('k', '[1]'), false); assert.deepEqual(store.read('k', []), [1]); store.drop('k'); assert.deepEqual(store.read('k', [2]), [2]);
  Object.defineProperty(globalThis, 'localStorage', { value: undefined, writable: true, configurable: true });
});
