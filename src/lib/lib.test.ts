import test from 'node:test';
import assert from 'node:assert/strict';
import { HALLS, hallOf, pickBlock, seatsOf, viewFrom } from './layout.ts';
import { timeLabel, toEthiopian, dateLabel } from './time.ts';
import { showsOn, openDays, FILMS } from './programme.ts';
import { sampleAudience } from './audience.ts';
import { cleanPhone } from './booking.ts';

test('750 seats across three halls, all with unique names', () => {
  assert.equal(HALLS.reduce((n, h) => n + seatsOf(h).length, 0), 750);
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
  const day = showsOn('2026-12-26'); const m = (t: string) => { const [h, x] = t.split(':').map(Number); return h * 60 + x; };
  for (const a of day) for (const b of day) if (a !== b && a.hall === b.hall && a.time < b.time) assert.ok(m(a.time) + FILMS.find((f) => f.id === a.film)!.minutes <= m(b.time), `${a.id} runs into ${b.id}`);
});
test('late at night the programme starts tomorrow', () => {
  assert.equal(openDays(Date.parse('2026-12-26T18:00:00Z'))[0], '2026-12-27'); assert.equal(openDays(Date.parse('2026-12-26T08:00:00Z'))[0], '2026-12-26');
});
test('verdicts make sense', () => {
  for (const h of HALLS) {
    const s = seatsOf(h); const n = s.length / h.rows; const mid = Math.floor(n / 2);
    assert.equal(viewFrom(h, s[mid]).verdict, 'close'); assert.equal(viewFrom(h, s[0]).verdict, 'side');
    assert.equal(viewFrom(h, s[Math.round(h.rows * .66) * n + mid]).verdict, 'sweet', h.id);
  }
});
test('group picking keeps people together, in one block, on free seats', () => {
  for (const show of showsOn('2026-12-26')) { const h = hallOf(show.hall); const taken = sampleAudience(show);
    for (let n = 1; n <= 6; n++) { const p = pickBlock(h, taken, n); assert.equal(p.length, n); assert.ok(p.every((s, i) => !taken.has(s.id) && s.block === p[0].block && s.col === p[0].col + i)); }
    for (const s of seatsOf(h)) if (!taken.has(s.id)) assert.ok(pickBlock(h, taken, 1, s)[0] === s); }
});
test('sample audience is stable and plausible', () => {
  for (const s of showsOn('2026-12-27')) { const a = sampleAudience(s); assert.deepEqual([...a], [...sampleAudience(s)]); const f = a.size / seatsOf(hallOf(s.hall)).length; assert.ok(f > .12 && f < .55, String(f)); }
});
test('phones', () => { for (const p of ['0911234567', '+251 911 234 567', '251911234567', '911234567']) assert.equal(cleanPhone(p), '+251911234567'); assert.equal(cleanPhone('0811234567'), null); });
