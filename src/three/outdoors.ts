import * as THREE from 'three';
import { light as show } from './shaders';
import { trafficAt, windowsAt } from '../lib/hour';

/** The light outside, shared by everything under the open sky. Nothing else may write these.
 *  setHour(h) takes hours and parts of an hour (18.35 is 18:21, the hour the app opens at) and moves the sun, the sky, the haze,
 *  the lamps, the lit windows and the exposure together. The sun stands where it stands over Addis Ababa in late December. */
const col = (r = 0, g = 0, b = 0) => ({ value: new THREE.Vector3(r, g, b) });
export const sky = {
  uHour: { value: 18.35 }, /** Towards the sun, in the scene of the cinema that is open. */ uSun: { value: new THREE.Vector3(-0.9, 0.05, 0.3) }, /** 0 by day, 1 once the street lamps are on. */ uLamp: { value: 1 },
  /** Share of windows with a light on. */ uLit: { value: 0.4 }, /** Share of the cars that are out. */ uTraffic: { value: 1 }, uSunC: col(), uTop: col(), uHor: col(), uGlow: col(), uCloudA: col(), uCloudB: col(), uExpo: { value: 1 }, uHaze: { value: 0.0009 }, uStar: { value: 0 },
};
const listeners = new Set<() => void>(); export const onHour = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
// height of the sun in degrees, then: sun, top of the sky, horizon, glow above the sun, lit cloud, cloud in shade, exposure, haze, share of lit windows, stars
const MOOD: number[][] = [
  [-18, 0, 0, 0, .0035, .006, .017, .020, .017, .019, 0, 0, 0, .026, .021, .022, .010, .010, .014, 1.75, .0009, .34, 1],
  [-10, 0, 0, 0, .011, .020, .068, .046, .044, .072, .10, .040, .018, .062, .046, .060, .020, .021, .036, 1.62, .0009, .50, .6],
  [-6, 0, 0, 0, .032, .070, .215, .125, .130, .190, .42, .150, .050, .240, .125, .120, .058, .058, .100, 1.42, .0009, .52, .12],
  [-3.6, 0, 0, 0, .062, .165, .390, .232, .272, .345, .92, .420, .150, .700, .330, .190, .110, .115, .185, 1.10, .0008, .40, 0],
  [-1, .10, .04, .01, .135, .290, .580, .480, .500, .540, 1.50, .72, .26, 1.35, .70, .42, .225, .205, .300, .78, .0008, .34, 0],
  [3, 4.6, 2.2, .72, .270, .470, .98, 1.15, .92, .74, 1.95, .98, .36, 2.5, 1.55, .92, .46, .42, .52, .48, .0008, .18, 0],
  [10, 7.0, 4.5, 2.45, .400, .740, 1.55, 1.75, 1.62, 1.45, 1.6, 1.0, .52, 3.6, 2.9, 2.25, .86, .84, .96, .38, .0008, .08, 0],
  [30, 10.2, 8.7, 6.9, .520, 1.02, 2.10, 2.05, 2.30, 2.55, .7, .6, .45, 4.8, 4.6, 4.3, 1.75, 1.85, 2.05, .30, .0005, .03, 0],
  [57, 11.4, 10.3, 8.9, .480, 1.00, 2.15, 1.95, 2.35, 2.75, .4, .4, .35, 5.2, 5.1, 4.95, 2.05, 2.2, 2.45, .27, .0004, .02, 0]];
const RAD = Math.PI / 180, LAT = 9.02 * RAD, DEC = -23.4 * RAD;
/** Height and compass bearing of the sun, in radians. Noon stands at 12:24 on the clock here. */
export function sunAt(h: number) {
  const t = (h - 12.4) * 15 * RAD, up = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(t)); return { up, at: Math.atan2(-Math.cos(DEC) * Math.sin(t), Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.sin(LAT) * Math.cos(t)) };
}
/** Direction of the sun in a scene whose +z looks along this bearing. */
export const sunIn = (h: number, bearing: number, out = new THREE.Vector3()) => { const { up, at } = sunAt(h), a = at - bearing; return out.set(-Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)); };
let bearing = 0; /** Which way the open cinema looks, as a compass bearing in radians. */
export function faceTo(b: number) { bearing = b; setHour(sky.uHour.value); }
export function setHour(h: number) {
  h = ((h % 24) + 24) % 24; sky.uHour.value = h; const e = sunAt(h).up / RAD; let i = 0; while (i < MOOD.length - 2 && e > MOOD[i + 1][0]) i++; const a = MOOD[i], b = MOOD[i + 1], f = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0]))), m = a.map((x, k) => x + (b[k] - x) * f);
  sunIn(h, bearing, sky.uSun.value); [sky.uSunC, sky.uTop, sky.uHor, sky.uGlow, sky.uCloudA, sky.uCloudB].forEach((u, k) => u.value.fromArray(m, 1 + k * 3)); sky.uExpo.value = m[19]; sky.uHaze.value = m[20]; sky.uLit.value = windowsAt(h); sky.uTraffic.value = trafficAt(h); sky.uStar.value = m[22]; sky.uLamp.value = Math.min(1, Math.max(0, (1.5 - e) / 3.5)); listeners.forEach((l) => l());
}

