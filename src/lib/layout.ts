import list from '../../shared/cinemas.json' with { type: 'json' };

export type CinemaId = 'century' | 'gast' | 'garad' | 'alem' | 'addis' | 'ambassador' | 'ethiopia';
export type HallId = string;
export interface Hall {
  id: HallId; /** The number on the door. */ no: string; blocks: number[]; rows: number; pitch: number; rowDepth: number; aisle: number; firstRow: number; curve: number; screenW: number; screenY: number; height: number; rearWalk: number;
  /** Middle of the hall, and how far behind the front halls it lies. */ x: number; set: number; /** Passage that leads to a hall further back. */ via?: number; /** Steepest step between rows. */ rake?: number; price?: number;
  look: Record<string, string>; /** Fabric, shell, metal, headrest. */ seat: string[]; /** How the walls are dressed, and which chair stands here. */ style: string; chair: 'modern' | 'shell' | 'club' | 'recliner'; /** Lamp strength, for rooms that swallow light. */ gain?: number; cinema: CinemaId; /** Height of the cinema floor. */ lv: number;
}
export interface Cinema {
  id: CinemaId; name: string; am: string; short?: string; area: string; areaAm: string; at: number[]; half: number; back: number; lv: number; top: number; /** Half the width and the height of the front. */ face: number[]; front: number[][]; /** What the camera frames from the street: width, height, middle. */ shot: number[]; /** Side walls: where, from, to, height. */ sides: number[][]; /** Their colour. */ render: string; /** Colours of the entrance floor. */ lounge: Record<string, string>;
  price: number; tint: string; halls: Hall[]; /** It never says which hall: the number is ours, and is not shown. */ unnamed?: boolean;
}
export interface Seat { id: string; row: number; col: number; block: number; x: number; y: number; z: number; yaw: number }

export const CINEMAS = (list as unknown as Cinema[]).map((c) => ({ ...c, halls: c.halls.map((h) => ({ ...h, cinema: c.id, lv: c.lv })) }));
export const HALLS: Hall[] = CINEMAS.flatMap((c) => c.halls);
export const cinemaOf = (id: string) => CINEMAS.find((c) => c.id === id) ?? CINEMAS[0];
export const LOBBY_Z = -12;
export const SCREEN_RATIO = 2.39;
export const EYE = 1.18;
export const MAX_PARTY = 6;

/** The hall's number as people may read it, or nothing when the cinema does not give one. */
export const hallNo = (id: string) => { const h = hallOf(id); return cinemaOf(h.cinema).unnamed ? undefined : h.no; };
export const hallOf = (id: string) => HALLS.find((h) => h.id === id)!;

// Must match rise()/tier()/hall_dims() in blender/common.py.
export const rise = (r: number, h?: { rake?: number }) => (r === 0 ? 0 : Math.min(h?.rake ?? 0.36, 0.1 + 0.035 * r));
export const tier = (r: number, h?: { rake?: number }) => { let y = 0; for (let i = 1; i <= r; i++) y += rise(i, h); return y; };

export function dims(h: Hall) {
  const seatsW = h.blocks.reduce((a, b) => a + b, 0) * h.pitch + (h.blocks.length - 1) * h.aisle;
  const length = h.firstRow + (h.rows - 1) * h.rowDepth + 0.75 + h.rearWalk;
  const top = tier(h.rows - 1, h);
  return { seatsW, width: seatsW + 1.5, length, top, origin: [h.x, h.lv - top, LOBBY_Z - h.set - length] as const };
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
        out.push({ id: String.fromCharCode(65 + r) + (col + 1), row: r, col, block, x: sx, y: tier(r, h), z: h.firstRow + r * h.rowDepth - (sx * sx) / (2 * h.curve), yaw: Math.atan(sx / h.curve) });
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

/** The aisle that leads to a seat: where it runs, and what to call it. */
export function aisleTo(h: Hall, seat: Seat): { x: number; side: 'left' | 'centre' | 'right' } {
  const xs: number[] = []; let x = -dims(h).seatsW / 2; h.blocks.forEach((b, i) => { x += b * h.pitch; if (i < h.blocks.length - 1) { xs.push(x + h.aisle / 2); x += h.aisle; } });
  const near = xs.filter((_, i) => i === seat.block - 1 || i === seat.block), best = (near.length ? near : xs).reduce((a, b) => (Math.abs(b - seat.x) < Math.abs(a - seat.x) ? b : a));
  return { x: best, side: Math.abs(best) < 0.3 ? 'centre' : best < 0 ? 'left' : 'right' };
}
