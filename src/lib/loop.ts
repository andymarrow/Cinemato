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
