/** The app opens knowing: tonight's ticket, how long there still is, and the one thing to do now. */
import type { App } from '../app';
import { el } from './dom';
import { fx, wake } from '../sound';
import { lang, t, tc } from '../lib/i18n';
import { timeLabel } from '../lib/time';
import { filmOf } from '../lib/programme';
import { cinemaOf, hallNo, hallOf, seatsOf } from '../lib/layout';
import { inWords, mapLink, tonight, type Tonight } from '../lib/tonight';

export function opening(app: App, e: Tonight) {
  const b = e.ticket, h = hallOf(b.show.hall), c = cinemaOf(h.cinema), f = filmOf(b.show.film), T = timeLabel(b.show.time, lang), seats = seatsOf(h).filter((s) => b.seats.includes(s.id)); const L = t();
  const left = el('b', { class: 'left' }), act = el('button', { class: 'cta' }); let stage = '';
  const fill = () => { const n = tonight() ?? e; if (n.ticket.code === b.code) app.eve = n; left.textContent = n.stage === 'now' ? tc().begun : inWords(n.minutes, lang); if (n.stage === stage) return; stage = n.stage; act.replaceChildren(el('span', {}, n.stage === 'early' ? tc().directions : n.stage === 'soon' ? L.way : tc().ticket), el('i', { class: 'bar' })); };
  act.onclick = () => { wake(); fx.tick(); if (stage === 'early') { const android = /Android/.test(navigator.userAgent), u = mapLink(c, android); if (android) location.href = u; else window.open(u, '_blank', 'noopener'); return; } const way = stage === 'soon'; app.eve = undefined; app.recall(b).then(() => { if (way && app.ticket === b) app.toWay(); }); };
  fill(); const tick = window.setInterval(() => (left.isConnected ? fill() : clearInterval(tick)), 15000);
  return el('section', { class: 'slab eve' }, el('button', { class: 'chit', 'aria-label': tc().ticket, onclick: () => { wake(); app.eve = undefined; app.recall(b); } }, el('div', { class: 'chit-top' }, el('span', {}, (lang === 'am' && f.am) || f.title), left), el('div', { class: 'chit-low' }, el('span', {}, el('small', {}, T.part), el('b', {}, T.clock)), hallNo(h.id) && el('span', {}, el('small', {}, L.hallWord), el('b', {}, lang === 'am' ? h.no.replace('Gold', 'ጎልድ') : h.no)), el('span', {}, el('small', {}, seats.length > 1 ? L.seats : L.seat), el('b', {}, app.label(seats)))), app.changed(b) && el('small', { class: 'pv' }, app.changed(b)), b.preview && el('small', { class: 'pv' }, L.preview)), act, el('button', { class: 'plain pill', onclick: () => app.toSky() }, el('span', {}, tc().all)));
}