// ---- things every outdoor surface reads ------------------------------------
const noise = (() => { // soft noise that repeats: broad, middling, fine, and plain grain
  const N = 256, d = new Uint8Array(N * N * 4); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  [[4, 5], [16, 4], [64, 3], [256, 1]].forEach(([f0, oct], c) => { const a = new Float32Array(N * N); let w = 0.5, f = f0; for (let o = 0; o < oct && f <= N; o++, f *= 2, w *= 0.5) { const g = Float32Array.from({ length: f * f }, r), k = f / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * k, v = y * k, i = Math.floor(u), j = Math.floor(v); let p = u - i, q = v - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const i1 = (i + 1) % f, j1 = (j + 1) % f; a[y * N + x] += w * ((g[j * f + i] * (1 - p) + g[j * f + i1] * p) * (1 - q) + (g[j1 * f + i] * (1 - p) + g[j1 * f + i1] * p) * q); } } let lo = 9, hi = -9; a.forEach((x) => { lo = Math.min(lo, x); hi = Math.max(hi, x); }); a.forEach((x, i) => (d[i * 4 + c] = ((x - lo) / (hi - lo)) * 255)); });
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const world = { ...sky, uNoise: { value: noise as THREE.Texture }, uShade: { value: null as THREE.Texture | null }, uShadeM: { value: new THREE.Matrix4() }, uEnv: { value: null as THREE.Texture | null }, uGrain: { value: null as THREE.Texture | null }, uSite: { value: null as THREE.Texture | null }, uSigns: { value: null as THREE.Texture | null }, uClock: { value: 0 }, uFilm: show.uFilm };

export const OUTDOOR = /* glsl */ `
  uniform vec3 uSun, uSunC, uTop, uHor, uGlow; uniform float uExpo, uHaze, uLamp, uLit, uClock;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
  // the eye of a camera: soft shoulder, slight toe, bright colours burn towards white
  vec3 film(vec3 c){ c = max(c*uExpo, 0.); float l = dot(c, vec3(.27,.62,.11)); c = mix(c, vec3(l), smoothstep(.9, 7., l)*.55); c = clamp((c*(2.51*c + .03))/(c*(2.43*c + .59) + .14), 0., 1.); return mix(c*12.92, 1.055*pow(max(c, vec3(1e-5)), vec3(1./2.4)) - .055, step(.0031308, c)) + (hash(gl_FragCoord.xy) - .5)/255.; }
  vec3 unfilm(vec3 s){ vec3 y = min(s*s*(.36 + .62*s), .955); return (-(.59*y - .03) - sqrt(max((.59*y - .03)*(.59*y - .03) - 4.*(2.43*y - 2.51)*.14*y, 0.)))/(2.*(2.43*y - 2.51))/uExpo; }
  float west(vec3 v){ return .5 + .5*dot(normalize(v.xz + 1e-4), normalize(uSun.xz + 1e-4)); }
  vec3 heaven(vec3 v){ float y = max(v.y, 0.), w = west(v); return mix(uHor, uTop, 1. - exp(-y*3.4)) + uGlow*(w*w*w*exp(-y*6.) + .10*w*exp(-y*2.2)); }
  // colour of the open sky as a surface facing n sees it
  vec3 skylight(vec3 n){ float w = dot(n.xz, normalize(uSun.xz + 1e-4)); vec3 c = mix(uHor, uTop, .34 + .26*max(n.y, 0.)) + uGlow*(.13 + .20*max(w, 0.) + .06*w); return mix(c, c*vec3(1.05,.98,.88) + uSunC*max(uSun.y, 0.)*.085, clamp(.55 - n.y*.55, 0., 1.)); }
  // what all the lamps of a street together leave on everything near the ground
  vec3 bounce(vec3 w, vec3 n){ return vec3(.105,.074,.046)*uLamp*(.75 + .25*n.z - .25*n.y)*(.30 + .70*exp(-max(w.y, 0.)*.055)); }
  // how blurred a mirror image must be read so that it does not crawl on curved metal
  float calm(vec3 r, float k){ vec3 d = fwidth(r); return max(k, log2(max(d.x, max(d.y, d.z))*230. + 1e-4)); }
  vec3 mist(vec3 c, vec3 w){ vec3 v = w - cameraPosition; float d = length(v); v /= d; float f = 1. - exp(-pow(d*uHaze, 1.25)*exp(-max(w.y, 0.)*.004)); return mix(c, heaven(vec3(v.x, .03, v.z))*.92, f); }`;
const SHADE = /* glsl */ `uniform highp sampler2DShadow uShade; uniform mat4 uShadeM;
  float sunny(vec3 w, vec3 n){ float d = dot(n, uSun); if (d <= 0. || uSun.y < .005) return 0.; vec3 s = (uShadeM*vec4(w + n*(.10 + .16*(1. - d)), 1.)).xyz*.5 + .5; if (any(greaterThan(abs(s.xy - .5), vec2(.495)))) return d; return d*(texture(uShade, vec3(s.xy, s.z - .0004)) + texture(uShade, vec3(s.xy + vec2(.0003, .0004), s.z - .0004)))*.5; }`;

// ---- what things are made of -----------------------------------------------
export const GRAIN = ['plaster', 'concrete', 'asphalt', 'slabs', 'blocks', 'stone', 'soil', 'iron', 'wood'];
/** Colour, scan, metres one scan covers, roughness, metal, relief, wear, glow, kind and two numbers for it. */
export type Stuff = { c: string; t?: string; m?: number; r?: number; k?: number; n?: number; w?: number; glow?: number; kind?: number; a?: number; b?: number };
export const KIND = { plain: 0, panel: 1, slats: 2, rooms: 3, sign: 4, road: 5, pane: 6, lit: 7, shutter: 8, cover: 9, leaf: 10, paint: 11, cloth: 12, small: 13, people: 14, film: 15 };
const K = KIND; export const STUFF: Record<string, Stuff> = {
  white: { c: '#e8e6e0', t: 'plaster', m: 3.2, r: .72, w: .7 }, slab: { c: '#cfccc4', t: 'concrete', m: 3, r: .8, w: .65 }, panel: { c: '#dddcd7', r: .42, w: .55, kind: K.panel, a: 1.5, b: .75 }, louv: { c: '#1d1e22', r: .45, k: .4 }, louvb: { c: '#0b0c0e', r: .6 }, dark: { c: '#17191c', r: .38, k: .35, w: .3 }, metal: { c: '#a5a9ad', r: .34, k: .75, w: .35 },
  acp: { c: '#cdd3d8', r: .34, k: .12, w: .5, kind: K.panel, a: 1.22, b: .61 }, acpd: { c: '#8794a3', r: .34, k: .2, w: .5, kind: K.panel, a: 1.22, b: .61 }, acpw: { c: '#d9dbda', r: .36, w: .5, kind: K.panel, a: 1.6, b: 1.15 }, band: { c: '#c4ccd4', r: .32, k: .2, w: .55, kind: K.panel, a: 2.44, b: -.62 }, slats: { c: '#1d1917', r: .5, kind: K.slats }, seam: { c: '#33363b', r: .6 }, frame: { c: '#a9adb0', r: .4, k: .6 },
  win: { c: '#26323c', kind: K.rooms, a: 4, b: 3 }, wing: { c: '#22463f', kind: K.rooms, a: 2, b: 2 }, wind: { c: '#1c2024', kind: K.rooms, a: 2, b: 1 }, winc: { c: '#8a8c8c', kind: K.rooms, a: 3, b: 1 }, wint: { c: '#22487c', kind: K.rooms, a: 2, b: 2 }, sign: { c: '#ffffff', kind: K.sign },
  shopw: { c: '#ddd6ca', t: 'plaster', m: 3, r: .8 }, stone: { c: '#cfc8bb', t: 'stone', m: 2.6, r: .3, w: .3 }, counter: { c: '#b03420', r: .35 }, brass: { c: '#b98f45', r: .32, k: .85 }, roof: { c: '#8d8a84', t: 'concrete', m: 4, r: .95, w: 1.2 }, blue: { c: '#2a5f8e', r: .35, k: .4 }, glassb: { c: '#1d4a73', kind: K.pane },
  concrete: { c: '#9d9a93', t: 'concrete', m: 2.6, r: .9, w: 1 }, carpet: { c: '#6a2c39', r: 1 }, fabric: { c: '#bfb6a8', r: .95 }, wood: { c: '#8d5f3a', t: 'wood', m: 1.6, r: .5, w: .2 }, red: { c: '#b32c1e', r: .6 }, teal: { c: '#1f6c69', r: .9 }, navy: { c: '#223258', r: .85 }, mustard: { c: '#bf8a2b', r: .85 }, cream: { c: '#d8ccb4', r: .8 }, plum: { c: '#653b5d', r: .9 }, olive: { c: '#5f6940', r: .85 }, black: { c: '#121316', r: .4 }, paper: { c: '#e2dfd8', r: .8 },
  warm: { c: '#ffd9a8', glow: 3.4 }, warmsoft: { c: '#ffd3a0', glow: 1.6 }, cool: { c: '#e6f0ff', glow: 2.2 }, lamp: { c: '#ffe2ba', glow: 5 }, redl: { c: '#ff4a2e', glow: 1.7 }, screen: { c: '#7fb8ff', glow: 1.2 }, menu: { c: '#ffe2b6', glow: 1.3 }, tw: { c: '#4d4a45', kind: K.lit, a: 0 }, tc: { c: '#4d5056', kind: K.lit, a: 1 }, cove: { c: '#ffcb8e', glow: 2.6 }, green: { c: '#39d67a', glow: 1.4 },
  stucco: { c: '#efd9b6', t: 'plaster', m: 3.4, r: .9, w: .72 }, granite: { c: '#5d5a58', t: 'stone', m: 1.8, r: .4, w: .5 }, terra: { c: '#a4552f', r: .5, w: .6, kind: K.panel, a: 1.5, b: .75 }, gold: { c: '#b8893a', r: .32, k: .85 }, glasst: { c: '#0f6257', kind: K.pane },
  winb: { c: '#1f4a78', kind: K.rooms, a: 2, b: 1 }, wind2: { c: '#20262c', kind: K.rooms, a: 2, b: 1 }, acpg: { c: '#a9b0b6', r: .32, k: .25, w: .5, kind: K.panel, a: 1.5, b: .75 }, rend: { c: '#ebe7dc', t: 'plaster', m: 3.4, r: .9, w: .7 }, tan: { c: '#a8743f', r: .4, k: .25, w: .5, kind: K.panel, a: 1.5, b: .75 },
  film: { c: '#ffffff', kind: K.film },
  // the street
  road: { c: '#4a4a4b', t: 'asphalt', m: 3.4, r: .86, n: .9, kind: K.road }, walk: { c: '#97938c', t: 'slabs', m: 3.2, r: .82, n: .9, w: .8, kind: K.road, a: 1 }, blocks: { c: '#8b7f76', t: 'blocks', m: 2.4, r: .85, n: 1, w: .8, kind: K.road, a: 1 }, tact: { c: '#b8953a', t: 'slabs', m: 1.2, r: .8, n: .6, w: .9 }, kerb: { c: '#a9a69f', t: 'concrete', m: 2, r: .85, w: 1 }, kerbw: { c: '#d2d0c8', t: 'concrete', m: 2, r: .8, w: 1.4 }, kerbk: { c: '#26262a', t: 'concrete', m: 2, r: .8, w: 1.4 }, kerby: { c: '#c79a1f', t: 'concrete', m: 2, r: .8, w: 1.4 },
  paint: { c: '#d9d7cf', t: 'asphalt', m: 3.4, r: .7, kind: K.paint }, painty: { c: '#cf9f2c', t: 'asphalt', m: 3.4, r: .7, kind: K.paint }, soil: { c: '#7d4f33', t: 'soil', m: 2.6, r: 1, n: .8 }, grass: { c: '#5f6a34', t: 'soil', m: 1.7, r: 1, n: 1, kind: K.leaf }, ballast: { c: '#6d6862', t: 'soil', m: 1.4, r: 1, n: 1.4 }, rail: { c: '#8f9092', r: .3, k: .9 }, cover: { c: '#4b4742', r: .55, k: .5, kind: K.cover }, iron: { c: '#9a9c9c', t: 'iron', m: 2.4, r: .55, k: .25, n: 1, w: 1.2 }, rust: { c: '#7c4a30', t: 'iron', m: 2.4, r: .85, n: 1, w: 1.2 }, shutter: { c: '#6f8296', r: .5, k: .3, w: .8, kind: K.shutter }, pole: { c: '#5d5046', t: 'wood', m: .8, r: .95, w: .6 }, post: { c: '#d6d8d9', r: .4, k: .1, w: .5 }, postk: { c: '#1d2022', r: .45, k: .3, w: .4 }, postg: { c: '#1f5a3f', r: .5, w: .6 }, wire: { c: '#0c0c0d', r: .8 }, tarp: { c: '#2d5f9e', r: .75, kind: K.cloth }, tarpr: { c: '#a8322a', r: .75, kind: K.cloth }, tarpy: { c: '#c79a2c', r: .75, kind: K.cloth }, tarpg: { c: '#2f7a52', r: .75, kind: K.cloth }, tarpw: { c: '#c9c4b8', r: .75, kind: K.cloth }, goods: { c: '#ffffff', r: .7, kind: K.small }, bulb: { c: '#ffdca6', glow: 9, a: 1 }, bulbw: { c: '#f2f4ff', glow: 9, a: 1 }, basket: { c: '#a57a44', t: 'wood', m: .5, r: .9 }, tank: { c: '#15161a', r: .5, w: .6 }, rebar: { c: '#5b3a2a', r: .9 }, brick: { c: '#8f8a82', t: 'blocks', m: 3, r: .95, n: .6, w: 1 },
};
const NAMES = Object.keys(STUFF); const lin = (h: string) => new THREE.Color(h).toArray();
const table = (() => { const d = new Float32Array(NAMES.length * 16); NAMES.forEach((n, i) => { const s = STUFF[n], [r, g, b] = lin(s.c); d.set([r, g, b, s.t ? GRAIN.indexOf(s.t) : -1, 1 / (s.m ?? 1), s.r ?? .6, s.k ?? 0, s.n ?? 0.5, s.w ?? 0, s.glow ?? 0, s.glow ? 20 : s.kind ?? 0, s.a ?? 0, s.b ?? 0, 0, 0, 0], i * 16); }); const t = new THREE.DataTexture(d, NAMES.length * 4, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; })();
export const stuffId = (n: string) => { const i = NAMES.indexOf(n); return i < 0 ? 0 : i; };

/** Everything built: walls, frames, shop fittings, paving, kerbs, posts and stalls share this one material, so they are drawn in very few steps. */
export function built(o: { light: { value: THREE.Texture | null }; fade?: { value: number }; planar?: boolean; gone?: { uId: THREE.IUniform; uGone: THREE.IUniform } }) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { ...(o.fade && { FADE: 1 }), ...(o.planar && { PLANAR: 1 }), ...(o.gone && { GONE: 1 }) }, uniforms: { ...world, uStuff: { value: table }, uLight: o.light, uFade: o.fade ?? { value: 1 }, ...(o.gone && { uId: o.gone.uId, uGone: o.gone.uGone }) },
    vertexShader: `flat varying float G; uniform float uId[16], uGone[16]; attribute float tag; attribute float mid; attribute vec2 uv1; uniform highp sampler2D uStuff; varying vec3 w, n; varying vec2 vT, vL; flat varying vec4 A, B, C; flat varying float D;
      void main(){ int i = int(mid + .5)*4; A = texelFetch(uStuff, ivec2(i, 0), 0); B = texelFetch(uStuff, ivec2(i + 1, 0), 0); C = texelFetch(uStuff, ivec2(i + 2, 0), 0); D = texelFetch(uStuff, ivec2(i + 3, 0), 0).x; vec4 p = modelMatrix*vec4(position, 1.); w = p.xyz; n = normal; vT = uv; G = 0.;
        #ifdef GONE
        for (int j = 0; j < 16; j++) if (abs(uId[j] - tag) < 3e-6) G = uGone[j];
        #endif
        #ifdef PLANAR
        vL = vec2((p.x + 88.)/176., (p.z + 62.)/144.);
        #else
        vL = uv1;
        #endif
        gl_Position = projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `flat varying float G; varying vec3 w, n; varying vec2 vT, vL; flat varying vec4 A, B, C; flat varying float D; uniform sampler2D uLight, uNoise, uSigns, uFilm; uniform highp sampler2DArray uGrain; uniform samplerCube uEnv; uniform float uFade; ${OUTDOOR} ${SHADE} ${ROOM}
      float line(float x, float w_, float p){ float d = abs(fract(x + .5) - .5); return 1. - smoothstep(w_, w_ + p, d); } // p: how much of a period one pixel covers
      void main(){
        #ifdef GONE
        if (G > .004 && hash(floor(gl_FragCoord.xy)) < G*1.02) discard;
        #endif
        #ifdef FADE
        if (hash(floor(gl_FragCoord.xy)) > uFade) discard;
        #endif
        vec3 v = normalize(w - cameraPosition), N = normalize(n); if (dot(N, v) > 0.) N = -N; int kind = int(C.z + .5); vec3 a = A.rgb, glow = vec3(0.); float rough = B.y, metal = B.z, wear = C.x, F0 = .04; vec2 px = fwidth(vT), pw = vec2(fwidth(w.x) + fwidth(w.z), fwidth(w.y)) + 1e-4; float far = length(w - cameraPosition);
        vec4 L = texture2D(uLight, vL); L *= L; vec3 lamps = L.rgb*16.; float open = L.a*1.25;
        #ifdef PLANAR
        { vec2 e_ = abs(vL - .5); float out_ = smoothstep(.40, .495, max(e_.x, e_.y)); lamps = mix(lamps, vec3(.34,.235,.13)*uLamp*(.35 + 1.3*texture2D(uNoise, w.xz*.0085).r), out_); open = mix(open, 1., out_); } float rise = clamp(w.y, 0., 30.); lamps *= exp(-rise*.05); open = mix(open, 1., 1. - exp(-rise*.6))*(N.y > .5 ? 1. : N.y < -.5 ? .30 : .55);
        #endif
        vec3 T = abs(N.y) > .7 ? vec3(1.,0.,0.) : normalize(cross(vec3(0.,1.,0.), N)), U = cross(N, T);
        float along = dot(w, T); vec4 n1 = texture2D(uNoise, abs(N.y) > .7 ? w.xz*.043 : vec2(along*.05, w.y*.05)), n2 = texture2D(uNoise, abs(N.y) > .7 ? w.xz*.31 : vec2(along*.33, w.y*.021 + n1.r*.05));
        vec4 g = vec4(.5,.5,.7071,.5); if (A.w > -.5) { g = texture(uGrain, vec3(vT*B.x, A.w)); a *= mix(1., 2.*g.b*g.b, .72); rough = clamp(rough + (g.a - .5)*.5, .05, 1.); vec2 d = (g.rg*2. - 1.)*B.w; N = normalize(N + T*d.x + U*d.y); }
        if (glowing(C.y)) { a = C.w > .5 ? A.rgb*.7*(1. - uLamp) : vec3(0.); glow = A.rgb*C.y*(C.w > .5 ? uLamp : 1.); }
        else if (kind == 1) { // metal panels: joints, each panel a shade of its own; b < 0 gives broad stripes, light and dark
          vec2 cell = vec2(vT.x/C.w, vT.y/abs(D)), id = floor(cell), pp = vec2(px.x/C.w, px.y/abs(D)); float j = max(line(cell.x, .006, pp.x), line(cell.y, .010, pp.y)); float h_ = hash(id);
          if (C.w < 1.3 || D < 0.) { float s = step(.5, fract(id.y*.5)); float b_ = mix(s, .5, smoothstep(.35, .9, pp.y)); a *= mix(1.12, .66, b_); a = mix(a, a*vec3(.92,.98,1.10), b_); } a *= .95 + .09*h_; a *= 1. - .55*j*clamp(1.2 - pp.y*1.5, .3, 1.); N = normalize(N + (T*(h_ - .5) + U*(fract(h_*7.) - .5))*.022); }
        else if (kind == 2) { // bars in front of dark windows
          float q = w.y/.20, p = pw.y/.20, f = fract(q), fine = 1. - smoothstep(.25, .8, p); float bar = smoothstep(.0, .06 + p, f)*smoothstep(.62 + p, .56, f); bar = mix(.6, bar, fine); vec2 in_ = vec2(along + dot(v, T)/max(-dot(v, N), .25)*1.2, w.y + v.y/max(-dot(v, N), .25)*1.2); vec2 c = vec2(in_.x/8.0 + .5, in_.y/4.4); vec2 q2 = abs(fract(c) - .5); float win = step(q2.x, .40)*step(q2.y, .33); vec2 g2 = abs(fract(c*vec2(6.6, 3.6)) - .5); float mu = max(smoothstep(.44, .47, g2.x), smoothstep(.40,.44, g2.y)); float on = step(1. - uLit*.95, hash(floor(c) + 4.));
          vec3 back = mix(vec3(.010), mix(vec3(.030,.036,.045), vec3(.30,.185,.085)*uLamp*(.25 + .5*fract(c.y)) , on), win)*(1. - .85*mu*win); N = normalize(N + vec3(0., (f - .30)*2.4*bar*fine, 0.)); a = a*(.75 + .8*bar*fine)*(.9 + .2*hash(vec2(floor(along/3.05), floor(q/12.)))); a *= 1. - .5*line(along/3.05, .004, pw.x/3.05); glow = back*(1. - bar)*(win > .5 ? 1. : .5); a *= mix(.35, 1., bar); }
        else if (kind == 3) { vec2 cell = vT, m = vec2(C.w, D); vec3 r = vec3(dot(v, T), v.y, max(-dot(v, N), .05)); float seen; glow = room(cell, r, floor(w.y*.01), skylight(N)*open, seen); a = vec3(.004); vec2 q = cell*m, p = px*m; float mu = max(line(q.x, .035, p.x), line(q.y, .030, p.y)), sp = 1. - smoothstep(.10, .10 + px.y, fract(cell.y)); // a dark band of glass hides every floor
          float tint = max(A.r, max(A.g, A.b)); vec3 hue = A.rgb/tint; glow *= mix(vec3(1.), hue, .55)*(1. - .92*sp); F0 = .09 + .25*smoothstep(.05, .22, A.b - A.r); a = mix(a, vec3(.06), mu); glow *= 1. - mu; rough = mix(.03, .4, mu); metal = 0.; vec2 b_ = floor(q); N = normalize(N + (T*(hash(b_) - .5) + U*(hash(b_ + 9.) - .5))*.014); wear = .15; F0 = mix(F0, .04, mu); }
        else if (kind == 4) { vec4 s = texture2D(uSigns, vec2((mod(floor(vT.x + .0001), 4.) + fract(vT.x))/4., 1. - (floor(floor(vT.x + .0001)/4.) + 1. - fract(vT.y*.999))/12.)); a = s.rgb*s.rgb; float box_ = step(.45, hash(vec2(floor(vT.x), 3.))); glow = a*(box_*1.5 + .12)*uLamp; a *= .85; rough = .4; wear = .4; }
        else if (kind == 5) { // asphalt with patches, oil and dust; paving with worn joints
          vec2 p = w.xz; float dust = smoothstep(.42, .80, n1.g*.55 + n1.r*.55);
          if (C.w < .5) { vec2 q = p/vec2(7.3, 4.1) + 3.7, id = floor(q); float h_ = hash(id); vec2 e = abs(fract(q) - .5 - (vec2(hash(id + 1.), hash(id + 2.)) - .5)*.4)/vec2(.12 + .16*fract(h_*9.), .14 + .15*fract(h_*5.)) + (n2.g - .5)*.10; float patch_ = step(.52, h_)*(1. - smoothstep(.97, 1.03, max(e.x, e.y))), rim = step(.52, h_)*smoothstep(.10, .0, abs(max(e.x, e.y) - 1.));
            a = mix(a, a*(h_ > .8 ? 1.35 : .62), patch_*.85); a *= 1. - .35*rim; float oil = smoothstep(.66, .90, n2.r)*smoothstep(.45, .7, n1.g); a *= 1. - .5*oil; rough -= .28*oil; a = mix(a, vec3(.23,.165,.115)*(.7 + .5*g.b), dust*.42); a *= .82 + .36*n1.b; }
          else { a *= .80 + .4*n1.g; a = mix(a, vec3(.27,.19,.13), dust*.30*n2.g*2.); float gum = smoothstep(.83, .87, texture2D(uNoise, p*1.3).g); a *= 1. - .25*gum; }
          wear = 0.; }
        else if (kind == 6) { vec2 cell = vec2(along/1.5, w.y/3.5); vec3 r = vec3(dot(v, T), v.y, max(-dot(v, N), .05)); float seen; glow = room(vec2(along/3., w.y/3.5), r, 3., skylight(N)*open, seen)*mix(vec3(1.), A.rgb/max(A.r, max(A.g, A.b)), .7)*.6; a = vec3(.004); rough = .03; F0 = .22; vec2 b_ = floor(cell); N = normalize(N + (T*(hash(b_) - .5) + U*(hash(b_ + 9.) - .5))*.016); wear = .1; }
        else if (kind == 7) { open = max(open, .7); vec3 r = vec3(dot(v, T), v.y, max(-dot(v, N), .05)); float seen; vec2 c = vec2(along/3., w.y/3.5); seen = hash(vec2(floor(c.x), 3.)); glow = room(c, r, 3. + step(seen, uLit*1.35)*100., skylight(N)*open*1.6, seen)*.62; if (C.w > .5) glow *= vec3(.80,.95,1.2); a = vec3(.004); rough = .03; F0 = .24; wear = .1; }
        else if (kind == 8) { float q = vT.y/.085, p = px.y/.085, f = fract(q); N = normalize(N + vec3(0., (f - .5)*1.1*(1. - smoothstep(.25, .8, p)), 0.)); a *= 1. - .35*smoothstep(.85, 1., f)*(1. - smoothstep(.2, .7, p)); float tag = hash(floor(w.xz*.3)); a = mix(a, a.brg, step(.55, tag)); a = mix(a, vec3(.33,.31,.29), step(.8, tag)*.8); }
        else if (kind == 9) { vec2 q = vT*2. - 1.; float r_ = length(q); if (r_ > 1.) discard; vec2 k = abs(fract(q*4.) - .5); a *= mix(.55, 1.25, smoothstep(.1, .16, min(k.x, k.y)))*(r_ > .84 ? .5 + step(.90, r_)*1.2 : 1.); }
        else if (kind == 10) { float dry = smoothstep(.35, .7, n1.g); a = mix(a, vec3(.27,.20,.10), dry*.75)*(.55 + .9*n2.b); a = mix(a, vec3(.20,.115,.07), smoothstep(.62,.8, n2.g)*.8); wear = 0.; }
        else if (kind == 11) { float worn = smoothstep(.40, .66, n2.b*.45 + n2.g*.35 + g.b*.25); a = mix(vec3(.075), a, 1. - worn*.75); a *= .8 + .3*n1.g; wear = 0.; }
        else if (kind == 12) { float s = fract(atan(vT.y, vT.x)*1.2732); a = mix(a, vec3(.62,.60,.55), step(.5, hash(floor(w.xz*.11) + 5.))*step(.5, s)); glow = a*skylight(vec3(0.,1.,0.))*.16 + a*uSunC*max(uSun.y, 0.)*.10; a *= .7 + .5*n2.g; }
        else if (kind == 13) { vec3 h_ = .5 + .5*cos(6.283*(hash(floor(vT)) + vec3(0.,.31,.62))); float k_ = hash(floor(vT) + 7.); a = mix(h_*h_, vec3(.75,.72,.66), step(.7, k_)); a *= .30 + .55*k_; }
        else if (kind == 15) { open = max(open, .8); float k_ = floor(vT.x); vec2 q = vec2(fract(vT.x), vT.y); vec2 e = smoothstep(vec2(0.), vec2(.03, .02) + px, min(q, 1. - q)); float z_ = mix(.55, 1., fract(k_*.618 + .3)); glow = texture2D(uFilm, vec2(.30 + .40*fract(k_*.382 + .1) + (q.x - .5)*.25*z_, .04 + (1. - z_)*.6*.92 + q.y*.92*z_)).rgb; glow *= glow*e.x*e.y; a = glow*.8*(1. - uLamp) + .02; glow *= mix(.30, 1.3, uLamp); rough = .08; }
        // rain and dust: dark runs down walls, splashes at the foot, soot on what faces the sky
        if (wear > .001) { float side_ = 1. - abs(N.y); float run = smoothstep(.40, .86, n2.r*.62 + n1.g*.42), foot = exp(-max(w.y, 0.)*1.5)*(.4 + n2.g), blot = smoothstep(.55, .85, n1.r); a *= 1. - wear*(.42*run*side_ + .16*blot + .30*max(N.y, 0.)*n1.g); a = mix(a, vec3(.20,.135,.09), clamp(foot*wear*.42*side_, 0., .7)); rough = min(1., rough + .15*run*wear); }
        float sun = sunny(w, normalize(n)*sign(-dot(n, v))); sun *= max(0., 1. + 1.6*(dot(N, uSun) - dot(normalize(n)*sign(-dot(n, v)), uSun))); 
        vec3 day = skylight(N)*open, lit = day + uSunC*sun + lamps + bounce(w, N)*(.25 + .75*open); vec3 c = a*(1. - metal)*lit + glow;
        vec3 r = reflect(v, N); float nv = max(-dot(N, v), 0.), fr = F0 + (1. - F0)*pow(1. - nv, 5.)*(1. - rough*.85); vec3 spec = unfilm(textureLod(uEnv, vec3(-r.x, r.yz), calm(r, rough*7.)).rgb); float shut = clamp(open*1.7 + dot(lamps, vec3(.2)), 0., 1.);
        c += spec*mix(vec3(fr), a, metal)*shut*(1. - rough*rough*.7); if (uSun.y > 0.) { float s = pow(max(dot(r, uSun), 0.), mix(900., 12., sqrt(rough))); c += uSunC*s*sun*mix(vec3(fr), a, metal)*mix(8., .5, sqrt(rough)); }
        gl_FragColor = vec4(film(mist(c, w)), 1.); }`.replace('glowing(C.y)', 'C.y > 0.') });
}
/** A look into a room through a window: back wall, side walls, floor, ceiling with its lamps, a curtain, somebody or some furniture. */
export const ROOM = /* glsl */ `
  vec3 room(vec2 cell, vec3 r, float seed, vec3 day, out float on){ vec2 id = floor(cell), p = fract(cell); bool force = seed > 50.; float h1 = hash(id + seed), h2 = hash(id*1.7 + seed + 5.), h3 = hash(id*2.3 + seed + 11.); on = force ? 1. : step(1. - uLit, h1);
    vec3 d = vec3(r.xy, r.z*.72); vec3 t = vec3((d.x > 0. ? 1. - p.x : p.x)/max(abs(d.x), 1e-4), (d.y > 0. ? 1. - p.y : p.y)/max(abs(d.y), 1e-4), 1./d.z); float m = min(t.x, min(t.y, t.z)); vec3 h = vec3(p, 0.) + d*m; // where the eye lands
    vec3 wall = mix(vec3(.62,.56,.47), h2 < .3 ? vec3(.42,.52,.56) : h2 < .5 ? vec3(.60,.44,.32) : vec3(.66,.64,.58), .8), c = wall; float lamp = 0.;
    if (m == t.y) { if (d.y > 0.) { c = vec3(.72); vec2 l = abs(vec2(fract(h.x*2.) - .5, h.z - .45)); lamp = step(l.x, .30)*step(l.y, .10); } else c = vec3(.20,.15,.11); }
    else { float x = m == t.z ? h.x : h.z; float un = step(h.y, .18 + .34*hash(vec2(floor(x*5.), h1*91.)))*step(.25, h3); c = mix(c, vec3(.10,.075,.06) + .12*vec3(hash(vec2(floor(x*5.), h2)), h3, h2)*.8, un); if (h3 > .55) { vec2 b = abs(vec2(x - .5, h.y - .62)); c = mix(c, vec3(.12,.10,.08) + .3*mix(vec3(h1), vec3(h1, h2, h3), .4)*vec3(1.,.9,.75), step(b.x, .16)*step(b.y, .11)); } }
    vec3 tint = h2 < .62 ? vec3(1.,.72,.42) : h2 < .86 ? vec3(1.,.90,.74) : vec3(.84,.94,1.); float fall = 1.15 - .5*h.z; vec3 e = c*tint*(.40 + .60*h.y)*fall*(.45 + .7*h3)*on + tint*lamp*3.2*on; e += c*day*(.34*(1. - h.z*.8))*(1. - on*.4);
    float cw = h3 < .5 ? .10 + .34*h2 : 0., cl = min(p.x + d.x*.05/d.z, 1. - p.x - d.x*.05/d.z); if (cl < cw) { float f = .72 + .28*sin((p.x + d.x*.05/d.z)*90.); vec3 k = mix(vec3(.70,.64,.54), vec3(.50,.34,.28), step(.6, h1)); e = k*f*(day*.55 + tint*.34*on); }
    if (h2 > .80 && p.y > 1. - .75*fract(h1*7.)) e = vec3(.62,.60,.55)*(.86 + .14*sin(p.y*150.*step(fwidth(p.y)*150., 2.)))*(day*.6 + tint*.42*on); return e; }`;
/** Clear glazing over a real interior: mirrors the street, more at a glance, with its thin frames drawn in. */
export function clear(o: { fade: { value: number }; lv: number }) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...world, uFade: o.fade, uLv: { value: o.lv } }, vertexShader: 'attribute float mid; flat varying float K; varying vec3 w, n; varying vec2 vT; void main(){ K = mid; vT = uv; w = (modelMatrix*vec4(position,1.)).xyz; n = normal; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `flat varying float K; varying vec3 w, n; varying vec2 vT; uniform float uFade, uLv; uniform samplerCube uEnv; uniform sampler2D uNoise; ${OUTDOOR} void main(){ vec3 v = normalize(w - cameraPosition), N = normalize(n); if (dot(N, v) > 0.) N = -N; vec2 b = floor(K > .5 ? vT : vec2(w.x + w.z, w.y)/vec2(1.6, 2.6)); vec3 N2 = normalize(N + vec3(hash(b) - .5, hash(b + 5.) - .5, hash(b + 9.) - .5)*.014); vec3 r = reflect(v, N2); float f = .075 + .85*pow(1. - abs(dot(v, N)), 4.); vec4 g = texture2D(uNoise, vec2(w.x + w.z, w.y)*.22);
      vec3 c = unfilm(textureLod(uEnv, vec3(-r.x, r.yz), calm(r, .5)).rgb)*f + skylight(N)*g.g*.012; float a = f + .02*g.g; if (uSun.y > 0.) c += uSunC*pow(max(dot(r, uSun), 0.), 700.)*3.; if (K > .5 && K < 1.5) { vec2 q = abs(fract(vT + .5) - .5), p = fwidth(vT); float m = max(1. - smoothstep(.022, .022 + p.x, q.x), 1. - smoothstep(.018, .018 + p.y, q.y)); c = mix(c, vec3(.30,.31,.32)*(skylight(N)*.5 + .12*uLamp), m); a = mix(a, 1., m); } float k = w.y > uLv ? uFade : 1.; vec3 o = film(c/max(a, .04)); gl_FragColor = vec4(o, a*k); }` });
}

/** Things that stand or move in the open: cars, people, trees. Light on the ground tells them how bright their spot is. */
export function thing(kind: 'car' | 'body' | 'tree' | 'doll', maps: { map?: THREE.Texture; mask?: THREE.Texture; glow?: THREE.Texture }) {
  const car = kind === 'car', tree = kind === 'tree', body = kind === 'body', doll = kind === 'doll';
  return new THREE.ShaderMaterial({ side: car ? THREE.FrontSide : THREE.DoubleSide, uniforms: { ...world, map: { value: maps.map ?? null }, mask: { value: maps.mask ?? null }, lamps: { value: maps.glow ?? null } },
    vertexShader: `${car || body ? 'attribute vec3 dye; varying vec3 vDye;' : ''} ${tree || doll ? 'attribute vec4 color; varying vec4 vC;' : ''} varying vec3 w, n, at; varying vec2 vT; varying float hgt; uniform float uClock;
      void main(){ vec3 p = position; mat4 m = modelMatrix; 
      #ifdef USE_INSTANCING
        m = m*instanceMatrix;
      #endif
        at = m[3].xyz; hgt = position.y; ${tree ? 'float s = color.g*smoothstep(1.5, 7., p.y); p.x += (sin(uClock*1.1 + at.x + p.y*1.3)*.06 + sin(uClock*2.7 + p.z*2. + at.z)*.018)*s; p.z += cos(uClock*.9 + at.x*2.)*.05*s; vC = color;' : doll ? 'vC = color;' : 'vDye = dye;'}
        vec4 q = m*vec4(p, 1.); w = q.xyz; n = mat3(m)*normal; vT = uv; gl_Position = projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `${car || body ? 'varying vec3 vDye;' : ''} ${tree || doll ? 'varying vec4 vC;' : ''} varying vec3 w, n, at; varying vec2 vT; varying float hgt; uniform sampler2D map, mask, lamps, uSite; uniform samplerCube uEnv; ${OUTDOOR} ${SHADE}
      void main(){ vec3 v = normalize(w - cameraPosition), N = normalize(n); if (!gl_FrontFacing) N = -N; vec3 a, glow = vec3(0.); float rough = .85, metal = 0., soft = 0., own = 1.;
        ${car ? `vec4 t = texture2D(map, vT); vec3 m = texture2D(mask, vT).rgb; float idle = step(1.5, vDye.r); a = t.rgb*mix(vec3(1.), vDye - vec3(idle*2., 0., 0.), step(.5, m.r)*step(.35, t.r)); rough = m.g; metal = m.b*.9; glow = texture2D(lamps, vT).rgb*(.12 + 5.*uLamp)*(1. - idle*.985); own = mix(.35, 1., smoothstep(.0, .8, hgt)); if (m.r > .5) { rough = .22; a *= .92; } float du = exp(-hgt*2.6)*.5 + .06; a = mix(a, vec3(.24,.17,.12), du*(1. - metal)*step(.1, m.g + step(.5, m.r)));`
          : body ? `vec4 t = texture2D(map, vT); if (t.a < .5) discard; a = t.rgb; float lum = dot(a, vec3(.3,.6,.1)); if (hgt < 1.38 && !(a.r > a.b*1.9 && lum < .20 && lum > .02)) a = mix(a, lum*vDye*2.0, .72); soft = .25; own = mix(.75, 1.25, smoothstep(0., .9, hgt));`
          : tree ? `own = mix(.42, 1.08, vC.r); if (vC.g < .5) a = vC.b > .5 ? vec3(.42,.40,.37) : vec3(.16,.115,.08); else { vec4 t = texture2D(map, vT); vec2 tx = fwidth(vT)*1024.; if (t.a < mix(.42, .20, clamp(log2(max(tx.x, tx.y))*.25, 0., 1.))) discard; a = t.rgb*(1.05 + .55*vC.b); if (fract(at.x*.371) > .72 && a.g > a.r*.9 && hgt > 2.) a = mix(a, vec3(.36,.22,.70)*(a.g*3. + .06), .8); soft = .75; }`
          : `if (vC.g > .2 && vC.g < .3) discard; a = vec3(.80,.77,.72); if (vC.g > .4) { vec3 dy = .5 + .5*cos(6.283*(fract(at.x*.73 + at.y*.31) + vec3(.0,.28,.61))); a = mix(dy*dy*.6 + .03, vec3(.76,.70,.60), step(.72, fract(at.x*1.9))); } rough = .5;`}
        vec2 s = vec2((w.x + 88.)/176., (w.z + 62.)/144.); vec4 L = texture2D(uSite, s); L *= L; if (any(greaterThan(abs(s - .5), vec2(.5)))) L = vec4(vec3(.0212,.0147,.0081)*uLamp, .8); vec3 lamp = L.rgb*16.; float open = min(L.a*1.25 + .10, 1.);
        ${doll ? 'lamp = vec3(.95,.80,.58); open = .16;' : 'vec2 e = vec2(2.2/176., 2.2/144.); vec3 lx = texture2D(uSite, s + e*N.xz).rgb; lamp = mix(lamp, lx*lx*16., .5)*(.55 + .25*N.y)*exp(-max(w.y - 2., 0.)*.06);'}
        ${body ? 'bool within = at.y > 4.; if (within) { lamp = vec3(1.25,1.04,.78)*(.72 + .38*N.y); open = .14; } // the entrance floor has its own lamps' : ''}
        float d = dot(N, uSun); float sun = sunny(w, d < 0. && soft > .5 ? -N : N); ${body ? 'if (within) sun = 0.;' : ''} ${body || tree ? 'sun = mix(sun, sun*.55 + .12*step(.005, uSun.y), soft*step(d, 0.));' : ''}
        vec3 lit = skylight(N)*open*(${tree ? '.62 + .30*N.y' : '.56 + .44*N.y'}) + uSunC*sun*own + lamp + bounce(w, N)*open; vec3 c = a*(1. - metal)*lit*own + glow; ${tree ? 'if (vC.g > .5) c += a*uSunC*max(dot(v, uSun), 0.)*.30*step(.005, uSun.y)*own; ' : ''}
        ${tree ? '' : 'vec3 r = reflect(v, N); float fr = .04 + .96*pow(1. - max(-dot(N, v), 0.), 5.)*(1. - rough*.9); vec3 spec = unfilm(textureLod(uEnv, vec3(-r.x, r.yz), calm(r, rough*7.)).rgb); c += spec*mix(vec3(fr), max(a, vec3(.35)), metal)*min(1., open + .3)*own*(1. - rough*.6);'} ${car ? 'if (uSun.y > 0.) c += uSunC*pow(max(dot(r, uSun), 0.), 260.)*3.*sun*(1. - rough);' : ''}
        gl_FragColor = vec4(film(mist(c, w)), 1.); }` });
}

