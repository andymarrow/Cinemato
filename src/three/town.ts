import * as THREE from 'three';
import { OUTDOOR, ROOM, built, clear, heavens, thing, world } from './outdoors';
import { Build, street, type Laid } from './street';
import { rng } from '../lib/audience';
import type { CinemaId } from '../lib/layout';
import { Sight } from './sight';

export interface TownMap { runs: { z: number[]; w: number }[]; rail: number[][]; stand: number; sky: number[] }
export interface Place { dolls: number[][]; plants: number[][]; up: number[][]; out: number[][]; pots: number[][]; trees: number[][]; walk: number; signs: string[] }

/** The real surroundings of a cinema: thousands of building outlines, the streets, the light rail and the mountain line, from open map data.
 *  Traffic keeps to the right, trams run in both directions, people walk the pavement. */
type P2 = [number, number]; type Geo = Record<string, THREE.BufferGeometry>;
const Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();

const line = (q: number[]) => ({ z: (x: number) => { const f = Math.min(33.999, Math.max(0, (x + 170) / 10)), i = Math.floor(f); return q[i] + (q[i + 1] - q[i]) * (f - i); } }); // one distance every ten metres
/** Buildings close enough to stand in the way of a turning camera. They melt away while they do, and come back after. */
export function screen(bin: Int16Array, half: number, back: number, top: number) {
  const near: { id: number; a: THREE.Vector3; b: THREE.Vector3; d: number }[] = []; let o = 1;
  for (let k = 0; k < bin[0]; k++) {
    const c = bin[o++], h = bin[o++] * 3.3 + 1; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < c; i++) { const x = bin[o++] / 10, z = bin[o++] / 10; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const d = Math.hypot((x0 + x1) / 2, (z0 + z1) / 2 - back / 2); if (d < 260) near.push({ id: Math.fround((k * 0.6180339) % 1), a: new THREE.Vector3(x0 - 0.6, 0, z0 - 0.6), b: new THREE.Vector3(x1 + 0.6, h, z1 + 0.6), d });
  }
  const N = 16, uId = { value: new Float32Array(N).fill(-9) }, uGone = { value: new Float32Array(N) }, now = new Map<number, number>();
  const spots: THREE.Vector3[] = []; for (const x of [-1, -0.4, 0.4, 1]) for (const z of [0.5, back * 0.5, back]) for (const y of [2, top * 0.45, top * 0.9]) spots.push(new THREE.Vector3(x * half, y, z));
  const hit = (p: THREE.Vector3, q: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => { let lo = 0, hi = 0.985; for (const k of ['x', 'y', 'z'] as const) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-6) { if (p[k] < a[k] || p[k] > b[k]) return false; continue; } const u = (a[k] - p[k]) / d, v = (b[k] - p[k]) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); if (lo > hi) return false; } return true; };
  return { uId, uGone, update(eye: THREE.Vector3, on: boolean, dt: number) {
    if (!on && !now.size) return; const want = new Set<number>(); if (on) for (const n of near) if (want.size < N && spots.some((s) => hit(eye, s, n.a, n.b))) want.add(n.id);
    want.forEach((id) => { if (!now.has(id) && now.size < N) now.set(id, 0); }); now.forEach((v, id) => { const k = v + ((want.has(id) ? 1 : 0) - v) * (1 - Math.exp(-dt * 6)); if (k < 0.01 && !want.has(id)) now.delete(id); else now.set(id, k); });
    uId.value.fill(-9); let i = 0; now.forEach((v, id) => { uId.value[i] = id; uGone.value[i++] = v; });
  } };
}
/** Any wall of the town: painted render or curtain glass, floors, lit rooms you can look into, rust and rain on it. Drawn per pixel, so it holds up close. */
function facade(o: { tone?: string; fade?: { value: number }; gone?: { uId: THREE.IUniform; uGone: THREE.IUniform }; ground?: THREE.Texture }) {
  const own = !!o.tone;
  return new THREE.ShaderMaterial({ uniforms: { ...world, uFade: o.fade ?? { value: 1 }, uTone: { value: new THREE.Color(o.tone ?? '#fff') }, m: { value: o.ground ?? null }, ...(o.gone ? { uId: o.gone.uId, uGone: o.gone.uGone } : {}) },
    vertexShader: `${o.gone ? 'uniform float uId[16], uGone[16];' : ''} flat varying float G; attribute vec4 inf; varying vec4 I; flat varying vec2 K; varying vec3 w, n, q; void main(){ I = inf; K = inf.zw; G = 0.; ${o.gone ? 'for (int j = 0; j < 16; j++) if (abs(uId[j] - inf.z) < 3e-6) G = uGone[j];' : ''} n = normal; q = position; w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `flat varying float G; varying vec4 I; flat varying vec2 K; varying vec3 w, n, q; uniform sampler2D m, uNoise; uniform samplerCube uEnv; uniform float uFade; uniform vec3 uTone; ${OUTDOOR} uniform highp sampler2DShadow uShade; uniform mat4 uShadeM; ${ROOM}
      float rand(float a, float b){ return hash(vec2(a*917.3, b*7.31)); }
      void main(){ if (G > .004 && hash(floor(gl_FragCoord.xy)) < G*1.02) discard; ${own ? 'if (hash(floor(gl_FragCoord.xy)) > uFade) discard;' : ''} float id = K.x, fl = K.y, y = q.y + ${own ? '0.' : '.2'}, k = rand(id, 1.); bool roof = n.y > .3; vec3 v = normalize(w - cameraPosition), N = normalize(n); float dist = length(w - cameraPosition), fine = smoothstep(300., 110., dist);
        vec3 paint = k < .20 ? vec3(.60,.52,.38) : k < .38 ? vec3(.66,.64,.58) : k < .48 ? vec3(.46,.27,.17) : k < .60 ? vec3(.43,.44,.44) : k < .70 ? vec3(.62,.50,.28) : k < .78 ? vec3(.36,.45,.50) : k < .88 ? vec3(.36,.34,.32) : vec3(.48,.52,.42); ${own ? 'paint = uTone*.86;' : ''} vec3 a = paint, glow = vec3(0.); float shine = 0., rough = .9, F0 = .04, open = 1.;
        vec2 wall = vec2(${own ? 'I.x' : 'I.x + id*37.'}, y); vec4 n1 = texture2D(uNoise, roof ? w.xz*.05 : wall*.041), n2 = texture2D(uNoise, roof ? w.xz*.4 : vec2(wall.x*.31, wall.y*.018 + n1.r*.06)); vec2 px = fwidth(wall) + 1e-4;
        if (roof) { bool iron = n.y < .985 || fl < 2.5; if (iron) { float rib = .5 + .5*sin(I.x*41.), d = clamp(1.4 - fwidth(I.x)*9., 0., 1.); float rust = smoothstep(.38, .72, n1.g*.6 + n2.g*.35 + .28*(k - .5)); vec3 tin = k < .62 ? vec3(.46,.47,.48) : k < .74 ? vec3(.33,.10,.07) : k < .84 ? vec3(.10,.24,.30) : vec3(.12,.27,.17); a = mix(tin, vec3(.25,.115,.06), rust*.85)*mix(1., .72 + .5*rib, d); a *= 1. - .30*step(.93, fract(y*.0 + dot(w.xz, vec2(.37, .37)))); rough = .55; F0 = .12; } else { a = mix(vec3(.36,.35,.33), vec3(.20,.19,.18), smoothstep(.35, .75, n1.g*.6 + n2.r*.4)); a = mix(a, vec3(.30,.20,.13), smoothstep(.5,.8,n2.g)*.35); } }
        else {
          bool raw = ${own ? 'false' : 'fl > 2.5 && k > .955'}; float bay = ${own ? '3.4' : 'fl > 5. ? 2.2 : 2.9'}, F = ${own ? '3.6' : '3.3'}, base = ${own ? '4.4' : '0.'}, nb = max(1., floor(I.y/bay)), u = (I.x/I.y + .5)*nb; float yy = (y - base)/F, f = floor(yy), c = floor(u); vec2 g = vec2(fract(u), fract(yy)); float h = rand(id*13. + c, f), top = step(${own ? 'fl - 1.2' : 'fl*3.3 - .1'}, y); vec2 cell = vec2(I.y/nb, F);
          bool curtain = ${own ? 'false' : 'fl > 4.5 && k > .55'}; vec2 lo = curtain ? vec2(.02,.20) : vec2(.20,.28), hi = curtain ? vec2(.98,.98) : vec2(.80,.80); bool shop = ${own ? 'false' : 'f < .5 && fl > 1.5 && I.y > 6. && rand(id, 7.) > .3'}; if (shop) { lo = vec2(.05,.03); hi = vec2(.95,.70); }
          vec2 e = (g - (lo + hi)*.5)*cell, hs = (hi - lo)*.5*cell; float win = step(max(abs(e.x) - hs.x, abs(e.y) - hs.y), 0.)*(1. - top)*step(3.2, I.y)*step(0., yy); if (rand(id*3., c) < .12 && !curtain && !shop) win = 0.; vec2 e2 = hs - abs(e);
          a *= .90 + .16*n1.b; float slab_ = 1. - smoothstep(.035, .05 + px.y/F, min(g.y, 1. - g.y)); a *= 1. - .22*slab_*step(2.5, fl); if (curtain) a = mix(a, vec3(.40,.42,.44), .6);
          float run = smoothstep(.36, .80, n2.r*.62 + n1.g*.42); a *= 1. - .32*run*(curtain ? .4 : 1.); float sill = step(abs(e.x), hs.x)*step(e.y, -hs.y)*exp((e.y + hs.y)*2.2); a *= 1. - .30*sill*n2.g*2.; a = mix(a, vec3(.19,.125,.085), clamp(exp(-y*1.1)*(.25 + n2.g*.8), 0., .75)); a *= mix(1., .55, exp(-y*.9)*.8);
          vec3 T = normalize(cross(vec3(0.,1.,0.), N)); vec3 r = vec3(dot(v, T)*F/cell.x, v.y, max(-dot(v, N), .05)); vec3 sk = skylight(N);
          if (raw) { float slb = step(g.y, .10) + step(abs(g.x - .5), .06); a = mix(vec3(.022), vec3(.33,.31,.29)*(.8 + .3*n1.g), min(slb, 1.)); open = min(slb, 1.)*.8 + .2; }
          else if (win > .5) { float on; bool shut_ = shop && rand(id + 3., c) < .42; vec2 cc = vec2(c + g.x, f + g.y);
            if (shut_) { float s = abs(fract(y/.09) - .5); a = mix(vec3(.10,.22,.36), rand(id, c + 5.) > .5 ? vec3(.30,.30,.29) : vec3(.12,.27,.18), rand(c, id))*(.75 + .5*s*fine)*(.8 + .4*n1.g); }
            else if (dist < 240.) { glow = room(vec2(c, f)*7. + (e/cell/((hi - lo)) + .5) + vec2(floor(id*400.), 0.), vec3(r.xy/(hi - lo), r.z), shop ? 100. : id*20., sk, on)*.85; a = vec3(.004); shine = 1.; }
            else { on = step(1. - uLit, h); glow = mix(vec3(1.,.66,.36), vec3(.8,.92,1.), step(.86, rand(h, id)))*(.18 + .5*rand(h, 3.))*on + sk*.03; a = vec3(.02); shine = 1.; }
            float mx = curtain ? 1e3 : hs.x*.5 - abs(abs(e.x) - hs.x*.5), fr = (1. - smoothstep(.05, .05 + px.x, e2.x))*1. + (1. - smoothstep(.05, .05 + px.y, e2.y)) + (curtain ? 0. : 1. - smoothstep(.022, .022 + px.x, abs(e.x))) + (shop || curtain ? 0. : 1. - smoothstep(.02, .02 + px.y, abs(e.y - hs.y*.35))); fr = clamp(fr, 0., 1.)*(shut_ ? 0. : 1.); vec3 fc = rand(id, 4.) > .5 ? vec3(.42,.42,.40) : vec3(.10,.09,.085); a = mix(a, fc, fr); glow *= 1. - fr; shine *= 1. - fr; float reveal = smoothstep(0., .16, e2.y + .02)*.6 + .4; glow *= reveal; if (curtain) { glow *= vec3(.62,.86,.92); F0 = .16; } else F0 = .07; }
          else if (shop && g.y > .73 && g.y < .95) { float sg = floor(rand(id, c)*47.99); a = .12 + .5*vec3(rand(sg, 1.), rand(sg, 2.), rand(sg, 3.)); float t_ = step(.52, texture2D(uNoise, vec2(u*.9 + sg, y*.55)).g)*step(.77, g.y)*step(g.y, .90); a = mix(a, 1. - a, t_*.9); glow = a*step(.5, rand(sg, 5.))*uLamp*.9; }
          if (!curtain && !raw && ${own ? 'false' : 'fl > 2.5 && rand(id, 9.) > .45 && f > .5'} && win < .5 && g.y < .28) { float bars = step(.45, abs(fract(I.x*7.) - .5)*2.); a = mix(a, a*.35, bars*fine*.8); a *= .85; }
        }
        vec3 lamp = ${own ? 'vec3(1.,.72,.42)*.16*uLamp*exp(-max(y - 1., 0.)*.16)' : 'vec3(1.,.70,.40)*(1. - textureLod(m, (w.xz + n.xz*5. + vec2(600.,620.))/1200., 3.).a)*2.6*uLamp*exp(-y*.13)'}; float near = mix(.55, 1., smoothstep(0., 7., y)); 
        float d = dot(N, uSun), sun = max(d, 0.)*step(.004, uSun.y); if (sun > 0.) { vec3 s = (uShadeM*vec4(w + N*.35, 1.)).xyz*.5 + .5; if (all(lessThan(abs(s.xy - .5), vec2(.495)))) sun *= texture(uShade, vec3(s.xy, s.z - .0008)); else sun *= mix(smoothstep(0., 6., y), 1., clamp(uSun.y*2.5, 0., 1.)); }
        vec3 c = a*(skylight(N)*(roof ? .95 : .60*near)*open + uSunC*sun*open + lamp) + glow; vec3 rr = reflect(v, normalize(N + (vec3(hash(floor(vec2(I.x, y)/1.6)), .5, hash(floor(vec2(I.x, y)/1.6) + 4.)) - .5)*.02)); if (shine > .01 || roof) { float fr = F0 + (1. - F0)*pow(1. - max(-dot(N, v), 0.), 5.); vec3 sp = dist < 160. ? unfilm(textureLod(uEnv, vec3(-rr.x, rr.yz), 1.).rgb) : heaven(rr)*(rr.y > 0. ? 1. : .25); c += sp*fr*(roof ? .25 : shine); if (uSun.y > 0.) c += uSunC*pow(max(dot(rr, uSun), 0.), roof ? 14. : 400.)*(roof ? .10 : 4.*shine)*step(.0, d); }
        gl_FragColor = vec4(film(mist(c, w)), 1.); }` });
}
/** The long side walls of a cinema. */
export function sides(list: number[][], y0: number, y1: number, tone: string, fade?: { value: number }) {
  const pos: number[] = [], nor: number[] = [], inf: number[] = [];
  for (const [x, z0, z1, h] of list) { const b = Math.min(h, y1); if (b <= y0) continue; const X = x + Math.sign(x) * 0.16, a = x > 0 ? z1 : z0, c = x > 0 ? z0 : z1; for (const [y, z] of [[y0, a], [y0, c], [b, c], [y0, a], [b, c], [b, a]]) { pos.push(X, y, z); nor.push(Math.sign(x), 0, 0); inf.push((z - (z0 + z1) / 2) * -Math.sign(x), z1 - z0, 0.31, h); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('inf', new THREE.Float32BufferAttribute(inf, 4)); return new THREE.Mesh(g, facade({ tone, fade }));
}
/** Walls and roofs of the town in one mesh, and on the nearer roofs what stands on roofs in Addis: tanks, dishes, parapets, rods for the next floor. */
function outlines(bin: Int16Array, half: number, back: number) {
  const pos: number[] = [], nor: number[] = [], inf: number[] = [], b = new Build(), tag: number[] = [], r = rng(23); let o = 1; const n = bin[0];
  const tri = (p: number[][], u: number[], id: number, floors: number) => { const e = [0, 1, 2].map((i) => p[1][i] - p[0][i]), f = [0, 1, 2].map((i) => p[2][i] - p[0][i]); let N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1; let q = p, w = u; N = N.map((x) => x / l); if (N[1] < 0) { q = [p[0], p[2], p[1]]; w = [u[0], u[2], u[1]]; N = N.map((x) => -x); } q.forEach((x, i) => { pos.push(...x); nor.push(...N); inf.push(w[i], 0, id, floors); }); };
  for (let k = 0; k < n; k++) {
    const c = bin[o++], floors = bin[o++]; const q: P2[] = []; for (let i = 0; i < c; i++) q.push([bin[o++] / 10, bin[o++] / 10]);
    if (q.some((p) => Math.abs(p[0]) < half + 0.25 && p[1] > back - 2 && p[1] < 4)) continue; // the cinema stands here
    const h = floors * 3.3 + (floors > 1 ? 1 : 0.4), id = (k * 0.6180339) % 1; let area = 0; for (let i = 0; i < c; i++) { const a = q[i], d = q[(i + 1) % c]; area += a[0] * d[1] - d[0] * a[1]; } if (area < 0) q.reverse();
    for (let i = 0; i < c; i++) {
      const a = q[i], d = q[(i + 1) % c], l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, nx = (d[1] - a[1]) / l, nz = -(d[0] - a[0]) / l; const u0 = -l / 2, u1 = l / 2;
      for (const [p, y, u] of [[a, 0, u0], [d, h, u1], [d, 0, u1], [a, 0, u0], [a, h, u0], [d, h, u1]] as [P2, number, number][]) { pos.push(p[0], y - 0.2, p[1]); nor.push(nx, 0, nz); inf.push(u, l, id, floors); }
    }
    const cx = q.reduce((s, p) => s + p[0], 0) / c, cz = q.reduce((s, p) => s + p[1], 0) / c, d = Math.hypot(cx, cz), Y0 = h - 0.2;
    if (floors <= 2 && c === 4) { // two slopes of iron with a small overhang
      const m = q.map((p) => { const w = Math.hypot(p[0] - cx, p[1] - cz) || 1, g = 1 + 0.45 / w; return [cx + (p[0] - cx) * g, Y0, cz + (p[1] - cz) * g]; }); const l0 = Math.hypot(m[1][0] - m[0][0], m[1][2] - m[0][2]), l1 = Math.hypot(m[2][0] - m[1][0], m[2][2] - m[1][2]); if (l1 > l0) m.push(m.shift()!); const L = Math.max(l0, l1), W = Math.min(l0, l1), up = Math.min(2.6, W * 0.2), hip = id > 0.5 ? Math.min(W * 0.4, L * 0.3) / L : 0; const mid = (i: number, j: number, f: number) => [(m[i][0] + m[j][0]) / 2, Y0 + up, (m[i][2] + m[j][2]) / 2].map((x, a) => x + (a === 1 ? 0 : f)); const e0 = mid(0, 3, 0), e1 = mid(1, 2, 0), A = e0.map((x, i) => x + (e1[i] - x) * hip), B = e1.map((x, i) => x + (e0[i] - x) * hip);
      tri([m[0], m[1], B], [0, L, L * (1 - hip)], id, floors); tri([m[0], B, A], [0, L * (1 - hip), L * hip], id, floors); tri([m[2], m[3], A], [0, L, L * (1 - hip)], id, floors); tri([m[2], A, B], [0, L * (1 - hip), L * hip], id, floors); tri([m[1], m[2], B], [0, W, W / 2], id, floors); tri([m[3], m[0], A], [0, W, W / 2], id, floors); continue;
    }
    for (const t of THREE.ShapeUtils.triangulateShape(q.map((p) => new THREE.Vector2(p[0], p[1])), [])) tri(t.map((i) => [q[i][0], Y0, q[i][1]]), t.map((i) => q[i][0]), id, floors);
    if (d > 210 || floors < 2) continue; // ---- roofs you can see onto
    const first = b.p.length / 3;
    if (d < 170) q.forEach((p, i) => { const e = q[(i + 1) % c], l = Math.hypot(e[0] - p[0], e[1] - p[1]); if (l > 1) b.box((p[0] + e[0]) / 2, Y0, (p[1] + e[1]) / 2, l, 0.7, 0.18, id > 0.5 ? 'white' : 'concrete', -Math.atan2(e[1] - p[1], e[0] - p[0])); });
    const at = (): P2 => { const i = Math.floor(r() * c), f = 0.25 + r() * 0.45; return [cx + (q[i][0] - cx) * f, cz + (q[i][1] - cz) * f]; }; const Yr = Y0;
    for (let j = 0; j < 1 + Math.floor(r() * 2.4); j++) { const [x, z] = at(); if (r() < 0.6) { b.box(x, Yr, z, 1.3, 1.1 + r(), 1.3, 'rebar'); b.bar([x, Yr + 1.1, z], [x, Yr + 2.7, z], 0.62, 'tank', 12, 0.6); b.disc(x, Yr + 2.7, z, 0.62, 'tank', 12, 0.2); } else b.box(x, Yr, z, 2.6, 2.4, 2.2, 'concrete', id); }
    for (let j = 0; j < Math.floor(r() * 4); j++) { const [x, z] = at(), a = 2.2 + r(); b.bar([x, Yr, z], [x, Yr + 1.1, z], 0.03, 'metal', 4); const u = [Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45]; b.bar([x - u[2] * 0.1, Yr + 1.2, z + u[0] * 0.1], [x + u[2] * 0.35, Yr + 1.35, z - u[0] * 0.35], 0.62, 'metal', 10, 0.12); }
    if (id > 0.62) q.forEach((p) => { const f = 0.93; for (const s of [0, 0.22]) b.bar([cx + (p[0] - cx) * f + s, Yr, cz + (p[1] - cz) * f], [cx + (p[0] - cx) * f + s + 0.05, Yr + 1.1 + r() * 0.6, cz + (p[1] - cz) * f], 0.018, 'rebar', 3); });
    for (let j = first; j < b.p.length / 3; j++) tag.push(id);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('inf', new THREE.Float32BufferAttribute(inf, 4)); const tops = b.done(); tops.setAttribute('tag', new THREE.Float32BufferAttribute(tag, 1)); return { walls: g, tops };
}

/** A tree for the distance: a third of its leaves, each of them larger. */
function thin(g: THREE.BufferGeometry) {
  const p = g.attributes.position, c = g.attributes.color, ix = g.index!, q = g.clone(), out: number[] = [], np = q.attributes.position; let n = 0;
  for (let i = 0; i + 2 < ix.count; i += 3) { const a = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (c.getY(a[0]) < 0.5) { if (i % 2 || p.getY(a[0]) < 3) out.push(...a); continue; } const b = i + 5 < ix.count ? [ix.getX(i + 3), ix.getX(i + 4), ix.getX(i + 5)] : [], card = b.filter((v) => a.includes(v)).length === 2 ? [...new Set([...a, ...b])] : a; if (card.length === 4) i += 3; if (n++ % 3) continue; const m = [0, 1, 2].map((k) => card.reduce((s, v) => s + p.getComponent(v, k), 0) / card.length); card.forEach((v) => np.setXYZ(v, ...([0, 1, 2].map((k) => m[k] + (p.getComponent(v, k) - m[k]) * 1.6) as [number, number, number]))); out.push(...a, ...(card.length === 4 ? b : [])); }
  q.setIndex(out); return q;
}

export function town(a: { id: CinemaId; gone: ReturnType<typeof screen>; map: TownMap; place: Place; half: number; back: number; lv: number; bin: Int16Array; ground: THREE.Texture; site: { value: THREE.Texture | null }; cars: Geo; carsFar: Geo; carTex: THREE.Texture[]; trees: Geo; leaf: THREE.Texture; people: Geo; peopleFar: Geo; faces: THREE.Texture[] }, still: boolean) {
  const g = new THREE.Group(), time = world.uClock, r = rng(11), { map, place, lv } = a, casters: { o: THREE.Object3D; m?: THREE.Material }[] = [];
  const ridge = new THREE.DataTexture(new Float32Array(map.sky.map((d) => Math.sin((d * Math.PI) / 180))), 360, 1, THREE.RedFormat, THREE.FloatType); ridge.wrapS = THREE.RepeatWrapping; ridge.needsUpdate = true; g.add(heavens(ridge));
  // ---- ground beyond the street, from the map
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...world, m: { value: a.ground } }, vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform sampler2D m, uNoise; ${OUTDOOR} uniform highp sampler2DShadow uShade; uniform mat4 uShadeM; void main(){ if (abs(w.x) < ${(a.half - 0.3).toFixed(2)} && w.z < -.5 && w.z > ${(a.back + 0.3).toFixed(2)}) discard; /* the building has its own floors, some below the street */ vec2 u = (w.xz + vec2(600.,620.))/1200.; vec4 t = texture2D(m, u); float o = max(abs(u.x-.5), abs(u.y-.5)); vec3 c = mix(t.rgb, vec3(.17,.135,.10), smoothstep(.44,.5,o)); vec4 n = texture2D(uNoise, w.xz*.23); c *= .70 + .6*n.g*(.5 + texture2D(uNoise, w.xz*.031).g); float s = max(uSun.y, 0.); vec3 q = (uShadeM*vec4(w, 1.)).xyz*.5 + .5; if (all(lessThan(abs(q.xy - .5), vec2(.495)))) s *= texture(uShade, vec3(q.xy, q.z - .0008)); c = c*(skylight(vec3(0.,1.,0.))*.85 + uSunC*s + vec3(1.,.66,.34)*(1. - t.a)*2.2*uLamp*step(o, .5) + vec3(.20,.14,.085)*uLamp*smoothstep(260., 40., length(w.xz))); gl_FragColor = vec4(film(mist(c, w)),1.); }` })); ground.position.y = -0.26; g.add(ground);
  // ---- the neighbourhood
  const near = outlines(a.bin, a.half, a.back), walls = new THREE.Mesh(near.walls, facade({ gone: a.gone, ground: a.ground })); walls.frustumCulled = false; g.add(walls); casters.push({ o: walls });
  const laid: Laid = street(a.id, map, place, a.half, 5, line), stuff = built({ light: a.site, planar: true }), roofs = built({ light: a.site, planar: true, gone: a.gone }); for (const [q, s] of [[near.tops, roofs], [laid.mesh, stuff]] as [THREE.BufferGeometry, THREE.Material][]) { const m = new THREE.Mesh(q, s); m.frustumCulled = false; g.add(m); casters.push({ o: m }); }

  // ---- trees and pots
  const leafy = thing('tree', { map: a.leaf }), leafShade = new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: a.leaf } }, vertexShader: 'attribute vec4 color; varying vec2 u; varying float g; void main(){ u = uv; g = color.g; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D map; varying vec2 u; varying float g; void main(){ if (g > .5 && texture2D(map, u).a < .42) discard; gl_FragColor = vec4(1.); }' }); a.leaf.anisotropy = 4;
  const runs = map.runs.map((q) => ({ l: line(q.z), w: q.w })), R2 = runs[runs.length - 1], T = map.rail.map(line);
  const sight = new Sight(); let seen = true;
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, at: number[][], shade?: THREE.Material | true, far?: THREE.BufferGeometry, beyond?: number) => { const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, y, z, ry = 0, s = 1], i) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, ry), S.setScalar(s)))); m.frustumCulled = false; g.add(m); if (shade) casters.push({ o: m, m: shade === true ? undefined : shade }); if (shade === true) return m; /* people keep their clothes: their order must not change */ const f = far && new THREE.InstancedMesh(far, mat, at.length); if (f) { f.frustumCulled = false; g.add(f); if (shade) casters.push({ o: f, m: shade }); } sight.stand(m, f, beyond); return m; };
  const spots: number[][] = place.pots.map(([x, z]) => [x, 0.46, z, r() * 6, 0.62 + r() * 0.2]); for (const [x, y, z, s] of laid.trees) spots.push([x, y, z, r() * 6, s]);
  for (let x = -160; x < 165; x += 13) if (Math.abs(x) > a.half + 5) spots.push([x + r() * 4, 0, 1.5 - r() * 3, r() * 6, 0.8 + r() * 0.5]);
  for (let x = -150; x < 160; x += 17) if (Math.abs(x - 11) > 14) spots.push([x + r() * 6, 0, R2.l.z(x) + R2.w / 2 + 6 + r() * 3, r() * 6, 0.9 + r() * 0.5]);
  for (const [x, z] of place.trees) spots.push([x, 0, z, r() * 6, 0.75 + r() * 0.4]);
  for (let i = 0; i < 60; i++) { const an = r() * 6.28, d = 70 + r() * 330, x = Math.sin(an) * d, z = -Math.abs(Math.cos(an) * d) - 12; if (z < a.back - 24 || Math.abs(x) > a.half + 32) spots.push([x, -0.2, z, r() * 6, 0.9 + r() * 0.9]); }
  [0, 1, 2].forEach((k) => put(a.trees['tree' + k], leafy, spots.filter((_, i) => i % 3 === k), leafShade, a.trees['treefar' + k] ?? thin(a.trees['tree' + k]), 44)); put(a.trees.plant, leafy, place.plants.map(([x, y, z], i) => [x, y, z, i * 1.7, y ? 0.95 : 1.1]));
  put(a.trees.shrub, leafy, [...laid.shrubs.map(([x, y, z, s], i) => [x, y, z, i * 2.1, s]), ...place.pots.flatMap(([x, z]) => [-0.7, 0, 0.7].map((d, i) => [x + d, 0.44, z - 0.3 + ((i * 7) % 3) * 0.25, i * 2, 0.55]))]);

  // ---- traffic
  const paintJob = thing('car', { map: a.carTex[0], mask: a.carTex[1], glow: a.carTex[2] }), kinds = ['minibus', 'saloon', 'wagon', 'hatch', 'pickup'].filter((k) => a.cars[k]); const dyes = ['#e9eaea', '#c9ccd1', '#b9bcc0', '#1c1e22', '#2f3338', '#e9eaea', '#7c1a17', '#1f3557', '#e9eaea', '#8a8e94', '#9a7a3c', '#e9eaea', '#24483a']; type Lane = { road: ReturnType<typeof line>; off: number; dir: number; v: number }; type Car = Partial<Lane> & { k: number; i: number; x: number; /** Out only when this many are about; decided out of sight. */ u?: number; off_?: boolean; y?: number; z?: number; ry?: number };
  // two carriageways run one way each; a single road carries both, keeping to the right
  const lanes: Lane[] = runs.flatMap((q, k) => { const c = Math.max(2, Math.round((q.w - 1.2) / 3.4)), wd = (q.w - 0.6) / c; return Array.from({ length: c }, (_, i) => { const dir = runs.length > 1 ? (k ? 1 : -1) : i < c / 2 ? -1 : 1; return { road: q.l, off: -q.w / 2 + 0.3 + wd * (i + 0.5), dir, v: 6.8 + ((i * 7 + k * 3) % 5) * 0.8 }; }); });
  const cars: Car[] = [], rare = rng(77), count = kinds.map(() => 0); lanes.forEach((l, n) => { let x = -150 + r() * 26; while (x < 150) { const q = r(), side_ = n === 0 || n === lanes.length - 1, k = q < (side_ ? 0.45 : 0.28) ? 0 : 1 + Math.floor(r() * (kinds.length - 1)); if (!(n === 0 && lanes.length > 2 && q > 0.75)) cars.push({ ...l, off: n === 0 ? l.off + 0.55 : l.off, k, i: count[k]++, x, u: rare() }); x += 17 + r() * 30; } });
  for (const [x, y, z, ry, k0] of laid.cars) { const k = k0 % kinds.length; cars.push({ k, i: count[k]++, x, y, z, ry }); }
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const fleet = kinds.map((n, k) => { const dye = Array.from({ length: count[k] }, () => new THREE.Color(k ? dyes[Math.floor(r() * dyes.length)] : '#ffffff')); return { dye, m: [a.cars, a.carsFar].map((set) => { const geo = set[n].clone(); geo.setAttribute('dye', new THREE.InstancedBufferAttribute(new Float32Array(count[k] * 3), 3)); const m = new THREE.InstancedMesh(geo, paintJob, count[k]); m.frustumCulled = false; g.add(m); casters.push({ o: m }); return m; }) }; });
  const moving = cars.filter((c) => c.road).length;
  const under = (frag: string, blend: THREE.Blending, n: number) => { const m = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uLamp: world.uLamp, uExpo: world.uExpo }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `uniform float uLamp, uExpo; varying vec2 v; void main(){ ${frag} }` }), n); m.frustumCulled = false; g.add(m); return m; };
  const shade = under('vec2 q = abs(v-.5)*2.; float a = smoothstep(1.,.45,q.x)*smoothstep(1.,.70,q.y); gl_FragColor = vec4(.02,.02,.022,a*.80);', THREE.NormalBlending, moving + 2);
  const beam = under('float d = v.y, x = abs(v.x-.5)*2.; float w = .34 + d*.6; float a = smoothstep(w, w*.1, x)*smoothstep(0.,.10,d)*pow(1.-d,1.7); gl_FragColor = vec4(vec3(1.,.86,.66)*a*.95*uLamp, 1.);', THREE.AdditiveBlending, moving);
  const tail = under('vec2 q = (v-.5)*2.; float a = smoothstep(1.,0.,length(q)); gl_FragColor = vec4(vec3(1.,.10,.04)*a*a*.30*uLamp, 1.);', THREE.AdditiveBlending, moving);
  const dyeOne = (geo: THREE.BufferGeometry) => { const c = geo.clone(); c.setAttribute('dye', new THREE.InstancedBufferAttribute(new Float32Array(6).fill(1), 3)); return c; };
  const trams = new THREE.InstancedMesh(dyeOne(a.cars.tram), paintJob, 2); trams.frustumCulled = false; g.add(trams); const tram = T.length ? [{ l: T[0], dir: -1, x: 165 }, { l: T[T.length - 1], dir: 1, x: -330 }] : []; trams.count = tram.length; trams.visible = !!tram.length;

  // ---- people: clothes take their own colour, nobody is quite the same height
  const skin = a.faces.map((t) => thing('body', { map: t })), wear = ['#e8e4da', '#22262e', '#3a4a63', '#6b6f74', '#7d5a3c', '#8c2f2a', '#c8b68f', '#2f4f46', '#121317', '#b9bcc2', '#5a3550', '#c98f3a', '#4d6f8f'].map((c) => new THREE.Color(c)), cloth = () => wear[Math.floor(r() * wear.length)];
  const crowd = (geo: THREE.BufferGeometry, k: number, at: number[][]) => { if (!at.length) return; const q = geo.clone(), d = new Float32Array(at.length * 3); at.forEach((_, i) => cloth().toArray(d, i * 3)); q.setAttribute('dye', new THREE.InstancedBufferAttribute(d, 3)); put(q, skin[k], at, true); };
  const far = R2.l.z(12) + R2.w / 2 + 2.6, groups = [...place.out.map(([x, z, ry, k]) => [x, 0, z, ry, k]), [16, 0, far + 0.9, 3.2, 0], [17, 0, far + 0.6, 2.6, 5], ...laid.folk], up = place.up.map(([x, z, ry, k]) => [x, lv, z, ry, k]);
  for (let k = 0; k < 6; k++) { const all = groups.filter((q) => q[4] === k).map(([x, y, z, ry]) => [x, y, z, ry, 0.93 + r() * 0.11]), close = (q: number[]) => q[2] > a.map.stand - 32 && Math.abs(q[0]) < 15, own = all.filter(close), before = own.filter((q) => q[2] < a.map.stand), sharp = [...before.slice(0, 3), ...own.filter((q) => q[2] >= a.map.stand).slice(0, 1)]; crowd(a.people['stand' + k], k, sharp); crowd(a.peopleFar['stand' + k], k, [...all.filter((q) => !sharp.includes(q)), ...up.filter((q) => q[4] === k).map(([x, y, z, ry]) => [x, y, z, ry])]); }
  const N = 20, walkers = Array.from({ length: N }, (_, i) => ({ who: i % 4, x: -76 + i * 6 + r() * 5, far: i % 3 === 2, lane: i % 3 === 2 ? r() * 1.6 : (i % 4) * 0.55 - 0.6, dir: i % 2 ? 1 : -1, v: 1.05 + r() * 0.45, ph: r() * 8, s: 0.93 + r() * 0.11, dye: cloth() }));
  const strides = Array.from({ length: 32 }, (_, k) => { const geo = a.people[`walk${k >> 3}_${k & 7}`].clone(); geo.setAttribute('dye', new THREE.InstancedBufferAttribute(new Float32Array(24), 3)); const m = new THREE.InstancedMesh(geo, skin[k >> 3], 8); m.count = 0; m.visible = false; m.frustumCulled = false; g.add(m); return m; }); const edge = (x: number) => runs[0].l.z(x) - runs[0].w / 2;
  const feet = under('float a = smoothstep(.5,.05,length(v-.5)); gl_FragColor = vec4(.02,.018,.02,a*.62);', THREE.NormalBlending, groups.length + up.length + N); [...groups, ...up].forEach(([x, y, z], i) => feet.setMatrixAt(i + N, M.compose(P.set(x, y + 0.025, z), Q.identity(), S.set(0.9, 1, 0.9))));
  // mannequins in the windows
  const body = thing('doll', {}); [1, 5].forEach((k, j) => { const at = place.dolls.filter((_, i) => i % 2 === j); if (at.length) put(a.peopleFar['stand' + k], body, at); });

  const eye = new THREE.Vector3(0, 0, 44); const move = (dt: number, from = eye) => {
    time.value += dt; const q = still ? 0 : dt; for (const f of fleet) for (const m of f.m) m.count = 0; let n = 0;
    for (const c of cars) {
      const L = [4.7, 4.4, 4.9, 3.7, 5.1][c.k]; let x = c.x, z = c.z!, y = c.y!, ry = c.ry!;
      if (c.road) { const dir = c.dir!; c.x += dir * c.v! * q; if (c.x * dir > 165) c.x -= 330 * dir; x = c.x; if (c.off_ === undefined || Math.abs(x) > 120) c.off_ = c.u! > world.uTraffic.value; if (c.off_) { M.makeScale(0, 0, 0); shade.setMatrixAt(n, M); beam.setMatrixAt(n, M); tail.setMatrixAt(n++, M); continue; } z = c.road.z(x) + c.off!; y = -0.13; const slope = (c.road.z(x + 2) - c.road.z(x - 2)) / 4; ry = Math.atan2(-dir, -dir * slope); Q.setFromAxisAngle(Y, ry); shade.setMatrixAt(n, M.compose(P.set(x, -0.115, z), Q, S.set(2.7, 1, L + 1.1))); beam.setMatrixAt(n, M.compose(P.set(x + dir * (L / 2 + 4.6), -0.105, z + dir * slope * (L / 2 + 4.6)), Q, S.set(5, 1, 9.4))); tail.setMatrixAt(n++, M.compose(P.set(x - dir * (L / 2 + 0.8), -0.105, z - dir * slope * (L / 2 + 0.8)), Q, S.set(3, 1, 3))); }
      if ((x - from.x) ** 2 + (z - from.z) ** 2 < 90 && from.y < 7) continue; // nothing drives through the viewer
      Q.setFromAxisAngle(Y, ry); const f = fleet[c.k], m = f.m[(x - from.x) ** 2 + (z - from.z) ** 2 + from.y ** 2 < 560 ? 0 : 1], at = m.count++; m.setMatrixAt(at, M.compose(P.set(x, y, z), Q, S.set(1, 1, 1))); (m.geometry.getAttribute('dye') as THREE.InstancedBufferAttribute).setXYZ(at, f.dye[c.i].r + (c.road ? 0 : 2), f.dye[c.i].g, f.dye[c.i].b);
    }
    tram.forEach((t, i) => { t.x += t.dir * 9.5 * q; if (t.x * t.dir > 360) t.x -= 720 * t.dir; const z = t.l.z(t.x), slope = (t.l.z(t.x + 9) - t.l.z(t.x - 9)) / 18; Q.setFromAxisAngle(Y, Math.atan2(-t.dir, -t.dir * slope)); trams.setMatrixAt(i, M.compose(P.set(t.x, 0.06, z), Q, S.set(1, 1, 1))); shade.setMatrixAt(moving + i, M.compose(P.set(t.x, 0.05, z), Q, S.set(4, 1, 30))); });
    for (const f of fleet) for (const m of f.m) { m.geometry.getAttribute('dye').needsUpdate = true; m.visible = seen && m.count > 0; }
    for (const m of [...fleet.flatMap((f) => f.m), shade, beam, tail, trams]) m.instanceMatrix.needsUpdate = true; beam.visible = tail.visible = seen && world.uLamp.value > 0.01;
    for (const m of strides) m.count = 0;
    walkers.forEach((w, i) => { w.x += w.dir * w.v * q; if (Math.abs(w.x) > 80) w.x = -80 * w.dir; const z = w.far ? R2.l.z(w.x) + R2.w / 2 + 1.4 + w.lane : Math.min(place.walk, edge(w.x) - 2.2) + w.lane; const f = Math.floor((time.value * 7.4 * w.v) / 1.3 * +!still + w.ph) % 8, m = strides[w.who * 8 + f], here = (i * 7) % N < N * (0.1 + world.uTraffic.value); if (here && m.count < 8) { const at = m.count++; m.setMatrixAt(at, M.compose(P.set(w.x, 0.01, z), Q.setFromAxisAngle(Y, w.dir > 0 ? Math.PI / 2 : -Math.PI / 2), S.setScalar(w.s))); (m.geometry.getAttribute('dye') as THREE.InstancedBufferAttribute).setXYZ(at, w.dye.r, w.dye.g, w.dye.b); } feet.setMatrixAt(i, M.compose(P.set(w.x, 0.03, z), Q.identity(), here ? S.set(0.95, 1, 0.8) : S.setScalar(0))); }); feet.instanceMatrix.needsUpdate = true; for (const m of strides) if ((m.visible = m.count > 0)) { m.instanceMatrix.needsUpdate = true; m.geometry.getAttribute('dye').needsUpdate = true; }
  };
  // the road and everybody on it
  const all_ = [-160, -80, 0, 80, 160], lo = Math.min(...runs.flatMap((q) => all_.map((x) => q.l.z(x) - q.w))), hi = Math.max(...runs.flatMap((q) => all_.map((x) => q.l.z(x) + q.w))), wheels = [...fleet.flatMap((f) => f.m), shade, beam, tail]; sight.zone(new THREE.Box3(new THREE.Vector3(-180, -1, lo - 14), new THREE.Vector3(180, 5, hi + 40)), (v) => { seen = v; wheels.forEach((m) => (m.visible = v)); });
  move(0); return { group: g, sight, update: move, laid, casters, dispose: () => ridge.dispose() };
}
export { clear as glass };
