import test from 'node:test';
import assert from 'node:assert/strict';
import times from '../../shared/times.json' with { type: 'json' };
import films from '../../shared/films.json' with { type: 'json' };
import { asideOn, channelOf, coming, FILMS, filmOf, findShow, isOpen, linesOf, openDays, readFilms, readTimes, showing, showsOn, sourceOf, standing, unreadAt, use, type Show } from './programme.ts';
import { fixed } from './fixed.ts';
import { store } from './store.ts';
import { recall, refresh } from './refresh.ts';
import { CINEMAS, hallNo, hallOf } from './layout.ts';

const at = (s: string) => Date.parse(s + '+03:00'), NOW = at('2026-12-26T10:00:00'), copy = <T>(x: T): any => JSON.parse(JSON.stringify(x));
const one = (o: object = {}) => ({ read: '2026-12-26T06:00:00Z', titles: { '~cold-water': { title: 'Cold Water' } }, soon: [], shown: [], cinemas: { gast: { channel: 'gastcinema', days: { '2026-12-26': { post: 7, at: '2026-12-25T18:40:00Z', shows: [{ film: 'doomsday', hall: 'G1', time: '18:00', format: '2D' }, { film: '~cold-water', hall: 'G2', time: '15:00' }], aside: [{ film: 'doomsday', room: 'Gold 1', time: '20:00' }], ...o } } } } });