/** The sky: colour from the hour, clouds lit by the sun wherever it stands, the first stars, and the true line of the hills. */
export function heavens(ridge: THREE.Texture, r = 1400) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...world, ridge: { value: ridge } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z = gl_Position.w*.99999; }',
    fragmentShader: `varying vec3 d; uniform sampler2D ridge, uNoise; uniform vec3 uCloudA, uCloudB; uniform float uStar; ${OUTDOOR}
      float land(float x){ float i = floor(x), f = fract(x); return mix(texelFetch(ridge, ivec2(int(mod(i,360.)),0), 0).r, texelFetch(ridge, ivec2(int(mod(i+1.,360.)),0), 0).r, f*f*(3.-2.*f)); }
      float cloud(vec2 q){ float a = texture2D(uNoise, q*.045 + .13).r, b = texture2D(uNoise, q*.11 + a*.05).g, c = texture2D(uNoise, q*.13 + 7.3).b; return a*.62 + b*.34 + c*.13; }
      void main(){ vec3 v = normalize(d), c = heaven(v); float an = atan(v.x, -v.z), w = west(v); c += uSunC*(.10*pow(max(dot(v, uSun), 0.), 90.) + .05*pow(max(dot(v, uSun), 0.), 9.)) + uSunC*30.*smoothstep(.99992, .99997, dot(v, uSun));
        vec2 q = v.xz/(max(v.y, 0.) + .10), s = normalize(uSun.xz + 1e-4); q = vec2(dot(q, vec2(.86,.5)), dot(q, vec2(-.5,.86))*1.5) + vec2(uClock*.006, 0.); vec2 to = vec2(dot(s, vec2(.86,.5)), dot(s, vec2(-.5,.86))*1.5);
        float k = cloud(q), k2 = cloud(q + to*.55), body = smoothstep(.50, .76, k)*smoothstep(.015, .10, v.y), edge = clamp((k - k2)*5. + .42 + .25*w*(1. - max(uSun.y, 0.)), 0., 1.); vec3 lit = mix(uCloudB, uCloudA*(.35 + .75*w), edge) + uSunC*.05*pow(max(dot(v, uSun), 0.), 12.); c = mix(c, lit, body*(.86 - .30*smoothstep(.7, 1., k)*0.));
        vec2 sp = v.xz/(v.y + .35)*70., sf = floor(sp); c += uStar*step(.985, hash(sf))*smoothstep(.13, .03, length(fract(sp) - .5))*smoothstep(.12, .6, v.y)*(1. - body)*vec3(.6,.65,.8)*.35*(.7 + .3*sin(uClock*1.7 + hash(sf + 3.)*40.));
        float deg = an*57.29578 + 360., e = land(deg) + (texture2D(uNoise, vec2(deg*.021, .5)).g - .5)*.004, px = fwidth(v.y) + .0004; vec3 hill = mix(heaven(vec3(v.x, .02, v.z)), skylight(vec3(0.,1.,0.))*vec3(.10,.12,.09), exp(-max(e - v.y, 0.)*0.)*.42); if (uLamp > 0.) { vec2 h = vec2(deg*2.6, v.y*900.), hf = floor(h); hill += step(.93, hash(hf))*smoothstep(.3, .05, length(fract(h) - .5))*vec3(1.,.72,.40)*.22*uLamp*smoothstep(e, e - .02, v.y); }
        c = mix(c, hill, smoothstep(px, -px, v.y - e)); gl_FragColor = vec4(film(c), 1.); }` })); m.frustumCulled = false; m.renderOrder = 4; /* after everything that hides it */ return m;
}

