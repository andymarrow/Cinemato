import test from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { open, serve, type Rules } from './index.ts';
import { addisDay, addDays, showStart } from '../src/lib/time.ts';
import { use } from '../src/lib/programme.ts';
import { fixed } from '../src/lib/fixed.ts';

use(fixed());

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
  assert.equal((d.find(b.code, '4567') as any).phone, undefined, 'phone is never read back');
});
test('asking again after a lost answer gives the same booking, not a refusal and not a second one', () => {
  const d = open(':memory:'), ask = { holder: A, show, seats: ['H10', 'H11'], request: 'request-0000000000000001', ...who }; const a = d.book(ask), b = d.book(ask); assert.deepEqual(b, a); assert.deepEqual(d.taken(show), ['H10', 'H11']);
  assert.throws(() => d.book({ ...ask, request: 'request-0000000000000002' }), status(409)); assert.equal((d.find(a.code, '4567') as any).request, undefined);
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
  const s = serve(open(':memory:'), { writes: 100 }).listen(0); const url = `http://127.0.0.1:${(s.address() as any).port}`;
  const r = await Promise.all(Array.from({ length: 50 }, (_, i) => fetch(url + '/bookings', { method: 'POST', body: JSON.stringify({ holder: `racer-${String(i).padStart(16, '0')}`, show, seats: ['J11'], ...who }) }).then((x) => x.status)));
  assert.equal(r.filter((x) => x === 201).length, 1); assert.equal(r.filter((x) => x === 409).length, 49);
  s.close(); s.closeAllConnections();
});

/** A desk answering over HTTP, for as long as `f` runs. */
const over = async (rules: Rules, f: (ask: (method: string, path: string, body?: unknown) => Promise<{ status: number; body: any; head: Headers }>, port: number) => Promise<void>, d = open(':memory:')) => {
  const s = serve(d, rules).listen(0), port = (s.address() as any).port; try { await f(async (method, path, body) => { const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null), head: r.headers }; }, port); } finally { s.close(); s.closeAllConnections(); }
};
const rows = 'ABCDEFGHJ', seat = (i: number) => `${rows[i % 9]}${1 + Math.floor(i / 9)}`, nobody = (i: number) => `made-up-${String(i).padStart(16, '0')}`;
test('nobody can empty a hall: few writes a minute, two bookings a phone, a limit on seats held', async () => {
  let t = Date.now(); await over({ now: () => t }, async (ask) => { const all: number[] = []; for (let i = 0; i < 40; i++) all.push((await ask('POST', '/bookings', { holder: nobody(i), show, seats: [seat(i)], ...who })).status); assert.equal(all.filter((x) => x === 201).length, 2); assert.equal(all.filter((x) => x === 403).length, 18); assert.equal(all.filter((x) => x === 429).length, 20); t += 60e3; assert.equal((await ask('PUT', '/holds', { holder: A, show, seats: ['A9'] })).status, 200, 'a minute later it goes on'); });
  await over({ writes: 1000 }, async (ask) => { let ok = 0; for (let i = 0; i < 40; i++) if ((await ask('PUT', '/holds', { holder: nobody(i), show, seats: [seat(i)] })).status === 200) ok++; assert.equal(ok, 24); await ask('DELETE', '/holds/' + nobody(0)); assert.equal((await ask('PUT', '/holds', { holder: A, show, seats: [seat(30)] })).status, 200); });
});
test('a booking is only found with the last four digits, and guessing stops soon', async () => {
  await over({}, async (ask) => { const b = (await ask('POST', '/bookings', { holder: A, show, seats: ['H10'], ...who })).body; assert.equal((await ask('GET', `/bookings/${b.code}`)).status, 404); const wrong = await ask('GET', `/bookings/${b.code}?phone=0000`), none = await ask('GET', '/bookings/AAAAAA?phone=4567'); assert.deepEqual(wrong.body, none.body); assert.equal((await ask('GET', `/bookings/${b.code}?phone=4567`)).body.name, 'Hana'); for (let i = 0; i < 3; i++) await ask('GET', `/bookings/AAAAA${i}?phone=0000`); assert.equal((await ask('GET', `/bookings/${b.code}?phone=4567`)).status, 429); });
});
test('an Amharic name arrives whole, however the network cuts it', async () => {
  await over({}, async (ask, port) => { const name = '\u12a0\u1260\u1260 \u1260\u1240\u1208', text = Buffer.from(JSON.stringify({ holder: A, show, seats: ['H10'], ...who, name })); const c = connect(port, '127.0.0.1'); c.setNoDelay(true); let got = ''; c.on('data', (x) => (got += x.toString('utf8'))); c.write(`POST /bookings HTTP/1.1\r\nHost: x\r\nContent-Length: ${text.length}\r\nConnection: close\r\n\r\n`); const cut = text.indexOf(Buffer.from('\u12a0')) + 1; c.write(text.subarray(0, cut)); await new Promise((r) => setTimeout(r, 60)); c.write(text.subarray(cut)); await new Promise((r) => c.on('close', r)); assert.match(got, new RegExp(name)); });
});
test('odd addresses are refused politely, and permission to ask lasts a day', async () => {
  await over({}, async (ask, port) => { const raw = (path: string) => new Promise<string>((ok) => { const c = connect(port, '127.0.0.1'); let s = ''; c.on('data', (x) => (s += x)); c.on('close', () => ok(s)); c.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`); }); assert.match(await raw('//'), /^HTTP\/1.1 400/); assert.match(await raw('/nothing'), /^HTTP\/1.1 404/); assert.equal((await ask('OPTIONS', '/holds')).head.get('access-control-max-age'), '86400'); });
});
test('names and phone numbers are forgotten a month after the show, the seat count is not', () => {
  let t = Date.now(); const f = join(mkdtempSync(join(tmpdir(), 'desk-')), 'd.db'); const d = open(f, () => t); const b = d.book({ holder: A, show, seats: ['A1'], ...who }); t += 20 * 864e5; const e = open(f, () => t); assert.equal((e.find(b.code, '4567') as any).name, 'Hana'); t += 15 * 864e5; const g = open(f, () => t); assert.throws(() => g.find(b.code, '4567'), status(404)); for (const x of [d, e, g]) x.close();
  const raw = new DatabaseSync(f); assert.deepEqual({ ...raw.prepare('SELECT name, phone, total FROM bookings').get() }, { name: '', phone: '', total: 350 }); raw.close(); rmSync(join(f, '..'), { recursive: true });
});
test('two desks can share one book, and old holds do not slow the seat list down', () => {
  const dir = mkdtempSync(join(tmpdir(), 'desk-')), f = join(dir, 'd.db'), a = open(f), b = open(f); a.hold({ holder: A, show, seats: ['A1'] }); b.hold({ holder: B, show, seats: ['A2'] }); assert.deepEqual(a.taken(show).sort(), ['A1', 'A2']); a.close(); b.close();
  const raw = new DatabaseSync(f); assert.equal(raw.prepare('PRAGMA busy_timeout').get()!.timeout !== undefined, true); raw.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 100000) INSERT INTO seats (show, seat, holder, until, code) SELECT 'old' || (i / 300), 's' || i, 'x', NULL, NULL FROM n`); raw.close(); const c = open(f), t0 = performance.now(); for (let i = 0; i < 100; i++) c.taken(show); assert.ok((performance.now() - t0) / 100 < 2, `${(performance.now() - t0) / 100} ms`); c.close(); rmSync(dir, { recursive: true });
});
