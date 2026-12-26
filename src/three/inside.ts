import * as THREE from 'three';
import { FILMLIGHT, light, TONE } from './shaders';
import { SCREEN_RATIO, dims, type Hall } from '../lib/layout';

/** Everything seen from a seat goes through the same imaginary camera: film response, corners a little darker, a trace of grain. */
export const DEVELOP = /* glsl */ `
  vec3 develop(vec3 c){ // AgX, the curve film-like renderers use: strong light turns pale instead of garish. After B. Wrensch, MIT
    c = mat3(.842479,.0423282,.0423757, .0784336,.878469,.0784336, .0792237,.0791661,.879143)*max(c, 0.); c = clamp((log2(max(c, 1e-5)) + 12.47393)/16.5, 0., 1.); vec3 x2 = c*c, x4 = x2*x2;
    c = 15.5*x4*x2 - 40.14*x4*c + 31.96*x4 - 6.868*x2*c + .4298*x2 + .1191*c - .00232; c = pow(max(c, 0.), vec3(1.22)); float l = dot(c, vec3(.2126,.7152,.0722)); c = l + 1.2*(c - l);
    return mat3(1.196879,-.0528969,-.0529716, -.0980209,1.151903,-.0980435, -.0990297,-.0989612,1.151074)*c; }
  vec4 expose(vec3 c, vec3 eye){ float k = eye.z*eye.z/dot(eye, eye); c = develop(c*mix(1., k*k, .55)); float g = hash(gl_FragCoord.xy + floor(mod(uTime, 7.)*12.)) - .5; return vec4(c + g*(.016 - .010*dot(c, vec3(.33))), 1.); }`;
/** Light as it travels in a hall: how much the picture spills, what a polished thing mirrors, and house lamps that can go out row by row. */
export const HALL = /* glsl */ `
  uniform vec2 uScreen; uniform vec3 uCentre; uniform vec4 uGrid; uniform vec4 uRoom; uniform float uHouse, uOn, uDusk, uTime, uGain;
  float lit(float z){ float e = 1.15 - 1.3*uDusk; return uHouse*(1. - smoothstep(e - .15, e, z/uRoom.y)); }
  float power(float h){ float q = h*h*h*h; return (.15 + 3.*h + .7*h*h + 2.9*q*q)*uGain; } // how bright the house is for each place of the dimmer: nearly dark, evening, well lit, cleaning time
  vec3 fill(vec3 c){ return c + vec3(.085,.082,.084)*(.25 + .75*clamp(dot(c, vec3(.33))*9., 0., 1.)); } // light that has been round the room many times
  vec3 picture(vec3 p, vec3 R, float rough){ if (R.z > -.02) return vec3(0.); float t = (.08 - p.z)/R.z, w = rough*t/uScreen.x*1.1; vec2 q = ((p + R*t).xy - uCentre.xy)/uScreen; vec2 b = vec2(w, w*2.39) + .004, e = 1. - smoothstep(vec2(.5) - b, vec2(.5) + b, abs(q));
    return textureLod(uFilm, clamp(q, vec2(-.47), vec2(.47)) + .5, log2(1. + w*900.)).rgb*e.x*e.y*uFilmGain*uOn; }
  float lamps(vec3 p, vec3 R, float rough){ if (R.y < .05) return 0.; float t = (uRoom.z - p.y)/R.y, w = .008 + pow(rough*t, 2.)*.6; vec2 q = ((p + R*t).xz - uGrid.xy)/uGrid.zw; vec2 i = clamp(floor(q + .5), vec2(0.), uRoom.xw*vec2(0.,1.) + vec2(floor(-uGrid.x*2./uGrid.z + .5), 0.)); vec2 d = (q - i)*uGrid.zw; return .008/w*exp(-dot(d, d)/w)*step(0., p.y); }`;

