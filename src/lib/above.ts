/** Looking down on the whole city: where to stand so that every cinema is in the frame, and where their name tags go. */
export type P3 = readonly [x: number, y: number, z: number];
export interface Margin { l: number; r: number; t: number; b: number }
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Stands at angle `az` (0 looks north, minus a quarter turn looks east), raised by `el`, as close as keeps every point inside `w` by `h` pixels less the margins. `f` is the focal length in pixels. */
export function stand(pts: P3[], az: number, el: number, f: number, w: number, h: number, m: Margin) {
  const u: P3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], r: P3 = [Math.cos(az), 0, -Math.sin(az)], v: P3 = [-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el)];
  let c: P3 = [0, 1, 2].map((i) => (Math.min(...pts.map((p) => p[i])) + Math.max(...pts.map((p) => p[i]))) / 2) as unknown as P3, d = 20000; const W = Math.max(40, w - m.l - m.r), H = Math.max(40, h - m.t - m.b), mx = (m.l - m.r) / 2, my = (m.b - m.t) / 2;
  for (let i = 0; i < 40; i++) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q: P3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], k = f / Math.max(d * 0.1, d - dot(q, u)), x = dot(q, r) * k, y = dot(q, v) * k; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const a = (((x0 + x1) / 2 - mx) * d) / f, b = (((y0 + y1) / 2 - my) * d) / f; c = [c[0] + r[0] * a + v[0] * b, c[1] + r[1] * a + v[1] * b, c[2] + r[2] * a + v[2] * b]; d *= 1 + (Math.max((x1 - x0) / W, (y1 - y0) / H) - 1) * 0.7;
  }
  return { c, d, p: [c[0] + u[0] * d, c[1] + u[1] * d, c[2] + u[2] * d] as P3 };
}
/** The side to look from that brings the cinemas closest: across a wide display that is from the south, down a tall one from the west. Never from between, where the corner of the map would lie in the middle. */
export function bestSide(pts: P3[], el: number, f: number, w: number, h: number, m: Margin) { let best = 0, bd = 1e12; for (const a of [0, -5, -10, -15, -20, -25, -75, -80, -85, -90]) { const d = stand(pts, (a * Math.PI) / 180, el, f, w, h, m).d; if (d < bd * 0.985) { bd = d; best = a; } } return (best * Math.PI) / 180; }

export interface Tag { x: number; y: number; w: number; h: number }
/** Name tags want to float `lift` above their building. Where they would cover each other they give way, sideways or up and down, whichever is shorter, and never leave the box. Returns the middle of each. */
export function spread(at: Tag[], box: { x: number; y: number; w: number; h: number }, lift = 22, gap = 6) {
  const p = at.map((t) => ({ x: t.x, y: t.y - lift - t.h / 2 })); const hold = () => p.forEach((q, i) => { const t = at[i]; q.x = Math.min(box.x + box.w - t.w / 2, Math.max(box.x + t.w / 2, q.x)); q.y = Math.min(box.y + box.h - t.h / 2, Math.max(box.y + t.h / 2, q.y)); }); hold();
  for (let n = 0; n < 240; n++) {
    let hit = false; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { const a = p[i], b = p[j], ox = (at[i].w + at[j].w) / 2 + gap - Math.abs(a.x - b.x), oy = (at[i].h + at[j].h) / 2 + gap - Math.abs(a.y - b.y); if (ox <= 0.01 || oy <= 0.01) continue; hit = true;
      const side = ox < oy * 1.15 && n < 150, s = (side ? a.x - b.x || at[i].x - at[j].x : a.y - b.y || at[i].y - at[j].y || i - j) < 0 ? -1 : 1, k = ((side ? ox : oy) / 2) * 1.02; if (side) { a.x += s * k; b.x -= s * k; } else { a.y += s * k; b.y -= s * k; } }
    hold(); if (!hit) break;
  }
  return p;
}
