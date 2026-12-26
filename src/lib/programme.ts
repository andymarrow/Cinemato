import { addDays, addisDay, showStart } from './time.ts';
import type { HallId } from './layout.ts';

export interface Film { id: string; title: string; lines: string[]; genre: 'action' | 'comedy' | 'animation'; rating: string; minutes: number; tint: string }
export interface Show { id: string; film: string; day: string; time: string; hall: HallId; format: '2D' | '3D'; price: number }

export const FILMS: Film[] = [
  { id: 'doomsday', title: 'Avengers: Doomsday', lines: ['Avengers:', 'Doomsday'], genre: 'action', rating: 'PG-13', minutes: 150, tint: '#12a566' },
  { id: 'jumanji', title: 'Jumanji: Open World', lines: ['Jumanji:', 'Open World'], genre: 'comedy', rating: 'PG-13', minutes: 126, tint: '#e8930c' },
  { id: 'birds', title: 'The Angry Birds Movie 3', lines: ['The Angry', 'Birds Movie 3'], genre: 'animation', rating: 'PG-13', minutes: 98, tint: '#e5402a' },
];

/** Times and halls exactly as Century Cinema posted them for 26-27 December 2026.
 *  Until a live feed is connected, the same day repeats for the days that follow. */
const DAY: [film: string, time: string, hall: HallId][] = [
  ['doomsday', '12:00', 'C1'], ['doomsday', '15:00', 'C1'], ['doomsday', '16:00', 'C3'], ['doomsday', '18:00', 'C1'], ['doomsday', '19:00', 'C3'],
  ['jumanji', '13:45', 'C3'],
  ['birds', '12:00', 'C3'],
];
/** Birr. Placeholder until the cinema confirms its price list. */
export const PRICE = 350;
export const DAYS_AHEAD = 5;

export const showsOn = (day: string): Show[] =>
  DAY.map(([film, time, hall]) => ({ id: `${day}_${time.replace(':', '')}_${hall}`, film, day, time, hall, format: '2D', price: PRICE }));

export function findShow(id: string, now = Date.now()): Show | undefined {
  const day = id.slice(0, 10); const today = addisDay(now);
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < today || day >= addDays(today, DAYS_AHEAD)) return;
  return showsOn(day).find((s) => s.id === id);
}
/** Booking closes ten minutes into the film. */
export const isOpen = (s: Show, now = Date.now()) => showStart(s.day, s.time) + 10 * 60e3 > now;

/** Days worth showing: today drops out once its last film has started. */
export function openDays(now = Date.now()) {
  const t = addisDay(now);
  return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(t, i)).filter((d) => showsOn(d).some((s) => isOpen(s, now)));
}
