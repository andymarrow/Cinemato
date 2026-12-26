import { MAX_PARTY, pickBlock, type Hall, type Seat } from './layout.ts';

const KEY = 'century.party';
/** How many of you there were last time. */
export const usual = () => { try { const n = Number(localStorage.getItem(KEY)); return Number.isInteger(n) && n >= 1 && n <= MAX_PARTY ? n : 2; } catch { return 2; } };
export const remember = (n: number) => { try { localStorage.setItem(KEY, String(n)); } catch { /* private window */ } };

/** The most people who can still sit side by side. */
export function mostTogether(h: Hall, taken: ReadonlySet<string>) { let n = Math.min(MAX_PARTY, Math.max(...h.blocks)); while (n > 0 && !pickBlock(h, taken, n).length) n--; return n; }
/** Seats for everyone, or for as many as fit. Near `at` when that works, else the best in the house. */
export function fit(h: Hall, taken: ReadonlySet<string>, want: number, at?: Seat): Seat[] {
  const n = Math.min(want, mostTogether(h, taken)); if (!n) return []; const near = at ? pickBlock(h, taken, n, at) : []; return near.length ? near : pickBlock(h, taken, n);
}
/** Seats next to a friend, or as close as the hall allows. */
export function beside(h: Hall, taken: ReadonlySet<string>, friend: Seat[], all: Seat[]): { seat?: Seat; next: boolean } {
  const f = [...friend].sort((a, b) => a.col - b.col), a = f[0], b = f[f.length - 1]; if (!a) return { seat: pickBlock(h, taken, 1)[0], next: false }; const mine = new Set(f.map((s) => s.id)), free = all.filter((s) => !taken.has(s.id) && !mine.has(s.id)), mid = dimsMid(all, a.row);
  const by = free.filter((s) => s.row === a.row && ((s.col === a.col - 1 && s.block === a.block) || (s.col === b.col + 1 && s.block === b.block))).sort((x, y) => Math.abs(x.col - mid) - Math.abs(y.col - mid));
  if (by[0]) return { seat: by[0], next: true }; return { seat: free.sort((x, y) => Math.abs(x.row - a.row) * 2 + Math.abs(x.col - a.col) - Math.abs(y.row - a.row) * 2 - Math.abs(y.col - a.col))[0], next: false };
}
const dimsMid = (all: Seat[], row: number) => { const r = all.filter((s) => s.row === row); return (r[0].col + r[r.length - 1].col) / 2; };
