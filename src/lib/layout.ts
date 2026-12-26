import halls from '../../shared/halls.json' with { type: 'json' };

export type Hall = (typeof halls)[number];
export type HallId = 'C1' | 'C2' | 'C3';
export interface Seat { id: string; row: number; col: number; block: number; x: number; y: number; z: number; yaw: number }

export const HALLS = halls as Hall[];
export const LOBBY_Y = 14;
export const LOBBY_Z = -12;
export const SCREEN_RATIO = 2.39;
export const EYE = 1.18;
export const MAX_PARTY = 6;

export const hallOf = (id: string) => HALLS.find((h) => h.id === id)!;

// Must match rise()/tier()/hall_dims() in blender/common.py.
export const rise = (r: number) => (r === 0 ? 0 : Math.min(0.36, 0.1 + 0.035 * r));
export const tier = (r: number) => { let y = 0; for (let i = 1; i <= r; i++) y += rise(i); return y; };

export function dims(h: Hall) {
  const seatsW = h.blocks.reduce((a, b) => a + b, 0) * h.pitch + (h.blocks.length - 1) * h.aisle;
  const length = h.firstRow + (h.rows - 1) * h.rowDepth + 0.75 + h.rearWalk;
  const top = tier(h.rows - 1);
  return { seatsW, width: seatsW + 1.5, length, top, origin: [h.x, LOBBY_Y - top, LOBBY_Z - length] as const };
}

const cache = new Map<string, Seat[]>();
/** Every seat, front row first, left to right. Row A is nearest the screen. */
export function seatsOf(h: Hall): Seat[] {
  const hit = cache.get(h.id); if (hit) return hit;
  const out: Seat[] = [];
  const { seatsW } = dims(h);
  for (let r = 0; r < h.rows; r++) {
    let x = -seatsW / 2, col = 0;
    h.blocks.forEach((n, block) => {
      for (let c = 0; c < n; c++, col++) {
        const sx = x + (c + 0.5) * h.pitch;
        out.push({ id: String.fromCharCode(65 + r) + (col + 1), row: r, col, block, x: sx, y: tier(r), z: h.firstRow + r * h.rowDepth - (sx * sx) / (2 * h.curve), yaw: Math.atan(sx / h.curve) });
      }
      x += n * h.pitch + h.aisle;
    });
  }
  cache.set(h.id, out);
  return out;
}

export type Verdict = 'sweet' | 'great' | 'close' | 'side' | 'back';
export interface View { distance: number; fill: number; side: number; tilt: number; score: number; verdict: Verdict }

/** How the screen looks from a seat. Comfort bands follow published cinema guidance:
 *  the picture should span roughly 36-55 degrees, with its top edge under 35 degrees up. */
export function viewFrom(h: Hall, s: Seat): View {
  const ex = s.x, ey = s.y + EYE, ez = s.z;
  const w = h.screenW, sh = w / SCREEN_RATIO;
  const deg = 180 / Math.PI;
  const fill = (Math.atan2(w / 2 - ex, ez) - Math.atan2(-w / 2 - ex, ez)) * deg;
  const side = Math.abs(Math.atan2(ex, ez)) * deg;
  const tilt = Math.atan2(h.screenY + sh - ey, ez) * deg;
  const distance = Math.hypot(ex, ez, h.screenY + sh / 2 - ey);
  const bell = (v: number, ideal: number, lo: number, hi: number) => Math.exp(-(((v - ideal) / (v < ideal ? lo : hi)) ** 2));
  const score = bell(fill, 47, 26, 26) * bell(side, 0, 1, 27) * bell(Math.max(tilt, 14), 14, 1, 22);
  const verdict: Verdict = side > 21 ? 'side' : tilt > 27 || fill > 66 ? 'close' : score > 0.86 ? 'sweet' : fill < 41 ? 'back' : 'great';
  return { distance, fill, side, tilt, score, verdict };
}

/** Best run of `n` free seats side by side, near `at` when given, else best in the house. */
export function pickBlock(h: Hall, taken: ReadonlySet<string>, n: number, at?: Seat): Seat[] {
  const seats = seatsOf(h); const perRow = h.blocks.reduce((a, b) => a + b, 0);
  let best: Seat[] = [], bestCost = Infinity;
  for (let r = 0; r < h.rows; r++) {
    if (at && r !== at.row) continue;
    for (let c = 0; c + n <= perRow; c++) {
      const run = seats.slice(r * perRow + c, r * perRow + c + n);
      if (run[0].block !== run[n - 1].block || run.some((s) => taken.has(s.id))) continue;
      const mid = (run[0].col + run[n - 1].col) / 2;
      const cost = at ? Math.abs(mid - at.col) + (run.includes(at) ? 0 : 50) : -run.reduce((a, s) => a + viewFrom(h, s).score, 0) / n;
      if (cost < bestCost) { bestCost = cost; best = run; }
    }
  }
  return best;
}
