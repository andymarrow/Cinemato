/** Booking server: holds, bookings and a live seat list, on Node's built-in SQLite.
 *  The database, not the code, guarantees that a seat is sold once: (show, seat) is a primary key. */
import { createServer, type IncomingMessage } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomInt } from 'node:crypto';
import { CINEMAS, hallOf, seatsOf, MAX_PARTY } from '../src/lib/layout.ts';
import { findShow, isOpen, showsOn, openDays, FILMS } from '../src/lib/programme.ts';
import { refresh } from '../src/lib/refresh.ts';
import { cleanPhone } from '../src/lib/booking.ts';
import { addDays, addisDay } from '../src/lib/time.ts';
import { Holding, Limit } from './limit.ts';

const HOLD_MS = 8 * 60e3, PER_PHONE = 2 /* bookings for one show */, KEEP_DAYS = 30 /* names and phone numbers, after the show */;
class Http extends Error { status: number; extra: object; constructor(status: number, msg: string, extra: object = {}) { super(msg); this.status = status; this.extra = extra; } }

export function open(path: string, now: () => number = Date.now) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout = 3000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS bookings (code TEXT PRIMARY KEY, show TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pay_at_counter', at INTEGER NOT NULL, request TEXT);
    CREATE TABLE IF NOT EXISTS seats (show TEXT NOT NULL, seat TEXT NOT NULL, holder TEXT, until INTEGER, code TEXT REFERENCES bookings(code), PRIMARY KEY (show, seat));
    CREATE INDEX IF NOT EXISTS seats_holder ON seats(holder);
    CREATE INDEX IF NOT EXISTS seats_until ON seats(until) WHERE code IS NULL;
    CREATE INDEX IF NOT EXISTS seats_code ON seats(code);
    CREATE INDEX IF NOT EXISTS bookings_show ON bookings(show, phone);`);
  if (!db.prepare('PRAGMA table_info(bookings)').all().some((c) => c.name === 'request')) db.exec('ALTER TABLE bookings ADD COLUMN request TEXT'); // a desk from before
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS bookings_request ON bookings(request) WHERE request IS NOT NULL');
  const q = {
    sweep: db.prepare('DELETE FROM seats WHERE code IS NULL AND until <= ?'),
    drop: db.prepare('DELETE FROM seats WHERE holder = ? AND code IS NULL'),
    taken: db.prepare('SELECT seat FROM seats WHERE show = ? AND (code IS NOT NULL OR (until > ? AND holder IS NOT ?))'),
    add: db.prepare('INSERT OR IGNORE INTO seats (show, seat, holder, until) VALUES (?, ?, ?, ?)'),
    sell: db.prepare('UPDATE seats SET code = ?, until = NULL WHERE show = ? AND seat = ? AND holder = ? AND code IS NULL'),
    book: db.prepare('INSERT INTO bookings (code, show, name, phone, total, at, request) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    again: db.prepare('SELECT * FROM bookings WHERE request = ?'),
    count: db.prepare('SELECT count(*) AS n FROM bookings WHERE show = ? AND phone = ?'),
    forget: db.prepare("UPDATE bookings SET name = '', phone = '', request = NULL WHERE show < ? AND phone <> ''"),
    get: db.prepare('SELECT * FROM bookings WHERE code = ?'),
    seatsOf: db.prepare('SELECT seat FROM seats WHERE code = ?'),
  };
  const tx = <T>(f: () => T): T => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

  function check(showId: unknown, seats: unknown) {
    const show = typeof showId === 'string' ? findShow(showId, now()) : undefined;
    if (!show) throw new Http(404, 'no_such_show');
    if (!isOpen(show, now())) throw new Http(410, 'show_started');
    const real = new Set(seatsOf(hallOf(show.hall)).map((s) => s.id));
    if (!Array.isArray(seats) || !seats.length || seats.length > MAX_PARTY || new Set(seats).size !== seats.length || !seats.every((s) => real.has(s))) throw new Http(400, 'bad_seats');
    return { show, seats: seats as string[] };
  }
  function holderOf(v: unknown) { if (typeof v !== 'string' || !/^[\w-]{16,64}$/.test(v)) throw new Http(400, 'bad_holder'); return v; }
  function grab(show: string, seats: string[], holder: string) {
    q.sweep.run(now()); q.drop.run(holder);
    const clash = seats.filter((s) => !q.add.run(show, s, holder, now() + HOLD_MS).changes);
    if (clash.length) throw new Http(409, 'taken', { seats: clash });
  }
  let swept = ''; const forget = () => { const d = addisDay(now()); if (d !== swept) { swept = d; q.forget.run(addDays(d, -KEEP_DAYS)); } }; forget();
  const answer = (b: Record<string, unknown>) => ({ code: b.code as string, show: b.show as string, seats: q.seatsOf.all(b.code as string).map((r) => r.seat as string), name: b.name as string, phone: b.phone as string, total: b.total as number, at: b.at as number });

  return {
    close: () => db.close(),
    taken(showId: string, holder = '') { if (!findShow(showId, now())) throw new Http(404, 'no_such_show'); return q.taken.all(showId, now(), holder).map((r) => r.seat as string); },
    hold(b: any) { const { show, seats } = check(b?.show, b?.seats); const holder = holderOf(b.holder); tx(() => grab(show.id, seats, holder)); return { until: now() + HOLD_MS }; },
    release(holder: string) { q.drop.run(holder); return {}; },
    /** Safe to ask twice: the same `request` always gets the same booking, never a second one. */
    book(b: any) {
      forget();      const request = b?.request == null ? null : holderOf(b.request); const had = request && q.again.get(request); if (had) return answer(had);
      const { show, seats } = check(b?.show, b?.seats); const holder = holderOf(b.holder);
      const name = String(b.name ?? '').trim(); const phone = cleanPhone(String(b.phone ?? ''));
      if (name.length < 2 || name.length > 60) throw new Http(400, 'bad_name');
      if (!phone) throw new Http(400, 'bad_phone');
      return tx(() => {
        const twin = request && q.again.get(request); if (twin) return answer(twin);
        if ((q.count.get(show.id, phone)!.n as number) >= PER_PHONE) throw new Http(403, 'enough');
        grab(show.id, seats, holder);
        const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code: string;
        do code = Array.from({ length: 6 }, () => a[randomInt(a.length)]).join(''); while (q.get.get(code));
        const at = now(), total = seats.length * show.price;
        q.book.run(code, show.id, name, phone, total, at, request);
        for (const s of seats) if (!q.sell.run(code, show.id, s, holder).changes) throw new Http(409, 'taken', { seats: [s] });
        return { code, show: show.id, seats, name, phone, total, at };
      });
    },
/** Only for somebody who also knows the last four digits of the phone number. A wrong code and wrong digits get the same answer. */
    find(code: string, last4: string) { const b = q.get.get(code) as Record<string, string> | undefined; if (!b || !/^\d{4}$/.test(last4) || !b.phone.endsWith(last4)) throw new Http(404, 'no_such_booking'); const { phone, request, ...rest } = b; return { ...rest, seats: q.seatsOf.all(code).map((r) => r.seat) }; },
  };
}

const body = async (r: IncomingMessage) => { const all: Buffer[] = []; let n = 0; for await (const c of r) { all.push(c); n += c.length; if (n > 1e4) throw new Http(413, 'too_big'); } try { return JSON.parse(Buffer.concat(all).toString('utf8')); } catch { throw new Http(400, 'bad_json'); } };

/** For each address and minute. Many phones can share one address, so the numbers can be raised; `proxy`: the desk stands behind one that names the real address. */
export interface Rules { writes?: number; reads?: number; wrong?: number; held?: number; proxy?: boolean; now?: () => number }
export function serve(desk: ReturnType<typeof open>, { writes = 10, reads = 60, wrong = 5, held = 24, proxy = false, now = Date.now }: Rules = {}) {
  const write = new Limit(writes, writes * 2, now), read = new Limit(reads, reads * 2, now), guess = new Limit(wrong, wrong, now), holding = new Holding(held, now); const slow = () => { throw new Http(429, 'slow_down'); };
  return createServer(async (req, res) => {
    const send = (code: number, j: unknown) => res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,PUT,POST,DELETE', 'access-control-max-age': '86400', ...(code === 429 && { 'retry-after': '60' }) }).end(JSON.stringify(j));
    try {
      const u = URL.parse(req.url ?? '', 'http://x'); if (!u || !req.url!.startsWith('/')) throw new Http(400, 'bad_address'); const p = u.pathname.split('/').filter(Boolean); const at = `${req.method} ${p[0] ?? ''}`;
      const who = (proxy && String(req.headers['x-forwarded-for'] ?? '').split(',').pop()!.trim()) || req.socket.remoteAddress || '';
      if (req.method === 'OPTIONS') return send(204, {});
      if (!(req.method === 'GET' ? read : write).take(who)) slow();
      if (at === 'GET programme') { const c = CINEMAS.find((x) => x.id === (p[1] ?? 'century')); if (!c) throw new Http(404, 'no_such_cinema'); return send(200, { cinema: c.id, films: FILMS, days: openDays(c.id).map((d) => ({ day: d, shows: showsOn(d, c.id) })) }); }
      if (at === 'GET cinemas') return send(200, CINEMAS.map(({ id, name, am, area, at, halls }) => ({ id, name, am, area, at, posted: openDays(id).length > 0, halls: halls.map((h) => ({ id: h.id, no: h.no, seats: seatsOf(h).length })) })));
      if (at === 'GET shows' && p[2] === 'seats') return send(200, { taken: desk.taken(p[1], u.searchParams.get('holder') ?? '') });
      if (at === 'PUT holds') { const b = await body(req), n = Array.isArray(b?.seats) ? b.seats.length : 0, holder = String(b?.holder); if (!holding.room(who, holder, n)) slow(); const r = desk.hold(b); holding.keep(who, holder, n, r.until); return send(200, r); }
      if (at === 'DELETE holds' && p[1]) { holding.free(who, p[1]); return send(200, desk.release(p[1])); }
      if (at === 'POST bookings') { const b = await body(req), r = desk.book(b); holding.free(who, String(b.holder)); return send(201, r); }
      if (at === 'GET bookings' && p[1]) { if (!guess.ok(who)) slow(); try { return send(200, desk.find(p[1].toUpperCase(), u.searchParams.get('phone') ?? '')); } catch (e) { guess.take(who); throw e; } }
      send(404, { error: 'not_found' });
    } catch (e) {
      if (e instanceof Http) return send(e.status, { error: e.message, ...e.extra });
      console.error(e); send(500, { error: 'server' });
    }
  });
}

if (import.meta.main ?? process.argv[1]?.endsWith('server/index.ts')) {
  const port = Number(process.env.PORT ?? 8787); refresh(); setInterval(() => refresh(), 15 * 60e3).unref();   // the same posted times the app uses
  serve(open(process.env.DB ?? 'cinemato.db'), { proxy: process.env.PROXY === '1', writes: Number(process.env.WRITES) || undefined, reads: Number(process.env.READS) || undefined }).listen(port, () => console.log(`Booking desk on :${port}`));
}
