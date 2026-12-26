/** Every sound is synthesised, so there is nothing to download and nothing to license. */
import { Capacitor } from '@capacitor/core';
import { clap, ring, sizeOf, voices } from './lib/noise';
import { store } from './lib/store';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

let ac: AudioContext | null = null, out: GainNode, noise: AudioBuffer, hall: ConvolverNode, wet: GainNode;
let on = store.get('century.sound') !== 'off';
export const soundOn = () => on;
export function setSound(v: boolean) { on = v; store.set('century.sound', v ? 'on' : 'off'); if (!ac) return; clearTimeout(rest); if (v) ac.resume(); else rest = window.setTimeout(() => !on && ac!.suspend(), 600); out.gain.setTargetAtTime(v ? 0.8 : 0, ac.currentTime, 0.1); }
let rest = 0;

// ---- where you are, with your eyes closed ----------------------------------
export type Place = 'city' | 'street' | 'lobby' | 'hall';
const LEVEL: Record<Place, number> = { city: 0.5, street: 0.62, lobby: 0.5, hall: 0.5 };
const layers = {} as Record<Place, GainNode>; let here: Place = 'city', near = 1, open: 'city' | 'street' = 'city', hour = 18, size = 0.5, crowd = 0.35, talk: GainNode | undefined, birds: GainNode, insects: GainNode, wash: GainNode, turn = 0, first = true;
/** Every layer is there all the time; walking on only changes which one you hear. */
function mix(slow = 0.27) { if (!ac) return; for (const p of Object.keys(layers) as Place[]) layers[p].gain.setTargetAtTime(p === here ? LEVEL[p] * near : 0, ac.currentTime, slow); }
/** Moves the ears: over the city, on the street, in the lobby, inside a hall of so many seats. Fades over in about 0.8 s. */
export function place(p: Place, seats?: number) { here = p; near = 1; if (p === 'city' || p === 'street') open = p; if (seats) room_(sizeOf(seats)); mix(); }
/** The place holds its breath while a trailer plays on a page. */
export function hush(v: boolean) { near = v ? 0.08 : 1; mix(0.4); }
/** The hall you are in decides how long a sound hangs. */
function room_(s: number) { if (Math.abs(s - size) < 0.02 && hall?.buffer) return; size = s; if (!ac) return; const b = ac.createBuffer(2, Math.ceil(ac.sampleRate * ring(s)), ac.sampleRate); for (const c of [0, 1]) b.copyToChannel(clap(ac.sampleRate, s, c), c); hall.buffer = b; }
/** 0 outside, about 0.1 in the lobby, 0.2 and more inside a hall, 1 when the lights are down. Below 0.1 the film itself is speaking and the hall holds its breath. */
export function room(v: number) { if (v <= 0) { place(open); return; } if (v >= 0.1 && v < 0.2) { place('lobby'); return; } here = 'hall'; near = v < 0.1 ? 0.12 : 1.15 - 0.55 * v; mix(v < 0.1 ? 0.5 : 0.27); }
/** The hour in Addis: birds in the morning, crickets after dark, fewer cars at night. */
export function airAt(h: number) { hour = ((h % 24) + 24) % 24; if (!ac) return; const t = ac.currentTime, day = bump(hour, 6, 18), dark = 1 - bump(hour, 5.6, 18.9); birds.gain.setTargetAtTime(day * (hour < 10 || hour > 16.5 ? 1 : 0.35), t, 0.6); insects.gain.setTargetAtTime(dark * 0.05, t, 0.6); wash.gain.setTargetAtTime(0.22 + 0.5 * bump(hour, 6.4, 21.5), t, 0.6); }
const bump = (h: number, a: number, b: number) => { const s = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }; return s((h - a + 0.5) / 1.2) * (1 - s((h - b + 0.6) / 1.2)); };
/** People talking around you: 0 silence, 1 a full house. Falls to a hush over about 1.4 s. */
export function murmur(level: number) { const was = crowd; crowd = Math.min(1, Math.max(0, level)); if (ac && talk) talk.gain.setTargetAtTime(crowd * 0.5, ac.currentTime, crowd < was ? 0.47 : 0.8); }

