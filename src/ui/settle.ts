import type { HallModel } from '../three/hall';
import type { Stage } from '../three/stage';
import { store } from '../lib/store';
import { murmur } from '../sound';

const KEY = 'century.sat'; const halls = (): string[] => store.read<string[]>(KEY, []);
/** Whether you have sat in this hall before. */
export const knows = (hall: string) => halls().includes(hall);
const learn = (hall: string) => { if (!knows(hall)) store.set(KEY, JSON.stringify([...halls(), hall])); };
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** You sink into the chair, the lights go out row by row, the talking stops, heads turn, and the film counts down. */
export class Settle {
  private t = 0; private pace: number; private phase: 'down' | 'count' | 'adapt' | 'done' = 'down'; private dark = 0; private hushed = false;
  constructor(private stage: Stage, private hall: HallModel, private roll: () => void) { this.pace = knows(hall.hall.id) ? 3.2 / 1.2 : 1; learn(hall.hall.id); hall.attend(stage.reduced ? 1 : 0); }
  get counting() { return this.phase === 'down' || this.phase === 'count'; }
  /** Lights or eyes are still changing. */ get moving() { return this.phase !== 'done'; }
  step(dt: number) {
    if (this.phase === 'done' || this.phase === 'count') return;
    if (this.phase === 'adapt') { this.dark = Math.max(0, this.dark - dt / 2.6); this.hall.dusk(smooth(0, 1, this.dark)); if (!this.dark) this.phase = 'done'; return; } // eyes get used to the dark
    const t = (this.t += dt * this.pace); if (this.stage.reduced) { if (t > 0.9) this.end(); return; }
    this.stage.sink = 0.16 * Math.exp(-4.6 * t) * Math.cos(6.4 * t); this.dark = smooth(0.6, 2.2, t); this.hall.dusk(this.dark); this.hall.attend(smooth(1.2, 2.1, t)); if (t > 0.6 && !this.hushed) { this.hushed = true; murmur(0); }
    if (t > 2.6) this.end();
  }
  private end() { this.phase = 'count'; this.stage.sink = 0; if (!this.stage.reduced) { this.dark = 1; this.hall.dusk(1); } this.hall.attend(1); murmur(0); this.roll(); }
  /** A tap jumps over whatever is left of it. */
  skip() { if (this.phase === 'down') this.end(); }
  /** The film runs: the light comes back to where you like it. */
  film() { if (this.phase !== 'done') this.phase = 'adapt'; }
  /** Standing up, or a hand on the light. */
  stop() { this.phase = 'done'; this.stage.sink = 0; this.hall.dusk(0); }
}
