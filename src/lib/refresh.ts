/** The programme keeps itself up to date: what came with the app first, then the last one fetched, then today's. */
import { store } from './store.ts';
import { use } from './programme.ts';

const FROM = (import.meta as { env?: Record<string, string> }).env?.VITE_TIMES_URL ?? 'https://raw.githubusercontent.com/andymarrow/Cinemato/claude/century-cinema-booking-app-uaw9aq/shared/', KEY = 'century.programme', HOUR = 3600e3;
let asked = -Infinity, going: Promise<boolean> | undefined;
const tell = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('programme')); };
const get = async (name: string) => { const r = await fetch(FROM + name, { signal: AbortSignal.timeout(12000), cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); const s = await r.text(); if (s.length > 1e6) throw new Error('too long'); return JSON.parse(s); };
/** Newer than what is in use? A copy kept from last time never replaces a newer one that came with the app. */
let read = 0; const newer = (t: any, f: any) => { const at = Date.parse(t?.read); if (!(at >= read)) return false; const changed = use(t, f); read = Math.max(read, at); return changed; };
/** The copy kept from last time, straight away and without a connection. */
export function recall(bundled: string) { read = Date.parse(bundled); const k = store.read<{ t?: unknown; f?: unknown } | null>(KEY, null); return !!k && newer(k.t, k.f); }
/** Asks for today's, at most once an hour. True, and a 'programme' event on the window, when something changed. */
export function refresh(now = Date.now(), force = false): Promise<boolean> {
  if (going) return going; if (!force && now - asked < HOUR) return Promise.resolve(false); asked = now;
  return (going = Promise.all([get('times.json'), get('films.json')]).then(([t, f]) => { const was = read, changed = newer(t, f); if (read > was) store.set(KEY, JSON.stringify({ t, f })); if (changed) tell(); return changed; }).catch(() => { asked = now - HOUR + 60e3; return false; }).finally(() => { going = undefined; }));
}
