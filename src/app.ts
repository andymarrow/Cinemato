import qrcode from 'qrcode-generator';
import { Capacitor } from '@capacitor/core';
import { App as Native } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Vector3 } from 'three';
import { Stage, type Rect } from './three/stage';
import { el, icon, mark } from './ui/dom';
import { lens, morph, polish, slider, touchLight } from './ui/glass';
import { lang, setLang, t, tc, tl } from './lib/i18n';
import { addisDay, dateLabel, otherClock, showStart, timeLabel, whenIn } from './lib/time';
import { asideOn, channelOf, FILMS, filmOf, findShow, filmsAt, isOpen, openDays, showsOn, sourceOf, standing, unreadAt, use, type Film, type Show } from './lib/programme';
import { recall, refresh } from './lib/refresh';
import { aisleTo, CINEMAS, cinemaOf, dims, hallNo, hallOf, MAX_PARTY, pickBlock, seatsOf, viewFrom, type Cinema, type CinemaId, type HallId, type Seat } from './lib/layout';
import { cleanPhone, desk, Enough, keep, live, Offline, saved, SeatsTaken, type Booking } from './lib/booking';
import { Trailer } from './ui/trailer';
import { store } from './lib/store';
import { Trip } from './lib/trip';
import { here, type Here } from './lib/here';
import { thrifty } from './lib/again';
import { airAt, fx, murmur, place, room, rustle, setSound, soundOn, step as footstep, sweet, tear, thump, wake } from './sound';
import { beside, fit, mostTogether, remember, usual } from './lib/party';
import { inWords, sorted, tonight, type Tonight } from './lib/tonight';
import { home, landing, linkTo, readLink, type Invite } from './lib/link';
import { shrink, tick as starred, torn } from './lib/shelf';
import { knows, Settle } from './ui/settle';
import { planSvg } from './ui/plan';
import { card } from './ui/card';
import { awake, canRemind, follow, directions, remind, reminded, send, toCalendar } from './ui/phone';
import { clock, vSky, whenNext } from './ui/sky';
import { vFilms } from './ui/films';
import { vFilm } from './ui/film';
import { DRAWN, left, taste, type Left, type Want } from './lib/films';
import { hand } from './ui/hand';
import { opening } from './ui/tonight';
import { dayWord, nextShow } from './lib/next';
import { DAY, NIGHT, hourOf, Light } from './lib/hour';

type Screen = 'loading' | 'sky' | 'city' | 'street' | 'programme' | 'seats' | 'sit' | 'details' | 'ticket' | 'way' | 'tickets' | 'films' | 'film';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** From west to east, the way they lie on the map. */
const ROUND = [...CINEMAS].sort((a, b) => a.at[0] - b.at[0]);
const nameOf = (f: Film) => (lang === 'am' && f.am) || f.title; const linesOf = (f: Film) => (lang === 'am' && f.am ? [f.am] : f.lines); const placeName = (c: Cinema) => (lang === 'am' ? c.am : c.name);

export class App {
  stage!: Stage; ui = document.getElementById('ui')!; screen: Screen = 'loading';
  cinema: Cinema = cinemaOf(store.get('century.cinema') ?? 'century'); film: Film = FILMS[0]; day = openDays(this.cinema.id)[0] ?? addisDay(); show?: Show; taken = new Set<string>(); party = 2; seats: Seat[] = []; focus?: Seat; me = { name: '', phone: '' }; ticket?: Booking; busy = false; private prior: Partial<Record<Screen, Screen>> = {};
  private gyro?: { x: number; y: number }; private toastTimer = 0; /** Where we are; see Trip. */ private trip = new Trip(); /** The curtain is down between two places. */ private covered = false; private booking = false;

  constructor() { (window as any).century = this; this.boot(); }

