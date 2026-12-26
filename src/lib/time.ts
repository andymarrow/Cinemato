/** Addis Ababa time, the Ethiopian calendar and the Ethiopian clock (which counts from dawn). */
export type Lang = 'en' | 'am';
const TZ = 3 * 3600e3; // Ethiopia has no daylight saving

/** Calendar day in Addis as YYYY-MM-DD. */
export const addisDay = (t = Date.now()) => new Date(t + TZ).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const showStart = (day: string, time: string) => Date.parse(`${day}T${time}:00+03:00`);

const MONTHS_AM = ['መስከረም', 'ጥቅምት', 'ኅዳር', 'ታህሳስ', 'ጥር', 'የካቲት', 'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜን'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_AM = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toEthiopian(day: string) {
  const jdn = Math.floor(Date.parse(day + 'T00:00Z') / 864e5) + 2440588;
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return { year: 4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460), month: Math.floor(n / 30) + 1, day: (n % 30) + 1 };
}

export function dateLabel(day: string, lang: Lang) {
  const d = new Date(day + 'T00:00Z'); const e = toEthiopian(day);
  return lang === 'am'
    ? { week: DAYS_AM[d.getUTCDay()], num: String(e.day), month: MONTHS_AM[e.month - 1] }
    : { week: DAYS_EN[d.getUTCDay()], num: String(d.getUTCDate()), month: MONTHS_EN[d.getUTCMonth()] };
}

/** "15:00" becomes 3:00 PM, or 9:00 with ከቀኑ on the Ethiopian clock. */
export function timeLabel(time: string, lang: Lang) {
  const [h, m] = time.split(':').map(Number); const mm = String(m).padStart(2, '0');
  if (lang === 'en') return { clock: `${h % 12 || 12}:${mm}`, part: h < 12 ? 'AM' : 'PM' };
  return { clock: `${(h + 6) % 12 || 12}:${mm}`, part: h < 6 ? 'ከሌሊቱ' : h < 12 ? 'ከጠዋቱ' : h < 18 ? 'ከቀኑ' : 'ከምሽቱ' };
}
/** The same moment in one line, in either calendar and clock. */
export function whenIn(day: string, time: string, lang: Lang) { const d = dateLabel(day, lang), t = timeLabel(time, lang); return lang === 'am' ? `${d.week} ${d.month} ${d.num}፣ ${t.part} ${t.clock}` : `${d.week} ${d.num} ${d.month}, ${t.clock} ${t.part}`; }
/** ...and in the one you are not reading, so nobody arrives six hours wrong. */
export const otherClock = (day: string, time: string, lang: Lang) => whenIn(day, time, lang === 'am' ? 'en' : 'am');
