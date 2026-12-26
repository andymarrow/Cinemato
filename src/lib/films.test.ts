import test from 'node:test';
import assert from 'node:assert/strict';
import { board, coming, left, page, places, shelf, suits, wants, type Board, type Reel } from './films.ts';
import type { Show } from './programme.ts';

const NOW = Date.parse('2026-12-26T10:00:00+03:00'), f = (id: string, o: Partial<Reel> = {}): Reel => ({ id, title: id, lines: [id], kind: 'film', genre: 'action', tint: '', ...o });
const shows = (film: string, ...at: string[]) => at.map((x) => { const [day, time, cinema = 'gast'] = x.split(' '); return { id: `${day}_${time}`, film, day, time, cinema } as Show; });
const D = '2026-12-26', E = '2026-12-27', B: Board = new Map([['a', shows('a', `${D} 12:00`, `${D} 15:00 garad`, `${D} 18:00`)], ['b', shows('b', `${D} 12:00`, `${D} 13:00`)], ['c', shows('c', `${D} 14:00`)], ['d', shows('d', `${E} 14:00 alem`)]]);
const F = [f('a'), f('b', { genre: 'animation' }), f('c', { am: 'ሐ' }), f('d', { am: 'መ', kind: 'play' }), f('s1', { soon: { at: ['gast'] } }), f('s2', { soon: { day: '2027-01-01', at: ['garad'] } }), f('s3', { soon: { day: '2026-12-20', at: [] } })];

test('one of our own is always among the first', () => { const s = shelf(F, B, NOW); assert.equal(s.top[0].id, 'a'); assert.ok(s.top.some((x) => x.am)); assert.deepEqual([...s.top, ...s.rest].map((x) => x.id).sort(), ['a', 'b', 'c', 'd']); });
test('new this week comes forward', () => { const G = F.map((x) => (x.id === 'b' ? { ...x, soon: { day: '2026-12-24', at: ['gast' as const] }, am: 'ለ' } : x)); assert.deepEqual(shelf(G, B, NOW).top.map((x) => x.id), ['a', 'b']); });
test('what is coming is sorted by its day, and a day that passed is gone', () => assert.deepEqual(coming(F, B, NOW).map((x) => x.id), ['s2', 's1']));
test('a day without films leads to one that has them', () => { const p = page(F, B, 'plays', D, NOW); assert.equal(p.day, E); assert.deepEqual(p.list.map((x) => x.id), ['d']); });
test('filters only where they narrow something', () => { assert.deepEqual(wants(F, B, NOW), ['now', 'ethiopian', 'family', 'plays', 'soon']); assert.deepEqual(wants([F[0]], B, NOW), ['now']); assert.ok(!suits(F[3], 'ethiopian')); });
test('what you looked at only nudges', () => { const t = { d: { n: 6, at: NOW } }; assert.equal(shelf(F, B, NOW, t).top[0].id, 'a'); });
test('one place each, soonest first', () => assert.deepEqual(places(B.get('a')).map((s) => s.cinema), ['gast', 'garad']));
test('nothing posted at all', () => { const e: Board = new Map(); assert.deepEqual(shelf(F, e, NOW).top, []); assert.deepEqual(page(F, e, 'now', D, NOW).list, []); assert.equal(left.last(NOW), null); });
test('the real programme has something on', () => assert.ok(board(NOW).size > 0));
