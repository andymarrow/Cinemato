import type { Lang } from './time';
import type { Verdict } from './layout';
import { store } from './store';

const en = {
  enter: 'Come in', visit: 'Take me there', notPosted: 'Times not posted yet', elsewhere: 'New times are out', channel: 'See their channel', posted: (who: string, day: string) => `Posted by ${who}, ${day}`, nowAt: (w: string) => `Moved to ${w}`, nowIn: (w: string) => `Now in ${w}`, dropped: 'No longer on the cinema’s list', unsure: 'New times are out. Check before you go.', centre: 'Centre aisle', next: 'Next', hall: (n: string) => (n.startsWith('Gold') ? n : `Hall ${n}`), hallWord: 'Hall', birr: 'birr', people: 'How many', go: 'Continue', take: 'Take this seat', takeN: 'Take these seats', name: 'Your name', phone: 'Phone', book: 'Book',
  counter: 'Pay at the counter', row: 'Row', seat: 'Seat', seats: 'Seats', way: 'Show me the way', done: 'Done', yours: 'Your tickets', none: 'No tickets yet', left: 'Left aisle', right: 'Right aisle', down: (n: number) => (n === 0 ? 'Back row' : n === 1 ? '1 row down' : `${n} rows down`),
  metres: (n: number) => `${n} m away`, moved: 'Someone just took those. These are the closest.', offline: 'No connection. Try again in a moment.', enough: 'This number already has two bookings for this film.', noPicture: 'This device cannot show Cinemato. Updating it may help.', badName: 'Add your name', badPhone: 'Check the number', preview: 'Preview ticket. Not valid for entry.', full: 'No room for that many together',
  verdict: { sweet: 'The sweet spot', great: 'A great view', close: 'Right up close', side: 'From the side', back: 'The whole picture' } as Record<Verdict, string>,
  genre: { action: 'Action', comedy: 'Comedy', animation: 'Animation', drama: 'Drama', family: 'Family', horror: 'Horror', adventure: 'Adventure', thriller: 'Thriller' }, play: 'Play', mins: (m: number) => `${Math.floor(m / 60)} h ${m % 60}`,
  a: { code: 'Ticket code', lights: 'Lights', turn: 'Turn the building', back: 'Back', tickets: 'Your tickets', cinemas: 'Cinemas', sit: 'Sit here', day: 'Day', night: 'Night', sound: 'Sound', lang: 'አማርኛ', left: 'Seat to the left', right: 'Seat to the right', fwd: 'Row in front', rear: 'Row behind', best: 'Best seats' }, best: 'Best seats', failed: 'Something went wrong. Try again.', retry: 'Try again',
};
const am: typeof en = {
  enter: 'ይግቡ', visit: 'ውሰደኝ', notPosted: 'ሰዓቱ ገና አልወጣም', elsewhere: 'አዲስ ሰዓት ወጥቷል', channel: 'ቻናላቸውን ይመልከቱ', posted: (who, day) => `${who} የለጠፈው፣ ${day}`, nowAt: (w) => `ወደ ${w} ተዛውሯል`, nowIn: (w) => `አሁን ${w} ነው`, dropped: 'ከሲኒማ ቤቱ ዝርዝር ወጥቷል', unsure: 'አዲስ ሰዓት ወጥቷል። ከመሄድዎ በፊት ያረጋግጡ።', centre: 'የመሃል መተላለፊያ', next: 'ቀጣይ', hall: (n) => (n.startsWith('Gold') ? n.replace('Gold', 'ጎልድ') : `አዳራሽ ${n}`), hallWord: 'አዳራሽ', birr: 'ብር', people: 'ስንት ሰው', go: 'ቀጥል', take: 'ይህን ወንበር ያዝ', takeN: 'እነዚህን ወንበሮች ያዝ', name: 'ስም', phone: 'ስልክ', book: 'ይያዙ',
  counter: 'ክፍያ በቲኬት ቢሮ', row: 'ረድፍ', seat: 'ወንበር', seats: 'ወንበሮች', way: 'መንገዱን አሳየኝ', done: 'ጨርስ', yours: 'ቲኬቶችዎ', none: 'እስካሁን ቲኬት የለም', left: 'የግራ መተላለፊያ', right: 'የቀኝ መተላለፊያ', down: (n) => (n === 0 ? 'የመጨረሻው ረድፍ' : `${n} ረድፍ ወደ ታች`),
  metres: (n) => `${n} ሜትር ርቀት`, moved: 'ወንበሮቹ አሁን ተይዘዋል። ቅርብ ያሉትን መርጠናል።', offline: 'ግንኙነት የለም። ትንሽ ቆይተው ይሞክሩ።', enough: 'በዚህ ቁጥር ለዚህ ፊልም ሁለት ጊዜ ተይዟል።', noPicture: 'ይህ ስልክ ሲኒማቶን ማሳየት አልቻለም። ስልኩን ማዘመን ሊረዳ ይችላል።', badName: 'ስምዎን ያስገቡ', badPhone: 'ቁጥሩን ያረጋግጡ', preview: 'የሙከራ ቲኬት ነው። ለመግቢያ አያገለግልም።', full: 'አንድ ላይ በቂ ቦታ የለም',
  verdict: { sweet: 'ምርጥ ቦታ', great: 'ጥሩ እይታ', close: 'ለስክሪኑ ቅርብ', side: 'ከጎን በኩል', back: 'ሙሉ እይታ' },
  genre: { action: 'አክሽን', comedy: 'ኮሜዲ', animation: 'አኒሜሽን', drama: 'ድራማ', family: 'የቤተሰብ', horror: 'አስፈሪ', adventure: 'ጀብዱ', thriller: 'ልብ አንጠልጣይ' }, play: 'ቴአትር', mins: (m) => `${Math.floor(m / 60)} ሰ ${m % 60} ደ`,
  a: { code: 'የቲኬት ኮድ', lights: 'መብራት', turn: 'ሕንፃውን ያዙሩ', back: 'ተመለስ', tickets: 'ቲኬቶችዎ', cinemas: 'ሲኒማ ቤቶች', sit: 'እዚህ ይቀመጡ', day: 'ቀን', night: 'ማታ', sound: 'ድምፅ', lang: 'English', left: 'ወደ ግራ', right: 'ወደ ቀኝ', fwd: 'ወደ ፊት', rear: 'ወደ ኋላ', best: 'ምርጥ ወንበሮች' }, best: 'ምርጥ ወንበሮች', failed: 'ችግር ተፈጥሯል። እንደገና ይሞክሩ።', retry: 'እንደገና ሞክር',
};
export const words = { en, am };
export let lang: Lang = (store.get('century.lang') as Lang) || (navigator.language.startsWith('am') ? 'am' : 'en');
export const setLang = (l: Lang) => { lang = l; store.set('century.lang', l); document.documentElement.lang = l; };
export const t = () => words[lang];