/** Must be called from a tap. */
export function wake() {
  if (ac) { if (on) ac.resume(); return; }
  ac = new AudioContext(); const a = ac; out = a.createGain(); out.gain.value = on ? 0.8 : 0; const soft = a.createDynamicsCompressor(); soft.threshold.value = -14; soft.ratio.value = 3; out.connect(soft).connect(a.destination); if (!on) setSound(false);
  noise = a.createBuffer(1, a.sampleRate * 3, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  hall = a.createConvolver(); hall.normalize = true; wet = a.createGain(); wet.gain.value = 0.9; hall.connect(wet).connect(out); const s = size; size = -1; room_(s);
  for (const p of Object.keys(LEVEL) as Place[]) { layers[p] = a.createGain(); layers[p].gain.value = 0; layers[p].connect(out); }
  /** Air: noise through one opening, breathing slowly. */
  const air = (to: AudioNode, type: BiquadFilterType, f: number, vol: number, sway = 0.4, pace = 0.07, q = 0.4) => { const n = a.createBufferSource(); n.buffer = noise; n.loop = true; n.playbackRate.value = 0.8 + Math.random() * 0.3; const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = a.createGain(), l = a.createOscillator(), lg = a.createGain(); g.gain.value = vol; l.frequency.value = pace; lg.gain.value = vol * sway; l.connect(lg).connect(g.gain); n.connect(b).connect(g).connect(to); n.start(0, Math.random() * 2); l.start(); return g; };
  wash = a.createGain(); wash.gain.value = 0.6; wash.connect(layers.city); birds = a.createGain(); birds.gain.value = 0; birds.connect(layers.city); birds.connect(layers.street); insects = a.createGain(); insects.gain.value = 0; insects.connect(layers.city); insects.connect(layers.street);
  air(layers.city, 'bandpass', 420, 0.16, 0.6, 0.06); air(wash, 'lowpass', 190, 0.55, 0.3, 0.11); air(wash, 'bandpass', 900, 0.025, 0.7, 0.047);
  air(layers.street, 'lowpass', 150, 0.6, 0.3, 0.13); air(layers.street, 'bandpass', 700, 0.05, 0.5, 0.09); air(layers.lobby, 'lowpass', 320, 0.12, 0.2, 0.1); air(layers.lobby, 'bandpass', 2600, 0.008, 0.4, 0.2);
  air(layers.hall, 'lowpass', 130, 0.42, 0.15, 0.05); air(layers.hall, 'bandpass', 480, 0.018, 0.2, 0.08); // the ventilation, and carpet that swallows the rest
  for (const [f, p] of [[4300, 17], [4850, 13.5]]) { const o = a.createOscillator(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain(), w = a.createOscillator(), wg = a.createGain(), v = a.createGain(); o.frequency.value = f; g.gain.value = 0.12; l.frequency.value = p; lg.gain.value = 0.12; w.frequency.value = 0.21 + p / 90; wg.gain.value = 0.5; v.gain.value = 0.5; l.connect(lg).connect(g.gain); w.connect(wg).connect(v.gain); o.connect(g).connect(v).connect(insects); o.start(); l.start(); w.start(); }
  gather(a); airAt(hour); mix(0.6); clearTimeout(turn); happen();
  document.addEventListener('visibilitychange', () => (document.hidden ? a.suspend() : on && a.resume()));
}
/** The voices are worked out a little at a time after the first touch. */
function gather(a: AudioContext) {
  const rate = 16000, job = voices(rate, 7); const go = () => { const x = job.next(); if (!x.done) { setTimeout(go, 30); return; } const b = a.createBuffer(1, x.value.length, rate); b.copyToChannel(x.value, 0); talk = a.createGain(); talk.gain.value = 0; talk.connect(layers.hall); const hush = a.createBiquadFilter(); hush.type = 'lowpass'; hush.frequency.value = 1300; const lobby = a.createGain(); lobby.gain.value = 0.3; hush.connect(talk); hush.connect(lobby).connect(layers.lobby);
    for (const [r, pan, at] of [[1, -0.5, 0], [0.93, 0.5, 2.9]]) { const s = a.createBufferSource(), p = a.createStereoPanner(); s.buffer = b; s.loop = true; s.playbackRate.value = r; p.pan.value = pan; s.connect(p).connect(hush); s.start(0, at); } talk.gain.setTargetAtTime(crowd * 0.5, a.currentTime, 0.8); }; setTimeout(go, 200);
}
/** Small things that happen by themselves: a car goes by, a bird, popcorn. */
function happen() {
  turn = window.setTimeout(happen, 500 + Math.random() * 900); if (!ac || !on || ac.state !== 'running') return; if (first) { first = false; return; } const r = Math.random, busy = bump(hour, 6.4, 21.5), pan = () => r() * 1.6 - 0.8;
  if (here === 'street') { if (r() < 0.12 + 0.22 * busy) pass(); if (r() < 0.018 * busy) horn(0.012, pan()); if (r() < 0.12) chirp(); }
  if (here === 'city') { if (r() < 0.02 * busy) horn(0.006, pan()); if (r() < 0.16) chirp(); }
  if (here === 'lobby') { if (r() < 0.35) for (let i = 0, n = 2 + r() * 6; i < n; i++) hit(1500 + r() * 2200, 0.02, 0.012 + r() * 0.02, 5, 'bandpass', 900, r() * 0.7, layers.lobby); if (r() < 0.14) { const n = 3 + Math.floor(r() * 4), soft = 0.4 + r() * 0.3; for (let i = 0; i < n; i++) foot(soft, false, i * 0.54); } }
}
function pass() { // a car: tyres and engine come, go by and fall a little in pitch
  const a = ac!, t = a.currentTime, len = 3.4 + Math.random() * 2.4, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner(), way = Math.random() > 0.5 ? 1 : -1; s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(760, t + len * 0.48); f.frequency.linearRampToValueAtTime(330, t + len); const v = 0.05 + Math.random() * 0.07; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len); p.pan.setValueAtTime(-0.9 * way, t); p.pan.linearRampToValueAtTime(0.9 * way, t + len); s.connect(f).connect(g).connect(p).connect(layers.street); s.start(t, Math.random() * 2); s.stop(t + len);
}
function horn(vol: number, side: number) { const a = ac!, f = a.createBiquadFilter(), p = a.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = 900; p.pan.value = side; f.connect(p).connect(layers[open]); for (const at of Math.random() > 0.5 ? [0, 0.22] : [0]) for (const n of [392, 494]) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = 'sawtooth'; o.frequency.value = n; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + 0.13); g.gain.linearRampToValueAtTime(0, t + 0.18); o.connect(g).connect(f); o.start(t); o.stop(t + 0.2); } }
function chirp() { const a = ac!, base = 2700 + Math.random() * 1400, n = 1 + Math.floor(Math.random() * 4), p = a.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8; p.connect(birds); for (let i = 0; i < n; i++) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * (0.1 + Math.random() * 0.05); o.frequency.setValueAtTime(base * (1.1 + Math.random() * 0.2), t); o.frequency.exponentialRampToValueAtTime(base * 0.86, t + 0.06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.014, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075); o.connect(g).connect(p); o.start(t); o.stop(t + 0.09); } }
function foot(soft: number, echo: boolean, delay = 0, to: AudioNode = echo ? out : layers.lobby) { const k = 0.8 + Math.random() * 0.4; hit(110 * k, 0.07, 0.10 - 0.04 * soft, 0.8, 'lowpass', 70, delay, to, echo); hit((2100 - 1500 * soft) * k, 0.03 + 0.03 * soft, 0.045 * (1.15 - soft), 1.2, 'bandpass', 500, delay, to, echo); hit(900 * k, 0.03, 0.02 * (1.1 - soft), 1, 'bandpass', 400, delay + 0.075, to, echo); }

