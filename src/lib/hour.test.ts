import test from 'node:test';
import assert from 'node:assert/strict';
import { addisHour, hourOf, Light, moodOf, moods, trafficAt, windowsAt } from './hour.ts';
import { dayWord, nextShow, whereOn } from './next.ts';
import { CINEMAS } from './layout.ts';

const at = (s: string) => Date.parse(s + '+03:00');
test('Addis time from any clock', () => { assert.equal(addisHour(Date.parse('2026-12-26T21:30:00Z')), 0.5); assert.equal(addisHour(at('2026-12-26T18:30')), 18.5); assert.equal(hourOf('19:45'), 19.75); });
test('moods follow the day and always add up', () => {
  assert.deepEqual([3, 5.75, 6.8, 10, 14, 17.6, 18.6, 20, 22.75, 0.5].map(moodOf), ['night', 'dusk', 'golden', 'day', 'day', 'golden', 'dusk', 'night', 'night', 'night']);
  for (let h = 0; h < 24; h += 0.05) { const m = moods(h); assert.ok(Math.abs(m.day + m.golden + m.dusk + m.night - 1) < 1e-9, String(h)); }
});
test('windows and traffic: noon, evening, after midnight, and no jumps', () => {
  assert.ok(Math.abs(windowsAt(12) - 0.05) < 0.01); assert.ok(Math.abs(windowsAt(19.5) - 0.6) < 0.01); assert.ok(Math.abs(windowsAt(0.5) - 0.2) < 0.01); assert.ok(trafficAt(3) < 0.12 && trafficAt(8) > 0.95 && trafficAt(17.5) > 0.95);
  for (const f of [windowsAt, trafficAt]) for (let h = 0; h < 24; h += 0.02) assert.ok(Math.abs(f(h) - f(h + 0.02)) < 0.02, String(h));
});
test('touching a showing moves the light there in 1.2 s and letting go brings it back', () => {
  const l = new Light(() => 10); assert.equal(l.tick(0.1), undefined); l.hold(20); for (let i = 0; i < 6; i++) l.tick(0.1); assert.ok(Math.abs(l.hour - 15) < 0.01); for (let i = 0; i < 7; i++) l.tick(0.1); assert.equal(l.hour, 20); assert.equal(l.tick(0.1), undefined); l.hold(); for (let i = 0; i < 13; i++) l.tick(0.1); assert.equal(l.hour, 10);
  const n = new Light(() => 23); n.hold(1); for (let i = 0; i < 6; i++) n.tick(0.1); assert.ok(n.hour < 0.01 || n.hour > 23.99, String(n.hour)); n.tick(9); assert.equal(n.hour, 1);
});
test('the next showing says which day it is', () => {
  const late = at('2026-12-26T22:45'), s = nextShow('century', late)!; assert.equal(s.day, '2026-12-27'); assert.equal(s.time, '12:00'); assert.equal(dayWord(s.day, 'en', late), 'Tomorrow'); assert.equal(dayWord(s.day, 'am', late), 'ነገ');
  const past = at('2026-12-27T00:30'); assert.equal(dayWord(nextShow('century', past)!.day, 'en', past), ''); assert.equal(dayWord('2026-12-28', 'en', late), 'Monday'); assert.equal(dayWord('2026-12-28', 'am', late), 'ሰኞ');
});
test('a film is on where it is on, each with its own next time', () => {
  const now = at('2026-12-26T18:30'); const a = whereOn('doomsday', now); assert.deepEqual(new Set(a.map((x) => x.cinema)), new Set(['century', 'gast', 'garad'])); assert.equal(a.find((x) => x.cinema === 'garad')!.time, '19:30'); assert.deepEqual(whereOn('mayaye', now).map((x) => [x.cinema, x.day.slice(8), x.time]), [['ethiopia', '26', '19:45'], ['addis', '27', '11:30'], ['alem', '27', '13:00'], ['ambassador', '27', '13:00']]);
  for (const c of CINEMAS) assert.ok(nextShow(c.id, now));
});
