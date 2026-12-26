import { sampleAudience } from './audience.ts';
import { findShow, isOpen, type Show } from './programme.ts';

export interface Booking { code: string; show: Show; seats: string[]; name: string; phone: string; total: number; at: number; view?: string; preview: boolean; /** An evening worth keeping. */ star?: boolean; /** Its stub has been torn off. */ torn?: boolean }
export class SeatsTaken extends Error { seats: string[]; constructor(seats: string[]) { super('taken'); this.seats = seats; } }
export class Offline extends Error {}

export interface Desk {
  taken(show: Show): Promise<Set<string>>;
  hold(show: Show, seats: string[]): Promise<void>;
  release(): Promise<void>;
  book(show: Show, seats: string[], name: string, phone: string): Promise<Booking>;
}

/** 09..., 07..., +251... all become +2519XXXXXXXX. */
export function cleanPhone(p: string): string | null {
  const d = p.replace(/\D/g, '').replace(/^(00)?251/, '').replace(/^0/, '');
  return /^[79]\d{8}$/.test(d) ? '+251' + d : null;
}

const KEY = 'century.tickets';
export const saved = (): Booking[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
export function keep(b: Booking) {
  store([b, ...saved().filter((x) => x.code !== b.code)].slice(0, 120));
}
export function store(all: Booking[]) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); }
  catch { localStorage.setItem(KEY, JSON.stringify(all.map((x) => ({ ...x, view: undefined })))); } // storage full: drop the pictures, never the tickets
}

/** Runs on the phone alone, with a sample audience. Its tickets are marked as previews. */
class LocalDesk implements Desk {
  async taken(show: Show) {
    const t = sampleAudience(show);
    for (const b of saved()) if (b.show.id === show.id) b.seats.forEach((s) => t.add(s));
    return t;
  }
  async hold(show: Show, seats: string[]) { const t = await this.taken(show); const clash = seats.filter((s) => t.has(s)); if (clash.length) throw new SeatsTaken(clash); }
  async release() {}
  async book(show: Show, seats: string[], name: string, phone: string) {
    await this.hold(show, seats);
    const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => a[n % a.length]).join('');
    return { code, show, seats, name, phone, total: seats.length * show.price, at: Date.now(), preview: true };
  }
}

/** Talks to server/. Seats are held while you type, so nobody loses them at the last step. */
class RemoteDesk implements Desk {
  private holder = crypto.randomUUID();
  private base: string;
  constructor(base: string) { this.base = base; }
  private async call(method: string, path: string, body?: unknown) {
    let r: Response;
    try { r = await fetch(this.base + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12000) }); }
    catch { throw new Offline(); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) throw new SeatsTaken(j.seats ?? []);
    if (!r.ok) throw new Error(j.error ?? 'failed');
    return j;
  }
  async taken(show: Show) { return new Set<string>((await this.call('GET', `/shows/${show.id}/seats?holder=${this.holder}`)).taken); }
  async hold(show: Show, seats: string[]) { await this.call('PUT', '/holds', { holder: this.holder, show: show.id, seats }); }
  async release() { await this.call('DELETE', `/holds/${this.holder}`).catch(() => {}); }
  async book(show: Show, seats: string[], name: string, phone: string) {
    const b = await this.call('POST', '/bookings', { holder: this.holder, show: show.id, seats, name, phone });
    return { ...b, show: findShow(b.show) ?? show, preview: false } as Booking;
  }
}

const base = (import.meta as { env?: Record<string, string> }).env?.VITE_API_URL;
/** Whether a real booking desk answers. Without one, everything is a preview and says so. */
export const live = !!base;
export const desk: Desk = base ? new RemoteDesk(base.replace(/\/$/, '')) : new LocalDesk();
export { isOpen };
