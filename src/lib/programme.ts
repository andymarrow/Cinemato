import { addDays, addisDay, showStart } from './time.ts';
import { CINEMAS, hallOf, type CinemaId, type HallId } from './layout.ts';

export interface Film { id: string; title: string; lines: string[]; /** Ethiopian films carry their own name. */ am?: string; genre: 'action' | 'comedy' | 'animation' | 'drama'; rating?: string; /** Left out when the cinema has not said. */ minutes?: number; tint: string; /** Official trailer on YouTube. */ trailer: string; /** Black borders to leave out of its frames: share of width and height kept. */ keep?: [number, number] }
export interface Show { id: string; cinema: CinemaId; film: string; day: string; time: string; hall: HallId; format: '2D' | '3D'; price: number }

export const FILMS: Film[] = [
  { id: 'doomsday', title: 'Avengers: Doomsday', lines: ['Avengers:', 'Doomsday'], genre: 'action', rating: 'PG-13', minutes: 150, tint: '#12a566', trailer: 'Wb8Tq_HD4E8' },
  { id: 'jumanji', title: 'Jumanji: Open World', lines: ['Jumanji:', 'Open World'], genre: 'comedy', rating: 'PG-13', minutes: 126, tint: '#e8930c', trailer: 'nIw1O3zvOfE' },
  { id: 'birds', title: 'The Angry Birds Movie 3', lines: ['The Angry', 'Birds Movie 3'], genre: 'animation', rating: 'PG-13', minutes: 98, tint: '#e5402a', trailer: 'FjYzudbOzlY' },
  { id: 'mayaye', title: 'Mayaye', lines: ['Mayaye'], am: 'ማያዬ', genre: 'drama', minutes: 111, tint: '#d9a441', trailer: '9sCDyZEs7vU' },
  { id: 'kifle', title: 'Yekifle Tarik', lines: ['Yekifle', 'Tarik'], am: 'የክፍሌ ታሪክ', genre: 'drama', tint: '#4f7fd0', trailer: 'ZUjx5-UUmf4', keep: [0.92, 0.69] },
];
export const filmOf = (id: string) => FILMS.find((f) => f.id === id)!;

type Slot = [film: string, hall: HallId, times: string];
/** Times and halls as each cinema posted them for 26-27 December 2026 on its own channel. Alem posts no hall numbers, so the split
 *  between its two halls is ours. The last three post nothing online: their times are samples and the app says so.
 *  Until a live feed is connected, the same day repeats for the days that follow. */
const DAY: Record<CinemaId, Slot[]> = {
  century: [['doomsday', 'C1', '12:00 15:00 18:00'], ['doomsday', 'C3', '16:00 19:00'], ['jumanji', 'C3', '13:45'], ['birds', 'C3', '12:00']],
  gast: [['doomsday', 'G2', '12:00 15:00 18:00 21:00'], ['doomsday', 'V3', '11:00 14:00 17:00 20:00'], ['doomsday', 'V4', '16:30 19:00 21:30'], ['doomsday', 'V2', '13:00'], ['jumanji', 'G1', '16:00 18:15'], ['jumanji', 'V4', '12:00 14:15'], ['jumanji', 'V2', '21:00'], ['birds', 'G1', '12:00 14:00'], ['birds', 'V2', '15:30 17:15 19:15']],
  garad: [['doomsday', 'R1', '10:45 13:30 16:45 20:00 22:30'], ['doomsday', 'R2', '11:00 14:00 17:00 19:30 22:00']],
  alem: [['kifle', 'A1', '14:00 16:10 18:20 20:20'], ['kifle', 'A2', '17:10 19:10'], ['mayaye', 'A2', '13:00 15:00']],
  addis: [['kifle', 'D1', '14:00 16:30 19:00'], ['mayaye', 'D1', '11:30'], ['birds', 'D2', '11:00 13:00'], ['jumanji', 'D2', '15:00 17:30']],
  ambassador: [['mayaye', 'M1', '13:00 18:00'], ['kifle', 'M1', '15:30 20:15']],
  ethiopia: [['kifle', 'E1', '13:00 17:30'], ['mayaye', 'E1', '15:15 19:45']],
};
export const DAYS_AHEAD = 5;

/** Prices are placeholders, in birr, until each cinema confirms its list. */
export const showsOn = (day: string, cinema: CinemaId = 'century'): Show[] => {
  const base = CINEMAS.find((c) => c.id === cinema)!.price;
  return DAY[cinema].flatMap(([film, hall, times]) => times.split(' ').map((time) => ({ id: `${day}_${time.replace(':', '')}_${hall}`, cinema, film, day, time, hall, format: '2D' as const, price: hallOf(hall).price ?? base }))).sort((a, b) => a.time.localeCompare(b.time));
};

export function findShow(id: string, now = Date.now()): Show | undefined {
  const day = id.slice(0, 10); const today = addisDay(now);
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < today || day >= addDays(today, DAYS_AHEAD)) return;
  const hall = hallOf(id.split('_')[2]); return hall && showsOn(day, hall.cinema).find((s) => s.id === id);
}
/** Booking closes ten minutes into the film. */
export const isOpen = (s: Show, now = Date.now()) => showStart(s.day, s.time) + 10 * 60e3 > now;

/** Days worth showing: today drops out once its last film has started. */
export function openDays(cinema: CinemaId = 'century', now = Date.now()) {
  const t = addisDay(now);
  return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(t, i)).filter((d) => showsOn(d, cinema).some((s) => isOpen(s, now)));
}
/** What a cinema shows on a day, in the order of the shared list. */
export const filmsAt = (day: string, cinema: CinemaId) => { const on = new Set(showsOn(day, cinema).map((s) => s.film)); return FILMS.filter((f) => on.has(f.id)); };