export interface Share { uHouse: { value: number }; uOn: { value: number }; uDusk: { value: number } }
/** Where the downlights hang. Must match lamps() in blender/common.py. */
const grid = (h: Hall) => { const d = dims(h), n = Math.max(2, Math.round((d.length - 3.6) / 3.3)), W = d.width / 2, c = W < 9 ? 2 : W < 20 ? 4 : 6; return { x: -W + d.width / c / 2, dx: d.width / c, z: 2.6 + (d.length - 3.6) / n / 2, dz: (d.length - 3.6) / n, n }; };
export const roomUniforms = (h: Hall, s: Share) => { const d = dims(h), g = grid(h); return { uScreen: { value: new THREE.Vector2(h.screenW, h.screenW / SCREEN_RATIO) }, uCentre: { value: new THREE.Vector3(0, h.screenY + h.screenW / SCREEN_RATIO / 2, 0) }, uGrid: { value: new THREE.Vector4(g.x, g.z, g.dx, g.dz) }, uRoom: { value: new THREE.Vector4(d.width, d.length, h.height - 0.4, g.n - 1) }, uFilm: light.uFilm, uFilmGain: light.uFilmGain, uTime: light.uTime, uGain: { value: h.gain ?? 1 }, ...s } as Record<string, THREE.IUniform>; };

/** Turns a grey height sheet into bumps (red, green) and height (blue), once, on the graphics chip. */
export function relief(r: THREE.WebGLRenderer, t: THREE.Texture, aniso: number, had?: THREE.WebGLRenderTarget) {
  const im = t.image as { width: number; height: number }, rt = had ?? new THREE.WebGLRenderTarget(im.width, im.height, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: aniso });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace;
  const m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: t }, s: { value: new THREE.Vector2(1 / im.width, 1 / im.height) } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; uniform vec2 s; varying vec2 v; float h(float x, float y){ return texture2D(t, v + s*vec2(x, y)).r; } void main(){ gl_FragColor = vec4(.5 + (h(-1.,0.) - h(1.,0.)), .5 + (h(0.,-1.) - h(0.,1.)), h(0.,0.), 1.); }' });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q); r.setRenderTarget(rt); r.render(s, new THREE.Camera()); r.setRenderTarget(null); m.dispose(); q.geometry.dispose(); return rt;
}

/** d: relief sheet, m: its size in metres, b: depth of the bumps, v: how much height darkens, g: larger unevenness, r: roughness (1 is dead matt), f: mirror strength, x: extra shader. */
type Stuff = { c?: string; d?: string; m?: number; b?: number; v?: number; g?: number; r?: number; f?: number; x?: string };
const STUFF: Record<string, Stuff> = {
  wall: { d: 'cloth', m: 0.2, b: 1.1, v: 0.75, g: 0.22 }, panel: { d: 'linen', m: 0.24, b: 1.1, v: 0.7, g: 0.18 }, panel2: { d: 'linen', m: 0.24, b: 1.1, v: 0.7, g: 0.18 }, cloud: { d: 'cloth', m: 0.3, b: 0.8, v: 0.4, g: 0.12 },
  carpet: { d: 'pile', m: 0.32, b: 1.9, v: 0.95, g: 0.1, x: 'float k = smoothstep(.52, .60, g.b)*.5 + (1. - smoothstep(.46, .56, d.b))*.25; a = mix(a, a*1.55 + .006, k);' }, drape: { d: 'velvet', m: 0.3, b: 0.8, v: 0.5, g: 0.5, x: 'sheen = .9;' }, ceil: { d: 'leather', m: 0.5, b: 0.5, v: 0.2, g: 0.2 }, tile: { d: 'tile', m: 0.6, b: 0.9, v: 1.1, g: 0.14 },
  plaster: { d: 'leather', m: 0.6, b: 0.5, v: 0.14, g: 0.14 }, black: { c: '#0a0a0c', d: 'velvet', m: 0.4, b: 0.6, v: 0.4, g: 0.3, x: 'sheen = .5;' }, dark: { c: '#1a1b1f', d: 'leather', m: 0.16, b: 0.5, v: 0.2, g: 0.15, r: 0.42, f: 0.05 }, metal: { c: '#85888d', d: 'brush', m: 0.35, b: 0.35, v: 0.3, g: 0.12, r: 0.3, f: 0.5 }, brass: { c: '#8a6c38', d: 'brush', m: 0.35, b: 0.3, v: 0.25, g: 0.2, r: 0.26, f: 0.55 },
  wood: { d: 't-wood', m: 1.3, v: 1, g: 0, r: 0.3, f: 0.05 }, grille: { c: '#2a2b2f', d: 'grille', m: 0.04, b: 0.8, v: 1.9, g: 0.1, r: 0.5, f: 0.05 }, booth: { c: '#0b0f14', d: 'leather', m: 1, b: 0, v: 0, g: 0, r: 0.03, f: 0.12 }, hred: { c: '#a11e18', d: 'leather', m: 0.2, b: 0.2, v: 0.1, g: 0.1, r: 0.2, f: 0.05 }, mark: { c: '#1b1c1f', d: 'brush', m: 0.2, r: 0.4, f: 0.08 },
};
/** Things that shine: colour, strength, and how much stays on when the house goes dark. */
const SHINE: Record<string, [string | null, number, number]> = { wash: [null, 4.2, 0.16], step: ['#ffcf9a', 2.4, 0.42], down: ['#ffe9cc', 9, 0], hcove: ['#ffcf9a', 4.2, 0.06], sign: ['#ffffff', 1.15, 0.6], lens: ['#dfe8ff', 6, 0] };
const LAMPS = ['wash', 'step', 'down', 'hcove', 'sign', 'lens']; const cache = new Map<string, THREE.ShaderMaterial>();
export function clearInside() { cache.forEach((m) => m.dispose()); cache.clear(); }

