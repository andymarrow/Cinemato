/** One bell for a film that is not here yet: on the morning it opens. */
import { LocalNotifications } from '@capacitor/local-notifications';
import { native, saveFile } from './phone';
import { store } from '../lib/store';
import { hash } from '../lib/audience';
import { showStart } from '../lib/time';
import { opening } from '../lib/tonight';
import type { Reel } from '../lib/films';

const KEY = 'century.firsts', list = () => store.read<string[]>(KEY, []), at = (f: Reel) => showStart(f.soon!.day!, '09:00'), id = (f: Reel) => hash('film ' + f.id) & 0x7fffffff;
/** Only a posted day can ring. */
export const canRing = (f: Reel, now = Date.now()) => !!f.soon?.day && at(f) > now + 60e3; export const rung = (f: Reel) => native && list().includes(f.id);
/** In a browser the calendar does it. The phone asks for leave only here, on the tap. */
export async function ring(f: Reel, title: string, body: string): Promise<'on' | 'off' | 'no' | 'calendar'> {
  if (!native) { saveFile(new Blob([opening(f.id, f.soon!.day!, title, body)], { type: 'text/calendar' }), 'cinemato.ics'); return 'calendar'; }
  if (rung(f)) { await LocalNotifications.cancel({ notifications: [{ id: id(f) }] }); store.set(KEY, JSON.stringify(list().filter((x) => x !== f.id))); return 'off'; }
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return 'no'; await LocalNotifications.schedule({ notifications: [{ id: id(f), title, body, schedule: { at: new Date(at(f)), allowWhileIdle: true }, isExactNotification: false }] }); store.set(KEY, JSON.stringify([...list(), f.id].slice(-40))); return 'on';
}