// ---- sheets mixed once, when a cinema opens ----------------------------------
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), alone = new THREE.Scene(); quad.frustumCulled = false; alone.add(quad);
function paintTo(r: THREE.WebGLRenderer, t: THREE.WebGLRenderTarget, m: THREE.Material, layer = 0) { quad.material = m; const auto = r.autoClear; r.autoClear = true; r.setRenderTarget(t, layer); r.render(alone, flatCam); r.setRenderTarget(null); r.autoClear = auto; }
/** Open sky and lamp light in one sheet. The ground also gets the pools of its street lamps and the soft dark under whatever stands on it. */
export function mix2(r: THREE.WebGLRenderer, open: THREE.Texture, lamps: THREE.Texture, size: number, ground?: { posts: number[][]; feet: number[][] }) {
  const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 }); const P = 24, F = 96, posts = new Array(P).fill(0).map((_, i) => new THREE.Vector4(...((ground?.posts[i] ?? [0, 0, 0, 0]) as [number, number, number, number]))), feet = new Array(F).fill(0).map((_, i) => new THREE.Vector4(...((ground?.feet[i] ?? [1e4, 0, 1, 1]) as [number, number, number, number])));
  const m = pass(`varying vec2 v; uniform sampler2D a, b; ${ground ? `uniform vec4 posts[${P}], feet[${F}];` : ''} void main(){ vec3 l = texture2D(b, v).rgb; l *= l; float o = texture2D(a, v).r; o *= o; ${ground ? `vec2 p = v*vec2(176., 144.) - vec2(88., 62.); for (int i = 0; i < ${P}; i++) { float h = 7., d2 = dot(p - posts[i].xy, p - posts[i].xy); l += (posts[i].w > .5 ? vec3(.92,.96,1.1) : vec3(1.,.66,.30))*posts[i].z*(pow(h*h/(h*h + d2), 2.2)*1.5 + .10*exp(-d2/500.))/16.; } float k = 1.; for (int i = 0; i < ${F}; i++) { vec2 q = abs(p - feet[i].xy) - feet[i].zw; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); k *= 1. - .62*exp(-max(d + .12, 0.)*2.2); } o *= k; l *= mix(k, 1., .3);` : ''} gl_FragColor = vec4(sqrt(l), sqrt(o)); }`, { a: { value: open }, b: { value: lamps }, posts: { value: posts }, feet: { value: feet } });
  paintTo(r, t, m); m.dispose(); return t;
}
/** All scans of walls and ground in one stack: shape, tone and roughness of each. */
export function stack(r: THREE.WebGLRenderer, scans: { n: THREE.Texture; g: THREE.Texture }[], size: number) {
  const t = new THREE.WebGLArrayRenderTarget(size, size, scans.length, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 } as THREE.RenderTargetOptions); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
  scans.forEach((s, i) => { const m = pass('varying vec2 v; uniform sampler2D n, g; void main(){ vec2 u = vec2(v.x, v.y); gl_FragColor = vec4(texture2D(n, u).rg, texture2D(g, vec2(u.x, u.y*.5 + .5)).r, texture2D(g, vec2(u.x, u.y*.5)).r); }', { n: { value: s.n }, g: { value: s.g } }); paintTo(r, t as unknown as THREE.WebGLRenderTarget, m, i); m.dispose(); }); world.uGrain.value = t.texture; return t;
}