// ---- life: from choosing a seat to the evening itself -----------------------
const enLife = {
  sitDown: 'Sit down', inside: 'Look inside', sitHere: 'Sit here', again: 'Again', preview: 'Preview', noSeat: 'No seat is kept', make: 'Make a preview ticket', samplePrice: 'Sample price', upTo: (n: number) => `Up to ${n} together here`, sold: 'Every seat is taken', withPhone: 'Pay at the counter with this number',
  ask: 'Come sit with me', mySeat: (s: string) => `Seat ${s}`, mySeats: (s: string) => `Seats ${s}`, beside: 'Beside your friend', near: 'Close to your friend', friend: 'Your friend', late: 'That time has passed. This is the next one.', gone: 'That showing is no longer on.', saved: 'Picture saved, words copied', share: 'Share', way: 'Along the way', today: 'Today',
  calendar: 'Add to calendar', remind: 'Remind me', directions: 'Directions', bellOn: 'We will remind you an hour and a half before', bellOff: 'Reminder off', bellNo: 'Allow notifications in your phone settings', soon: (film: string) => `${film} in an hour and a half`, evenings: 'Your evenings', previews: 'Previews', keep: 'An evening to remember', and: ', ',
};
const amLife: typeof enLife = {
  sitDown: 'ይቀመጡ', inside: 'ውስጡን ይመልከቱ', sitHere: 'እዚህ ይቀመጡ', again: 'እንደገና', preview: 'ሙከራ', noSeat: 'ወንበር አይያዝም', make: 'የሙከራ ቲኬት ያዘጋጁ', samplePrice: 'የናሙና ዋጋ', upTo: (n) => `እዚህ አንድ ላይ እስከ ${n} ሰው`, sold: 'ሁሉም ወንበሮች ተይዘዋል', withPhone: 'በዚህ ስልክ ቁጥር በቲኬት ቢሮ ይክፈሉ',
  ask: 'አብረን እንቀመጥ', mySeat: (s) => `ወንበር ${s}`, mySeats: (s) => `ወንበሮች ${s}`, beside: 'ከጓደኛዎ አጠገብ', near: 'ከጓደኛዎ ቅርብ', friend: 'ጓደኛዎ', late: 'ያ ሰዓት አልፏል። ቀጣዩ ይህ ነው።', gone: 'ያ ፊልም በዚያ ሰዓት አይታይም።', saved: 'ሥዕሉ ተቀምጧል፣ ጽሑፉ ተቀድቷል', share: 'ያጋሩ', way: 'በመንገዱ ላይ', today: 'ዛሬ',
  calendar: 'ወደ ቀን መቁጠሪያ ያስገቡ', remind: 'ያስታውሱኝ', directions: 'አቅጣጫ', bellOn: 'ከአንድ ሰዓት ተኩል በፊት እናስታውስዎታለን', bellOff: 'ማስታወሻው ቀርቷል', bellNo: 'በስልክዎ ቅንብሮች ማሳወቂያ ይፍቀዱ', soon: (film) => `${film} ከአንድ ሰዓት ተኩል በኋላ`, evenings: 'ምሽቶችዎ', previews: 'ሙከራዎች', keep: 'የሚታወስ ምሽት', and: '፣ ',
};
/** Words for these screens. */
export const tl = () => (lang === 'am' ? amLife : enLife);
// one polite voice throughout
Object.assign(am, { go: 'ይቀጥሉ', take: 'ይህን ወንበር ይያዙ', takeN: 'እነዚህን ወንበሮች ይያዙ', way: 'መንገዱን ያሳዩኝ', done: 'ይጨርሱ', retry: 'እንደገና ይሞክሩ' }); am.a.back = 'ይመለሱ';
// ---- end of life ------------------------------------------------------------

