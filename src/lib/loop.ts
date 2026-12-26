export interface Clock { request(f: (now: number) => void): number; cancel(id: number): void }
const page: Clock = { request: (f) => requestAnimationFrame(f), cancel: (id) => cancelAnimationFrame(id) };

/** One picture per refresh, however often the app is put away and taken out again: there is never more than one request waiting. */
export class Loop {
  private id = 0; private last = 0; private step: (seconds: number) => void; private clock: Clock;
  constructor(step: (seconds: number) => void, clock: Clock = page) { this.step = step; this.clock = clock; }
  start() { this.last = 0; this.next(); }
  stop() { this.clock.cancel(this.id); this.id = 0; }
  private next() { this.clock.cancel(this.id); this.id = this.clock.request(this.frame); }
  private frame = (now: number) => { this.next(); const s = this.last ? (now - this.last) / 1000 : 0.016; this.last = now; this.step(s); };
}

/** Skips refreshes evenly, so that pictures come about as often as they are wanted, on slow displays and on fast ones. */
export class Pace {
  private seen: number[] = []; private n = 0; private gone = 0;
  /** Seconds since the last picture when the next one is due, otherwise 0. */
  due(refresh: number, rate: number): number {
    this.seen.push(refresh); if (this.seen.length > 40) this.seen.shift(); const quick = [...this.seen].sort((a, b) => a - b)[this.seen.length >> 2], every = Math.max(1, Math.floor(1 / Math.max(quick, 0.004) / rate + 0.15));
    this.gone += refresh; if (++this.n < every) return 0; const g = this.gone; this.n = this.gone = 0; return g;
  }
}
