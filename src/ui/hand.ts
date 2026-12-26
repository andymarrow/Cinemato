/** Your hand over the city. Take hold of the cinema and it turns; push the land aside and you travel to the next one; two fingers zoom, and out as far as it goes lies the whole city. */
import type { App } from '../app';
import { el, icon } from './dom';
import { fx } from '../sound';
import { tc, t } from '../lib/i18n';

export function hand(app: App) {
  const st = app.stage, f = el('div', { class: 'field spin land', tabIndex: 0, role: 'application', 'aria-label': t().a.turn }), knob = el('button', { class: 'knob orb', 'aria-label': tc().turn }, icon('turn')), pts = new Map<number, { x: number; y: number }>();
  let mode: 'turn' | 'go' | '' = '', gap = 0, past = 1, x0 = 0, dx = 0, t0 = 0, last = 0, vx = 0, vy = 0; const span = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const on = (x: number, y: number) => { const p = st.plate(); return Math.abs(x - p.x) < p.r * 1.04 && y > p.top - 14 && y < p.low + 14; };
  const zoom = (k: number) => { st.orbitZoom(k); past = k < 1 && st.far0 ? past * k : 1; if (past < 0.9) { past = 1; let_(); app.toSky(); } }; const let_ = () => { pts.clear(); mode = ''; st.drift(0); f.classList.remove('going'); };
  const down = (e: PointerEvent, take = false) => { const at = e.currentTarget as HTMLElement; at.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); vx = vy = 0; last = t0 = e.timeStamp; past = 1; if (pts.size === 1) { mode = take || on(e.clientX, e.clientY) ? 'turn' : 'go'; x0 = e.clientX; dx = 0; f.classList.toggle('going', mode === 'go'); } else { gap = span(); mode = 'turn'; st.drift(0); } };
  const move = (e: PointerEvent) => {
    const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') f.style.cursor = on(e.clientX, e.clientY) ? 'grab' : 'ew-resize'; return; } const mx = e.clientX - p.x, my = e.clientY - p.y, s = Math.max(4, e.timeStamp - last) / 1000; p.x = e.clientX; p.y = e.clientY; last = e.timeStamp;
    if (pts.size === 2) { const n = span(); st.orbitBy(mx / 2, my / 2); const k = n / Math.max(1, gap); gap = n; zoom(k); return; } vx += (mx / s - vx) * 0.35; vy += (my / s - vy) * 0.35;
    if (mode === 'turn') st.orbitBy(mx, my); else { dx = e.clientX - x0; st.orbitBy(0, my * 0.6); st.drift(dx * 0.8); }
  };
  const end = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return; if (pts.size) return; const still = e.timeStamp - last > 90, was = mode; mode = ''; st.drift(0); f.classList.remove('going'); if (e.type !== 'pointerup') { st.orbitFree(0, 0); return; }
    if (was === 'turn') { if (e.currentTarget === knob && e.timeStamp - t0 < 300 && Math.abs(e.clientX - x0) < 6) { st.orbitBy(innerWidth * 0.22, 0); fx.tick(); } st.orbitFree(still ? 0 : vx, still ? 0 : vy); return; }
    st.orbitFree(0, 0); if (!app.eve && (Math.abs(dx) > innerWidth * 0.2 || (Math.abs(vx) > 420 && Math.abs(dx) > 26 && !still))) app.travel?.(dx < 0 ? 1 : -1);
  };
  for (const [e, take] of [[f, false], [knob, true]] as const) { e.addEventListener('pointerdown', (x) => down(x as PointerEvent, take)); e.addEventListener('pointermove', (x) => move(x as PointerEvent)); e.addEventListener('pointerup', (x) => end(x as PointerEvent)); e.addEventListener('pointercancel', (x) => end(x as PointerEvent)); }
  f.addEventListener('dblclick', () => st.orbitHome()); f.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0012)); }, { passive: false }); knob.addEventListener('click', (e) => { if (!(e as PointerEvent).pointerType) st.orbitBy(innerWidth * 0.22, 0), st.orbitFree(0, 0); });
  f.addEventListener('keydown', (e) => { const m: Record<string, [number, number]> = { ArrowUp: [0, 60], ArrowDown: [0, -60], '<': [90, 0], '>': [-90, 0] }; if (m[e.key]) { e.preventDefault(); e.stopPropagation(); st.orbitBy(...m[e.key]); st.orbitFree(0, 0); } if (e.key === '+' || e.key === '=') zoom(1.2); if (e.key === '-') zoom(1 / 1.2); });
  const box = el('div', { class: 'hand' }, f, knob); /** The little handle sits at the front edge of the plate the cinema stands on. */
  const put = () => { if (!box.isConnected) { if (seen) return; requestAnimationFrame(put); return; } seen = true; const p = st.plate(), y = Math.min(p.low + 4, st.free.y + st.free.h - 30), ok = !st.flying && !app.busy && p.x2 > 40 && p.x2 < innerWidth - 40 && y > 120; knob.classList.toggle('on', ok); if (ok) knob.style.transform = `translate(${(p.x2 - 23).toFixed(1)}px, ${(y - 23).toFixed(1)}px)`; requestAnimationFrame(put); }; let seen = false; requestAnimationFrame(put);
  return box;
}
