import qrcode from 'qrcode-generator';
import { Capacitor } from '@capacitor/core';
import { App as Native } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Stage, type Rect } from './three/stage';
import { el, icon, ring } from './ui/dom';
import { lens, morph, polish, slider, touchLight } from './ui/glass';
import { lang, setLang, t } from './lib/i18n';
import { dateLabel, timeLabel } from './lib/time';
import { FILMS, isOpen, openDays, showsOn, type Film, type Show } from './lib/programme';
import { dims, hallOf, MAX_PARTY, pickBlock, seatsOf, viewFrom, type HallId, type Seat } from './lib/layout';
import { cleanPhone, desk, keep, Offline, saved, SeatsTaken, type Booking } from './lib/booking';
import { fx, room, setSound, soundOn, wake } from './sound';

type Screen = 'loading' | 'street' | 'programme' | 'seats' | 'sit' | 'details' | 'ticket' | 'way' | 'tickets';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class App {
  stage = new Stage(document.getElementById('stage') as HTMLCanvasElement); ui = document.getElementById('ui')!; screen: Screen = 'loading';
  film: Film = FILMS[0]; day = openDays()[0]; show?: Show; taken = new Set<string>(); party = 2; seats: Seat[] = []; focus?: Seat; me = { name: '', phone: '' }; ticket?: Booking; busy = false;
  private gyro?: { x: number; y: number }; private toastTimer = 0;

  constructor() { (window as any).century = this; this.boot(); }

  async boot() {
    setLang(lang); const loader = document.getElementById('loader')!; const paint = (f: number) => { loader.replaceChildren(ring(f)); loader.setAttribute('aria-valuenow', String(Math.round(f * 100))); }; paint(0.04);
    try { this.me = { ...this.me, ...JSON.parse(localStorage.getItem('century.me') ?? '{}') }; } catch {}
    if (Capacitor.isNativePlatform()) { StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {}); StatusBar.setStyle({ style: Style.Dark }).catch(() => {}); Native.addListener('backButton', () => { if (!this.back()) Native.exitApp(); }); }
    try { await this.stage.load(FILMS.map((f) => f.id), import.meta.env.BASE_URL + 'assets/', paint); }
    catch (e) { console.error(e); loader.replaceChildren(el('p', {}, t().failed), el('button', { class: 'cta', onclick: () => location.reload() }, t().retry)); return; }
    this.film = FILMS.find((f) => showsOn(this.day).some((s) => s.film === f.id && isOpen(s))) ?? FILMS[0];
    this.stage.projector.show(this.film.id); this.stage.projector.onTick = () => fx.countdown(); this.stage.projector.onLeaderEnd = () => room(1);
    this.input(); this.go('street'); this.stage.start(); await wait(150); loader.classList.add('gone'); setTimeout(() => loader.remove(), 900);
    this.stage.arrive(); this.stage.onSlow = () => document.body.classList.add('lite'); touchLight(); addEventListener('resize', () => { this.measure(); polish(this.ui); });
  }

  // ---- moving between places -------------------------------------------
  go(s: Screen) {
    this.screen = s; document.body.dataset.screen = s; const v = { loading: () => el('div'), street: () => this.vStreet(), programme: () => this.vProgramme(), seats: () => this.vSeats(), sit: () => this.vSit(), details: () => this.vDetails(), ticket: () => this.vTicket(), way: () => this.vWay(), tickets: () => this.vTickets() }[s]();
    const old = this.ui.firstElementChild; v.classList.add('view', 'v-' + s); const panel = v.querySelector<HTMLElement>('.slab'), was = old?.querySelector<HTMLElement>('.slab'); panel?.prepend(el('i', { class: 'skin' })); this.ui.prepend(v);
    if (panel) morph(panel, was?.getBoundingClientRect()); if (old) { if (panel) was?.classList.add('kept'); old.classList.add('out'); old.setAttribute('inert', ''); setTimeout(() => old.remove(), 380); } polish(v); this.measure();
  }
  /** Redraws in place, without the entrance. */
  redraw() { const old = this.ui.firstElementChild; this.go(this.screen); this.ui.firstElementChild!.classList.add('still'); old?.remove(); }
  /** Tells the camera which part of the display is not covered. */
  measure() {
    const v = this.ui.firstElementChild; if (!v) return; const W = innerWidth, H = innerHeight; const side = this.wideLayout; const p = v.querySelector<HTMLElement>('.slab'); const f: Rect = { x: 0, y: 0, w: W, h: H };
    const panel = p && this.box(p); if (panel) { if (side) { f.x = panel.x + panel.w; f.w = W - f.x; } else f.h = Math.max(120, panel.y); }
    const w = v.querySelector<HTMLElement>('.eye'); if (w && !side) { const r = this.box(w); f.y = r.y + r.h; f.h -= f.y; } if (this.screen === 'programme' && !side) { f.y = 64; f.h -= 64; } if (this.screen === 'street') { f.x = 0; f.w = W; f.y = H * 0.04; f.h = H * 0.86; }
    this.stage.free = f; const seated = this.screen === 'sit' || this.screen === 'details'; this.stage.clear = seated && panel ? (side ? { x: (panel.x + panel.w) * (this.screen === 'details' ? 0.38 : 0.18), y: 0 } : { x: 0, y: -(H - panel.y) * (this.screen === 'details' ? 0.5 : 0.36) }) : { x: 0, y: -14 };
    if (this.screen === 'seats' && w && this.stage.window.show && this.stage.window.t >= 1) this.stage.openWindow(this.box(w), undefined, 0.01); if (seated) this.stage.openWindow({ x: 0, y: 0, w: W, h: H, r: 0 }, undefined, this.stage.window.t < 1 ? 0.8 : 0.01);
  }
  /** Layout box, ignoring any entrance animation in flight. */
  private box(e: HTMLElement): Rect { let x = 0, y = 0, n: HTMLElement | null = e; while (n && n !== document.body) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; } return { x, y, w: e.offsetWidth, h: e.offsetHeight, r: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0 }; }
  get wideLayout() { return innerWidth > innerHeight * 1.05 && innerWidth > 620; }

  back(): boolean {
    switch (this.screen) {
      case 'programme': this.leaveProgramme(); return true;
      case 'seats': desk.release(); this.toProgramme(); return true;
      case 'sit': this.stand(); return true;
      case 'details': this.toSit(); return true;
      case 'ticket': case 'tickets': this.toProgramme(); return true;
      case 'way': this.stage.clearRoute(); this.openTicket(this.ticket!); return true;
      default: return false;
    }
  }

  private top(o: { back?: boolean; tools?: boolean } = {}) {
    return el('header', { class: 'top' }, o.back && el('button', { class: 'ib orb', 'aria-label': t().a.back, onclick: () => this.back() }, icon('back')), el('span', { class: 'gap' }),
      o.tools && el('div', { class: 'tools pill' }, el('button', { class: 'ib', 'aria-label': t().a.sound, 'aria-pressed': String(soundOn()), onclick: (e: Event) => { wake(); setSound(!soundOn()); (e.currentTarget as HTMLElement).replaceChildren(icon(soundOn() ? 'sound' : 'mute')); } }, icon(soundOn() ? 'sound' : 'mute')),
        el('button', { class: 'ib', 'aria-label': t().a.tickets, onclick: () => this.go('tickets') }, icon('ticket')),
        el('button', { class: 'ib tx', 'aria-label': t().a.lang, onclick: () => { setLang(lang === 'en' ? 'am' : 'en'); this.redraw(); } }, lang === 'en' ? 'አማ' : 'EN')));
  }
  toast(m: string) { clearTimeout(this.toastTimer); document.querySelector('.toast')?.remove(); const e = el('div', { class: 'toast', role: 'status' }, m); document.body.append(e); this.toastTimer = window.setTimeout(() => e.remove(), 3600); }

  // ---- the street --------------------------------------------------------
  vStreet() {
    const first = !this.arrived; this.arrived = true; const n = this.nextShow(); const tm = n && timeLabel(n.time, lang);
    return el('main', {}, this.top({ tools: true }), el('section', { class: 'slab door' + (first ? ' late' : '') }, n && tm && el('p', {}, el('span', {}, el('small', {}, t().next), FILMS.find((f) => f.id === n.film)!.title), el('b', {}, lang === 'am' ? `${tm.part} ${tm.clock}` : `${tm.clock} ${tm.part}`)), el('button', { class: 'cta', onclick: () => { wake(); this.sensors(); fx.whoosh(); this.toProgramme(); } }, t().enter)), el('a', { class: 'credit' + (first ? ' late' : ''), href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap contributors'));
  }
  private arrived = false;
  nextShow() { return showsOn(this.day).filter((s) => isOpen(s)).sort((a, b) => a.time.localeCompare(b.time))[0]; }

  // ---- the programme: the building opens ---------------------------------
  async toProgramme() { this.stage.clearRoute(); this.stage.projector.skip(); this.stage.window.show = false; this.show = undefined; this.seats = []; room(0.12); this.go('programme'); this.lightHalls(); this.stage.halls.forEach((h) => h.select([])); }
  leaveProgramme() { room(0); this.go('street'); this.stage.street(); }
  /** Halls showing this film wake up, the others rest; the camera leans towards the next showing. */
  lightHalls() {
    const s = showsOn(this.day).filter((x) => x.film === this.film.id); const next = s.find((x) => isOpen(x)) ?? s[0]; this.stage.projector.show(this.film.id); this.stage.hue(this.film.tint); this.gain(1);
    this.stage.halls.forEach((h, id) => { const on = s.some((x) => x.hall === id); h.onTo = on ? 1 : 0; h.houseTo = on ? 0.95 : 0.34; }); this.stage.overview(next?.hall ?? null);
    for (const id of new Set(s.map((x) => x.hall))) { const n = s.find((x) => x.hall === id && isOpen(x)); if (n) desk.taken(n).then((k) => { if (this.screen === 'programme') this.stage.halls.get(id)!.setAudience(k, n.id); }).catch(() => {}); }
  }
  private gain(v: number) { this.gainTo = v; } private gainTo = 1;

  vProgramme() {
    const days = openDays(); if (!days.includes(this.day)) this.day = days[0]; const L = t();
    const title = el('div', { class: 'title' }), meta = el('p', { class: 'meta' }), dayRow = el('div', { class: 'days', role: 'tablist' }), panes = el('div', { class: 'panes' }), dots = el('div', { class: 'dots' });
    const fill = (dir = 0) => {
      const f = this.film; title.replaceChildren(el('h1', { class: dir ? (dir > 0 ? 'in-r' : 'in-l') : '' }, f.lines.map((x) => el('span', {}, x)))); meta.textContent = [L.mins(f.minutes), L.genre[f.genre], f.rating].join('   ');
      dots.replaceChildren(...FILMS.map((x) => el('button', { 'aria-label': x.title, 'aria-current': String(x === f), onclick: () => flip(FILMS.indexOf(x) - FILMS.indexOf(this.film)) })));
      [...dayRow.querySelectorAll('button')].forEach((x, i) => x.setAttribute('aria-selected', String(days[i] === this.day)));
      const s = showsOn(this.day).filter((x) => x.film === f.id); const cells: Node[] = s.map((x, i) => { const tm = timeLabel(x.time, lang); return el('button', { class: 'pane', style: `--i:${i}`, disabled: !isOpen(x), onclick: () => this.enter(x) }, el('b', {}, tm.clock), el('small', {}, tm.part), el('span', {}, L.hall(x.hall[1]))); });
      while (cells.length % 3) cells.push(el('i', { class: 'pane blank', style: `--i:${cells.length}` })); panes.replaceChildren(...cells);
    };
    const flip = (d: number) => { if (!d) return; const i = FILMS.indexOf(this.film) + d; if (i < 0 || i >= FILMS.length) { title.classList.remove('nudge'); void title.offsetWidth; title.classList.add('nudge'); return; } this.film = FILMS[i]; fx.tick(); panes.classList.remove('calm'); const box = v.querySelector<HTMLElement>('.slab')!, was = box.getBoundingClientRect(); fill(d); morph(box, was); this.measure(); this.lightHalls(); };
    const pickDay = (i: number) => { if (days[i] === this.day) return; this.day = days[i]; fx.tick(); panes.classList.add('calm'); fill(); slide(); this.lightHalls(); };
    dayRow.append(...days.map((d, i) => { const l = dateLabel(d, lang); return el('button', { role: 'tab', onclick: () => pickDay(i) }, el('small', {}, l.week), el('b', {}, l.num), el('small', {}, l.month)); })); const slide = slider(dayRow, () => days.indexOf(this.day), pickDay);
    fill(); let sx = 0, sy = 0, held = false;
    const v = el('main', { on: { pointerdown: (e: PointerEvent) => { sx = e.clientX; sy = e.clientY; held = !(e.target as HTMLElement).closest('.top'); }, pointermove: (e: PointerEvent) => { if (!held) return; const dx = e.clientX - sx; if (Math.abs(dx) > 8) { title.style.transition = 'none'; title.style.transform = `translateX(${(dx * 0.45).toFixed(1)}px)`; } }, pointercancel: () => { held = false; title.style.transition = title.style.transform = ''; }, pointerup: (e: PointerEvent) => { const dx = e.clientX - sx; title.style.transition = title.style.transform = ''; if (held && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - sy) * 1.4) { flip(dx < 0 ? 1 : -1); this.swallow = performance.now(); } held = false; }, keydown: (e: KeyboardEvent) => { if (e.key === 'ArrowRight') flip(1); if (e.key === 'ArrowLeft') flip(-1); } } },
      this.top({ back: true, tools: true }), el('section', { class: 'slab' }, el('div', { class: 'head' }, title, dots), meta, dayRow, panes));
    v.addEventListener('click', (e) => { if (performance.now() - this.swallow < 60) { e.stopPropagation(); e.preventDefault(); } }, true); return v;
  }
  private swallow = 0;

  // ---- choosing a seat: slide a finger, see through every seat ------------
  async enter(show: Show) {
    if (this.busy) return; this.busy = true; wake(); fx.whoosh();
    try { this.taken = await desk.taken(show); } catch (e) { this.toast(e instanceof Offline ? t().offline : t().failed); return; } finally { this.busy = false; }
    this.show = show; const h = hallOf(show.hall); const m = this.stage.halls.get(show.hall as HallId)!; m.setAudience(this.taken, show.id); this.party = Math.min(this.party, MAX_PARTY); this.seats = pickBlock(h, this.taken, this.party); if (!this.seats.length) { this.party = 1; this.seats = pickBlock(h, this.taken, 1); }
    this.focus = this.seats[Math.floor(this.seats.length / 2)]; this.stage.halls.forEach((x) => { x.onTo = x === m ? 1 : 0; x.houseTo = x === m ? 1 : 0.3; }); this.go('seats'); room(0.45);
    this.stage.intoHall(show.hall); m.select(this.seats.map((s) => s.id)); if (this.focus) this.stage.watch(this.focus, true); this.syncSeats();
    const w = this.ui.querySelector<HTMLElement>('.eye')!; setTimeout(() => { if (this.screen !== 'seats') return; const r = this.box(w); this.stage.openWindow(r, { x: r.x + r.w * 0.32, y: r.y + r.h * 0.32, w: r.w * 0.36, h: r.h * 0.36, r: r.r }, 0.8); fx.seat(); }, this.stage.reduced ? 0 : 1250);
  }
  label(seats = this.seats) { if (!seats.length) return ''; const r = String.fromCharCode(65 + seats[0].row); const a = seats[0].col + 1, b = seats[seats.length - 1].col + 1; return a === b ? `${r}${a}` : `${r}${a}\u2013${b}`; }

  vSeats() {
    const L = t(); const h = hallOf(this.show!.hall); const eye = el('button', { class: 'eye', 'aria-label': L.a.sit, onclick: () => this.toSit() });
    const people = (n: number) => { if (n === this.party) return; const p = pickBlock(h, this.taken, n, this.focus); const q = p.length ? p : pickBlock(h, this.taken, n); if (!q.length) { fx.no(); this.toast(L.full); return; } this.party = n; mark(); fx.tick(); this.pick(q, q.includes(this.focus!) ? this.focus! : q[Math.floor(q.length / 2)]); };
    const count = el('div', { class: 'count', role: 'radiogroup', 'aria-label': L.people }, Array.from({ length: MAX_PARTY }, (_, i) => el('button', { role: 'radio', onclick: () => people(i + 1) }, String(i + 1)))); const slide = slider(count, () => this.party - 1, (i) => people(i + 1)); const mark = () => { [...count.querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-checked', String(i + 1 === this.party))); slide(); }; mark();
    const field = el('div', { class: 'field', tabIndex: 0, role: 'application', 'aria-label': L.seats }); this.scrub(field);
    const v = el('main', {}, field, this.top({ back: true }), el('div', { class: 'viewbox rim' }, eye, el('button', { class: 'strip pill', onclick: () => this.toSit(), 'aria-live': 'polite' }, el('b', { class: 'id' }), el('span', { class: 'say' }), icon('grow'))),
      el('section', { class: 'slab' }, count, el('button', { class: 'cta', onclick: () => this.toDetails() }, el('span', {}, L.go), el('span', { class: 'sum' }))), el('div', { class: 'tag', hidden: true }));
    queueMicrotask(() => this.syncSeats()); return v;
  }
  pick(seats: Seat[], focus: Seat) { this.seats = seats; this.focus = focus; this.stage.halls.get(this.show!.hall)!.select(seats.map((s) => s.id)); this.stage.watch(focus); this.syncSeats(); }
  syncSeats() {
    const v = this.ui.firstElementChild!; const q = (s: string) => v.querySelector<HTMLElement>(s); if (!this.focus || !this.show) return; const w = viewFrom(hallOf(this.show.hall), this.focus);
    const id = q('.id'), say = q('.say'), sum = q('.sum'); if (id) id.textContent = this.label(); if (say) say.replaceChildren(el('span', {}, t().verdict[w.verdict]), el('small', {}, t().metres(Math.round(w.distance)))); if (sum) sum.textContent = `${(this.seats.length * this.show.price).toLocaleString('en')} ${t().birr}`; const take = q('.take'); if (take) take.textContent = this.seats.length > 1 ? t().takeN : t().take;
  }
  /** Moves the group so that it includes the seat under the finger. */
  private aim(s: Seat, quiet = true) {
    const h = hallOf(this.show!.hall); if (this.taken.has(s.id)) { if (!quiet) { this.stage.halls.get(this.show!.hall)!.refuse(s.id); fx.no(); } return false; } if (s === this.focus) return true;
    const p = pickBlock(h, this.taken, this.party, s); if (!p.length || !p.includes(s)) { if (!quiet) { this.stage.halls.get(this.show!.hall)!.refuse(s.id); fx.no(); } return false; } fx.tick(); this.pick(p, s); return true;
  }
  private scrub(f: HTMLElement) {
    const pts = new Map<number, { x: number; y: number }>(); let pinch = 0, mid = { x: 0, y: 0 }, moved = false, multi = false; const z = () => this.stage.zoom; const h = hallOf(this.show!.hall), d = dims(h);
    const clamp = () => { const k = z(); k.tk = Math.min(3, Math.max(1, k.tk)); const mx = (d.width / 2) * (1 - 1 / k.tk), mz = (d.length / 2) * (1 - 1 / k.tk); k.tx = Math.min(mx, Math.max(-mx, k.tx)); k.tz = Math.min(mz, Math.max(-mz, k.tz)); };
    const tag = (s: Seat | null, y?: number) => { const g = this.ui.querySelector<HTMLElement>('.v-seats .tag'); if (!g) return; if (!s) { g.hidden = true; return; } const p = this.stage.toScreen(s); g.hidden = false; g.textContent = this.label(); g.style.transform = `translate(${Math.min(innerWidth - 56, Math.max(56, p.x))}px, ${Math.min(p.y - 14, (y ?? 1e4) - 44)}px) translate(-50%,-100%)`; };
    f.addEventListener('pointerdown', (e) => { f.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; if (pts.size === 2) { multi = true; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; tag(null); } else multi = false; });
    f.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !pts.size) { const s = this.stage.seatAt(e.clientX, e.clientY, 30); f.style.cursor = s ? 'pointer' : ''; return; } const p = pts.get(e.pointerId); if (!p) return; if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) moved = true; else if (!moved) return; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const dd = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; const k = z(); k.tk *= dd / pinch; pinch = dd; const per = d.width / this.stage.free.w / k.tk; k.tx -= (m.x - mid.x) * per; k.tz -= (m.y - mid.y) * per * 1.2; mid = m; clamp(); return; }
      if (!multi) { const s = this.stage.seatAt(e.clientX, e.clientY, 60); if (s && this.aim(s)) tag(this.focus!, e.pointerType === 'touch' ? e.clientY : undefined); }
    });
    const up = (e: PointerEvent) => { if (!pts.delete(e.pointerId)) return; if (!multi && !moved && e.type === 'pointerup') { const s = this.stage.seatAt(e.clientX, e.clientY); if (s) { if (s === this.focus && this.seats.length) this.toSit(); else if (this.aim(s, false)) fx.seat(); } } else if (!multi && moved) fx.seat(); setTimeout(() => tag(null), 350); };
    f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
    f.addEventListener('wheel', (e) => { e.preventDefault(); z().tk *= Math.exp(-e.deltaY * 0.0015); clamp(); }, { passive: false });
    f.addEventListener('keydown', (e) => { const m: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }; if (m[e.key]) { e.preventDefault(); this.step(...m[e.key]); } if (e.key === 'Enter') this.toSit(); });
  }
  /** One seat over, skipping people who are already sitting there. */
  step(dr: number, dc: number) {
    const all = seatsOf(hallOf(this.show!.hall)); const f = this.focus!; let r = f.row + dr, c = f.col + dc;
    for (let i = 0; i < 24; i++, r += dr, c += dc) { const s = all.find((x) => x.row === r && x.col === c); if (!s) break; if (!this.taken.has(s.id) && this.aim(s)) { fx.seat(); return; } } fx.no();
  }

  // ---- sitting down: lights go down, the film starts ----------------------
  toSit() {
    const first = this.screen === 'seats'; const m = this.stage.halls.get(this.show!.hall)!; this.stage.centreView(); if (first) this.stage.openWindow({ x: 0, y: 0, w: innerWidth, h: innerHeight, r: 0 }, undefined, 0.95); this.go('sit'); this.syncSeats(); m.houseTo = 0.17; this.gain(1.5); room(first ? 0.75 : 1);
    if (first) { fx.seat(); setTimeout(() => { if (this.screen === 'sit') this.stage.projector.countdown(); }, this.stage.reduced ? 0 : 900); }
  }
  stand() { const m = this.stage.halls.get(this.show!.hall)!; this.stage.projector.skip(); this.stage.centreView(); m.houseTo = 1; this.gain(1); room(0.45); const from = this.stage.windowRect(); this.go('seats'); this.ui.querySelector('.viewbox')!.classList.add('quick'); const r = this.box(this.ui.querySelector<HTMLElement>('.eye')!); this.stage.openWindow(r, from, 0.7); }
  vSit() {
    const L = t(); const look = el('div', { class: 'field' }); const pts = new Map<number, { x: number; y: number }>(); let pin = 0;
    look.addEventListener('pointerdown', (e) => { look.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pin = Math.hypot(a.x - b.x, a.y - b.y); } });
    look.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()]; const n = Math.hypot(a.x - b.x, a.y - b.y); this.stage.pinchView(n / pin); pin = n; } else this.stage.turn(dx, dy); });
    const end = (e: PointerEvent) => pts.delete(e.pointerId); look.addEventListener('pointerup', end); look.addEventListener('pointercancel', end); look.addEventListener('dblclick', () => this.stage.centreView()); look.addEventListener('wheel', (e) => { e.preventDefault(); this.stage.pinchView(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
    const b = (n: 'up' | 'down' | 'left' | 'right', a: string, dr: number, dc: number) => el('button', { class: 'ib m-' + n, 'aria-label': a, onclick: () => { this.stage.centreView(); this.step(dr, dc); } }, icon(n));
    return el('main', { on: { keydown: (e: KeyboardEvent) => { const m: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }; if (m[e.key]) this.step(...m[e.key]); if (e.key === 'Escape') this.back(); } } }, look, this.top({ back: true }),
      el('section', { class: 'slab hud' }, el('div', { class: 'line' }, el('div', { class: 'what' }, el('b', { class: 'id' }), el('span', { class: 'say' })), el('div', { class: 'steer' }, b('left', L.a.left, 0, -1), b('up', L.a.fwd, -1, 0), b('down', L.a.rear, 1, 0), b('right', L.a.right, 0, 1))), el('button', { class: 'cta take', onclick: () => this.toDetails() }, L.take)));
  }

  // ---- details -----------------------------------------------------------
  async toDetails() {
    if (this.busy || !this.show) return; this.busy = true;
    try { await desk.hold(this.show, this.seats.map((s) => s.id)); } catch (e) { this.busy = false; return this.lost(e); } this.busy = false;
    const m = this.stage.halls.get(this.show.hall)!; if (this.screen === 'seats') { m.houseTo = 0.17; this.gain(1.5); } this.stage.projector.skip(); this.stage.centreView(); room(0.6); this.go('details');
  }
  /** Somebody else was faster: say so, and offer the nearest seats straight away. */
  private async lost(e: unknown) {
    fx.no(); if (!(e instanceof SeatsTaken)) { this.toast(e instanceof Offline ? t().offline : t().failed); return; } this.taken = await desk.taken(this.show!).catch(() => new Set([...this.taken, ...e.seats])); const h = hallOf(this.show!.hall); const m = this.stage.halls.get(this.show!.hall)!; m.setAudience(this.taken, this.show!.id);
    const near = this.focus ? [...seatsOf(h)].sort((a, b) => Math.abs(a.row - this.focus!.row) * 1.6 + Math.abs(a.col - this.focus!.col) - Math.abs(b.row - this.focus!.row) * 1.6 - Math.abs(b.col - this.focus!.col)) : seatsOf(h); let p: Seat[] = []; for (const s of near) { if (this.taken.has(s.id)) continue; p = pickBlock(h, this.taken, this.party, s); if (p.length) break; }
    if (this.screen !== 'seats') this.stand(); if (p.length) this.pick(p, p[Math.floor(p.length / 2)]); this.toast(t().moved);
  }
  private when(s: Show) { const d = dateLabel(s.day, lang), tm = timeLabel(s.time, lang); return lang === 'am' ? `${d.week} ${d.month} ${d.num}፣ ${tm.part} ${tm.clock}` : `${d.week} ${d.num} ${d.month}, ${tm.clock} ${tm.part}`; }
  vDetails() {
    const L = t(), s = this.show!; const f = FILMS.find((x) => x.id === s.film)!; const err = (i: HTMLInputElement, m: string) => { const p = i.parentElement!; p.classList.toggle('bad', !!m); p.querySelector('em')!.textContent = m; if (m) { i.focus(); fx.no(); } };
    const name = el('input', { id: 'name', autocomplete: 'name', maxLength: 60, value: this.me.name, enterKeyHint: 'next', on: { input: () => err(name, '') } }), phone = el('input', { id: 'phone', type: 'tel', inputMode: 'tel', autocomplete: 'tel', maxLength: 18, placeholder: '09', value: this.me.phone, enterKeyHint: 'done', on: { input: () => err(phone, '') } });
    const cta = el('button', { class: 'cta', type: 'submit' }, el('span', {}, L.book), el('span', { class: 'sum' }, `${(this.seats.length * s.price).toLocaleString('en')} ${L.birr}`));
    return el('main', {}, this.top({ back: true }), el('form', { class: 'slab', noValidate: true, on: { submit: async (e: Event) => { e.preventDefault(); if (this.busy) return; const n = name.value.trim(), p = cleanPhone(phone.value); this.me = { name: n, phone: phone.value }; if (n.length < 2) return err(name, L.badName); if (!p) return err(phone, L.badPhone); (document.activeElement as HTMLElement)?.blur(); this.busy = true; cta.disabled = true; cta.classList.add('wait'); try { const b = await desk.book(s, this.seats.map((x) => x.id), n, p); localStorage.setItem('century.me', JSON.stringify(this.me)); this.busy = false; await this.printed(b); } catch (x) { this.busy = false; cta.disabled = false; cta.classList.remove('wait'); await this.lost(x); } } } },
      el('div', { class: 'recap' }, el('b', { class: 'id' }, this.label()), el('p', {}, el('span', {}, f.title), el('span', {}, `${this.when(s)}, ${L.hall(s.hall[1])}`))),
      el('label', { class: 'in' }, el('span', {}, L.name), name, el('em')), el('label', { class: 'in' }, el('span', {}, L.phone), phone, el('em')), cta, el('p', { class: 'fine' }, L.counter)));
  }

  // ---- the ticket: what you were looking at becomes the picture on it -----
  async printed(b: Booking) {
    b.view = this.stage.snapshot(); keep(b); this.ticket = b; b.seats.forEach((s) => this.taken.add(s)); fx.yes(); this.go('ticket'); const v = this.ui.firstElementChild!; const card = v.querySelector<HTMLElement>('.card')!; card.classList.add('blank-top');
    const r = this.box(v.querySelector<HTMLElement>('.shot')!); const m = this.stage.halls.get(b.show.hall)!; m.houseTo = 0.3; this.gain(1); room(0.25); this.stage.openWindow(r, undefined, 0.9); await wait(this.stage.reduced ? 0 : 620); fx.print(); card.classList.add('print'); await wait(this.stage.reduced ? 0 : 420); card.classList.remove('blank-top'); await wait(60); this.stage.window.show = false;
  }
  openTicket(b: Booking) { this.ticket = b; const m = this.stage.halls.get(b.show.hall)!; this.film = FILMS.find((f) => f.id === b.show.film)!; this.stage.projector.show(b.show.film); this.stage.hue(this.film.tint); this.stage.window.show = false; this.go('ticket'); this.ui.querySelector('.card')!.classList.add('print', 'fast'); if (m) { this.stage.halls.forEach((h) => (h.onTo = h === m ? 1 : 0)); m.houseTo = 0.14; } }
  vTicket() {
    const b = this.ticket!, L = t(), f = FILMS.find((x) => x.id === b.show.film)!; const all = seatsOf(hallOf(b.show.hall)); const seats = b.seats.map((id) => all.find((s) => s.id === id)!).filter(Boolean); const q = qrcode(0, 'M'); q.addData('CENTURY:' + b.code); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', `0 0 ${n} ${n}`); svg.setAttribute('shape-rendering', 'crispEdges'); const p = document.createElementNS(svg.namespaceURI, 'path') as SVGPathElement; p.setAttribute('d', d); svg.append(p);
    const D = dateLabel(b.show.day, lang), T = timeLabel(b.show.time, lang); const cell = (k: string, v: string, s = '') => el('div', {}, el('small', {}, k), el('b', {}, v), s && el('small', { class: 'af' }, s));
    return el('main', {}, this.top({ back: true }), el('div', { class: 'card' }, el('div', { class: 'shot', style: b.view ? `background-image:url(${b.view})` : '' }), el('div', { class: 'body' }, el('h2', {}, f.title), el('div', { class: 'grid' }, cell(D.week, D.num, D.month), cell(T.part, T.clock), cell(L.hall(''), b.show.hall[1]), cell(seats.length > 1 ? L.seats : L.seat, this.label(seats)))),
      el('div', { class: 'stub' }, svg, el('div', {}, el('b', { class: 'code' }, b.code), el('small', {}, b.name), el('small', {}, `${b.total.toLocaleString('en')} ${L.birr}. ${L.counter}`), b.preview && el('small', { class: 'pv' }, L.preview)))),
      el('div', { class: 'acts' }, el('button', { class: 'cta', onclick: () => this.toWay() }, L.way), el('button', { class: 'plain pill', onclick: () => this.toProgramme() }, L.done)));
  }

  // ---- the way to your seat ----------------------------------------------
  toWay() { const b = this.ticket!; const h = hallOf(b.show.hall); const s = seatsOf(h).filter((x) => b.seats.includes(x.id)); const seat = s[Math.floor(s.length / 2)]; this.go('way'); this.gain(1); fx.whoosh(); const m = this.stage.halls.get(b.show.hall)!; if (!this.taken.size) desk.taken(b.show).then((k) => { b.seats.forEach((x) => k.delete(x)); m.setAudience(k, b.show.id); m.select(b.seats); }).catch(() => {}); else m.select(b.seats); this.stage.showRoute(h, seat); }
  vWay() {
    const b = this.ticket!, L = t(), h = hallOf(b.show.hall); const s = seatsOf(h).filter((x) => b.seats.includes(x.id)); const mid = s[Math.floor(s.length / 2)]; const left = mid.block === 0 || (mid.block === 1 && mid.x < 0);
    return el('main', {}, this.top({ back: true }), el('section', { class: 'slab steps' }, el('ol', {}, [L.hall(b.show.hall[1]), left ? L.left : L.right, L.down(h.rows - 1 - mid.row), `${s.length > 1 ? L.seats : L.seat} ${this.label(s)}`].map((x, i) => el('li', { style: `--i:${i}` }, x)))));
  }
  vTickets() {
    const L = t(), all = saved(); return el('main', { class: 'over' }, el('i', { class: 'skin' }), this.top({ back: true }), el('section', { class: 'sheet' }, el('h1', {}, L.yours), all.length ? el('ul', {}, all.map((b) => { const s = seatsOf(hallOf(b.show.hall)).filter((x) => b.seats.includes(x.id)); return el('li', {}, el('button', { class: 'cell', onclick: () => { this.taken = new Set(); this.stage.lidOpen(); this.openTicket(b); } }, el('i', { style: b.view ? `background-image:url(${b.view})` : '' }), el('span', {}, el('b', {}, FILMS.find((f) => f.id === b.show.film)?.title ?? ''), el('small', {}, this.when(b.show))), el('em', {}, this.label(s)))); })) : el('p', { class: 'none' }, L.none)));
  }

  // ---- phone tilt and pointer --------------------------------------------
  private input() {
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.stage.lean((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); });
    let g = 1; this.stage.onFrame = (dt) => { g += (this.gainTo - g) * (1 - Math.exp(-dt * 2.5)); this.stage.filmGain(g); };
  }
  private sensors() {
    if (this.gyro) return; this.gyro = { x: 0, y: 0 }; const b = this.gyro; let first = true;
    const on = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null) return; if (first) { b.x = e.gamma; b.y = e.beta; first = false; } b.x += (e.gamma - b.x) * 0.01; b.y += (e.beta - b.y) * 0.01; const c = (v: number) => Math.max(-1, Math.min(1, v / 14)); this.stage.lean(c(e.gamma - b.x), c(e.beta - b.y)); }; // the centre drifts to however you hold the phone
    const O = (window as any).DeviceOrientationEvent; if (O?.requestPermission) O.requestPermission().then((r: string) => r === 'granted' && addEventListener('deviceorientation', on)).catch(() => {}); else addEventListener('deviceorientation', on);
  }
}
