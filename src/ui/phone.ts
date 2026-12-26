/** What the phone itself does for us: its share sheet, its calendar, its map, its bell. */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import type { Booking } from '../lib/booking';
import type { Cinema } from '../lib/layout';
import { store } from '../lib/store';
import { hash } from '../lib/audience';
import { showStart } from '../lib/time';
import { calendar, endOf, mapLink, startOf } from '../lib/tonight';

/** android/.../Phone.java */
const Phone = registerPlugin<{ picture(o: { data: string }): Promise<{ uri: string }>; event(o: { title: string; place: string; note: string; from: number; to: number }): Promise<void>; awake(o: { on: boolean }): Promise<void> }>('Phone');
export const native = Capacitor.isNativePlatform(), android = Capacitor.getPlatform() === 'android' || /Android/.test(navigator.userAgent);
export const saveFile = (b: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); };

/** Sends a picture and a few words. `saved` when there is no share sheet here: the picture is in the downloads and the words are on the clipboard. */
export async function send(picture: HTMLCanvasElement, text: string, link: string): Promise<'sent' | 'saved'> {
  const words = link ? `${text}\n${link}` : text; const quiet = (e: any) => { if (!/cancel|abort/i.test(`${e?.name} ${e?.message}`)) throw e; };
  if (native) { const { uri } = await Phone.picture({ data: picture.toDataURL('image/jpeg', 0.88).split(',')[1] }); await Share.share({ text: words, files: [uri] }).catch(quiet); return 'sent'; }
  const b = await new Promise<Blob>((ok, no) => picture.toBlob((x) => (x ? ok(x) : no(new Error('picture'))), 'image/jpeg', 0.88)), file = new File([b], 'cinemato.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: words }).catch(quiet); return 'sent'; }
  saveFile(b, 'cinemato.jpg'); await navigator.clipboard?.writeText(words).catch(() => {}); return 'saved';
}
export async function toCalendar(b: Booking, o: { title: string; place: string; note: string }) { if (native) await Phone.event({ ...o, from: startOf(b), to: endOf(b) }); else saveFile(new Blob([calendar(b, o)], { type: 'text/calendar' }), 'cinemato.ics'); }
export function directions(c: Cinema) { const u = mapLink(c, android); if (!native && android) location.href = u; else window.open(u, '_blank', 'noopener'); }

// ---- one bell, an hour and a half before -----------------------------------
const KEY = 'century.bells', AHEAD = 90 * 60e3; const bells = (): string[] => store.read<string[]>(KEY, []); const ring = (l: string[]) => store.set(KEY, JSON.stringify(l.slice(-60))), id = (b: Booking) => hash(b.code) & 0x7fffffff;
/** Only an installed app can ring later. In a browser the calendar does it. */
export const canRemind = (b: Booking, now = Date.now()) => native && startOf(b) - AHEAD > now + 60e3; export const reminded = (b: Booking) => bells().includes(b.code);
/** The phone asks for leave only here, on the tap. */
export async function remind(b: Booking, title: string, body: string): Promise<'on' | 'off' | 'no'> {
  if (reminded(b)) { await LocalNotifications.cancel({ notifications: [{ id: id(b) }] }); ring(bells().filter((x) => x !== b.code)); return 'off'; }
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return 'no'; await LocalNotifications.schedule({ notifications: [{ id: id(b), title, body, schedule: { at: new Date(startOf(b) - AHEAD), allowWhileIdle: true }, isExactNotification: false }] }); ring([...bells(), b.code]); return 'on';
}

/** A showing was moved: the bell moves with it, once, and says what changed. */
export async function follow(b: Booking, to: { id: string; day: string; time: string }, title: string, body: string) {
  const KEY = 'century.belled', done = store.read<Record<string, string>>(KEY, {}); if (!native || done[b.code] === to.id + title) return; const at = Math.max(Date.now() + 5e3, showStart(to.day, to.time) - AHEAD);
  await LocalNotifications.cancel({ notifications: [{ id: id(b) }] }); await LocalNotifications.schedule({ notifications: [{ id: id(b), title, body, schedule: { at: new Date(at), allowWhileIdle: true }, isExactNotification: false }] }); store.set(KEY, JSON.stringify({ ...done, [b.code]: to.id + title }));
}

// ---- the display stays on while someone is reading your ticket ---------------
let lock: { release(): Promise<void> } | undefined, want = false;
export async function awake(on: boolean) { if (on === want) return; want = on; if (native) { Phone.awake({ on }).catch(() => {}); return; } try { if (on) { const l = await (navigator as any).wakeLock?.request('screen'); if (want) lock = l; else l?.release(); } else { await lock?.release(); lock = undefined; } } catch { /* not allowed here */ } }