// ---- for whoever moves the people and the seats ------------------------------
/** A seat takes your weight. `big` is the size of the hall, 0 to 1 (see sizeOf), and decides the echo; left out, the hall you are in. */
export function thump(big?: number) { if (big != null) room_(big); tone(78, 0.15, 0.22, 44); hit(95, 0.16, 0.6, 0.8, 'lowpass', 48, 0, out, true); hit(420, 0.1, 0.07, 0.7, 'bandpass', 180, 0.02, out, true); hit(2400, 0.02, 0.014, 5, 'bandpass', 1900, 0.09, out, true); }
/** One footstep: true or 1 on carpet, false or 0 on tiles. */
export function step(soft: boolean | number = true) { foot(+soft, true); }
/** Cloth against cloth: somebody settles in a chair. */
export function rustle() { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) hit(1700 + Math.random() * 1500, 0.09 + Math.random() * 0.12, 0.012 + Math.random() * 0.012, 0.8, 'bandpass', 1100, i * 0.08 + Math.random() * 0.04, out, true); }
export { sizeOf };

function hit(freq: number, len: number, vol: number, q = 1, type: BiquadFilterType = 'bandpass', to = freq, delay = 0, into: AudioNode = out, echo = false) {
  if (!ac || !on) return; const t = ac.currentTime + delay; const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len); const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.004, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(into); if (echo) g.connect(hall); s.start(t, Math.random() * 2); s.stop(t + len + 0.02);
}
function tone(freq: number, len: number, vol: number, to = freq, delay = 0) { if (!ac || !on) return; const t = ac.currentTime + delay; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); }