// ---- city: the opening, the city, the street and the programme --------------
const enCity = { seven: 'Seven cinemas', place: 'Addis Ababa', all: 'All cinemas', visit: 'Visit', turn: 'Turn', films: 'Films', now: 'Now showing', soon: 'Coming soon', allFilms: 'All films', carry: 'Continue', none: 'No times posted yet', opens: (d: string) => `Opens ${d}`, trailer: 'Play the trailer', stop: 'Close the trailer', today: 'Today', tomorrow: 'Tomorrow', days: 'Day', later: (n: number) => `${n} more times`, at: (n: number) => (n === 1 ? '1 cinema' : `${n} cinemas`), want: { now: 'Now', ethiopian: 'Ethiopian', family: 'Family', plays: 'Plays', soon: 'Soon' }, ring: 'Remind me', ringOn: (d: string) => `We will remind you on ${d}`, ringBody: 'Opens today', city: 'City', directions: 'Directions', ticket: 'Show the ticket', begun: 'It has begun', full: (n: number) => `${n}% full` };
const amCity: typeof enCity = { seven: 'ሰባት ሲኒማ ቤቶች', place: 'አዲስ አበባ', all: 'ሁሉም ሲኒማ ቤቶች', visit: 'ይጎብኙ', turn: 'ያዙሩ', films: 'ፊልሞች', now: 'አሁን የሚታዩ', soon: 'በቅርብ ቀን', allFilms: 'ሁሉም ፊልሞች', carry: 'ይቀጥሉ', none: 'እስካሁን ሰዓት አልወጣም', opens: (d) => `${d} ይጀምራል`, trailer: 'ማስታወቂያውን ያጫውቱ', stop: 'ማስታወቂያውን ይዝጉ', today: 'ዛሬ', tomorrow: 'ነገ', days: 'ቀን', later: (n) => `ተጨማሪ ${n} ሰዓቶች`, at: (n) => `${n} ሲኒማ`, want: { now: 'አሁን', ethiopian: 'የኢትዮጵያ', family: 'ለቤተሰብ', plays: 'ቴአትር', soon: 'በቅርብ' }, ring: 'ያስታውሱኝ', ringOn: (d) => `${d} እናስታውስዎታለን`, ringBody: 'ዛሬ ይጀምራል', city: 'ከተማው', directions: 'አቅጣጫ', ticket: 'ቲኬቱን ያሳዩ', begun: 'ተጀምሯል', full: (n) => `${n}% ተይዟል` };
/** Words for these screens. */
export const tc = () => (lang === 'am' ? amCity : enCity);
// ---- end of city ------------------------------------------------------------
