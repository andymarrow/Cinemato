/** The hour in Addis Ababa, and how the place looks and moves at that hour. */
const TZ = 3 * 3600e3, wrap = (h: number) => ((h % 24) + 24) % 24;
/** 0 to 24, with fractions. */
export const addisHour = (t = Date.now()) => ((t + TZ) % 864e5) / 3600e3;
/** "19:30" as 19.5. */
export const hourOf = (time: string) => { const [h, m] = time.split(':').map(Number); return h + m / 60; };

/** Smooth curve through a few hours of the day, closing over midnight. */
const curve = (pts: [number, number][]) => (hour: number) => { const h = wrap(hour); let i = pts.findIndex((p) => p[0] > h); if (i < 0) i = pts.length; const a = i ? pts[i - 1] : [pts[pts.length - 1][0] - 24, pts[pts.length - 1][1]], b = i < pts.length ? pts[i] : [pts[0][0] + 24, pts[0][1]]; const t = (h - a[0]) / (b[0] - a[0]), s = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * s; };
/** Share of windows with a lamp on. */
export const windowsAt = curve([[0.5, 0.2], [4, 0.08], [6, 0.2], [8, 0.08], [12, 0.05], [16.5, 0.08], [18, 0.36], [19.5, 0.6], [22, 0.5]]);
/** Share of the cars that are out. */
export const trafficAt = curve([[0.5, 0.14], [4, 0.06], [6, 0.35], [8, 1], [11, 0.7], [14, 0.72], [17.5, 1], [19.5, 0.9], [22, 0.45]]);

export type Mood = 'day' | 'golden' | 'dusk' | 'night';
const at = (m: Mood, h: number) => { const f = (a: number, b: number) => Math.min(1, Math.max(0, (h - a) / (b - a))); return m === 'day' ? f(7.2, 8.6) * (1 - f(16.2, 17.4)) : m === 'golden' ? Math.max(f(5.9, 6.5) * (1 - f(7.2, 8.6)), f(16.2, 17.4) * (1 - f(18, 18.5))) : m === 'dusk' ? Math.max(f(5.2, 5.7) * (1 - f(5.9, 6.5)), f(18, 18.5) * (1 - f(18.9, 19.6))) : Math.max(1 - f(5.2, 5.7), f(18.9, 19.6)); };
/** How much of each mood is in the air. They always add up to one. */
export const moods = (hour: number) => { const h = wrap(hour); return { day: at('day', h), golden: at('golden', h), dusk: at('dusk', h), night: at('night', h) }; };
export const moodOf = (hour: number) => (Object.entries(moods(hour)) as [Mood, number][]).reduce((a, b) => (b[1] > a[1] ? b : a))[0];

/** The two hours you can ask for. */ export const DAY = 9.5, NIGHT = 20.5;

/** The light over the city. It keeps the real time until a showing is touched; then it drifts to that hour, and back when it is let go. */
export class Light {
  private h: number; private from = 0; private way = 0; private t = 1; private held?: number; private kept?: number; private seconds: number; private now: () => number;
  constructor(now: () => number = addisHour, seconds = 1.2) { this.now = now; this.seconds = seconds; this.h = now(); }
  get hour() { return wrap(this.h); }
  private go(to: number) { this.from = this.h; this.way = wrap(to - this.h + 12) - 12; this.t = 0; } // the short way round the clock
  /** The hour of a showing, or nothing to come back to now. */
  hold(h?: number) { if (h === this.held) return; this.held = h; if (this.kept == null) this.go(h ?? this.now()); }
  /** Day or night because you said so. It stays, whatever the clock or a showing says. */
  keep(h: number, atOnce = false) { this.kept = h; if (atOnce) { this.h = h; this.t = 1; } else this.go(h); }
  /** Whether it is light out, or about to be. */ get day() { const h = this.kept ?? this.held ?? this.now(); return h > 6 && h < 18; }
  /** One step. Says the hour when it has moved enough to be seen, else nothing. */
  tick(dt: number, still = false): number | undefined {
    if (this.t < 1) { this.t = still ? 1 : Math.min(1, this.t + dt / this.seconds); const s = this.t * this.t * (3 - 2 * this.t); this.h = this.from + this.way * s; return this.hour; }
    if (this.held != null || this.kept != null) return; const n = this.now(), d = wrap(n - this.h + 12) - 12; if (Math.abs(d) < 1 / 240) return; if (Math.abs(d) > 0.5) this.go(n); else this.h = n; return this.hour;
  }
}
