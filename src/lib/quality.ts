const SMOOTH = 21.5, MANY = 60; // milliseconds a picture may take, and how many pictures make up one opinion
type Try = 'first' | 'lowest' | 'between' | 'better';

/** Finds the best looking level (0) that this phone still draws smoothly. It looks at the middle one of sixty pictures, so a single hiccup never counts.
 *  When less detail changes nothing, the phone is holding the rate down by itself (to save its battery, say), and everything goes back to how it was. */
export class Quality {
  level: number; private last: number; private set: (level: number, sure: boolean) => void;
  private seen: number[] = []; private calm = 0; private go?: Try; private before = 0; private from = 0; private lo = 0; private hi = 0; private cap = 0; private easy = 0; private stay = false;
  /** `set` puts a level into force; `sure` when it is worth remembering. */
  constructor(last: number, start: number, set: (level: number, sure: boolean) => void) { this.last = last; this.level = Math.min(last, Math.max(0, start)); this.set = set; }
  /** Something heavy just happened; do not judge for a while. */
  rest(until: number) { this.calm = Math.max(this.calm, until); this.seen = []; }
  private to(level: number, go?: Try) { const sure = !go; if (level !== this.level || sure) { this.level = level; this.set(level, sure); } this.go = go; this.easy = 0; }
  picture(ms: number, now: number) {
    if (now < this.calm || ms > 250) return; this.seen.push(ms); if (this.seen.length < MANY) return; const m = [...this.seen].sort((a, b) => a - b)[MANY >> 1]; this.seen = []; this.rest(now + 150); this.judge(m);
  }
  private judge(m: number) {
    const slow = m > SMOOTH;
    if (this.go === 'better') { if (slow) { this.stay = true; this.to(this.level + 1); } else this.to(this.level); return; }
    if (this.go === 'between') { if (slow) this.lo = this.level; else this.hi = this.level; if (this.hi - this.lo <= 1) this.to(this.hi); else this.to((this.lo + this.hi) >> 1, 'between'); return; }
    if (this.go === 'lowest') { if (m > this.before * 0.9) { this.cap = m; this.to(this.from); } else if (slow) this.to(this.last); else { this.lo = this.from; this.hi = this.last; if (this.hi - this.lo <= 1) this.to(this.hi); else this.to((this.lo + this.hi) >> 1, 'between'); } return; }
    if (this.go === 'first') { if (!slow) this.to(this.level); else if (this.level < this.last) this.to(this.last, 'lowest'); else if (m > this.before * 0.9) { this.cap = m; this.to(this.from); } else this.to(this.level); return; }
    if (slow) { this.easy = 0; if (this.level >= this.last || (this.cap && m < this.cap * 1.25)) return; this.before = m; this.from = this.level; this.to(this.level + 1, 'first'); return; }
    this.cap = 0; this.easy += m * MANY; if (this.easy > 20000 && this.level && !this.stay) this.to(this.level - 1, 'better');
  }
}
