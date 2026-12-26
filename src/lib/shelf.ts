import { saved, store, type Booking } from './booking';

const change = (code: string, f: (b: Booking) => void) => store(saved().map((b) => { if (b.code === code) f(b); return b; }));
/** One mark, on or off. */
export const tick = (code: string, on: boolean) => change(code, (b) => { b.star = on; });
export const torn = (code: string) => change(code, (b) => { b.torn = true; });
/** Pictures of evenings that are over take a tenth of the room, so there is room for years of them. */
export async function shrink(old: Booking[]) {
  const big = old.filter((b) => (b.view?.length ?? 0) > 45000); if (!big.length) return; const small = new Map<string, string>();
  for (const b of big) { const im = new Image(); im.src = b.view!; try { await im.decode(); } catch { continue; } const c = document.createElement('canvas'); c.width = 420; c.height = 243; c.getContext('2d')!.drawImage(im, 0, 0, 420, 243); small.set(b.code, c.toDataURL('image/jpeg', 0.76)); }
  store(saved().map((b) => (small.has(b.code) ? { ...b, view: small.get(b.code) } : b)));
}
