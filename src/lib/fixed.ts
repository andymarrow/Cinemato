/** The same made-up programme every day at every cinema, for tests and for trying things out (add ?fixed to the address while developing). It is never part of the app people get. */
import { addDays, addisDay } from './time.ts';
import type { CinemaId } from './layout.ts';

const DAY: Record<CinemaId, [film: string, hall: string, times: string][]> = {
  century: [['doomsday', 'C1', '12:00 15:00 18:00'], ['doomsday', 'C3', '16:00 19:00'], ['jumanji', 'C3', '13:45'], ['birds', 'C3', '12:00']],
  gast: [['doomsday', 'G2', '12:00 15:00 18:00 21:00'], ['doomsday', 'V3', '11:00 14:00 17:00 20:00'], ['doomsday', 'V4', '16:30 19:00 21:30'], ['doomsday', 'V2', '13:00'], ['jumanji', 'G1', '16:00 18:15'], ['jumanji', 'V4', '12:00 14:15'], ['jumanji', 'V2', '21:00'], ['birds', 'G1', '12:00 14:00'], ['birds', 'V2', '15:30 17:15 19:15']],
  garad: [['doomsday', 'R1', '10:45 13:30 16:45 20:00 22:30'], ['doomsday', 'R2', '11:00 14:00 17:00 19:30 22:00']],
  alem: [['kifle', 'A1', '14:00 16:10 18:20 20:20'], ['kifle', 'A2', '17:10 19:10'], ['mayaye', 'A2', '13:00 15:00']],
  addis: [['kifle', 'D1', '14:00 16:30 19:00'], ['mayaye', 'D1', '11:30'], ['birds', 'D2', '11:00 13:00'], ['jumanji', 'D2', '15:00 17:30']],
  ambassador: [['mayaye', 'M1', '13:00 18:00'], ['kifle', 'M1', '15:30 20:15']],
  ethiopia: [['kifle', 'E1', '13:00 17:30'], ['mayaye', 'E1', '15:15 19:45']],
};
export const fixed = (from = addDays(addisDay(), -4), days = 14, read = '2026-12-25T12:00:00Z') => ({
  read, titles: {}, soon: [], shown: [], cinemas: Object.fromEntries(Object.entries(DAY).map(([c, slots]) => [c, { channel: 'example_channel', days: Object.fromEntries(Array.from({ length: days }, (_, i) => [addDays(from, i), { post: 100 + i, at: read, shows: slots.flatMap(([film, hall, times]) => times.split(' ').map((time) => ({ film, hall, time, format: '2D' }))) }])) }])),
});
