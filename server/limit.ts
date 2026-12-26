/** So many a minute for each address, with a little in hand for a quick burst. */
export class Limit {
  private left = new Map<string, { n: number; at: number }>(); private perMinute: number; private burst: number; private now: () => number;
  constructor(perMinute: number, burst: number, now: () => number = Date.now) { this.perMinute = perMinute; this.burst = burst; this.now = now; }
  private look(who: string) { const t = this.now(), b = this.left.get(who); return Math.min(this.burst, b ? b.n + ((t - b.at) / 60e3) * this.perMinute : this.burst); }
  /** Is one more allowed? Does not use it up. */ ok(who: string) { return this.look(who) >= 1; }
  /** Uses one up, if there is one. */
  take(who: string) { const n = this.look(who); if (this.left.size > 5000) for (const k of this.left.keys()) if (this.look(k) >= this.burst) this.left.delete(k); if (n < 1) return false; this.left.set(who, { n: n - 1, at: this.now() }); return true; }
}

/** How many seats each address is holding at the moment, over all shows. */
export class Holding {
  private by = new Map<string, Map<string, { n: number; until: number }>>(); private most: number; private now: () => number;
  constructor(most: number, now: () => number = Date.now) { this.most = most; this.now = now; }
  /** Would these seats be too many? What this holder has already is given back first. */
  room(who: string, holder: string, seats: number) { const m = this.by.get(who); let n = seats; if (m) for (const [h, x] of m) if (x.until <= this.now()) m.delete(h); else if (h !== holder) n += x.n; return n <= this.most; }
  keep(who: string, holder: string, n: number, until: number) { if (this.by.size > 5000) for (const [w, m] of this.by) if (![...m.values()].some((x) => x.until > this.now())) this.by.delete(w); const m = this.by.get(who) ?? new Map(); m.set(holder, { n, until }); this.by.set(who, m); }
  free(who: string, holder: string) { const m = this.by.get(who); if (m?.delete(holder) && !m.size) this.by.delete(who); }
}
