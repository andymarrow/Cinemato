import test from 'node:test';
import assert from 'node:assert/strict';
import { Loop, Pace } from './loop.ts';
import { Quality } from './quality.ts';
import { again, Missing, thrifty } from './again.ts';
import { here, LIFE } from './here.ts';
import { Trip } from './trip.ts';
import { Attempt } from './attempt.ts';
import { store } from './store.ts';
import { keep, saved } from './booking.ts';
import { showsOn, use } from './programme.ts';
import { fixed } from './fixed.ts';

/** A display that refreshes when told to. */
use(fixed('2026-12-20'));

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
test('pictures come evenly on every display: sixty a second when it matters, thirty when nothing moves', () => {
  for (const [hz, rate, want] of [[60, 60, 60], [90, 60, 90], [120, 60, 60], [144, 60, 72], [60, 30, 30], [90, 30, 30], [120, 30, 30]]) { const p = new Pace(); let n = 0, sum = 0; for (let i = 0; i < hz * 10; i++) { const g = p.due(1 / hz + (i % 2 ? 0.0004 : -0.0004), rate); if (g && i >= 40) { n++; sum += g; } } assert.ok(Math.abs(n / (10 - 40 / hz) - want) < 2, `${hz} at ${rate}: ${n}`); assert.ok(Math.abs(sum - (10 - 40 / hz)) < 0.1); }
});
/** A phone whose pictures take cost(level) milliseconds. */
const drive = (cost: (level: number) => number, seconds: number, start = 0, last = 6) => { const seen: number[] = []; let kept = -1, t = 0; const q = new Quality(last, start, (l, sure) => { seen.push(l); if (sure) kept = l; }); const run = (s: number, c = cost) => { const end = t + s * 1000; while (t < end) { const ms = c(q.level); t += ms; q.picture(ms, t); } }; run(seconds); return { q, seen, run, kept: () => kept, hiccup: () => { t += 1800; q.picture(1800, t); } }; };
test('one long hiccup costs a good phone nothing', () => { const p = drive(() => 16.7, 5); for (let i = 0; i < 6; i++) { p.hiccup(); p.run(5); } assert.equal(p.q.level, 0); assert.deepEqual(p.seen, []); });
test('a phone that saves its battery keeps its looks', () => { const p = drive(() => 33.3, 14); assert.equal(p.q.level, 0); assert.ok(p.seen.length <= 3, String(p.seen)); p.run(60); assert.ok(p.seen.length <= 3); });
test('a weak phone settles on the best level it can keep up with, glass first', () => {
  assert.equal(drive((l) => (l >= 1 ? 16.7 : 30), 15).q.level, 1); const p = drive((l) => (l >= 4 ? 16.7 : 34 - l * 2), 15); assert.equal(p.q.level, 4); assert.equal(p.kept(), 4); assert.equal(drive(() => 60, 12).q.level, 0); assert.equal(drive((l) => 90 - l * 11, 20).q.level, 6);
});
test('with room to spare it tries one step back up, and does not insist', () => { const p = drive((l) => (l >= 2 ? 16.7 : 30), 70, 3); assert.equal(p.q.level, 2); const n = p.seen.length; p.run(60); assert.equal(p.seen.length, n); assert.equal(drive(() => 16.7, 90, 2).q.level, 0); });
test('a file that got lost on the way is asked for again, one that does not exist is not', async () => {
  const run = async (fails: number, e: Error) => { let n = 0; const pauses: number[] = []; const r = await again(async () => { if (n++ < fails) throw e; return 'file'; }, [400, 1600], async (ms) => pauses.push(ms)).catch((x) => x); return { n, r, pauses }; };
  assert.deepEqual(await run(2, new Error('lost')), { n: 3, r: 'file', pauses: [400, 1600] }); assert.equal((await run(9, new Error('lost'))).n, 3); assert.equal((await run(9, new Missing('x'))).n, 1);
});
test('nothing is fetched ahead for somebody on a slow or paid connection', () => { const on = (connection: object) => thrifty({ connection }); assert.equal(on({ effectiveType: '3g' }), true); assert.equal(on({ effectiveType: 'slow-2g' }), true); assert.equal(on({ effectiveType: '4g' }), false); assert.equal(on({ effectiveType: '4g', saveData: true }), true); assert.equal(thrifty({}), false); });
test('seats being chosen survive a restart for as long as the desk holds them', () => {
  const m = new Map<string, string>(), box = () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }); const h = { show: 's', seats: ['A1', 'A2'], focus: 'A2' }, t = 1e12;
  const me = here.holder(t, box); here.keep(h, t, box); assert.deepEqual({ ...here.last(t + LIFE - 1, box), at: 0 }, { ...h, at: 0 }); assert.equal(here.last(t + LIFE, box), null); assert.equal(here.holder(t + 60e3, box), me); assert.equal(here.holder(t + 60e3 + LIFE - 1, box), me); assert.notEqual(here.holder(t + 60e3 + 3 * LIFE, box), me); here.drop(box); assert.equal(here.last(t, box), null);
  m.set('century.here', '{broken'); assert.equal(here.last(t, box), null); const none = () => { throw new Error('denied'); }; here.keep(h, t, none); assert.equal(here.last(t, none), null); assert.match(here.holder(t, none), /^[\w-]{36}$/);
});