export interface Room { hall: Hall; house: THREE.Texture; film: THREE.Texture; tex: Record<string, THREE.Texture>; share: Share }
const VERT = `attribute vec2 uv1; varying vec2 vUv, vLm; varying vec3 vL, vN, vV, vE; varying float vCam; void main(){ vUv = uv; vLm = uv1; vL = position; vN = normal; vec4 w = modelMatrix*vec4(position, 1.); vV = cameraPosition - w.xyz; vCam = cameraPosition.y - modelMatrix[3].y; vec4 e = viewMatrix*w; vE = e.xyz; gl_Position = projectionMatrix*e; }`;
/** Paint, cloth, metal and light of one hall. */
export function inside(name: string, o: Room): THREE.ShaderMaterial {
  const key = o.hall.id + ':' + name, had = cache.get(key); if (had) return had; const look = o.hall.look, U: Record<string, THREE.IUniform> = { ...roomUniforms(o.hall, o.share), uTop: { value: o.hall.height } };
  const head = `uniform sampler2D uFilm_; varying vec2 vUv, vLm; varying vec3 vL, vN, vV, vE; varying float vCam; uniform float uTop; ${FILMLIGHT} ${HALL} ${TONE} ${DEVELOP}`.replace('uniform sampler2D uFilm_;', ''), cut = 'if (vCam > uTop && vL.y > uTop - .92) discard;'; let m: THREE.ShaderMaterial;
  if (LAMPS.includes(name)) {
    const [c, k, stay] = SHINE[name]; Object.assign(U, { uCol: { value: new THREE.Color(name === 'wash' ? look.wash : name === 'hcove' ? look.cove ?? c! : name === 'down' ? look.lamp ?? c! : c!).lerp(new THREE.Color('#ffffff'), name === 'wash' ? 0.25 : 0) }, tMap: { value: o.tex.signs } });
    m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: `uniform vec3 uCol; uniform sampler2D tMap; ${head} void main(){ ${cut} float h = lit(vL.z); vec3 c = uCol; float s = ${k.toFixed(2)}*mix(${stay.toFixed(2)}, 1., h); float nv = abs(dot(normalize(vN), normalize(vV)));
      ${name === 'sign' ? 'c = texture2D(tMap, vUv).rgb; s *= .75 + .25*nv;' : name === 'down' ? 'float r = min(length(vUv), 1.); s *= mix(1.6, .30, smoothstep(.25, .75, r))*(.35 + .65*nv);' : name === 'lens' ? 's = (.03 + uFilmGain*uOn*(1. - .7*uHouse))*7.*(1. - smoothstep(.2, 1., length(vUv)));' : 's *= .55 + .45*nv;'} gl_FragColor = expose(c*s*uOn, vE); }` });
  } else {
    const s = STUFF[name] ?? STUFF.dark, wood = name === 'wood', col = new THREE.Color(look[name] ?? (name === 'tile' ? look.cloud : undefined) ?? s.c ?? { cloud: '#55565a', panel2: look.panel, wood: '#6b4a30', plaster: '#b8ad98', tile: '#55565a' }[name] ?? '#ff00ff'), rough = s.r ?? 1;
    Object.assign(U, { uCol: { value: col }, lightMap: { value: o.house }, tFilm: { value: o.film }, tD: { value: wood ? o.tex['t-wood'] : o.tex['d-' + s.d] }, tMap: { value: o.tex.signs } });
    m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: `uniform vec3 uCol; uniform sampler2D lightMap, tFilm, tD, tMap; ${head} void main(){ ${cut}
      vec3 N = normalize(vN), V = normalize(vV), up = vec3(0.,1.,0.), T = abs(N.y) > .75 ? vec3(1.,0.,0.) : normalize(cross(up, N)), B = abs(N.y) > .75 ? vec3(0.,0.,1.) : up; float sheen = 0.;
      vec2 q = ${name === 'mark' ? 'vL.xz' : 'vUv'}*${(1 / (s.m ?? 1)).toFixed(4)}; vec4 d = texture2D(tD, q); ${s.g ? 'vec4 g = texture2D(tD, q*.083 + .37);' : 'vec4 g = vec4(.5);'}
      ${wood ? 'vec3 a = uCol*mix(vec3(1.), d.rgb*2.5, .85), n = N;' : `vec3 n = normalize(N + (T*(d.r - .5) + B*(d.g - .5))*${((s.b ?? 0) * 2).toFixed(3)}), a = uCol*(1. + (d.b - .5)*${(s.v ?? 0).toFixed(3)})*(1. + (g.b - .5)*${((s.g ?? 0) * 2.4).toFixed(3)});`} ${s.x ?? ''} ${name === 'mark' ? 'a = mix(uCol, vec3(.62,.60,.54), texture2D(tMap, vUv).r);' : ''}
      vec3 L = normalize(uCentre - vL); float h = lit(vL.z), top = dot(n - N, abs(N.y) > .75 ? normalize(vec3(.5,.4,.77)) : up);
      vec3 house = fill(texture2D(lightMap, vLm).rgb*8.)*power(h)*clamp(1. + 1.2*top, .4, 1.7), film = texture2D(tFilm, vLm).rgb*2.*filmLight(vL, uScreen)*uOn*(9. - 5.*uHouse)*clamp(1. + 1.1*dot(n - N, L)/max(dot(N, L), .25), .45, 1.7); vec3 e = house + film; float nv = max(dot(n, V), 0.), F = pow(1. - nv, 5.);
      vec3 c = a*e; c += a*e*sheen*pow(1. - nv, 2.5)*1.6; ${rough < 1 ? `float f = mix(${(s.f ?? 0.04).toFixed(3)}, 1., F*${(1 - rough * 0.7).toFixed(2)}); vec3 R = reflect(-V, n), tint = ${(s.f ?? 0) > 0.3 ? 'a*2.2' : 'vec3(1.)'}; float seen = clamp(dot(e, vec3(.33))*2.5, 0., 1.); ${(s.f ?? 0) > 0.3 ? 'c *= .45;' : ''}
      c += tint*f*(picture(vL, R, ${rough.toFixed(2)})*1.1*step(0., dot(R, vec3(0.,0.,-1.))) + uCol0()*lamps(vL, R, ${rough.toFixed(2)})*h*12.*seen + e*.55);` : 'c += e*F*.05;'}
      if (vCam > uTop) c *= .52; gl_FragColor = expose(c, vE); }`.replace('uCol0()', 'vec3(1.,.90,.74)') });
  }
  m.name = key; cache.set(key, m); return m;
}
