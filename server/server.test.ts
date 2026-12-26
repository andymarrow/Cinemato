import test from 'node:test';
import assert from 'node:assert/strict';
import { open, serve } from './index.ts';
import { addisDay, addDays, showStart } from '../src/lib/time.ts';

const A = 'holder-aaaaaaaaaaaaaaaa', B = 'holder-bbbbbbbbbbbbbbbb';
const show = `${addDays(addisDay(), 1)}_1800_C1`;
const who = { name: 'Hana', phone: '0911 23 45 67' };
const status = (n: number) => (e: any) => e.status === n;

test('a held seat cannot be held or bought by someone else, and shows as taken to them only', () => {
  const d = open(':memory:'); d.hold({ holder: A, show, seats: ['H10', 'H11'] });
  assert.deepEqual(d.taken(show, B), ['H10', 'H11']); assert.deepEqual(d.taken(show, A), []);
  assert.throws(() => d.hold({ holder: B, show, seats: ['H11', 'H12'] }), status(409));
  assert.throws(() => d.book({ holder: B, show, seats: ['H11'], ...who }), status(409));
  assert.deepEqual(d.taken(show, ''), ['H10', 'H11'], 'a failed grab leaves nothing behind');
});
test('holds run out, bookings do not', () => {
  let t = Date.now(); const d = open(':memory:', () => t);
  d.hold({ holder: A, show, seats: ['A1'] }); const b = d.book({ holder: B, show, seats: ['A2'], ...who });
  t += 9 * 60e3; assert.deepEqual(d.taken(show), ['A2']); assert.equal(b.total, 350); assert.equal(b.phone, '+251911234567');
  assert.equal((d.find(b.code) as any).phone, undefined, 'phone is never read back');
});
test('asking again after a lost answer gives the same booking, not a refusal and not a second one', () => {
  const d = open(':memory:'), ask = { holder: A, show, seats: ['H10', 'H11'], request: 'request-0000000000000001', ...who }; const a = d.book(ask), b = d.book(ask); assert.deepEqual(b, a); assert.deepEqual(d.taken(show), ['H10', 'H11']);
  assert.throws(() => d.book({ ...ask, request: 'request-0000000000000002' }), status(409)); assert.equal((d.find(a.code) as any).request, undefined);
});
test('changing your mind frees the old seats', () => {
  const d = open(':memory:'); d.hold({ holder: A, show, seats: ['C1'] }); d.hold({ holder: A, show, seats: ['C2'] });
  assert.deepEqual(d.taken(show), ['C2']); d.release(A); assert.deepEqual(d.taken(show), []);
});
test('rejects nonsense', () => {
  const d = open(':memory:'); const bad = (o: object, n: number) => assert.throws(() => d.book({ holder: A, show, seats: ['A1'], ...who, ...o }), status(n));
  bad({ seats: ['Z99'] }, 400); bad({ seats: [] }, 400); bad({ seats: ['A1', 'A1'] }, 400); bad({ seats: ['A1','A2','A3','A4','A5','A6','A7'] }, 400);
  bad({ phone: '123' }, 400); bad({ name: ' ' }, 400); bad({ show: '2020-01-01_1800_C1' }, 404); bad({ holder: 'x' }, 400);
});
test('every cinema has its own programme, prices and halls', async () => {
  const s = serve(open(':memory:')).listen(0); const url = `http://127.0.0.1:${(s.address() as any).port}`; const get = async (p: string) => { const r = await fetch(url + p); return { status: r.status, body: (await r.json()) as any }; };
  const all = (await get('/cinemas')).body; assert.equal(all.length, 7); assert.equal(all.find((c: any) => c.id === 'garad').halls.length, 2);
  for (const c of all) { const p = (await get('/programme/' + c.id)).body; assert.equal(p.cinema, c.id); const halls = new Set(c.halls.map((h: any) => h.id)); assert.ok(p.days[1].shows.length > 0); assert.ok(p.days.every((d: any) => d.shows.every((x: any) => halls.has(x.hall)))); }
  assert.equal((await get('/programme')).body.cinema, 'century'); assert.equal((await get('/programme/nowhere')).status, 404); s.close(); s.closeAllConnections();
});
test('a seat sold at one cinema stays free at the others, and the lounge costs more', () => {
  const d = open(':memory:'); const day = addDays(addisDay(), 1); const gast = `${day}_1800_G2`, gold = `${day}_1700_V3`; d.book({ holder: A, show, seats: ['A1'], ...who }); assert.deepEqual(d.taken(gast), []);
  assert.equal(d.book({ holder: A, show: gast, seats: ['A1'], ...who }).total * 1 < d.book({ holder: A, show: gold, seats: ['A1'], ...who }).total, true);
});
test('closes once the film is under way', () => {
  const day = addisDay(); const d = open(':memory:', () => showStart(day, '18:00') + 11 * 60e3);
  assert.throws(() => d.hold({ holder: A, show: `${day}_1800_C1`, seats: ['A1'] }), status(410));
});
test('fifty people racing over HTTP for one seat: exactly one wins', async () => {
  const s = serve(open(':memory:')).listen(0); const url = `http://127.0.0.1:${(s.address() as any).port}`;
  const r = await Promise.all(Array.from({ length: 50 }, (_, i) => fetch(url + '/bookings', { method: 'POST', body: JSON.stringify({ holder: `racer-${String(i).padStart(16, '0')}`, show, seats: ['J11'], ...who }) }).then((x) => x.status)));
  assert.equal(r.filter((x) => x === 201).length, 1); assert.equal(r.filter((x) => x === 409).length, 49);
  s.close(); s.closeAllConnections();
});
