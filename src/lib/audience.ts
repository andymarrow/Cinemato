import { hallOf, seatsOf, viewFrom } from './layout.ts';
import type { Show } from './programme.ts';

export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A believable house for preview use: small groups who like the good seats.
 *  The same show always gives the same audience. */
export function sampleAudience(show: Show): Set<string> {
  const h = hallOf(show.hall); const r = rng(hash(show.id)); const seats = seatsOf(h);
  const evening = Number(show.time.slice(0, 2)) >= 17;
  const target = seats.length * (0.16 + r() * 0.16 + (evening ? 0.16 : 0));
  const out = new Set<string>();
  for (let guard = 0; out.size < target && guard < 4000; guard++) {
    const s = seats[Math.floor(r() * seats.length)];
    if (r() > viewFrom(h, s).score ** 0.8 + 0.06) continue;
    const n = 1 + Math.floor(r() * 4); const i = seats.indexOf(s);
    const run = seats.slice(i, i + n);
    if (run.length < n || run.some((x) => out.has(x.id) || x.row !== s.row || x.block !== s.block)) continue;
    run.forEach((x) => out.add(x.id));
  }
  return out;
}
