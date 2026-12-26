import type { Lang } from './time';
import type { Verdict } from './layout';
import { store } from './store';

const en = {
  enter: 'Come in', visit: 'Take me there', sample: 'Sample times', centre: 'Centre aisle', next: 'Next', hall: (n: string) => (n.startsWith('Gold') ? n : `Hall ${n}`), hallWord: 'Hall', birr: 'birr', people: 'How many', go: 'Continue', take: 'Take this seat', takeN: 'Take these seats', name: 'Your name', phone: 'Phone', book: 'Book',
  counter: 'Pay at the counter', row: 'Row', seat: 'Seat', seats: 'Seats', way: 'Show me the way', done: 'Done', yours: 'Your tickets', none: 'No tickets yet', left: 'Left aisle', right: 'Right aisle', down: (n: number) => (n === 0 ? 'Back row' : n === 1 ? '1 row down' : `${n} rows down`),
  metres: (n: number) => `${n} m away`, moved: 'Someone just took those. These are the closest.', offline: 'No connection. Try again in a moment.', enough: 'This number already has two bookings for this film.', noPicture: 'This device cannot show Cinemato. Updating it may help.', badName: 'Add your name', badPhone: 'Check the number', preview: 'Preview ticket. Not valid for entry.', full: 'No room for that many together',
  verdict: { sweet: 'The sweet spot', great: 'A great view', close: 'Right up close', side: 'From the side', back: 'The whole picture' } as Record<Verdict, string>,
  genre: { action: 'Action', comedy: 'Comedy', animation: 'Animation', drama: 'Drama' }, mins: (m: number) => `${Math.floor(m / 60)} h ${m % 60}`,
  a: { code: 'Ticket code', lights: 'Lights', turn: 'Turn the building', back: 'Back', tickets: 'Your tickets', cinemas: 'Cinemas', sit: 'Sit here', sound: 'Sound', lang: 'አማርኛ', left: 'Seat to the left', right: 'Seat to the right', fwd: 'Row in front', rear: 'Row behind', best: 'Best seats' }, best: 'Best seats', failed: 'Something went wrong. Try again.', retry: 'Try again',
};
const am: typeof en = {
  enter: 'ይግቡ', visit: 'ውሰደኝ', sample: 'የናሙና ሰዓት', centre: 'የመሃል መተላለፊያ', next: 'ቀጣይ', hall: (n) => (n.startsWith('Gold') ? n.replace('Gold', 'ጎልድ') : `አዳራሽ ${n}`), hallWord: 'አዳራሽ', birr: 'ብር', people: 'ስንት ሰው', go: 'ቀጥል', take: 'ይህን ወንበር ያዝ', takeN: 'እነዚህን ወንበሮች ያዝ', name: 'ስም', phone: 'ስልክ', book: 'ይያዙ',
  counter: 'ክፍያ በቲኬት ቢሮ', row: 'ረድፍ', seat: 'ወንበር', seats: 'ወንበሮች', way: 'መንገዱን አሳየኝ', done: 'ጨርስ', yours: 'ቲኬቶችዎ', none: 'እስካሁን ቲኬት የለም', left: 'የግራ መተላለፊያ', right: 'የቀኝ መተላለፊያ', down: (n) => (n === 0 ? 'የመጨረሻው ረድፍ' : `${n} ረድፍ ወደ ታች`),
  metres: (n) => `${n} ሜትር ርቀት`, moved: 'ወንበሮቹ አሁን ተይዘዋል። ቅርብ ያሉትን መርጠናል።', offline: 'ግንኙነት የለም። ትንሽ ቆይተው ይሞክሩ።', enough: 'በዚህ ቁጥር ለዚህ ፊልም ሁለት ጊዜ ተይዟል።', noPicture: 'ይህ ስልክ ሲኒማቶን ማሳየት አልቻለም። ስልኩን ማዘመን ሊረዳ ይችላል።', badName: 'ስምዎን ያስገቡ', badPhone: 'ቁጥሩን ያረጋግጡ', preview: 'የሙከራ ቲኬት ነው። ለመግቢያ አያገለግልም።', full: 'አንድ ላይ በቂ ቦታ የለም',
  verdict: { sweet: 'ምርጥ ቦታ', great: 'ጥሩ እይታ', close: 'ለስክሪኑ ቅርብ', side: 'ከጎን በኩል', back: 'ሙሉ እይታ' },
  genre: { action: 'አክሽን', comedy: 'ኮሜዲ', animation: 'አኒሜሽን', drama: 'ድራማ' }, mins: (m) => `${Math.floor(m / 60)} ሰ ${m % 60} ደ`,
  a: { code: 'የቲኬት ኮድ', lights: 'መብራት', turn: 'ሕንፃውን ያዙሩ', back: 'ተመለስ', tickets: 'ቲኬቶችዎ', cinemas: 'ሲኒማ ቤቶች', sit: 'እዚህ ይቀመጡ', sound: 'ድምፅ', lang: 'English', left: 'ወደ ግራ', right: 'ወደ ቀኝ', fwd: 'ወደ ፊት', rear: 'ወደ ኋላ', best: 'ምርጥ ወንበሮች' }, best: 'ምርጥ ወንበሮች', failed: 'ችግር ተፈጥሯል። እንደገና ይሞክሩ።', retry: 'እንደገና ሞክር',
};
export const words = { en, am };
export let lang: Lang = (store.get('century.lang') as Lang) || (navigator.language.startsWith('am') ? 'am' : 'en');
export const setLang = (l: Lang) => { lang = l; store.set('century.lang', l); document.documentElement.lang = l; };
export const t = () => words[lang];

// ---- city: the opening, the city, the street and the programme --------------
const enCity = { seven: 'Seven cinemas', place: 'Addis Ababa', all: 'All cinemas', visit: 'Visit', turn: 'Turn', films: 'Films', city: 'City', directions: 'Directions', ticket: 'Show the ticket', begun: 'It has begun', full: (n: number) => `${n}% full` };
const amCity: typeof enCity = { seven: 'ሰባት ሲኒማ ቤቶች', place: 'አዲስ አበባ', all: 'ሁሉም ሲኒማ ቤቶች', visit: 'ይጎብኙ', turn: 'ያዙሩ', films: 'ፊልሞች', city: 'ከተማው', directions: 'አቅጣጫ', ticket: 'ቲኬቱን ያሳዩ', begun: 'ተጀምሯል', full: (n) => `${n}% ተይዟል` };
/** Words for these screens. */
export const tc = () => (lang === 'am' ? amCity : enCity);
// ---- end of city ------------------------------------------------------------
