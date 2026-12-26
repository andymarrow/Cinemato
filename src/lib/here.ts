/** Remembers for a few minutes where somebody was choosing seats, in case the phone clears the page away in the meantime. As long as the booking desk holds the seats, and no longer. */
export const LIFE = 8 * 60e3; const KEY = 'century.here', WHO = 'century.holder';
export interface Here { show: string; seats: string[]; focus?: string }
type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** A browser tab remembers for itself. The app has no tabs, and after a restart only the lasting storage is left. */
const usual = (): Box => ((globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() ? localStorage : sessionStorage);
const read = <T extends { at: number }>(key: string, now: number, box: () => Box): T | null => { try { const x = JSON.parse(box().getItem(key) ?? 'null') as T | null; return x && now - x.at < LIFE && now >= x.at ? x : null; } catch { return null; } };
const write = (key: string, x: object, box: () => Box) => { try { box().setItem(key, JSON.stringify(x)); } catch { /* then it is simply not remembered */ } };
export const here = {
  keep(h: Here, now = Date.now(), box = usual) { write(KEY, { ...h, at: now }, box); },
  last(now = Date.now(), box = usual): Here | null { const x = read<Here & { at: number }>(KEY, now, box); return x && typeof x.show === 'string' && Array.isArray(x.seats) && x.seats.length ? x : null; },
  drop(box = usual) { try { box().removeItem(KEY); } catch { /* nothing kept */ } },
  /** The name under which the booking desk holds our seats: the same one after a restart. */
  holder(now = Date.now(), box = usual): string { const id = read<{ id: string; at: number }>(WHO, now, box)?.id ?? crypto.randomUUID(); write(WHO, { id, at: now }, box); return id; },
};