/** The shadow of the sun and the mirror image of the street, drawn again only when the hour or the building has changed. */
export class Mirror {
  shade = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: true, format: THREE.RedFormat }); cam = new THREE.OrthographicCamera(-78, 78, 78, -78, 1, 420); casters: { o: THREE.Object3D; m?: THREE.Material }[] = []; private solid = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); private stale = true; private face = 6; private off: () => void; private eyes: THREE.CubeCamera; private seen = -9;
  constructor(private r: THREE.WebGLRenderer, public cube: THREE.WebGLCubeRenderTarget, at: THREE.Vector3, layer: number) {
    const d = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.shade.depthTexture = d; r.initRenderTarget(this.shade); world.uShade.value = d; world.uEnv.value = cube.texture; this.cam.layers.set(7); this.eyes = new THREE.CubeCamera(0.5, 2600, cube); this.eyes.position.copy(at); this.eyes.children.forEach((c) => c.layers.set(layer)); this.eyes.updateMatrixWorld(true); this.off = onHour(() => (this.stale = true));
  }
  private rest = 0; /** The next frame draws shadows or reflections, so everything must be there. */ get due() { return this.face < 6 || (this.stale && this.rest <= 1); } /** After the graphics chip has forgotten everything. */ wake() { this.r.initRenderTarget(this.shade); this.stale = true; }
  /** Something that throws a shadow has moved. */ moved() { this.stale = true; this.face = Math.min(this.face, 6); }
  private sunk(root: THREE.Object3D) {
    const s = sky.uSun.value; if (s.y < 0.01) { this.stale = false; return; } this.cam.position.copy(s).multiplyScalar(210).add(new THREE.Vector3(0, 8, 2)); this.cam.lookAt(0, 8, 2); this.cam.updateMatrixWorld(true); world.uShadeM.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    const kept = this.casters.map(({ o }) => (o as THREE.Mesh).material); this.casters.forEach(({ o, m }) => { (o as THREE.Mesh).material = m ?? this.solid; o.layers.enable(7); }); const auto = this.r.autoClear, scene = root as THREE.Scene; this.r.autoClear = true; this.r.setRenderTarget(this.shade); this.r.render(scene, this.cam); this.r.setRenderTarget(null); this.r.autoClear = auto; this.casters.forEach(({ o }, i) => ((o as THREE.Mesh).material = kept[i])); this.stale = false;
  }
  /** Once a frame. all: do everything now. */
  update(root: THREE.Object3D, hide: { visible: boolean }[], all = false) {
    this.rest--; if ((this.stale && this.rest < 1) || all) { this.rest = 5; this.sunk(root); if (all || Math.abs(sky.uHour.value - this.seen) > 0.08) { this.face = 0; this.seen = sky.uHour.value; } }
    if (this.face > 5) return; const was = hide.map((h) => h.visible); hide.forEach((h) => (h.visible = false)); const r = this.r, auto = r.autoClear, mips = this.cube.texture.generateMipmaps; r.autoClear = true; if (this.eyes.coordinateSystem !== r.coordinateSystem) { this.eyes.coordinateSystem = r.coordinateSystem; this.eyes.updateCoordinateSystem(); } this.eyes.updateMatrixWorld(true); const own = world.uEnv.value; world.uEnv.value = blank;
    do { this.cube.texture.generateMipmaps = mips && this.face === 5; r.setRenderTarget(this.cube, this.face); r.render(root as THREE.Scene, this.eyes.children[this.face] as THREE.Camera); this.face++; } while (all && this.face < 6); this.cube.texture.generateMipmaps = mips; r.setRenderTarget(null); r.autoClear = auto; world.uEnv.value = own; hide.forEach((h, i) => (h.visible = was[i]));
  }
  dispose() { this.off(); world.uShade.value = null; this.shade.dispose(); this.shade.depthTexture?.dispose(); this.solid.dispose(); }
}
const blank = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d')!; x.fillStyle = '#4a4a55'; x.fillRect(0, 0, 4, 4); return c; }) as unknown as HTMLImageElement[]); blank.needsUpdate = true;