test('the files that come with the app are right, and every film has what it needs', () => {
  const f = readFilms(films)!; assert.ok(f); assert.ok(readTimes(times, f)); assert.ok(f.length >= 20); for (const x of f) { assert.ok(x.lines.length <= 2 && x.lines.join(' ') === x.title, x.id); if (x.ethiopian || x.kind === 'play') assert.ok(x.am, x.id); }
});
test('only posted days are offered; no day repeats', () => {
  assert.ok(use(one())); assert.deepEqual(openDays('gast', NOW), ['2026-12-26']); assert.deepEqual(openDays('century', NOW), []); assert.deepEqual(showsOn('2026-12-27', 'gast'), []); assert.equal(findShow('2026-12-27_1800_G1', NOW), undefined); assert.equal(findShow('2026-12-26_1800_G1', NOW)!.film, 'doomsday');
  assert.deepEqual(openDays('gast', at('2026-12-26T18:11:00')), []); assert.equal(sourceOf('2026-12-26', 'gast')!.link, 'https://t.me/gastcinema/7'); assert.deepEqual(asideOn('2026-12-26', 'gast', 'doomsday').map((x) => x.room), ['Gold 1']); assert.equal(channelOf('gast'), 'https://t.me/gastcinema');
});
test('a film nobody has added yet keeps its posted title; one nobody shows any more drops out', () => {
  use(one()); const f = filmOf('~cold-water'); assert.equal(f.title, 'Cold Water'); assert.equal(f.trailer, undefined); assert.ok(f.tint); assert.deepEqual(showing(NOW).map((x) => x.id).sort(), ['doomsday', '~cold-water'].sort()); assert.deepEqual(showing(at('2026-12-26T16:00:00')).map((x) => x.id), ['doomsday']); assert.deepEqual(showing(at('2026-12-28T10:00:00')), []); assert.ok(FILMS.length > 20);
});
test('coming: announced, not on, and not past its day', () => {
  const j = { ...one(), shown: ['narnia'], soon: [{ film: 'odyssey', at: 'gast', day: '2026-12-30', post: 9 }, { film: 'odyssey', at: 'garad', post: 3 }] }; use(j); const c = coming(NOW); assert.equal(c[0].id, 'odyssey'); assert.deepEqual(c[0].soon!.at, ['gast', 'garad']); assert.equal(c[0].soon!.day, '2026-12-30'); assert.ok(!c.some((f) => f.id === 'narnia')); assert.ok(!coming(at('2027-01-02T10:00:00')).some((f) => f.id === 'odyssey')); use(one());
});
test('a file with anything odd in it changes nothing', () => {
  use(one()); const bad: ((j: any) => void)[] = [(j) => (j.read = 'now'), (j) => (j.cinemas.gast.days['2026-12-26'].shows[0].time = '25:00'), (j) => (j.cinemas.gast.days['2026-12-26'].shows[0].hall = 'C1'), (j) => (j.cinemas.gast.days['2026-12-26'].shows[0].film = 'nobody'), (j) => (j.cinemas.gast.days['2026-13-26'] = j.cinemas.gast.days['2026-12-26']), (j) => (j.cinemas.gast.channel = 'x/../evil'), (j) => (j.titles['~cold-water'].title = '<img src=x>'), (j) => j.cinemas.gast.days['2026-12-26'].shows.push(j.cinemas.gast.days['2026-12-26'].shows[0]), (j) => (j.cinemas.gast.days['2026-12-26'].post = '7'), (j) => (j.soon = 'x'), (j) => (j.cinemas = null)];
  for (const f of bad) { const j = copy(one()); j.cinemas.gast.days['2026-12-26'].shows[1].time = '16:00'; f(j); assert.equal(use(j), false, f.toString()); assert.equal(showsOn('2026-12-26', 'gast')[0].time, '15:00', f.toString()); }
  for (const x of [null, [], 'x', 5, { films: [{ id: 'a' }] }]) assert.equal(use(one(), x), false); assert.equal(use(null), false);
});
test('a ticket hears what became of its showing', () => {
  use(one()); const s = findShow('2026-12-26_1800_G1', NOW) as Show; assert.equal(standing(s).state, 'same'); const day = (shows: object[], o: object = {}) => use(one({ shows, aside: [], ...o }));
  day([{ film: 'doomsday', hall: 'G1', time: '19:00' }, { film: 'doomsday', hall: 'G1', time: '12:00' }]); const m = standing(s); assert.ok(m.state === 'moved' && m.to.time === '19:00'); day([{ film: 'doomsday', hall: 'G2', time: '18:00' }]); const h = standing(s); assert.ok(h.state === 'moved' && h.to.hall === 'G2');
  day([{ film: 'birds', hall: 'G1', time: '18:00' }]); assert.equal(standing(s).state, 'gone'); day([], { unread: true }); assert.equal(standing(s).state, 'unsure'); assert.equal(unreadAt('gast', NOW)!.link, 'https://t.me/gastcinema/7'); use({ ...one(), cinemas: {} }); assert.equal(standing(s).state, 'none');
});
test('fetched once an hour, kept for later, and useless answers are ignored', async () => {
  use(one()); const was = globalThis.fetch; let asked = 0, body: any = { ...copy(one()), read: '2026-12-26T09:00:00Z' }; body.cinemas.gast.days['2026-12-26'].shows[0].time = '19:30'; globalThis.fetch = (async (u: string) => { asked++; return new Response(JSON.stringify(String(u).endsWith('films.json') ? films : body)); }) as any;
  assert.equal(await refresh(NOW), true); assert.equal(asked, 2); assert.equal(await refresh(NOW + 60e3), false); assert.equal(asked, 2); assert.equal(showsOn('2026-12-26', 'gast')[1].time, '19:30');
  use(one()); assert.equal(recall(), true, 'the kept copy, with no connection'); assert.equal(showsOn('2026-12-26', 'gast')[1].time, '19:30'); body = { hello: 1 }; assert.equal(await refresh(NOW + 2 * 3600e3), false); assert.equal(showsOn('2026-12-26', 'gast')[1].time, '19:30');
  body = { ...copy(one()), read: '2026-12-25T09:00:00Z' }; assert.equal(await refresh(NOW + 4 * 3600e3), false, 'older than what we have'); globalThis.fetch = (async () => { throw new Error('offline'); }) as any; assert.equal(await refresh(NOW + 6 * 3600e3), false); globalThis.fetch = was; store.drop('century.programme');
});
test('titles break where they pause', () => { assert.deepEqual(linesOf('Avengers: Doomsday'), ['Avengers:', 'Doomsday']); assert.deepEqual(linesOf('Hexed'), ['Hexed']); assert.deepEqual(linesOf('The Angry Birds Movie 3'), ['The Angry', 'Birds Movie 3']); });
test('the programme for trying things out fills every cinema', () => { use(fixed('2026-12-20')); for (const c of CINEMAS) assert.ok(showsOn('2026-12-26', c.id).some((s) => isOpen(s, NOW))); });
test('a cinema that names no halls never shows one', () => { assert.equal(hallNo('A1'), undefined); assert.equal(hallNo('V3'), hallOf('V3').no); });