const native = Capacitor.isNativePlatform(); const buzz = (ms: number) => { if (!native) navigator.vibrate?.(ms); };
export const fx = {
  tick() { hit(3200, 0.018, 0.1, 3); if (native) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}); else buzz(4); },
  seat() { tone(150, 0.12, 0.26, 70); hit(700, 0.05, 0.1, 1, 'bandpass', 700, 0, out, here === 'hall'); if (native) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}); else buzz(12); },
  no() { tone(120, 0.09, 0.22, 90); tone(120, 0.09, 0.22, 90, 0.11); if (native) Haptics.notification({ type: NotificationType.Warning }).catch(() => {}); else buzz(20); },
  whoosh() { hit(180, 1.5, 0.12, 0.7, 'bandpass', 900); },
  sign() { for (let i = 0; i < 13; i++) hit(5200, 0.02, 0.03, 4, 'bandpass', 5200, i * 0.085); tone(100, 1.1, 0.03, 100, 0.1); },
  countdown() { tone(880, 0.09, 0.09); },
  print() { for (let i = 0; i < 16; i++) hit(1500 + (i % 3) * 300, 0.03, 0.09, 2, 'bandpass', 1100, i * 0.055); if (native) for (let i = 0; i < 6; i++) setTimeout(() => Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}), i * 145); },
  /** One small light coming on in the distance. */ lamp(i = 0) { hit(2300 + i * 190, 0.03, 0.05, 9, 'bandpass', 2100 + i * 190, i * 0.06); if (native) setTimeout(() => Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}), i * 60); },
  yes() { tone(392, 0.5, 0.1); tone(523.3, 0.6, 0.1, 523.3, 0.09); tone(784, 0.9, 0.08, 784, 0.18); if (native) Haptics.notification({ type: NotificationType.Success }).catch(() => {}); else buzz(25); },
};
// ---- life: the best seats, and paper ---------------------------------------
/** Stronger than a tick: the best seats feel different. */
export const sweet = () => { hit(2400, 0.03, 0.12, 3); tone(660, 0.09, 0.04); if (native) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}); else buzz(9); };
export const tear = () => { for (let i = 0; i < 9; i++) hit(2600 + (i % 4) * 500, 0.05, 0.05 + i * 0.006, 0.9, 'bandpass', 1500, i * 0.05); };