/** Gathers meshes with named materials into one, each corner knowing what it is made of. */
export function gather(list: { g: THREE.BufferGeometry; name: string }[]) {
  let n = 0, k = 0; for (const { g } of list) { n += g.attributes.position.count; k += g.index ? g.index.count : g.attributes.position.count; } const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), uv1 = new Float32Array(n * 2), mid = new Float32Array(n), idx = new Uint32Array(k); let v = 0, i = 0;
  for (const { g, name } of list) { const c = g.attributes.position.count; pos.set(g.attributes.position.array as Float32Array, v * 3); nor.set(g.attributes.normal.array as Float32Array, v * 3); if (g.attributes.uv) { const t = g.attributes.uv.array as Float32Array; for (let j = 0; j < c; j++) { uv[(v + j) * 2] = t[j * 2]; uv[(v + j) * 2 + 1] = 1 - t[j * 2 + 1]; } } if (g.attributes.uv1) uv1.set(g.attributes.uv1.array as Float32Array, v * 2); mid.fill(stuffId(name), v, v + c); if (g.index) for (let j = 0; j < g.index.count; j++) idx[i++] = g.index.getX(j) + v; else for (let j = 0; j < c; j++) idx[i++] = v + j; v += c; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); o.setAttribute('mid', new THREE.BufferAttribute(mid, 1)); o.setIndex(new THREE.BufferAttribute(idx, 1)); return o;
}