  async boot() {
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('fixed')) { const { fixed } = await import('./lib/fixed'); use(fixed()); } else { recall(); addEventListener('programme', () => this.news()); refresh(); document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); setInterval(() => { if (!document.hidden) refresh(); }, 20 * 60e3); }
    setLang(lang); const loader = document.getElementById('loader')!; const invite = readLink(location.hash), link = invite && landing(invite); const paint = (f: number) => { loader.replaceChildren(mark(f), el('p', { class: 'word' }, 'Cinemato')); loader.setAttribute('aria-valuenow', String(Math.round(f * 100))); }; paint(0.04);
    this.me = { ...this.me, ...store.read('century.me', {}) };
    if (Capacitor.isNativePlatform()) { StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {}); StatusBar.setStyle({ style: Style.Dark }).catch(() => {}); Native.addListener('backButton', () => { if (!this.back()) Native.exitApp(); }); }
    try { this.stage = new Stage(document.getElementById('stage') as HTMLCanvasElement); } catch (e) { console.error(e); loader.replaceChildren(el('p', { role: 'alert' }, t().noPicture)); return; }
    const was = here.last();
    try { this.eve = invite ? undefined : tonight() ?? undefined; if (link) this.cinema = cinemaOf(hallOf(link.show.hall).cinema); if (this.eve) this.cinema = cinemaOf(hallOf(this.eve.ticket.show.hall).cinema); await this.stage.load(DRAWN, import.meta.env.BASE_URL + 'assets/', this.cinema.id, paint); }
    catch (e) { console.error(e); loader.replaceChildren(el('p', {}, t().failed), el('button', { class: 'cta', onclick: () => location.reload() }, t().retry)); return; }
    this.settle(); this.stage.projector.onTick = () => fx.countdown(); this.stage.projector.onLeaderEnd = () => { room(1); this.reel?.play(!soundOn()); this.calm?.film(); };
    this.stage.onSlow = (lite) => document.body.classList.toggle('lite', lite); this.input(); this.shine(1); addEventListener('hashchange', () => { const i = readLink(location.hash); if (i) this.join(i); }); if (invite && (await this.join(invite, (f) => paint(0.5 + f * 0.5)))) { /* in the chair beside a friend */ } else if (!this.eve && was && (await this.resume(was, paint))) { /* back where you were */ } else if (this.eve) { this.settle(); this.go('city'); this.stage.toCity(this.cinema.id, true); } else { this.go('sky'); this.stage.above(true); } this.stage.start(); await wait(150); loader.classList.add('gone'); setTimeout(() => loader.remove(), 900); this.stage.rest().then(() => { if (this.eve) this.onward().catch(() => {}); }).catch(() => {});
    touchLight(); let down = false; for (const [n, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]] as const) addEventListener(n, () => { down = v; }, { passive: true, capture: true }); const renew = () => { if (!['sky', 'films', 'film'].includes(this.screen)) return; if (down || this.busy || document.querySelector('.screen.on')) { setTimeout(renew, 1500); return; } if (this.look) this.look = filmOf(this.look.id) ?? this.look; this.redraw(); }; addEventListener('programme', renew); addEventListener('resize', () => { this.measure(); polish(this.ui); });
  }

  /** The phone had cleared the page away while you were choosing: straight back to those seats. */
  private async resume(h: Here, paint: (f: number) => void) {
    const show = findShow(h.show); if (!show || !isOpen(show)) return false; const hall = hallOf(show.hall), c = cinemaOf(hall.cinema); try { await this.stage.open(c.id, paint); } catch (e) { console.error(e); return false; }
    this.cinema = c; this.day = show.day; this.take(filmOf(show.film)); this.stage.dropIn(); this.stage.start(); await this.enter(show, Math.min(MAX_PARTY, h.seats.length)); if (this.show !== show) { this.toProgramme(); return true; }
    const s = seatsOf(hall).filter((x) => h.seats.includes(x.id) && !this.taken.has(x.id)); if (s.length === h.seats.length) this.pick(s, s.find((x) => x.id === h.focus) ?? s[0]); return true;
  }
  private mind() { const at = this.screen; if ((at === 'seats' || at === 'sit' || at === 'details') && this.show && this.seats.length && !this.looking) here.keep({ show: this.show.id, seats: this.seats.map((s) => s.id), focus: this.focus?.id }); else if (at !== 'loading') here.drop(); if ((at === 'sit' || at === 'details') && this.show && this.seats.length && !this.memory) this.leave(); }
  /** Seats you chose yourself wait for you on the opening shelf. */
  private leave() { left.keep({ show: this.show!.id, seats: this.seats.map((s) => s.id), focus: this.focus?.id }); }

  // ---- moving between places -------------------------------------------
  go(s: Screen) {
    const came = this.screen; if (came !== s && ({ details: ['seats', 'sit'], ticket: ['details', 'tickets', 'sky', 'city', 'street'], tickets: ['sky', 'city', 'street', 'programme', 'films'], film: ['sky', 'films'] } as Partial<Record<Screen, Screen[]>>)[s]?.includes(came)) this.prior[s] = came; if (s !== 'sit' && this.calm) { this.calm.stop(); this.calm = undefined; } if (s !== 'ticket') awake(false); if (s !== 'seats' && s !== 'sit') murmur(0); this.glideHome();
    this.quiet?.(); this.quiet = undefined; const fresh = s !== this.screen; if (fresh) { this.trip.move(); this.busy = false; } this.screen = s; this.stage.settle(s === 'tickets' || s === 'films' || s === 'film' ? 900 : s === 'ticket' ? 12000 : 0); this.feel(); document.body.dataset.screen = s; const v = { loading: () => el('div'), sky: () => vSky(this), city: () => this.vCity(), street: () => this.vStreet(), programme: () => this.vProgramme(), seats: () => this.vSeats(), sit: () => this.vSit(), details: () => this.vDetails(), ticket: () => this.vTicket(), way: () => this.vWay(), tickets: () => this.vTickets(), films: () => vFilms(this), film: () => vFilm(this, this.look!, this.lookAt) }[s]();
    if (s !== 'sit') this.closeReel(); const old = this.ui.firstElementChild; v.classList.add('view', 'v-' + s); const panel = v.querySelector<HTMLElement>('.slab'), was = old?.querySelector<HTMLElement>('.slab'); panel?.prepend(el('i', { class: 'skin' })); this.ui.prepend(v);
    if (panel) morph(panel, was?.getBoundingClientRect()); if (old) { if (panel) was?.classList.add('kept'); old.classList.add('out'); old.setAttribute('inert', ''); setTimeout(() => old.remove(), 380); } polish(v); this.measure(); this.mind(); if (fresh) { v.tabIndex = -1; v.setAttribute('aria-label', this.called(s)); v.focus({ preventScroll: true }); } // read out, and the keys work here straight away
  }
  /** What a screen is called, for people who listen to it. */
  private called(s: Screen) { const L = t(); return { loading: '', sky: tc().seven, city: placeName(this.cinema), street: placeName(this.cinema), programme: nameOf(this.film), seats: L.seats, sit: L.a.sit, details: L.book, ticket: this.ticket ? nameOf(filmOf(this.ticket.show.film)) : '', way: L.way, tickets: L.yours, films: tc().films, film: this.look ? nameOf(this.look) : '' }[s]; }
  /** Redraws in place, without the entrance. */
  redraw() { const old = this.ui.firstElementChild; this.go(this.screen); this.ui.firstElementChild!.classList.add('still'); old?.remove(); }
  /** Tells the camera which part of the display is not covered. */
  measure() {
    const v = this.ui.firstElementChild; if (!v) return; const W = innerWidth, H = innerHeight; const side = this.wideLayout && !(this.screen === 'sky' && H >= 640); const p = v.querySelector<HTMLElement>('.slab'); const f: Rect = { x: 0, y: 0, w: W, h: H };
    const panel = p && this.box(p); if (panel) { if (side) { f.x = panel.x + panel.w; f.w = W - f.x; } else f.h = Math.max(120, panel.y); }
    const w = v.querySelector<HTMLElement>('.eye'); if (w && !side) { const r = this.box(w); f.y = r.y + r.h; f.h -= f.y; } if ((this.screen === 'programme' || this.screen === 'sky') && !side) { f.y = 64; f.h -= 64; } if (this.screen === 'street' || (this.screen === 'city' && side)) { f.x = 0; f.w = W; f.y = H * 0.04; f.h = H * 0.86; } if (this.screen === 'city' && !side) { f.y = 70; f.h -= 70; }
    this.stage.free = f; const seated = this.screen === 'sit' || this.screen === 'details' || (this.screen === 'way' && this.home); this.stage.clear = seated && panel ? (side ? { x: (panel.x + panel.w) * (this.screen === 'details' ? 0.38 : 0.18), y: 0 } : { x: 0, y: -(H - panel.y) * (this.screen === 'details' ? 0.5 : 0.36) }) : { x: 0, y: -14 };
    if (this.screen === 'seats' && w && this.stage.window.show && this.stage.window.t >= 1) this.stage.openWindow(this.box(w), undefined, 0.01); if (seated && (this.screen !== 'way' || this.stage.window.show)) this.stage.openWindow({ x: 0, y: 0, w: W, h: H, r: 0 }, undefined, this.stage.window.t < 1 ? 0.8 : 0.01);
  }
  /** Layout box, ignoring any entrance animation in flight. */
  private box(e: HTMLElement): Rect { let x = 0, y = 0, n: HTMLElement | null = e; while (n && n !== document.body) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; } return { x, y, w: e.offsetWidth, h: e.offsetHeight, r: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0 }; }
  get wideLayout() { return innerWidth > innerHeight * 1.05 && innerWidth > 620; }

  back(): boolean {
    if (this.covered || this.booking) return true; const waiting = this.busy; this.trip.move(); this.busy = false; // whatever was on its way is no longer wanted
    switch (this.screen) {
      case 'city': if (!waiting) { this.toSky(); return true; } this.light.hold(); this.ui.querySelector('.cta')?.classList.remove('going'); this.stage.choose(this.cinema.id); return true;
      case 'street': this.toCity(); return true;
      case 'programme': this.leaveProgramme(); return true;
      case 'seats': desk.release(); this.toProgramme(); return true;
      case 'sit': if (this.memory) this.wakeUp(); else this.stand(); return true;
      case 'details': if (this.prior.details === 'seats') this.stand(); else this.toSit(); return true;
      case 'ticket': if (this.prior.ticket === 'tickets') this.go('tickets'); else if (this.prior.ticket === 'details') this.toProgramme(); else this.toCity(); return true;
      case 'tickets': if (this.prior.tickets === 'films' && this.stage.high) this.go('films'); else if (this.stage.where === 'city') { if (this.stage.high) this.go('sky'); else { this.go('city'); this.stage.choose(this.cinema.id); } } else if (this.prior.tickets === 'programme') this.toProgramme(); else if (this.prior.tickets === 'street') this.leaveProgramme(); else this.toCity(); return true;
      case 'way': this.leaveWay(); return true;
      case 'sky': return !!this.unlight?.();
      case 'films': this.go('sky'); return true;
      case 'film': this.lookAt = undefined; this.go(this.prior.film ?? 'sky'); return true;
      default: return false;
    }
  }

  top(o: { back?: boolean; tools?: boolean } = {}) {
    return el('header', { class: 'top' }, o.back && el('button', { class: 'ib orb', 'aria-label': t().a.back, onclick: () => this.back() }, icon('back')), el('span', { class: 'gap' }),
      o.tools && el('div', { class: 'tools pill' }, this.sunMoon(), el('button', { class: 'ib', 'aria-label': t().a.sound, 'aria-pressed': String(soundOn()), onclick: (e: Event) => { wake(); setSound(!soundOn()); (e.currentTarget as HTMLElement).replaceChildren(icon(soundOn() ? 'sound' : 'mute')); (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(soundOn())); } }, icon(soundOn() ? 'sound' : 'mute')),
        el('button', { class: 'ib', 'aria-label': t().a.tickets, onclick: () => this.go('tickets') }, icon('ticket')),
        el('button', { class: 'ib tx', 'aria-label': t().a.lang, onclick: () => { setLang(lang === 'en' ? 'am' : 'en'); this.redraw(); } }, lang === 'en' ? 'አማ' : 'EN')));
  }
  toast(m: string) { clearTimeout(this.toastTimer); document.querySelector('.toast')?.remove(); const e = el('div', { class: 'toast', role: 'status' }, m); document.body.append(e); this.toastTimer = window.setTimeout(() => e.remove(), 3600); }

  // ---- the city: every cinema where it really stands ----------------------
  /** Makes day and film fit the cinema you are at. */
  private settle(fresh = true) { const id = this.cinema.id, days = openDays(id); if (fresh || !days.includes(this.day)) this.day = days[0] ?? addisDay(); const f = filmsAt(this.day, id); if (fresh || !f.includes(this.film)) this.film = filmOf(this.nextShow()?.film ?? '') ?? f[0] ?? this.film; this.stage.projector.show(this.film.id); this.stage.hue(this.film.tint); }
  private ahead = 0; /** The film you came for: it stays with you from cinema to cinema. */ wish?: string; /** Tonight's ticket, when the app opens with one. */ eve?: Tonight; pins?: () => void;
  /** You chose a film: everything takes its colour. */
  take(f: Film) { this.film = f; this.stage.projector.show(f.id); this.stage.hue(f.tint); }
  /** What this cinema shows next: the film you came for, if it has it. */
  next(c = this.cinema) { return (this.wish && nextShow(c.id, Date.now(), this.wish)) || nextShow(c.id); }
  private follow(n = this.next()) { if (n) { this.day = n.day; this.take(filmOf(n.film)); } }
  /** From high above to one cinema, with film and day already set. */
  goTo(c: Cinema, s?: Show) { if (this.busy) return; wake(); this.cinema = c; store.set('century.cinema', c.id); this.settle(); this.follow(s); fx.tick(); fx.whoosh(); this.stage.city.light(null); this.go('city'); this.stage.settleOn(c.id); }
  // ---- films: the shelf above the city, all of them, and one of them --------
  look?: Film; private lookAt?: DOMRect; filter: Want = 'now'; filmDay?: string; filmsY = 0; shelfX = 0; /** Puts the city's lights back on everywhere. */ unlight?: () => boolean; /** Stops a trailer playing on a page. */ quiet?: () => void;
  openFilms() { if (this.busy || this.screen !== 'sky') return; wake(); fx.tick(); this.filmsY = 0; this.filmDay = undefined; this.go('films'); }
  /** Its picture grows out of the one you touched. */
  openFilm(f: Film, from?: Element) { if (this.busy) return; wake(); fx.tick(); this.look = f; this.lookAt = from?.getBoundingClientRect(); this.go('film'); this.lookAt = undefined; }
  /** A time on a film's page: over the city and down into that hall. */
  async seatsAt(s: Show) { if (this.busy) return; this.wish = s.film; this.goTo(cinemaOf(s.cinema), s); await this.straight(s); }
  /** Back to the seats you were choosing. */
  async carryOn(l: Left & { at: Show }) {
    if (this.busy) return; await this.seatsAt(l.at); if (this.show?.id !== l.show) return; const s = seatsOf(hallOf(l.at.hall)).filter((x) => l.seats.includes(x.id) && !this.taken.has(x.id));
    if (s.length === l.seats.length) { this.party = s.length; this.redraw(); this.pick(s, s.find((x) => x.id === l.focus) ?? s[0]); } else this.toast(t().moved);
  }
  /** Pinched in from above: to the cinema nearest the middle. */
  dropTo() { const mx = this.stage.free.x + this.stage.free.w / 2, my = this.stage.free.y + this.stage.free.h / 2, d = (c: Cinema) => { const p = this.stage.roof(c.id); return Math.hypot(p.x - mx, p.y - my); }, on = CINEMAS.filter((c) => !this.wish || nextShow(c.id, Date.now(), this.wish)); this.goTo([...on].sort((a, b) => d(a) - d(b))[0]); }
  /** Up again, until every cinema is in sight. */
  async toSky() { if (this.busy) return; wake(); this.eve = undefined; fx.whoosh(); const up = this.stage.where === 'cinema'; if (up) { this.busy = true; this.light.hold(); place('city'); await this.veil(true); await this.stage.city.stir(this.cinema.id); this.busy = false; } this.go('sky'); this.stage.above(); if (up) this.veil(false); }
  credit(cls = '') { return el('a', { class: 'credit' + cls, href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap contributors'); }
  vCity() {
    if (this.eve) return el('main', {}, hand(this), this.top({ back: true, tools: true }), opening(this, this.eve), this.credit());
    const L = t(), title = el('div', { class: 'title' }), area = el('p', { class: 'meta' }), dots = el('div', { class: 'dots' }), when = el('button', { class: 'pane soon' }), ask = el('a', { class: 'pane soon ask' }), cta = el('button', { class: 'cta', onclick: () => this.visit() }, el('span', {}, tc().visit), el('i', { class: 'bar' }));
    const fill = (dir = 0) => {
      const c = this.cinema, n = this.next(c); title.replaceChildren(el('h1', { class: (placeName(c).length > 15 ? 'long ' : '') + (dir ? (dir > 0 ? 'in-r' : 'in-l') : '') }, el('span', {}, placeName(c)))); area.textContent = lang === 'am' ? c.areaAm : c.area; ask.hidden = !!n; if (!n) this.asked(ask, c);
      dots.replaceChildren(...ROUND.map((x) => el('button', { 'aria-label': placeName(x), 'aria-current': String(x === c), onclick: () => pick(x) })));
      when.hidden = !n; if (n) { when.replaceChildren(el('span', {}, el('small', {}, dayWord(n.day, lang) || L.next), nameOf(filmOf(n.film))), el('b', {}, clock(n)), icon('right')); when.onclick = () => this.straight(n); when.onpointerdown = () => this.light.hold(hourOf(n.time)); when.onpointerleave = when.onpointercancel = () => { if (!this.busy && this.screen === 'city') this.light.hold(); }; }
      clearTimeout(this.ahead); if (!thrifty()) this.ahead = window.setTimeout(() => { if (this.screen === 'city') this.stage.fetch(c.id).catch(() => {}); }, 1500);
    };
    const pick = (c: Cinema) => { if (this.busy || c === this.cinema) return; const d = ROUND.indexOf(c) - ROUND.indexOf(this.cinema); this.cinema = c; store.set('century.cinema', c.id); this.settle(); this.follow(); fx.tick(); fill(d); this.stage.choose(c.id); };
    const step = (d: number) => { const c = ROUND[ROUND.indexOf(this.cinema) + d]; if (c) pick(c); else { title.classList.remove('nudge'); void title.offsetWidth; title.classList.add('nudge'); } }; this.travel = step;
    const tags = ROUND.map((c) => el('button', { class: 'spot', tabIndex: -1, onclick: () => pick(c) }, el('span', {}, (lang === 'am' ? c.am : c.short ?? c.name)))); const wide = this.wideLayout;
    this.pins = () => ROUND.forEach((c, i) => { const p = c === this.cinema || this.busy ? null : this.stage.pin(c.id), e = tags[i], low = this.stage.free.y + this.stage.free.h - 12, box = wide ? 400 : 0; const on = !!p && p.x > 48 && p.x < innerWidth - 48 && p.y > 96 && p.y < (wide ? innerHeight - 40 : low) && !(p.x < box + 60 && p.y > innerHeight - 330); e.classList.toggle('on', on); if (on) e.style.transform = `translate(${p!.x.toFixed(1)}px, ${p!.y.toFixed(1)}px) translate(-50%, -100%)`; });
    fill(); let sx = 0, sy = 0, held = false;
    const v = el('main', { on: { pointerdown: (e: PointerEvent) => { sx = e.clientX; sy = e.clientY; held = !!(e.target as HTMLElement).closest('.slab'); }, pointermove: (e: PointerEvent) => { if (!held) return; const dx = e.clientX - sx; if (Math.abs(dx) > 8) { title.style.transition = 'none'; title.style.transform = `translateX(${(dx * 0.35).toFixed(1)}px)`; } }, pointercancel: () => { held = false; title.style.transition = title.style.transform = ''; }, pointerup: (e: PointerEvent) => { const dx = e.clientX - sx; title.style.transition = title.style.transform = ''; if (held && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - sy) * 1.4) { step(dx < 0 ? 1 : -1); this.swallow = performance.now(); } held = false; }, keydown: (e: KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); } } },
      hand(this), el('div', { class: 'spots' }, tags), this.top({ back: true, tools: true }), el('section', { class: 'slab place' }, title, el('div', { class: 'under' }, area, dots), when, ask, cta), this.credit());
    v.addEventListener('click', (e) => { if (performance.now() - this.swallow < 60) { e.stopPropagation(); e.preventDefault(); } }, true); return v;
  }
  travel?: (d: number) => void;
  private veil(on: boolean) { this.covered = on; document.body.classList.toggle('veiled', on); return wait(on ? 420 : 60); }
  /** Flies down to the cinema while the last of it arrives, and builds it behind the veil. */
  private async reach() {
    const c = this.cinema, bar = this.ui.querySelector<HTMLElement>('.cta')!; bar.classList.add('going'); const still = this.trip.here();
    try { const dive = this.stage.dive(); await this.stage.prepare(c.id, (f) => bar.style.setProperty('--k', String(f))); await dive; if (!still()) return false; await this.veil(true); await this.stage.open(c.id); return true; }
    catch (e) { if (!still()) return false; console.error(e); this.busy = false; this.light.hold(); this.veil(false); bar.classList.remove('going'); this.stage.choose(c.id); this.toast(t().offline); return false; }
  }
  /** The time on the card leads to the seats of that hall, past the street and the timetable. */
  async straight(show: Show) {
    if (this.busy) return; this.busy = true; wake(); this.sensors(); fx.whoosh(); this.light.hold(hourOf(show.time)); if (!(await this.reach())) return;
    this.day = show.day; this.take(filmOf(show.film)); this.stage.dropIn(); this.busy = false; await this.enter(show); if (this.show !== show) { this.toProgramme(); } this.veil(false);
  }
  /** Opened with a ticket for tonight: on to the street by itself, unless you are already looking around. */
  private async onward() { await this.stage.fetch(this.cinema.id); if (this.screen === 'city' && this.eve && !this.touched) { await wait(400); if (this.eve && !this.touched) this.visit(); } }
  private touched = false;
  /** Down through the evening to the front door. */
  async visit() {
    if (this.busy) return; this.busy = true; wake(); this.sensors(); fx.whoosh(); if (!(await this.reach())) return;
    this.busy = false; this.arriving = true; place('street'); this.go('street'); this.stage.arrive(); this.veil(false);
  }
  async toCity() { if (this.busy) return; this.busy = true; this.light.hold(); place('city'); fx.whoosh(); await this.veil(true); await this.stage.city.stir(this.cinema.id); this.busy = false; this.go('city'); this.stage.toCity(this.cinema.id); this.veil(false); }
  /** Opens a saved ticket, wherever its cinema is. */
  async recall(b: Booking) {
    if (this.covered || this.booking) return; if (this.busy) { if (this.screen !== 'city') return; this.trip.move(); this.busy = false; } // already on the way there: the ticket goes first
    const c = cinemaOf(hallOf(b.show.hall).cinema); this.taken = new Set();
    if (this.stage.where === 'city' || this.stage.cinema.id !== c.id) { this.busy = true; await this.veil(true); try { await this.stage.open(c.id); } catch { this.busy = false; this.veil(false); this.toast(t().offline); return; } this.busy = false; this.cinema = c; store.set('century.cinema', c.id); this.settle(); this.stage.arrive(); this.veil(false); this.prior.tickets = 'city'; }
    this.stage.clearRoute(); this.stage.lidOpen(); this.openTicket(b);
  }

  // ---- the street --------------------------------------------------------
  vStreet() {
    const first = this.arriving; this.arriving = false; const go = () => { if (this.busy || this.screen !== 'street') return; wake(); this.sensors(); fx.whoosh(); this.toProgramme(); };
    return el('main', {}, this.spin({ tap: (x, y) => { if (!this.eve && this.stage.onBuilding(x, y)) go(); } }), this.top({ back: true, tools: true }), this.eve ? opening(this, this.eve) : el('section', { class: 'slab door' + (first ? ' late' : '') }, el('button', { class: 'cta', onclick: go }, t().enter)), this.credit(first ? ' late' : ''));
  }
  private arriving = false;
  nextShow(c = this.cinema) { return nextShow(c.id); }

  // ---- the programme: the building opens ---------------------------------
  async toProgramme() { this.eve = undefined; this.light.hold(); this.settle(false); this.stage.clearRoute(); this.stage.projector.skip(); this.stage.window.show = false; this.show = undefined; this.seats = []; room(0.12); this.go('programme'); this.lightHalls(); this.stage.halls.forEach((h) => h.select([])); }
  leaveProgramme() { room(0); this.go('street'); this.stage.street(); }
  /** Halls showing this film wake up, the others rest; the camera leans towards the next showing. */
  lightHalls() {
    const s = showsOn(this.day, this.cinema.id).filter((x) => x.film === this.film.id); const next = s.find((x) => isOpen(x)) ?? s[0]; this.stage.projector.show(this.film.id); this.stage.hue(this.film.tint); this.gain(1);
    this.stage.halls.forEach((h, id) => { const on = s.some((x) => x.hall === id); h.onTo = on ? 1 : 0; h.houseTo = on ? 0.95 : 0.34; }); this.stage.overview(next?.hall ?? null);
    for (const id of new Set(s.map((x) => x.hall))) { const n = s.find((x) => x.hall === id && isOpen(x)); if (n) desk.taken(n).then((k) => { if (this.screen === 'programme') this.stage.halls.get(id)!.setAudience(k, n.id); }).catch(() => {}); }
  }
  private gain(v: number) { this.gainTo = v; } private gainTo = 1;

  /** Nothing to choose from: says so, and leads to where the cinema posts. */
  private asked(a: HTMLElement, c: Cinema) { const L = t(), u = unreadAt(c.id); a.replaceChildren(el('span', {}, el('small', {}, u ? L.elsewhere : L.notPosted), L.channel), icon('right')); Object.assign(a, { href: u?.link ?? channelOf(c.id), target: '_blank', rel: 'noopener' }); }
  /** New times have come in while the app is open. Nothing moves under your finger; a showing that is gone is said at once. */
  private news() {
    this.rebell(); const s = this.show, at = this.screen; if (s && ['seats', 'sit', 'details'].includes(at) && !this.memory && !this.looking && !this.booking && ['moved', 'gone', 'unsure'].includes(standing(s).state)) { this.toast(tl().gone); this.toProgramme(); return; }
    if (at === 'programme' || at === 'city' && !this.eve || at === 'ticket' || at === 'tickets') { if (at === 'programme') this.settle(false); if (!this.busy) this.redraw(); }
  }
  /** What to tell somebody whose showing is no longer on the list as it was. */
  changed(b: Booking) {
    const s = standing(b.show), L = t(); if (!isOpen(b.show) || s.state === 'same' || s.state === 'none') return ''; if (s.state !== 'moved') return s.state === 'gone' ? L.dropped : L.unsure;
    const T = timeLabel(s.to.time, lang), clock_ = lang === 'am' ? `${T.part} ${T.clock}` : `${T.clock} ${T.part}`; const no = hallNo(s.to.hall); return s.to.time === b.show.time && no ? L.nowIn(L.hall(no)) : L.nowAt(s.to.hall === b.show.hall || !no ? clock_ : [clock_, L.hall(no)].join(tl().and));
  }
  /** The same words, leading to the post they come from. */
  private changeLine(b: Booking) { const w = this.changed(b); return w && el('a', { class: 'change', role: 'status', href: sourceOf(b.show.day, b.show.cinema)?.link ?? channelOf(b.show.cinema), target: '_blank', rel: 'noopener' }, w); }
  /** The bell follows a showing that was moved. */
  private rebell() { for (const b of saved()) { const s = reminded(b) && isOpen(b.show) && standing(b.show); if (!s || s.state === 'same' || s.state === 'none') continue; const a = this.about(b); follow(b, s.state === 'moved' ? s.to : b.show, this.changed(b), `${a.title}\n${a.place}`).catch(() => {}); } }

  vProgramme() {
    const days = openDays(this.cinema.id); const films = FILMS.filter((f) => days.some((d) => filmsAt(d, this.cinema.id).includes(f))); if (!days.length) return this.vEmpty(); if (!days.includes(this.day)) this.day = days[0]; if (!filmsAt(this.day, this.cinema.id).includes(this.film)) this.day = days.find((d) => filmsAt(d, this.cinema.id).includes(this.film)) ?? this.day; const L = t(), real = !!import.meta.env.VITE_API_URL;
    const title = el('div', { class: 'title' }), meta = el('p', { class: 'meta' }), dayRow = el('div', { class: 'days' }), panes = el('div', { class: 'panes' }), dots = el('div', { class: 'dots' }), source = el('a', { class: 'source', target: '_blank', rel: 'noopener' });
    const fill = (dir = 0) => {
      const f = this.film, from = sourceOf(this.day, this.cinema.id)!, D = dateLabel(addisDay(from.at), lang); source.href = from.link; source.textContent = L.posted(lang === 'am' ? this.cinema.am : this.cinema.short ?? this.cinema.name, lang === 'am' ? `${D.month} ${D.num}` : `${D.num} ${D.month}`); title.replaceChildren(el('h1', { class: dir ? (dir > 0 ? 'in-r' : 'in-l') : '' }, linesOf(f).map((x) => el('span', {}, x)))); meta.textContent = [f.minutes && L.mins(f.minutes), f.kind === 'play' && L.play, f.genre && L.genre[f.genre], f.age].filter(Boolean).join('   ');
      dots.replaceChildren(...(films.length > 1 ? films : []).map((x) => el('button', { 'aria-label': nameOf(x), 'aria-current': String(x === f), onclick: () => flip(films.indexOf(x) - films.indexOf(this.film)) })));
      [...dayRow.querySelectorAll('button')].forEach((x, i) => x.setAttribute('aria-pressed', String(days[i] === this.day)));
      const all = showsOn(this.day, this.cinema.id).filter((x) => x.film === f.id); const s = all.length > 6 ? all.filter((x) => isOpen(x)) : all; const cells: Node[] = s.map((x, i) => { const tm = timeLabel(x.time, lang); return el('button', { class: 'pane', style: `--i:${i}`, disabled: !isOpen(x), onclick: () => { this.light.hold(hourOf(x.time)); this.enter(x); }, onpointerenter: () => isOpen(x) && this.light.hold(hourOf(x.time)), onpointerleave: () => { if (!this.busy && this.screen === 'programme') this.light.hold(); } }, el('b', {}, tm.clock), el('small', {}, tm.part), from.split ? null : el('span', {}, L.hall(hallOf(x.hall).no)), real && isOpen(x) && this.fullness(x)); });
      for (const x of asideOn(this.day, this.cinema.id, f.id)) { const tm = timeLabel(x.time, lang); if (showStart(this.day, x.time) + 6e5 > Date.now()) cells.push(el('a', { class: 'pane aside', href: from.link, target: '_blank', rel: 'noopener' }, el('b', {}, tm.clock), el('small', {}, tm.part), el('span', {}, L.hall(x.room.replace('Cinema ', ''))))); }
      while (cells.length % 3) cells.push(el('i', { class: 'pane blank', style: `--i:${cells.length}` })); panes.replaceChildren(...cells); panes.scrollTop = 0; requestAnimationFrame(() => { const x = panes.querySelector<HTMLElement>('.pane:enabled'); if (x) panes.scrollTop = x.offsetTop - panes.offsetTop > 8 ? x.offsetTop - panes.offsetTop : 0; });
    };
    const flip = (d: number) => { if (!d) return; const i = films.indexOf(this.film) + d; if (i < 0 || i >= films.length) { title.classList.remove('nudge'); void title.offsetWidth; title.classList.add('nudge'); return; } this.film = films[i]; if (!filmsAt(this.day, this.cinema.id).includes(this.film)) { this.day = days.find((x) => filmsAt(x, this.cinema.id).includes(this.film))!; slide(); } fx.tick(); panes.classList.remove('calm'); const box = v.querySelector<HTMLElement>('.slab')!, was = box.getBoundingClientRect(); fill(d); morph(box, was); this.measure(); this.lightHalls(); };
    const pickDay = (i: number) => { if (days[i] === this.day) return; this.day = days[i]; const on = filmsAt(this.day, this.cinema.id); if (!on.includes(this.film)) this.film = on[0]; fx.tick(); panes.classList.add('calm'); fill(); slide(); this.lightHalls(); };
    dayRow.append(...days.map((d, i) => { const l = dateLabel(d, lang); return el('button', { onclick: () => pickDay(i) }, el('small', {}, l.week), el('b', {}, l.num), el('small', {}, l.month)); })); const slide = slider(dayRow, () => days.indexOf(this.day), pickDay);
    fill(); let sx = 0, sy = 0, held = false;
    const v = el('main', { on: { pointerdown: (e: PointerEvent) => { sx = e.clientX; sy = e.clientY; held = !!(e.target as HTMLElement).closest('.slab'); }, pointermove: (e: PointerEvent) => { if (!held) return; const dx = e.clientX - sx; if (Math.abs(dx) > 8) { title.style.transition = 'none'; title.style.transform = `translateX(${(dx * 0.45).toFixed(1)}px)`; } }, pointercancel: () => { held = false; title.style.transition = title.style.transform = ''; }, pointerup: (e: PointerEvent) => { const dx = e.clientX - sx; title.style.transition = title.style.transform = ''; if (held && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - sy) * 1.4) { flip(dx < 0 ? 1 : -1); this.swallow = performance.now(); } held = false; }, keydown: (e: KeyboardEvent) => { if (e.key === 'ArrowRight') flip(1); if (e.key === 'ArrowLeft') flip(-1); } } },
      this.spin({ tap: (x, y) => this.tapHall(x, y, (f) => flip(films.indexOf(f) - films.indexOf(this.film))) }), this.top({ back: true, tools: true }), el('section', { class: 'slab' }, el('div', { class: 'head' }, title, dots), meta, dayRow, panes, source));
    v.addEventListener('click', (e) => { if (performance.now() - this.swallow < 60) { e.stopPropagation(); e.preventDefault(); } }, true); return v;
  }
  private ask() { const a = el('a', { class: 'pane soon ask' }); this.asked(a, this.cinema); return a; }
  private vEmpty() { const a = this.ask(); return el('main', {}, this.spin({ tap: (x, y) => { const h = this.stage.hallAt(x, y); if (h) this.roam(h.id as HallId); else fx.no(); } }), this.top({ back: true, tools: true }), el('section', { class: 'slab place' }, el('div', { class: 'title' }, el('h1', { class: placeName(this.cinema).length > 15 ? 'long' : '' }, el('span', {}, placeName(this.cinema)))), a, el('button', { class: 'cta mid', onclick: () => this.roam() }, tl().inside))); }
  /** A thin line at the foot of a showing: how much of the hall is taken. Only ever drawn from the real booking desk. */
  private fullness(s: Show) { const i = el('i', { class: 'fullness' }); desk.taken(s).then((k) => { const f = Math.min(1, k.size / seatsOf(hallOf(s.hall)).length); i.style.setProperty('--f', String(f)); i.setAttribute('role', 'img'); i.setAttribute('aria-label', tc().full(Math.round(f * 100))); }).catch(() => {}); return i; }
  /** Touching a hall: a lit one takes you in to its next showing, a sleeping one tells you what it shows. */
  private tapHall(x: number, y: number, turnTo: (f: Film) => void) {
    const h = this.stage.hallAt(x, y); if (!h || this.busy) return; const open = showsOn(this.day, this.cinema.id).filter((s) => s.hall === h.id && isOpen(s)), mine = open.find((s) => s.film === this.film.id); if (mine) { this.light.hold(hourOf(mine.time)); this.enter(mine); } else if (open[0]) turnTo(filmOf(open[0].film)); else fx.no();
  }
  private swallow = 0;

  // ---- choosing a seat: slide a finger, see through every seat ------------
  /** Only looking round: no showing behind it, so nothing to book. */ private looking = false;
  /** A cinema that has posted no times can still be walked into, hall by hall. */
  private roam(hall = this.cinema.halls[0].id) { this.film = filmOf('mayaye'); this.stage.projector.show(this.film.id); this.enter({ id: `look_${hall}`, cinema: this.cinema.id, film: this.film.id, day: addisDay(Date.now()), time: '20:00', hall, price: 0 }, 1, true); }
  async enter(show: Show, want = usual(), looking = false) {
    if (this.busy) return; this.busy = true; wake(); fx.whoosh(); const still = this.trip.here(); let taken: Set<string>;
    try { taken = looking ? new Set() : await desk.taken(show); } catch (e) { if (still()) { this.busy = false; this.toast(e instanceof Offline ? t().offline : t().failed); } return; } if (!still()) return; this.busy = false; this.taken = taken;
    const h = hallOf(show.hall), seats = fit(h, this.taken, want); if (!seats.length) { fx.no(); this.toast(tl().sold); return; }
    this.looking = looking; this.show = show; this.friend = []; this.invited = false; this.memory = undefined; this.played = 0; const m = this.stage.halls.get(show.hall as HallId)!; m.setAudience(this.taken, show.id); this.party = seats.length; this.seats = seats;
    this.focus = this.seats[Math.floor(this.seats.length / 2)]; this.stage.halls.forEach((x) => { x.onTo = x === m ? 1 : 0; x.houseTo = x === m ? this.house('seats') : 0.3; }); m.attend(this.stage.reduced ? 1 : 0); this.chatter(); this.go('seats');
    this.stage.intoHall(show.hall); m.select(this.seats.map((s) => s.id)); if (this.focus) this.stage.watch(this.focus, true); this.syncSeats(); if (seats.length < want) this.toast(tl().upTo(seats.length));
    const w = this.ui.querySelector<HTMLElement>('.eye')!; setTimeout(() => { if (this.screen !== 'seats') return; const r = this.box(w); this.stage.openWindow(r, { x: r.x + r.w * 0.32, y: r.y + r.h * 0.32, w: r.w * 0.36, h: r.h * 0.36, r: r.r }, 0.8); fx.seat(); this.showHow(); }, this.stage.reduced ? 0 : 1250);
  }
  /** The hall you are in, and the people talking in it. */ private chatter() { place('hall', seatsOf(hallOf(this.show!.hall)).length); murmur(0.2 + 0.5 * this.crowded); }
  private get crowded() { return this.show ? Math.min(1, (this.taken.size / seatsOf(hallOf(this.show.hall)).length) * 2) : 0; }

  // ---- a friend's link: straight into the hall, beside them ----------------
  /** Seats a friend sent along. They only show where they mean to sit; nothing is kept. */ private friend: Seat[] = []; private invited = false; private memory?: Booking; private played = 0; private calm?: Settle; private home = false;
  async join(i: Invite, paint?: (f: number) => void): Promise<boolean> {
    if (this.busy) return false; this.looking = false; this.eve = undefined; const l = landing(i); history.replaceState(null, '', location.pathname + location.search); if (!l) { setTimeout(() => this.toast(tl().gone), 900); return false; } const h = hallOf(l.show.hall), c = cinemaOf(h.cinema); this.busy = true; if (!paint) await this.veil(true);
    try { await this.stage.open(c.id, paint); this.taken = await desk.taken(l.show); } catch (e) { console.error(e); this.toast(t().offline); return false; } finally { this.busy = false; if (!paint) this.veil(false); }
    this.cinema = c; store.set('century.cinema', c.id); this.settle(); this.day = l.show.day; this.film = filmOf(l.show.film); this.stage.projector.show(this.film.id); this.stage.hue(this.film.tint); this.stage.clearRoute(); this.show = l.show; this.memory = undefined; this.played = 0;
    const all = seatsOf(h), m = this.stage.halls.get(h.id)!; this.friend = all.filter((s) => l.friend.includes(s.id)); l.friend.forEach((x) => this.taken.delete(x)); m.setAudience(this.taken, l.show.id); l.friend.forEach((x) => this.taken.add(x)); const by = beside(h, this.taken, this.friend, all).seat; if (!by) { this.toast(tl().sold); return false; }
    this.party = 1; this.invited = true; this.sitAt(h.id, [by]); if (this.mates === 2 && !this.stage.reduced) { this.stage.glance(by.col > this.friend[0].col ? 1.5 : -1.5, -0.42); this.glimpse = 1.9; } if (l.late) setTimeout(() => this.toast(tl().late), 1200); return true;
  }
  /** Puts you in a chair with the lights up, wherever you were before. */
  private sitAt(id: HallId, seats: Seat[]) {
    const m = this.stage.halls.get(id)!; this.seats = seats; this.focus = seats[Math.floor(seats.length / 2)]; this.stage.projector.skip(); this.go('sit'); this.stage.land(id); this.stage.halls.forEach((x) => { x.onTo = x === m ? 1 : 0; }); m.on = 1; m.house = 0; m.fade(this.house('seats'), 1.4); m.attend(this.stage.reduced ? 1 : 0); this.stage.window.show = false; this.stage.openWindow({ x: 0, y: 0, w: innerWidth, h: innerHeight, r: 0 }, undefined, 0.01); this.pick(seats, this.focus); this.stage.watch(this.focus, true); this.gain(1); room(0.3); this.chatter();
  }
  /** Seconds left of the first look at the chair beside you. */ private glimpse = 0;
  private get mates() { const f = this.focus, a = this.friend; return !f || !a.length ? 0 : a.some((s) => s.row === f.row && s.block === f.block && this.seats.some((q) => Math.abs(q.col - s.col) === 1)) ? 2 : Math.hypot((f.row - a[0].row) * 1.6, f.col - a[0].col) < 5 ? 1 : 0; }
  label(seats = this.seats) { if (!seats.length) return ''; const r = String.fromCharCode(65 + seats[0].row); const a = seats[0].col + 1, b = seats[seats.length - 1].col + 1; return a === b ? `${r}${a}` : `${r}${a}\u2013${b}`; }

  // ---- house lights: one dimmer, remembered for picking seats and for sitting ----
  private lamps: Record<'seats' | 'sit', number> = { seats: 0.86, sit: 0.6, ...store.read('century.light', {}) };
  private house(at: 'seats' | 'sit') { return 0.03 + 1.25 * this.lamps[at] ** 1.6; } // even steps for the eye, never fully black
  private dimmer(at: 'seats' | 'sit') {
    const r = el('input', { type: 'range', min: '0', max: '100', value: String(Math.round(this.lamps[at] * 100)), 'aria-label': t().a.lights }), box = el('label', { class: 'dimmer pill bent' }, el('i', { class: 'fill' }), icon('sun'), r); const paint = () => box.style.setProperty('--v', r.value); paint();
    r.addEventListener('input', () => { this.lamps[at] = +r.value / 100; paint(); if (this.calm && !this.calm.counting) this.calm.stop(); this.stage.halls.get(this.show!.hall)!.fade(this.house(at), 11); }); r.addEventListener('change', () => { fx.tick(); store.set('century.light', JSON.stringify(this.lamps)); });
    r.addEventListener('keydown', (e) => e.stopPropagation()); return box;
  }
  /** Sound where the film is loud. It reaches the player at once. */
  private ear() { const b = el('button', { class: 'ib orb ear', 'aria-label': t().a.sound, 'aria-pressed': String(soundOn()), onclick: () => { wake(); setSound(!soundOn()); this.reel?.mute(!soundOn()); b.setAttribute('aria-pressed', String(soundOn())); b.querySelector('svg')!.replaceWith(icon(soundOn() ? 'sound' : 'mute')); } }, icon(soundOn() ? 'sound' : 'mute')); return b; }
  private cost(n = this.seats.length) { return `${(n * this.show!.price).toLocaleString('en')} ${t().birr}`; }
  private sum() { return el('span', { class: 'price' }, !live && el('small', {}, tl().samplePrice), el('span', { class: 'sum' }, this.cost())); }
  vSeats() {
    const L = t(); const h = hallOf(this.show!.hall), most = mostTogether(h, this.taken); const eye = el('button', { class: 'eye', 'aria-label': L.a.sit, onclick: () => this.toSit() });
    const people = (n: number) => { this.glideHome(); if (n === this.party) return; const q = n > most ? [] : fit(h, this.taken, n, this.focus); if (!q.length) { fx.no(); this.toast(most ? tl().upTo(most) : tl().sold); mark(); return; } this.party = n; remember(n); mark(); fx.tick(); this.pick(q, q.includes(this.focus!) ? this.focus! : q[Math.floor(q.length / 2)]); };
    const count = el('div', { class: 'count', role: 'group', 'aria-label': L.people }, Array.from({ length: MAX_PARTY }, (_, i) => el('button', { class: i + 1 > most ? 'no' : '', 'aria-disabled': i + 1 > most ? 'true' : null, onclick: () => people(i + 1) }, String(i + 1)))); const slide = slider(count, () => this.party - 1, (i) => people(i + 1)); const mark = () => { [...count.querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === this.party))); slide(); }; mark();
    const best = () => { this.tour = undefined; const q = fit(h, this.taken, this.party); if (!q.length) return; this.stage.farther(); sweet(); this.pick(q, q[Math.floor(q.length / 2)]); this.warmAt(this.focus!); setTimeout(() => this.warmAt(null), 900); };
    const field = el('div', { class: 'field', tabIndex: 0, role: 'application', 'aria-label': L.seats }); this.scrub(field);
    const v = el('main', {}, field, this.top({ back: true }), this.dimmer('seats'), el('div', { class: 'viewbox rim' }, eye, el('button', { class: 'strip pill', onclick: () => this.toSit(), 'aria-live': 'polite' }, el('b', { class: 'id' }), el('span', { class: 'say' }), icon('grow'))),
      el('section', { class: 'slab' }, el('div', { class: 'who' }, count, el('button', { class: 'ib star', 'aria-label': L.a.best, onclick: best }, icon('star'))), el('div', { class: 'go' }, el('button', { class: this.looking ? 'cta mid' : 'cta', onclick: () => this.toSit() }, el('span', {}, tl().sitDown), !this.looking && this.sum()), !this.looking && knows(h.id) && el('button', { class: 'plain quickly', onclick: () => this.toDetails() }, L.book))), this.friend.length ? el('div', { class: 'tag mate' }, tl().friend) : null, el('i', { class: 'finger', hidden: true }), el('div', { class: 'tag say-seat', hidden: true }));
    queueMicrotask(() => this.syncSeats()); return v;
  }
  pick(seats: Seat[], focus: Seat) { this.seats = seats; this.focus = focus; this.stage.halls.get(this.show!.hall)!.select([...seats, ...this.friend].map((s) => s.id)); this.stage.watch(focus); this.syncSeats(); this.mind(); }

  // ---- warmth: good seats glow around your finger ---------------------------
  private glow = { at: null as Seat | null, k: 0, to: 0, done: true, score: [] as number[], of: '' };
  private warmAt(s: Seat | null) { const g = this.glow, h = hallOf(this.show!.hall); if (g.of !== h.id) { g.of = h.id; g.score = seatsOf(h).map((x) => Math.max(0, (viewFrom(h, x).score - 0.3) / 0.7) ** 1.4); } if (s) g.at = s; g.to = s ? 1 : 0; g.done = false; }
  private warmth(dt: number) {
    const g = this.glow; if (g.done || !this.show) return; g.k += Math.sign(g.to - g.k) * Math.min(Math.abs(g.to - g.k), dt / (g.to ? 0.18 : 0.5)); const m = this.stage.halls.get(this.show.hall); if (!m) return; const f = this.friend; if (!g.k && !g.to) { g.done = true; m.warm(f[0] ? new Vector3(f[0].x, f[0].y, f[0].z) : null, (i) => (f.includes(m.seats[i]) ? 1 : 0)); return; }
    const seen = g.k === g.to ? g.at : null; if (seen && seen === this.lit) return; this.lit = seen; m.warm(new Vector3(g.at!.x, g.at!.y, g.at!.z), (i) => (this.taken.has(m.seats[i].id) ? 0 : g.score[i] * g.k)); // sitting people stay unlit
  }
  private lit: Seat | null = null;
  /** The first time, the choice glides over a few seats and back by itself. That is the whole lesson; any touch ends it. */
  private tour?: { t: number; from: Seat; way: number; seats: Seat[] };
  /** Cut short by a button: your own seats again, wherever it had got to. */
  private glideHome() { const g = this.tour; if (!g) return; this.tour = undefined; this.pick(g.seats, g.from); this.warmAt(null); }
  private showHow() {
    if (store.get('century.glide') || !this.focus) return; store.set('century.glide', '1'); if (this.stage.reduced) return; const all = seatsOf(hallOf(this.show!.hall)), f = this.focus, free = (d: number) => { let n = 0; for (let i = 1; i < 6; i++) if (all.some((s) => s.row === f.row && s.col === f.col + d * i && !this.taken.has(s.id))) n++; return n; }; this.tour = { t: -0.9, from: f, way: free(1) >= free(-1) ? 1 : -1, seats: this.seats };
  }
  private guide(dt: number) {
    const g = this.tour, dot = this.ui.querySelector<HTMLElement>('.v-seats .finger'); if (!dot) return; if (!g) { if (!dot.hidden) { dot.hidden = true; this.warmAt(null); } return; } g.t += dt; if (g.t < 0) return; const k = Math.min(1, g.t / 1.8), off = 5 * Math.sin(Math.PI * k), all = seatsOf(hallOf(this.show!.hall)), a = this.stage.toScreen(g.from, 0.62), n = all.find((s) => s.row === g.from.row && s.col === g.from.col + g.way), b = n ? this.stage.toScreen(n, 0.62) : a;
    dot.hidden = false; dot.style.transform = `translate(${(a.x + (b.x - a.x) * off).toFixed(1)}px, ${(a.y + (b.y - a.y) * off).toFixed(1)}px)`; const s = all.find((x) => x.row === g.from.row && x.col === g.from.col + g.way * Math.round(off)); if (s) { if (s !== this.focus) this.aim(s); this.warmAt(s); } if (k === 1) { this.pick(g.seats, g.from); this.tour = undefined; }
  }
  syncSeats() {
    const v = this.ui.firstElementChild!; const q = (s: string) => v.querySelector<HTMLElement>(s); if (!this.focus || !this.show) return; const w = viewFrom(hallOf(this.show.hall), this.focus);
    const id = q('.id'), say = q('.say'), sum = q('.sum'); if (id) id.textContent = this.label(); if (say) say.replaceChildren(el('span', {}, this.mates ? (this.mates > 1 ? tl().beside : tl().near) : t().verdict[w.verdict]), el('small', {}, this.mates ? t().verdict[w.verdict] : t().metres(Math.round(w.distance)))); if (sum) sum.textContent = this.cost(); const take = q('.take'); if (take) take.textContent = this.seats.length > 1 ? t().takeN : t().take;
  }
  /** Moves the group so that it includes the seat under the finger. */
  private aim(s: Seat, quiet = true) {
    const h = hallOf(this.show!.hall); if (this.taken.has(s.id)) { if (!quiet) { this.stage.halls.get(this.show!.hall)!.refuse(s.id); fx.no(); } return false; } if (s === this.focus) return true;
    const p = pickBlock(h, this.taken, this.party, s); if (!p.length || !p.includes(s)) { if (!quiet) { this.stage.halls.get(this.show!.hall)!.refuse(s.id); fx.no(); } return false; } const v = (x: Seat) => viewFrom(h, x).verdict === 'sweet'; if (v(s) && this.focus && !v(this.focus)) sweet(); else fx.tick(); this.pick(p, s); if (!this.tour) this.leave(); return true;
  }
  /** Drag turns the building, two fingers or the wheel zoom, a double tap brings it back. */
  spin(on: { /** A short, still touch. */ tap?: (x: number, y: number) => void; /** Zoomed in as far as it goes, and further. */ deep?: () => void; out?: () => void } = {}) {
    const f = el('div', { class: 'field spin', tabIndex: 0, role: 'application', 'aria-label': t().a.turn }), pts = new Map<number, { x: number; y: number }>(); let t0 = 0, x0 = 0, y0 = 0, still0 = false, past = 0; const zoomed = (k: number) => { past = (k > 1 && this.stage.near0) || (k < 1 && this.stage.far0) ? past * k : 1; if (past > 1.12 && on.deep) { past = 1; pts.clear(); on.deep(); } else if (past < 0.9 && on.out) { past = 1; pts.clear(); on.out(); } }; let gap = 0, vx = 0, vy = 0, last = 0; const span = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    f.addEventListener('pointerdown', (e) => { f.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); vx = vy = 0; last = t0 = e.timeStamp; x0 = e.clientX; y0 = e.clientY; still0 = pts.size === 1 && !this.skipped; past = 1; if (pts.size === 2) gap = span(); });
    f.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, s = Math.max(4, e.timeStamp - last) / 1000; p.x = e.clientX; p.y = e.clientY; last = e.timeStamp;
      if (pts.size === 2) { const n = span(), k = n / Math.max(1, gap); this.stage.orbitZoom(k); gap = n; vx = vy = 0; zoomed(k); } else { this.stage.orbitBy(dx, dy); vx += (dx / s - vx) * 0.35; vy += (dy / s - vy) * 0.35; } });
    const end = (e: PointerEvent) => { if (!pts.delete(e.pointerId)) return; if (!pts.size) { const still = e.timeStamp - last > 90; this.stage.orbitFree(still ? 0 : vx, still ? 0 : vy); if (e.type === 'pointerup' && still0 && e.timeStamp - t0 < 300 && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) on.tap?.(e.clientX, e.clientY); } vx = vy = 0; }; f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
    f.addEventListener('dblclick', () => this.stage.orbitHome()); f.addEventListener('wheel', (e) => { e.preventDefault(); const k = Math.exp(-e.deltaY * 0.0012); this.stage.orbitZoom(k); zoomed(k); }, { passive: false });
    f.addEventListener('keydown', (e) => { const m: Record<string, [number, number]> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }; if (m[e.key]) { e.preventDefault(); e.stopPropagation(); this.stage.orbitBy(...m[e.key]); this.stage.orbitFree(0, 0); } if (e.key === '+' || e.key === '=') this.stage.orbitZoom(1.2); if (e.key === '-') this.stage.orbitZoom(1 / 1.2); });
    return f;
  }
  private scrub(f: HTMLElement) {
    const pts = new Map<number, { x: number; y: number }>(); let pinch = 0, mid = { x: 0, y: 0 }, moved = false, multi = false, hold = 0, near = false; const z = () => this.stage.zoom; const h = hallOf(this.show!.hall), d = dims(h);
    const clamp = () => { const k = z(); k.tk = Math.min(3, Math.max(1, k.tk)); const mx = (d.width / 2) * (1 - 1 / k.tk), mz = (d.length / 2) * (1 - 1 / k.tk); k.tx = Math.min(mx, Math.max(-mx, k.tx)); k.tz = Math.min(mz, Math.max(-mz, k.tz)); };
    const tag = (s: Seat | null, y?: number) => { const g = this.ui.querySelector<HTMLElement>('.v-seats .say-seat'); if (!g) return; if (!s) { g.hidden = true; return; } const p = this.stage.toScreen(s); g.hidden = false; g.textContent = this.label(); g.style.transform = `translate(${Math.min(innerWidth - 56, Math.max(56, p.x))}px, ${Math.min(p.y - 14, (y ?? 1e4) - 44)}px) translate(-50%,-100%)`; };
    // big halls come closer while a finger rests, so one chair is wide enough for a thumb
    const lean = (x: number, y: number) => { const s = this.stage.seatAt(x, y, 80); if (!s || this.screen !== 'seats' || h.rows * h.blocks.reduce((a, b) => a + b, 0) < 400 || z().tk > 1.3) return; near = true; this.stage.closer(s, this.stage.halls.get(h.id)!.seats.length > 900 ? 3 : 2.2); fx.seat(); if (this.aim(s)) tag(this.focus!, y); };
    f.addEventListener('pointerdown', (e) => { this.tour = undefined; f.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; clearTimeout(hold); if (pts.size === 1) { this.warmAt(this.stage.seatAt(e.clientX, e.clientY, 90)); hold = window.setTimeout(() => lean(e.clientX, e.clientY), 250); } if (pts.size === 2) { multi = true; near = false; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; tag(null); } else multi = false; });
    f.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !pts.size) { const s = this.stage.seatAt(e.clientX, e.clientY, 30); f.style.cursor = s ? 'pointer' : ''; return; } const p = pts.get(e.pointerId); if (!p) return; if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) { moved = true; if (!near) clearTimeout(hold); } else if (!moved) return; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const dd = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; const k = z(); k.tk *= dd / pinch; pinch = dd; const per = d.width / this.stage.free.w / k.tk; k.tx -= (m.x - mid.x) * per; k.tz -= (m.y - mid.y) * per * 1.2; mid = m; clamp(); return; }
      if (!multi) { const s = this.stage.seatAt(e.clientX, e.clientY, 60); if (s) this.warmAt(s); if (s && this.aim(s)) tag(this.focus!, e.pointerType === 'touch' ? e.clientY : undefined); }
    });
    const up = (e: PointerEvent) => { if (!pts.delete(e.pointerId)) return; clearTimeout(hold); if (!pts.size) setTimeout(() => { if (!pts.size && this.screen === 'seats') this.warmAt(null); }, 400); if (near) { near = false; moved = false; fx.seat(); setTimeout(() => { if (!pts.size && this.screen === 'seats') this.stage.farther(); }, 380); setTimeout(() => tag(null), 350); return; } if (!multi && !moved && e.type === 'pointerup') { const s = this.stage.seatAt(e.clientX, e.clientY); if (s) { if (s === this.focus && this.seats.length) this.toSit(); else if (this.aim(s, false)) fx.seat(); } } else if (!multi && moved) fx.seat(); setTimeout(() => tag(null), 350); };
    f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
    f.addEventListener('wheel', (e) => { e.preventDefault(); z().tk *= Math.exp(-e.deltaY * 0.0015); clamp(); }, { passive: false });
    f.addEventListener('keydown', (e) => { const m: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }; if (m[e.key]) { e.preventDefault(); this.step(...m[e.key]); } if (e.key === 'Enter') this.toSit(); });
  }
  /** One seat over, skipping people who are already sitting there. */
  step(dr: number, dc: number) {
    const all = seatsOf(hallOf(this.show!.hall)); const f = this.focus!; let r = f.row + dr, c = f.col + dc;
    for (let i = 0; i < 24; i++, r += dr, c += dc) { const s = all.find((x) => x.row === r && x.col === c); if (!s) break; if (!this.taken.has(s.id) && this.aim(s)) { fx.seat(); return; } } fx.no();
  }

  // ---- sitting down: lights go down, the trailer starts -------------------
  private reel?: Trailer; private closeReel() { const r = this.reel; this.reel = undefined; if (r) this.played = r.at; r?.close(); }
  toSit() {
    const m = this.stage.halls.get(this.show!.hall)!; this.stage.centreView(); if (this.screen === 'details') { this.go('sit'); this.syncSeats(); m.fade(this.house('sit'), 3.2); this.gain(1.5); room(1); this.reel?.play(!soundOn()); return; }
    if (this.screen === 'seats') { this.played = 0; this.stage.openWindow({ x: 0, y: 0, w: innerWidth, h: innerHeight, r: 0 }, undefined, 0.95); } this.invited = false; this.stage.farther(); this.go('sit'); this.syncSeats(); this.hush();
  }
  /** Down into the chair, lights out from the back, silence, the countdown. */
  private hush() { const m = this.stage.halls.get(this.show!.hall)!; wake(); fx.seat(); thump(); setTimeout(rustle, 350); m.fade(this.house('sit'), 1.1); this.gain(1.5); room(0.75); this.stage.projector.dress(this.cinema.tint); this.calm = new Settle(this.stage, m, () => { if (this.screen === 'sit') this.stage.projector.countdown(); }); }
  /** A tap on the picture while it all happens goes straight to the film. */
  private hurry() { if (!this.calm?.counting) return; this.calm.skip(); this.stage.projector.skip(); this.stage.projector.onLeaderEnd?.(); }
  stand() { const m = this.stage.halls.get(this.show!.hall)!; this.stage.projector.skip(); this.stage.centreView(); m.houseTo = this.house('seats'); m.attend(this.stage.reduced ? 1 : 0); this.gain(1); this.chatter(); this.invited = false; const from = this.stage.windowRect(); this.go('seats'); this.ui.querySelector('.viewbox')!.classList.add('quick'); const r = this.box(this.ui.querySelector<HTMLElement>('.eye')!); this.stage.openWindow(r, from, 0.7); }
  vSit() {
    const L = t(); const look = el('div', { class: 'field' }); const pts = new Map<number, { x: number; y: number }>(); let pin = 0, far = 0;
    look.addEventListener('pointerdown', (e) => { look.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); far = 0; this.glimpse = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pin = Math.hypot(a.x - b.x, a.y - b.y); } });
    look.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; far += Math.hypot(dx, dy); if (pts.size === 2) { const [a, b] = [...pts.values()]; const n = Math.hypot(a.x - b.x, a.y - b.y); this.stage.pinchView(n / pin); pin = n; } else this.stage.turn(dx, dy); });
    const end = (e: PointerEvent) => { if (pts.delete(e.pointerId) && !pts.size && e.type === 'pointerup' && far < 7) this.hurry(); }; look.addEventListener('pointerup', end); look.addEventListener('pointercancel', end); look.addEventListener('dblclick', () => this.stage.centreView()); look.addEventListener('wheel', (e) => { e.preventDefault(); this.stage.pinchView(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
    const b = (n: 'up' | 'down' | 'left' | 'right', a: string, dr: number, dc: number) => el('button', { class: 'ib m-' + n, 'aria-label': a, onclick: () => { this.stage.centreView(); this.step(dr, dc); } }, icon(n));
    this.closeReel(); const yt = filmOf(this.show!.film).trailer; this.reel = navigator.onLine && yt ? new Trailer(yt, lang, { start: () => room(0.06), end: () => { if (this.screen === 'sit') room(0.75); } }, this.played) : undefined;
    return el('main', { on: { keydown: (e: KeyboardEvent) => { const m: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }; if (m[e.key]) this.step(...m[e.key]); if (e.key === 'Escape') this.back(); } } }, look, this.reel?.el, this.top({ back: true }), el('div', { class: 'aside' }, !this.memory && !this.looking && el('button', { class: 'ib orb', 'aria-label': tl().share, onclick: () => this.share(this.show!, this.seats) }, icon('share')), this.ear()), this.dimmer('sit'), this.friend.length ? el('div', { class: 'tag mate' }, tl().friend) : null, this.hud(b));
  }
  private hud(b: (n: 'up' | 'down' | 'left' | 'right', a: string, dr: number, dc: number) => HTMLElement) {
    const L = t(), s = this.show!, k = this.memory, what = el('p', { class: 'plot' }, el('b', {}, nameOf(filmOf(s.film))), el('span', {}, [placeName(this.cinema), this.when(s)].join(tl().and)));
    if (k) return el('section', { class: 'slab hud' }, el('div', { class: 'line' }, el('div', { class: 'what' }, el('b', { class: 'id' }, this.label())), this.fav(k)), what);
    return el('section', { class: 'slab hud' }, el('div', { class: 'line' }, el('div', { class: 'what' }, el('b', { class: 'id' }), el('span', { class: 'say' })), el('div', { class: 'steer' }, b('left', L.a.left, 0, -1), b('up', L.a.fwd, -1, 0), b('down', L.a.rear, 1, 0), b('right', L.a.right, 0, 1))),
      this.looking ? this.ask() : this.invited ? [what, el('button', { class: 'cta mid', onclick: () => this.toSit() }, tl().sitHere)] : el('button', { class: 'cta', onclick: () => this.toDetails() }, el('span', { class: 'take' }, L.take), this.sum()));
  }
  private fav(b: Booking) { const e = el('button', { class: 'ib fav', 'aria-label': tl().keep, 'aria-pressed': String(!!b.star), onclick: () => { b.star = !b.star; starred(b.code, b.star); e.setAttribute('aria-pressed', String(b.star)); fx.tick(); } }, icon('star')); return e; }

  // ---- come sit with me -----------------------------------------------------
  /** Sends the view from the chair, a few words and, when the app has a public address, a way straight to the chair beside it. */
  async share(show: Show, seats: Seat[], booked?: Booking) {
    if (this.busy) return; this.busy = true; const still = this.trip.here(), L = tl(), h = hallOf(show.hall), c = cinemaOf(h.cinema), kept = !!booked && !booked.preview, label = this.label(seats);
    try {
      if (!this.taken.size) { const k = await desk.taken(show).catch(() => new Set<string>()); seats.forEach((s) => k.delete(s.id)); this.stage.halls.get(h.id)!.setAudience(k, show.id); } if (!still()) return; const f = filmOf(show.film), where = [placeName(c), hallNo(h.id) && t().hall(h.no)].filter(Boolean).join(L.and), when = this.when(show), note = kept ? '' : L.noSeat, to = linkTo(home(undefined, Capacitor.isNativePlatform() ? undefined : location), show.id, seats.map((s) => s.id));
      const pic = await card(this.stage.postcard(h.id, seats[Math.floor(seats.length / 2)]), { hall: h, seats, ask: L.ask, film: nameOf(f), where, when, label, note }); this.postcard = pic; const how = await send(pic, [L.ask, nameOf(f), where, when, seats.length > 1 ? L.mySeats(label) : L.mySeat(label), note].filter(Boolean).join('\n'), to); if (how === 'saved') this.toast(L.saved);
    } catch (e) { console.error(e); if (still()) this.toast(t().failed); } finally { if (still()) this.busy = false; }
  }
  /** The last picture sent. */ postcard?: HTMLCanvasElement;

  // ---- details -----------------------------------------------------------
  async toDetails() {
    if (this.looking) return;
    if (this.busy || !this.show) return; this.busy = true; const still = this.trip.here();
    try { await desk.hold(this.show, this.seats.map((s) => s.id)); } catch (e) { if (!still()) return; this.busy = false; return this.lost(e); } if (!still()) { if (!this.show) desk.release(); return; } this.busy = false;
    const m = this.stage.halls.get(this.show.hall)!; if (this.screen === 'seats') { m.houseTo = this.house('sit'); this.gain(1.5); } this.stage.projector.skip(); this.stage.centreView(); room(0.6); this.go('details');
  }
  /** Somebody else was faster: say so, and offer the nearest seats straight away. */
  private async lost(e: unknown) {
    fx.no(); if (e instanceof Error && e.message === 'no_such_show') { this.toast(tl().gone); refresh(Date.now(), true); this.toProgramme(); return; } if (!(e instanceof SeatsTaken)) { this.toast(e instanceof Offline ? t().offline : e instanceof Enough ? t().enough : t().failed); return; } const still = this.trip.here(), taken = await desk.taken(this.show!).catch(() => new Set([...this.taken, ...e.seats])); if (!still()) return; this.taken = taken; const h = hallOf(this.show!.hall); const m = this.stage.halls.get(this.show!.hall)!; m.setAudience(this.taken, this.show!.id);
    const near = this.focus ? [...seatsOf(h)].sort((a, b) => Math.abs(a.row - this.focus!.row) * 1.6 + Math.abs(a.col - this.focus!.col) - Math.abs(b.row - this.focus!.row) * 1.6 - Math.abs(b.col - this.focus!.col)) : seatsOf(h); let p: Seat[] = []; for (const s of near) { if (this.taken.has(s.id)) continue; p = pickBlock(h, this.taken, this.party, s); if (p.length) break; }
    if (this.screen !== 'seats') this.stand(); if (p.length) this.pick(p, p[Math.floor(p.length / 2)]); this.toast(t().moved);
  }
  private when(s: Show) { return whenIn(s.day, s.time, lang); }
  vDetails() {
    const L = t(), s = this.show!; const f = filmOf(s.film); const err = (i: HTMLInputElement, m: string) => { const p = i.parentElement!; p.classList.toggle('bad', !!m); p.querySelector('em')!.textContent = m; i.setAttribute('aria-invalid', String(!!m)); if (m) { i.focus(); fx.no(); } };
    const name = el('input', { id: 'name', 'aria-describedby': 'name-says', autocomplete: 'name', maxLength: 60, value: this.me.name, enterKeyHint: 'next', on: { input: () => err(name, '') } }), phone = el('input', { id: 'phone', 'aria-describedby': 'phone-says', type: 'tel', inputMode: 'tel', autocomplete: 'tel', maxLength: 18, placeholder: '09', value: this.me.phone, enterKeyHint: 'done', on: { input: () => err(phone, '') } });
    const cta = el('button', { class: live ? 'cta' : 'cta mid', type: 'submit' }, el('span', {}, live ? L.book : tl().make), live && this.sum());
    return el('main', {}, this.top({ back: true }), el('form', { class: 'slab', noValidate: true, on: { submit: async (e: Event) => { e.preventDefault(); if (this.busy) return; const n = name.value.trim(), p = live ? cleanPhone(phone.value) : ''; this.me = { name: n, phone: phone.value }; if (n.length < 2) return err(name, L.badName); if (p === null) return err(phone, L.badPhone); (document.activeElement as HTMLElement)?.blur(); this.busy = this.booking = true; cta.disabled = true; cta.classList.add('wait'); try { const b = await desk.book(s, this.seats.map((x) => x.id), n, p); keep(b); store.set('century.me', JSON.stringify(this.me)); this.busy = this.booking = false; await this.printed(b); } catch (x) { this.busy = this.booking = false; cta.disabled = false; cta.classList.remove('wait'); await this.lost(x); } } } },
      !live && el('p', { class: 'note' }, el('b', {}, tl().preview), el('span', {}, tl().noSeat)), el('div', { class: 'recap' }, el('b', { class: 'id' }, this.label()), !live && this.sum(), el('p', {}, el('b', {}, nameOf(f)), el('span', {}, [this.when(s), hallNo(s.hall) && L.hall(hallNo(s.hall)!)].filter(Boolean).join(tl().and)), el('span', { lang: lang === 'am' ? 'en' : 'am' }, otherClock(s.day, s.time, lang)))),
      el('label', { class: 'in' }, el('span', {}, L.name), name, el('em', { id: 'name-says', role: 'alert' })), live && el('label', { class: 'in' }, el('span', {}, L.phone), phone, el('em', { id: 'phone-says', role: 'alert' })), cta, live && el('p', { class: 'fine' }, tl().withPhone)));
  }

  // ---- the ticket: what you were looking at becomes the picture on it -----
  async printed(b: Booking) {
    left.drop(); taste.saw(b.show.film, 3); this.ticket = b; try { b.view = this.stage.snapshot(); keep(b); } catch (e) { console.error(e); } /* safe already; the picture is a bonus */ b.seats.forEach((s) => this.taken.add(s)); this.stage.projector.skip(); fx.yes(); this.go('ticket'); const v = this.ui.firstElementChild!; const card = v.querySelector<HTMLElement>('.card')!; card.classList.add('blank-top');
    const r = this.box(v.querySelector<HTMLElement>('.shot')!); const m = this.stage.halls.get(b.show.hall)!; m.houseTo = 0.3; this.gain(1); room(0.25); this.stage.openWindow(r, undefined, 0.9); await wait(this.stage.reduced ? 0 : 620); fx.print(); card.classList.add('print'); await wait(this.stage.reduced ? 0 : 420); card.classList.remove('blank-top'); await wait(60); this.stage.window.show = false;
  }
  openTicket(b: Booking) { this.ticket = b; const m = this.stage.halls.get(b.show.hall)!; this.film = filmOf(b.show.film); this.stage.projector.show(b.show.film); this.stage.hue(this.film.tint); this.stage.window.show = false; this.go('ticket'); this.ui.querySelector('.card')!.classList.add('print', 'fast'); if (m) { this.stage.halls.forEach((h) => (h.onTo = h === m ? 1 : 0)); m.houseTo = 0.14; if (!b.view) this.repaint(b); } }
  /** A full phone may have dropped the picture: take it again from the same chair. */
  private async repaint(b: Booking) { await wait(900); if (this.screen !== 'ticket' || this.ticket !== b || this.stage.where !== 'cinema') return; b.view = this.stage.postcard(b.show.hall, this.mine(b).mid, 720, 416).toDataURL('image/jpeg', 0.8); const e = this.ui.querySelector<HTMLElement>('.v-ticket .shot'); if (e) e.style.backgroundImage = `url(${b.view})`; }
  vTicket() {
    const b = this.ticket!, L = t(), M = tl(), f = filmOf(b.show.film), h = hallOf(b.show.hall), c = cinemaOf(h.cinema); const all = seatsOf(h), seats = b.seats.map((id) => all.find((s) => s.id === id)!).filter(Boolean); const now = tonight(Date.now(), [b]); if (now && now.stage !== 'early') awake(true);
    const D = dateLabel(b.show.day, lang), T = timeLabel(b.show.time, lang); const cell = (k: string, v: string, s = '') => el('div', {}, el('small', {}, k), el('b', {}, v), s && el('small', { class: 'af' }, s)); const total = `${b.total.toLocaleString('en')} ${L.birr}`;
    const bell = canRemind(b) || reminded(b) ? el('button', { class: 'ib orb', 'aria-label': M.remind, 'aria-pressed': String(reminded(b)), onclick: () => this.bell(b, bell!) }, icon('bell')) : null; const orb = (n: 'share' | 'calendar' | 'pin', label: string, f: () => void) => el('button', { class: 'ib orb', 'aria-label': label, onclick: f }, icon(n));
    return el('main', {}, this.top({ back: true }), el('div', { class: 'card' + (b.preview ? ' trial' : '') }, el('div', { class: 'shot', style: b.view ? `background-image:url(${b.view})` : '' }), el('div', { class: 'body' }, el('h2', {}, nameOf(f)), el('p', { class: 'where' }, placeName(c)), el('div', { class: 'grid' }, cell(D.week, D.num, D.month), cell(T.part, T.clock), hallNo(h.id) && cell(L.hallWord, lang === 'am' ? h.no.replace('Gold', 'ጎልድ') : h.no), cell(seats.length > 1 ? L.seats : L.seat, this.label(seats))), el('p', { class: 'other', lang: lang === 'am' ? 'en' : 'am' }, otherClock(b.show.day, b.show.time, lang)), this.changeLine(b)),
      el('div', { class: 'stub' }, b.preview ? planSvg(h, seats) : this.code(b.code), b.preview ? el('div', {}, el('b', { class: 'pv' }, M.preview), el('small', {}, M.noSeat), el('small', {}, b.name), el('small', {}, `${M.samplePrice}${M.and}${total}`)) : el('div', {}, el('b', { class: 'code' }, b.code), el('small', {}, b.name), el('small', {}, `${total}. ${L.counter}`)))),
      el('div', { class: 'acts' }, el('button', { class: 'cta mid', onclick: () => this.toWay() }, L.way), el('div', { class: 'kit' }, orb('share', M.share, () => this.share(b.show, seats, b)), orb('calendar', M.calendar, () => this.diary(b)), bell, orb('pin', M.directions, () => { fx.tick(); directions(c); }), el('button', { class: 'plain pill', onclick: () => this.finish() }, L.done))));
  }
  /** The scannable square, for real tickets only. */
  private code(text: string) {
    const q = qrcode(0, 'M'); q.addData('CINEMATO:' + text); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', `0 0 ${n} ${n}`); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${t().a.code} ${text}`); const p = document.createElementNS(svg.namespaceURI, 'path') as SVGPathElement; p.setAttribute('d', d); svg.append(p); return svg;
  }
  /** The evening is planned: back over the city, or to the ticket list you came from. */
  private finish() { fx.tick(); this.stage.clearRoute(); if (this.prior.ticket === 'tickets') this.go('tickets'); else this.toCity(); }
  private about(b: Booking) { const h = hallOf(b.show.hall), c = cinemaOf(h.cinema), M = tl(), s = seatsOf(h).filter((x) => b.seats.includes(x.id)); return { title: nameOf(filmOf(b.show.film)), place: [placeName(c), lang === 'am' ? c.areaAm : c.area, lang === 'am' ? 'አዲስ አበባ' : 'Addis Ababa'].join(M.and), note: [hallNo(h.id) && t().hall(h.no), s.length > 1 ? M.mySeats(this.label(s)) : M.mySeat(this.label(s)), b.preview && `${M.preview}${M.and}${M.noSeat}`].filter(Boolean).join('\n') }; }
  private diary(b: Booking) { fx.tick(); toCalendar(b, this.about(b)).catch(() => this.toast(t().failed)); }
  private async bell(b: Booking, e: HTMLElement) { const a = this.about(b), M = tl(); try { const r = await remind(b, M.soon(a.title), `${a.place}\n${a.note}`); e.setAttribute('aria-pressed', String(r === 'on')); fx.tick(); this.toast(r === 'on' ? M.bellOn : r === 'off' ? M.bellOff : M.bellNo); } catch { this.toast(t().failed); } }

  // ---- the way to your seat ----------------------------------------------
  private mine(b = this.ticket!) { const s = seatsOf(hallOf(b.show.hall)).filter((x) => b.seats.includes(x.id)); return { all: s, mid: s[Math.floor(s.length / 2)] }; }
  toWay() { const b = this.ticket!; const h = hallOf(b.show.hall); this.home = false; this.stage.window.show = false; this.go('way'); this.gain(1); fx.whoosh(); const m = this.stage.halls.get(b.show.hall)!; if (!this.taken.size) desk.taken(b.show).catch(() => new Set<string>()).then((k) => { b.seats.forEach((x) => k.delete(x)); m.setAudience(k, b.show.id); m.select(b.seats); }); else m.select(b.seats); this.stage.showRoute(h, this.mine(b).mid); this.stage.halls.forEach((x) => (x.onTo = x === m ? 1 : 0)); }
  private leaveWay() { this.home = false; this.stage.window.show = false; this.stage.clearRoute(); this.stage.lidOpen(); this.stage.overview(this.ticket!.show.hall); this.openTicket(this.ticket!); }
  /** Down from above into your chair. */
  private async arrive() { if (this.busy) return; this.busy = true; const still = this.trip.here(); const b = this.ticket!, m = this.stage.halls.get(b.show.hall)!; this.home = true; this.go('way'); m.fade(0.42, 1.6); m.attend(1); fx.whoosh(); await this.stage.swoop(b.show.hall, this.mine(b).mid); if (!still()) return; this.busy = false; if (this.screen === 'way') { fx.seat(); place('hall', seatsOf(m.hall).length); thump(); } }
  private stride?: (dt: number) => void;
  vWay() {
    const b = this.ticket!, L = t(), M = tl(), h = hallOf(b.show.hall), { all: s, mid } = this.mine(b), side = aisleTo(h, mid).side;
    if (this.home) { this.stride = undefined; return el('main', {}, this.top({ back: true }), el('section', { class: 'slab there' }, el('b', { class: 'id' }, this.label(s)), el('div', { class: 'go even' }, el('button', { class: 'plain', onclick: () => this.toWay() }, M.again), el('button', { class: 'cta mid', onclick: () => this.back() }, L.done)))); }
    const items = [L.hall(h.no), L[side], L.down(h.rows - 1 - mid.row), `${s.length > 1 ? L.seats : L.seat} ${this.label(s)}`].map((x) => el('li', {}, x)), thumb = el('input', { type: 'range', min: '0', max: '1000', value: '0', 'aria-label': M.way }), trail = el('label', { class: 'trail' }, el('i'), thumb); let hand = false, rest = 0, trod = 0;
    thumb.addEventListener('input', () => { hand = true; rest = 0; this.stage.stroll(+thumb.value / 1000); }); thumb.addEventListener('keydown', (e) => e.stopPropagation());
    this.stride = (dt) => { const k = this.stage.along, on = this.stage.marks; if (!on.length || this.home) return; if (!hand) thumb.value = String(Math.round(k * 1000)); trail.style.setProperty('--k', k.toFixed(4)); items.forEach((e, i) => { const lit = k >= on[i]; if (lit !== e.classList.contains('on')) { e.classList.toggle('on', lit); if (lit) fx.tick(); } }); const far = k * this.stage.metres; if (Math.abs(far - trod) > 1.4) { trod = far; footstep(k > on[0]); } rest = k > 0.995 ? rest + dt : 0; if (rest > 0.55) this.arrive(); };
    return el('main', {}, this.spin(), this.top({ back: true }), el('section', { class: 'slab steps' }, el('ol', {}, items), trail));
  }

  // ---- your tickets, and the evenings behind you ----------------------------
  vTickets() {
    const L = t(), M = tl(), { next, evenings, previews } = sorted(saved().filter((b) => hallOf(b.show.hall) && filmOf(b.show.film))), soon = tonight(Date.now(), next), today = addisDay(), seat = (b: Booking) => this.label(this.mine(b).all);
    const row = (b: Booking) => { const T = timeLabel(b.show.time, lang), near = b === soon?.ticket; return el('li', {}, el('button', { class: 'cell' + (near ? ' near' : ''), onclick: () => this.recall(b) }, el('i', { style: b.view ? `background-image:url(${b.view})` : '' }), el('span', {}, near && el('strong', {}, soon!.minutes ? inWords(soon!.minutes, lang) : `${M.today}${M.and}${lang === 'am' ? `${T.part} ${T.clock}` : `${T.clock} ${T.part}`}`), el('b', {}, nameOf(filmOf(b.show.film))), el('small', {}, placeName(cinemaOf(hallOf(b.show.hall).cinema))), el('small', {}, b.show.day === today && !near ? `${M.today}${M.and}${this.when(b.show)}` : this.when(b.show)), this.changed(b) && el('small', { class: 'pv' }, this.changed(b)), b.preview && el('small', { class: 'pv' }, M.preview)), el('em', {}, seat(b)))); };
    const stub = (b: Booking) => { const D = dateLabel(b.show.day, lang), fresh = !b.preview && !b.torn, e = el('li', { class: 'evening' + (fresh ? ' tearing' : '') }, el('button', { class: 'cell', onclick: () => this.revisit(b) }, el('i', { style: b.view ? `background-image:url(${b.view})` : '' }), el('span', {}, el('b', {}, nameOf(filmOf(b.show.film))), el('small', {}, `${lang === 'am' ? `${D.month} ${D.num}` : `${D.num} ${D.month}`}${M.and}${seat(b)}`))), !b.preview && this.fav(b), fresh && el('u', {}, seat(b))); if (fresh) { torn(b.code); setTimeout(tear, 900); setTimeout(() => e.classList.remove('tearing'), 2200); } return e; };
    shrink([...evenings, ...previews]); return el('main', { class: 'over' }, el('i', { class: 'skin' }), this.top({ back: true }), el('section', { class: 'sheet' }, el('h1', {}, L.yours), next.length ? el('ul', {}, next.map(row)) : el('p', { class: 'none' }, L.none), evenings.length > 0 && [el('h2', {}, M.evenings), el('ul', { class: 'shelf' }, evenings.map(stub))], previews.length > 0 && [el('h2', {}, M.previews), el('ul', { class: 'shelf trials' }, previews.map(stub))]));
  }
  /** Sit once more where you sat that evening. */
  async revisit(b: Booking) {
    if (this.busy) return; this.looking = false; const h = hallOf(b.show.hall), c = cinemaOf(h.cinema); this.busy = true; wake(); await this.veil(true); try { await this.stage.open(c.id); } catch { this.busy = false; this.veil(false); this.toast(t().offline); return; } this.busy = false;
    this.cinema = c; store.set('century.cinema', c.id); this.settle(); this.prior.tickets = 'city'; this.stage.clearRoute(); this.show = b.show; this.friend = []; this.memory = b; this.played = 0; this.film = filmOf(b.show.film); this.stage.projector.show(this.film.id); this.taken = await desk.taken(b.show).catch(() => new Set<string>()); b.seats.forEach((x) => this.taken.delete(x)); this.stage.halls.get(h.id)!.setAudience(this.taken, b.show.id); this.sitAt(h.id, this.mine(b).all); this.veil(false); setTimeout(() => { if (this.screen === 'sit' && this.memory === b) this.hush(); }, 700);
  }
  private wakeUp() { const m = this.stage.halls.get(this.show!.hall)!; this.memory = undefined; this.stage.projector.skip(); this.stage.window.show = false; this.stage.centreView(); m.houseTo = 0.3; this.gain(1); room(0.12); this.stage.overview(this.show!.hall); this.go('tickets'); }
  private mateTag() { const e = this.ui.querySelector<HTMLElement>(':is(.v-seats, .v-sit) .mate'), f = this.focus; if (!e || !f) return; const s = this.screen === 'sit' ? [...this.friend].sort((a, b) => Math.abs(a.col - f.col) - Math.abs(b.col - f.col))[0] : this.friend[Math.floor(this.friend.length / 2)], p = this.screen === 'sit' ? (Math.abs(s.row - f.row) < 2 ? this.stage.spot(s) : null) : this.stage.toScreen(s); e.style.visibility = p ? '' : 'hidden'; if (p) e.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - 6).toFixed(1)}px) translate(-50%, -100%)`; }

  // ---- phone tilt and pointer --------------------------------------------
  /** The light over Addis: day, until you ask for night. */ readonly light = this.sky0(new Light());
  private sky0(l: Light) { l.keep(store.get('century.sky') === 'night' ? NIGHT : DAY, true); return l; }
  /** Sun or moon: day and night at will, kept for next time. */
  private sunMoon() {
    const b = el('button', { class: 'ib', onclick: () => { const day = !this.light.day; this.light.keep(day ? DAY : NIGHT); store.set('century.sky', day ? 'day' : 'night'); fx.tick(); show(); } }); const show = () => { const to = this.light.day ? 'night' : 'day'; b.replaceChildren(icon(to === 'day' ? 'sun' : 'moon')); b.setAttribute('aria-label', t().a[to]); }; show(); return b;
  }
  private shine(_ = 0, h = this.light.hour) { this.stage.setHour(h); airAt(h); }
  /** This touch cut a flight short, so it is not also a tap. */ private skipped = false;
  private input() {
    addEventListener('pointerdown', (e) => { this.touched = true; this.skipped = ['sky', 'city', 'street', 'programme'].includes(this.screen) && !(e.target as Element).closest?.('button, a, input, .slab') && this.stage.hurry(); }, { capture: true }); for (const n of ['pointerup', 'keydown']) addEventListener(n, () => wake(), { once: true, capture: true });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.stage.lean((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); });
    let g = 1; this.stage.onFrame = (dt) => { g += (this.gainTo - g) * (1 - Math.exp(-dt * 2.5)); this.stage.filmGain(g); this.calm?.step(dt); this.warmth(dt); this.stage.lively = !!this.calm?.moving || !this.glow.done || !!this.tour || this.glimpse > 0; if (this.glimpse > 0 && (this.glimpse -= dt) <= 0 && this.screen === 'sit') this.stage.centreView(); if (this.screen === 'seats') this.guide(dt); if (this.friend.length) this.mateTag(); if (this.screen === 'way') this.stride?.(dt); if (this.screen === 'city' || this.screen === 'sky') this.pins?.(); const h = this.light.tick(dt, this.stage.reduced); if (h != null) this.shine(0, h); this.reel?.place(this.stage.onScreen(Trailer.W, Trailer.H)); };
  }
  private sensors() {
    if (this.gyro) return; this.gyro = { x: 0, y: 0 }; document.addEventListener('visibilitychange', () => this.feel()); const b = this.gyro; let first = true;
    const on = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null) return; if (first) { b.x = e.gamma; b.y = e.beta; first = false; } b.x += (e.gamma - b.x) * 0.01; b.y += (e.beta - b.y) * 0.01; const c = (v: number) => Math.max(-1, Math.min(1, v / 14)); this.stage.lean(c(e.gamma - b.x), c(e.beta - b.y)); }; // the centre drifts to however you hold the phone
    const O = (window as any).DeviceOrientationEvent, ready = () => { this.swayed = on; this.feel(); }; if (O?.requestPermission) O.requestPermission().then((r: string) => r === 'granted' && ready()).catch(() => {}); else ready();
  }
  private swayed?: (e: DeviceOrientationEvent) => void;
  /** The tilt sensor runs only while there is a room to look around in. */
  private feel() { const f = this.swayed; if (!f) return; removeEventListener('deviceorientation', f); if (!document.hidden && this.screen !== 'tickets' && this.screen !== 'ticket') addEventListener('deviceorientation', f); }
}
