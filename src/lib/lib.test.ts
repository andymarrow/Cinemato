import test from 'node:test';
import assert from 'node:assert/strict';
import { CINEMAS, HALLS, hallOf, pickBlock, seatsOf, viewFrom } from './layout.ts';
import { timeLabel, toEthiopian, dateLabel } from './time.ts';
import { showsOn, openDays, findShow, FILMS, use } from './programme.ts';
import { fixed } from './fixed.ts';
import { sampleAudience } from './audience.ts';
import { cleanPhone } from './booking.ts';

use(fixed('2026-12-20'));

test('halls hold what each cinema says it holds, and every seat has its own name', () => {
  assert.deepEqual(CINEMAS.map((c) => c.halls.reduce((n, h) => n + seatsOf(h).length, 0)), [750, 482, 480, 700, 1480, 1404, 1012]); assert.equal(new Set(HALLS.map((h) => h.id)).size, HALLS.length); assert.ok(HALLS.every((h) => h.rows <= 26 && /^[A-Z]\d$/.test(h.id)));
  for (const h of HALLS) assert.equal(new Set(seatsOf(h).map((s) => s.id)).size, seatsOf(h).length);
});
test('Ethiopian calendar agrees with the dates Century prints', () => {
  assert.deepEqual(toEthiopian('2026-12-26'), { year: 2019, month: 4, day: 17 });
  assert.deepEqual(toEthiopian('2027-01-03'), { year: 2019, month: 4, day: 25 });
  assert.deepEqual(toEthiopian('2026-09-11'), { year: 2019, month: 1, day: 1 });
  assert.deepEqual(toEthiopian('2027-09-11'), { year: 2019, month: 13, day: 6 });
  assert.deepEqual(toEthiopian('2027-09-12'), { year: 2020, month: 1, day: 1 });
  assert.equal(dateLabel('2026-12-26', 'am').month, 'ታህሳስ');
});
test('Ethiopian clock', () => {
  assert.deepEqual(timeLabel('11:00', 'am'), { clock: '5:00', part: 'ከጠዋቱ' }); assert.deepEqual(timeLabel('12:00', 'am'), { clock: '6:00', part: 'ከቀኑ' });
  assert.deepEqual(timeLabel('19:45', 'am'), { clock: '1:45', part: 'ከምሽቱ' }); assert.deepEqual(timeLabel('18:00', 'am'), { clock: '12:00', part: 'ከምሽቱ' });
});
test('no two films overlap in a hall', () => {
  const day = CINEMAS.flatMap((c) => showsOn('2026-12-26', c.id)); const m = (t: string) => { const [h, x] = t.split(':').map(Number); return h * 60 + x; };
  for (const a of day) for (const b of day) if (a !== b && a.hall === b.hall && a.time < b.time) assert.ok(m(a.time) + (FILMS.find((f) => f.id === a.film)!.minutes ?? 100) <= m(b.time), `${a.id} runs into ${b.id}`);
});
test('late at night the programme starts tomorrow', () => {
  assert.equal(openDays('century', Date.parse('2026-12-26T18:00:00Z'))[0], '2026-12-27'); assert.equal(openDays('century', Date.parse('2026-12-26T08:00:00Z'))[0], '2026-12-26');
});
test('verdicts make sense', () => {
  for (const h of HALLS.filter((x) => x.rows > 9)) {
    const s = seatsOf(h); const n = s.length / h.rows; const mid = Math.floor(n / 2);
    assert.equal(viewFrom(h, s[mid]).verdict, 'close'); assert.equal(viewFrom(h, s[0]).verdict, 'side');
    assert.equal(viewFrom(h, s[Math.round(h.rows * .66) * n + mid]).verdict, 'sweet', h.id);
  }
});
test('group picking keeps people together, in one block, on free seats', () => {
  for (const show of CINEMAS.flatMap((c) => showsOn('2026-12-26', c.id)).filter((s, i, a) => a.findIndex((x) => x.hall === s.hall) === i)) { const h = hallOf(show.hall); const taken = sampleAudience(show);
    for (let n = 1; n <= 6; n++) { const p = pickBlock(h, taken, n); if (n > Math.max(...h.blocks)) { assert.equal(p.length, 0); continue; } if (h.rows < 9 && !p.length) continue; assert.equal(p.length, n); assert.ok(p.every((s, i) => !taken.has(s.id) && s.block === p[0].block && s.col === p[0].col + i)); }
    for (const s of seatsOf(h)) if (!taken.has(s.id)) assert.ok(pickBlock(h, taken, 1, s)[0] === s); }
});
test('sample audience is stable and plausible', () => {
  for (const s of CINEMAS.flatMap((c) => showsOn('2026-12-27', c.id)).filter((x) => hallOf(x.hall).rows > 9)) { const a = sampleAudience(s); assert.deepEqual([...a], [...sampleAudience(s)]); const f = a.size / seatsOf(hallOf(s.hall)).length; assert.ok(f > .12 && f < .55, String(f)); }
});
test('phones', () => { for (const p of ['0911234567', '+251 911 234 567', '251911234567', '911234567']) assert.equal(cleanPhone(p), '+251911234567'); assert.equal(cleanPhone('0811234567'), null); });
test('a show belongs to one cinema, and can be found by its name alone', () => {
  const now = Date.parse('2026-12-26T08:00:00Z'); const ids = CINEMAS.flatMap((c) => showsOn('2026-12-27', c.id)); assert.equal(new Set(ids.map((s) => s.id)).size, ids.length);
  for (const s of ids) { assert.deepEqual(findShow(s.id, now), s); assert.equal(hallOf(s.hall).cinema, s.cinema); } assert.equal(findShow('2026-12-27_1200_Z9', now), undefined);
});
