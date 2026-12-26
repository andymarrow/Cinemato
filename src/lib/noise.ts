/** Sounds that are worked out as numbers: a room full of voices without a word in it, and how long a hall rings. */
import { rng } from './audience.ts';

/** People talking before a film. Each voice hums at its own pitch and opens and closes its mouth at the pace of speech; together no word can be made out. Built one voice at a time so that a phone never stutters. */
export function* voices(rate: number, seconds: number, many = 12): Generator<void, Float32Array<ArrayBuffer>> {
  const n = Math.floor(rate * seconds), out = new Float32Array(n), r = rng(77), tau = Math.PI * 2;
  for (let k = 0; k < many; k++) {
    const pitch = (k % 2 ? 105 : 190) * (0.86 + r() * 0.34), near = 0.35 + r() * 0.65; let ph = 0, left = Math.floor(r() * rate * 0.8), talk = r() > 0.4, words = 0, f1 = 500, f2 = 1400, g1 = 500, g2 = 1400, p = pitch, q = pitch, e = 0, eTo = 0; const a = [0, 0], b = [0, 0];
    for (let i = 0; i < n; i++) {
      if (--left <= 0) { if (talk && --words <= 0) { talk = false; eTo = 0; left = Math.floor(rate * (0.5 + r() * 2.4)); } else { if (!talk) { talk = true; words = 4 + Math.floor(r() * 14); } eTo = eTo > 0.3 ? 0.08 : 0.5 + r() * 0.5; left = Math.floor(rate * (0.05 + r() * 0.13)); g1 = 300 + r() * 480; g2 = 900 + r() * 1100; q = pitch * (0.88 + r() * 0.3); } }
      e += (eTo - e) * 0.0016 * (22050 / rate); f1 += (g1 - f1) * 0.0012; f2 += (g2 - f2) * 0.0012; p += (q - p) * 0.0004; ph += p / rate; if (ph > 1) ph -= 1; const buzz = (1 - 2 * ph) * 0.7 + (r() - 0.5) * 0.5; let s = 0; // the throat, then two places in the mouth where it rings
      for (const [f, w, z] of [[f1, 0.975, a], [f2, 0.955, b]] as const) { const y = buzz * (1 - w) + 2 * w * Math.cos((tau * f) / rate) * z[0] - w * w * z[1]; z[1] = z[0]; z[0] = y; s += y; }
      const edge = Math.min(1, i / (rate * 0.3), (n - i) / (rate * 0.3)); out[i] += s * e * near * edge;
    }
    yield;
  }
  let top = 0; for (const x of out) top = Math.max(top, Math.abs(x)); if (top) for (let i = 0; i < n; i++) out[i] /= top; return out;
}
/** 0 for a dozen armchairs, 1 for the largest hall in the city. */
export const sizeOf = (seats: number) => Math.min(1, Math.max(0, Math.log(seats / 14) / Math.log(1400 / 14)));
/** Seconds a sound hangs in a hall of that size. */
export const ring = (size: number) => 0.3 + 1.1 * Math.min(1, Math.max(0, size)) ** 1.4;
/** An empty clap in such a hall: first the walls, then the long tail, duller as it dies. */
export function clap(rate: number, size: number, channel = 0) {
  const len = ring(size), n = Math.ceil(rate * len), out = new Float32Array(n), r = rng(11 + channel); let low = 0; const lag = 0.006 + 0.03 * size;
  for (let i = 0; i < n; i++) { const t = i / rate, k = Math.exp((-6.9 * t) / len); low += ((r() * 2 - 1) - low) * (0.75 - 0.6 * (t / len)); out[i] = low * k * (t < lag ? t / lag : 1) * 0.6; }
  for (let j = 0; j < 5; j++) { const i = Math.floor(rate * lag * (0.4 + j * 0.45 + r() * 0.3)); if (i < n) out[i] += (r() > 0.5 ? 1 : -1) * 0.5 * 0.72 ** j; } return out;
}
