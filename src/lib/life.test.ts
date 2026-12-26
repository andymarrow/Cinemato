import test from 'node:test';
import assert from 'node:assert/strict';
import { cinemaOf, hallOf, seatsOf } from './layout.ts';
import { beside, fit, mostTogether } from './party.ts';
import { calendar, inWords, mapLink, sorted, tonight } from './tonight.ts';
import { home, landing, linkTo, readLink } from './link.ts';
import { findShow, showsOn, type Show, use } from './programme.ts';
import { fixed } from './fixed.ts';
import type { Booking } from './booking.ts';
import { otherClock } from './time.ts';

use(fixed('2026-12-20'));

const at = (s: string) => Date.parse(s + '+03:00'); const NOW = at('2026-12-26T10:00:00');
const show = (id: string) => showsOn(id.slice(0, 10), hallOf(id.split('_')[2]).cinema).find((s) => s.id === id) as Show;
const book = (id: string, o: Partial<Booking> = {}): Booking => ({ code: id.slice(5, 15), show: show(id), seats: ['F9'], name: 'A', phone: '', total: 350, at: 0, preview: false, ...o });

test('a party gets as many seats together as the hall can give', () => {
  const gold = hallOf('V3'); assert.equal(Math.max(...gold.blocks), 2); assert.equal(mostTogether(gold, new Set()), 2); assert.equal(fit(gold, new Set(), 5).length, 2);
  const big = hallOf('C1'); assert.equal(fit(big, new Set(), 5).length, 5); const full = new Set(seatsOf(big).map((s) => s.id)); assert.equal(fit(big, full, 2).length, 0); full.delete('A1'); assert.deepEqual(fit(big, full, 4).map((s) => s.id), ['A1']);
  const s = seatsOf(big).find((x) => x.id === 'D8')!; assert.ok(fit(big, new Set(), 3, s).includes(s));
});
test('a friend sits next to you, or close by', () => {
  const h = hallOf('C1'), all = seatsOf(h), of = (...ids: string[]) => ids.map((i) => all.find((s) => s.id === i)!); const a = beside(h, new Set(), of('J11', 'J12'), all); assert.equal(a.next, true); assert.ok(['J10', 'J13'].includes(a.seat!.id));
  const b = beside(h, new Set(['J10', 'J13']), of('J11', 'J12'), all); assert.equal(b.next, false); assert.ok(b.seat && !['J10', 'J11', 'J12', 'J13'].includes(b.seat.id)); assert.equal(beside(h, new Set(), of('J5'), all).seat!.id, 'J4'); // J6 lies across the aisle
});
test('links carry the showing and the seats, and nothing else', () => {
  const l = linkTo('https://x.example/', '2026-12-27_1500_C1', ['J11', 'J12']); assert.equal(l, 'https://x.example/#sit/2026-12-27_1500_C1/J11-J12'); assert.deepEqual(readLink(new URL(l).hash), { show: '2026-12-27_1500_C1', seats: ['J11', 'J12'] }); assert.equal(linkTo('', 'x', ['A1']), '');
  for (const bad of ['', '#', '#sit/2026-12-27_1500_Z9/A1', '#sit/2026-12-27_1500_C1/J99', '#sit/2026-12-27_1500_C1/<b>', '#sit/2026-12-27_1500_C1/A1-A2-A3-A4-A5-A6-A7']) assert.equal(readLink(bad), null, bad);
});
test('no address, no link', () => {
  const web = (u: string) => new URL(u); assert.equal(home('', undefined), ''); assert.equal(home('', web('http://localhost:4173/')), ''); assert.equal(home('', web('https://localhost/')), ''); assert.equal(home('', web('https://10.0.0.2/')), ''); assert.equal(home('', web('https://films.example/app/#sit/x')), 'https://films.example/app/'); assert.equal(home('https://a.example/', web('https://localhost/')), 'https://a.example/');
});
test('a link to a film that has begun lands on its next time', () => {
  const i = { show: '2026-12-26_1200_C1', seats: ['J11'] }; assert.deepEqual(landing(i, NOW), { show: findShow(i.show, NOW), friend: ['J11'], late: false });
  const late = landing(i, at('2026-12-26T12:30:00'))!; assert.equal(late.show.id, '2026-12-26_1500_C1'); assert.deepEqual(late.friend, []); assert.equal(late.late, true); assert.equal(landing(i, at('2026-12-29T23:30:00'))!.show.id, '2026-12-30_1200_C1'); assert.equal(landing({ show: '2026-12-26_1201_C1', seats: ['J11'] }, at('2026-12-28T10:00:00')), null);
});
test('tonight knows the nearest ticket and what you need from it', () => {
  const a = book('2026-12-26_1800_C1'), b = book('2026-12-26_1500_C1'), c = book('2026-12-28_1500_C1'); const all = [c, a, b]; assert.equal(tonight(at('2026-12-26T02:00:00'), all), null); assert.equal(tonight(NOW, []), null);
  assert.deepEqual(tonight(at('2026-12-26T12:50:00'), all), { ticket: b, stage: 'early', minutes: 130 }); assert.equal(tonight(at('2026-12-26T14:15:00'), all)!.stage, 'soon'); const on = tonight(at('2026-12-26T15:20:00'), all)!; assert.equal(on.stage, 'now'); assert.equal(on.minutes, 0); assert.equal(tonight(at('2026-12-26T17:41:00'), all)!.ticket, a);
  assert.equal(inWords(130, 'en'), 'In 2 h 10'); assert.equal(inWords(120, 'en'), 'In 2 h'); assert.equal(inWords(9, 'en'), 'In 9 min'); assert.ok(inWords(130, 'am').includes('2 ሰዓት'));
});
test('tickets come in the order you go; evenings that are over leave the list', () => {
  const a = book('2026-12-28_1500_C1'), b = book('2026-12-26_1500_C1'), old = book('2026-12-24_1500_C1'), older = book('2026-12-23_1500_C1'), try1 = book('2026-12-22_1500_C1', { preview: true }); const s = sorted([a, older, b, try1, old], NOW);
  assert.deepEqual([s.next, s.evenings, s.previews], [[b, a], [old, older], [try1]]); assert.deepEqual(sorted([b], at('2026-12-26T19:30:00')).next, [b]); assert.deepEqual(sorted([b], at('2026-12-26T19:50:00')).evenings, [b]);
});
test('calendar file', () => {
  const t = calendar(book('2026-12-26_1500_C1'), { title: 'Avengers: Doomsday', place: 'Century, Gurd Shola', note: 'ወንበር F9; ' + 'ሀ'.repeat(60) }, 0); assert.ok(t.includes('DTSTART:20261226T120000Z\r\n') && t.includes('DTEND:20261226T144000Z\r\n') && t.includes('LOCATION:Century\\, Gurd Shola') && t.includes('TRIGGER:-PT90M')); assert.ok(t.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.equal(mapLink(cinemaOf('century'), true), 'geo:0,0?q=9.0194119,38.813864(Century)'); assert.ok(mapLink(cinemaOf('century'), false).endsWith('destination=9.0194119%2C38.813864'));
});
test('the other clock', () => { assert.equal(otherClock('2026-12-26', '15:00', 'en'), 'ቅዳሜ ታህሳስ 17፣ ከቀኑ 9:00'); assert.equal(otherClock('2026-12-26', '15:00', 'am'), 'Sat 26 Dec, 3:00 PM'); });
