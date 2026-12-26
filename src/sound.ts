/** Every sound is synthesised, so there is nothing to download and nothing to license. */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

let ac: AudioContext | null = null, out: GainNode, pad: BiquadFilterNode, padGain: GainNode, noise: AudioBuffer;
let on = localStorage.getItem('century.sound') !== 'off';
export const soundOn = () => on;
export function setSound(v: boolean) { on = v; localStorage.setItem('century.sound', v ? 'on' : 'off'); if (ac) out.gain.setTargetAtTime(v ? 0.8 : 0, ac.currentTime, 0.1); }

/** Must be called from a tap. */
export function wake() {
  if (ac) { ac.resume(); return; }
  ac = new AudioContext(); out = ac.createGain(); out.gain.value = on ? 0.8 : 0; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  pad = ac.createBiquadFilter(); pad.type = 'lowpass'; pad.frequency.value = 120; padGain = ac.createGain(); padGain.gain.value = 0; pad.connect(padGain).connect(out);
  for (const [f, g] of [[55, 0.5], [82.4, 0.28], [110.3, 0.2], [164.6, 0.12], [220.7, 0.07], [277.2, 0.04]]) { const o = ac.createOscillator(), v = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; v.gain.value = g * 0.3; l.frequency.value = 0.05 + Math.random() * 0.12; lg.gain.value = g * 0.13; l.connect(lg).connect(v.gain); o.connect(v).connect(pad); o.start(); l.start(); }
  document.addEventListener('visibilitychange', () => (document.hidden ? ac!.suspend() : ac!.resume()));
}
function hit(freq: number, len: number, vol: number, q = 1, type: BiquadFilterType = 'bandpass', to = freq, delay = 0) {
  if (!ac || !on) return; const t = ac.currentTime + delay; const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len); const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.004, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len + 0.02);
}
function tone(freq: number, len: number, vol: number, to = freq, delay = 0) { if (!ac || !on) return; const t = ac.currentTime + delay; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); }

const native = Capacitor.isNativePlatform(); const buzz = (ms: number) => { if (!native) navigator.vibrate?.(ms); };
export const fx = {
  tick() { hit(3200, 0.018, 0.1, 3); if (native) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}); else buzz(4); },
  seat() { tone(150, 0.12, 0.3, 70); hit(700, 0.05, 0.12, 1); if (native) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}); else buzz(12); },
  no() { tone(120, 0.09, 0.22, 90); tone(120, 0.09, 0.22, 90, 0.11); if (native) Haptics.notification({ type: NotificationType.Warning }).catch(() => {}); else buzz(20); },
  whoosh() { hit(180, 1.5, 0.12, 0.7, 'bandpass', 900); },
  sign() { for (let i = 0; i < 13; i++) hit(5200, 0.02, 0.03, 4, 'bandpass', 5200, i * 0.085); tone(100, 1.1, 0.03, 100, 0.1); },
  countdown() { tone(880, 0.09, 0.09); },
  print() { for (let i = 0; i < 16; i++) hit(1500 + (i % 3) * 300, 0.03, 0.09, 2, 'bandpass', 1100, i * 0.055); if (native) for (let i = 0; i < 6; i++) setTimeout(() => Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}), i * 145); },
  yes() { tone(392, 0.5, 0.1); tone(523.3, 0.6, 0.1, 523.3, 0.09); tone(784, 0.9, 0.08, 784, 0.18); if (native) Haptics.notification({ type: NotificationType.Success }).catch(() => {}); else buzz(25); },
};
/** 0 outside, 0.4 in the hall, 1 seated with the lights down. The film's sound opens up as you get closer. */
export function room(v: number) { if (!ac) return; const t = ac.currentTime; pad.frequency.setTargetAtTime(90 + v * v * 1300, t, 0.7); padGain.gain.setTargetAtTime(v * 0.34, t, 0.7); }

// ---- life: the best seats, and paper ---------------------------------------
/** Stronger than a tick: the best seats feel different. */
export const sweet = () => { hit(2400, 0.03, 0.12, 3); tone(660, 0.09, 0.04); if (native) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}); else buzz(9); };
export const tear = () => { for (let i = 0; i < 9; i++) hit(2600 + (i % 4) * 500, 0.05, 0.05 + i * 0.006, 0.9, 'bandpass', 1500, i * 0.05); };
