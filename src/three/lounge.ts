import * as THREE from 'three';
import { light, TONE } from './shaders';
import { DEVELOP } from './inside';
import { RINGS } from './surface';
import type { Cinema } from '../lib/layout';

/** The entrance floor. d: relief sheet, m: its size in metres, b: depth, v: how much height darkens, g: larger unevenness, r: roughness, f: mirror strength. glow: gives light itself. */
type Stuff = { c?: string; d?: string; m?: number; b?: number; v?: number; g?: number; r?: number; f?: number; glow?: number };
const STUFF: Record<string, Stuff> = {
  floor: { d: 't-tiles', m: 3.4, r: 0.13, f: 0.045 }, wall: { d: 'd-leather', m: 0.7, b: 0.4, v: 0.14, g: 0.1 }, cut: { c: '#4a474d', d: 'd-leather', m: 0.9, b: 0.5, v: 0.5, g: 0.3 }, rug: { d: 'd-pile', m: 0.32, b: 1.7, v: 0.9, g: 0.14 }, slat: { d: 't-wood', m: 1.3, r: 0.32, f: 0.045 }, top: { d: 't-concrete', m: 1.4, r: 0.1, f: 0.05 },
  brass: { c: '#a07c40', d: 'd-brush', m: 0.3, b: 0.2, v: 0.2, r: 0.2, f: 0.5 }, steel: { c: '#8b8e92', d: 'd-brush', m: 0.3, b: 0.2, v: 0.2, r: 0.25, f: 0.45 }, black: { c: '#17171a', d: 'd-leather', m: 0.2, b: 0.2, v: 0.15, r: 0.35, f: 0.045 }, skirt: { c: '#211e1c', d: 'd-leather', m: 0.3, r: 0.3, f: 0.04 }, door: { c: '#2b2523', d: 't-wood', m: 1.6, r: 0.35, f: 0.04 },
  sofa: { d: 'd-wool', m: 0.16, b: 1.1, v: 0.8, g: 0.2 }, cush: { d: 'd-linen', m: 0.16, b: 1, v: 0.7, g: 0.2 }, rope: { d: 'd-velvet', m: 0.1, b: 0.8, v: 0.6 }, corn: { c: '#e9cd84', d: 'd-pile', m: 0.12, b: 1.6, v: 1 }, red: { c: '#8e1f18', d: 'd-leather', m: 0.3, b: 0.1, r: 0.22, f: 0.045 }, cup: { c: '#cfc8bc', r: 0.4, f: 0.04 }, bottle: { c: '#3a1d10', r: 0.08, f: 0.06 }, leaf: { c: '#2f4a2a', r: 0.12, f: 0.05 },
  menu: { glow: 1.4 }, poster: { glow: 1.5 }, cove: { c: '#ffcb92', glow: 3.4 }, chill: { c: '#dbe8f6', glow: 1.0 }, bulb: { c: '#ffdcae', glow: 6 }, till: { c: '#6f8fb4', glow: 0.5 },
};
export interface Lounge { cinema: Cinema; light: THREE.Texture; tex: Record<string, THREE.Texture>; /** Which hall is chosen, and the colour of its film. */ rings: Record<string, THREE.IUniform>; n: number }
export function lounge(name: string, o: Lounge) {
  const s = STUFF[name] ?? STUFF.black, look = o.cinema.lounge, col = new THREE.Color(look[name] ?? s.c ?? '#ffffff'), scan = !!s.d?.startsWith('t-'), floor = name === 'floor', half = o.cinema.half, cw = Math.min(6.4, half * 0.36), nx = Math.max(4, Math.round((2 * (half - 0.4)) / 3.4)), r = s.r ?? 1, picture = name === 'menu' || name === 'poster';
  const U = { uCol: { value: col }, lightMap: { value: o.light }, tD: { value: picture ? o.tex.boards : o.tex[s.d ?? 'd-leather'] }, tBoards: { value: o.tex.boards }, uTint: light.uTint, uTime: light.uTime, ...o.rings };
  const f1 = (v: number) => v.toFixed(3);
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'const vec3 OUT = ' + (picture ? 'vec3(.014)' : name === 'cut' || name === 'wall' ? 'vec3(-.05, 0., -.05)' : 'vec3(0.)') + '; attribute vec2 uv1; varying vec2 vUv, vLm; varying vec3 vL, vN, vV, vE; void main(){ vUv = uv; vLm = uv1; vL = position; vN = normal; vec4 w = modelMatrix*vec4(position + normal*OUT, 1.); /* pictures stand clear of their boxes, cut edges behind the hall walls: packed positions are only good to a few mm */ vV = cameraPosition - w.xyz; vec4 e = viewMatrix*w; vE = e.xyz; gl_Position = projectionMatrix*e; }',
    fragmentShader: `uniform vec3 uCol, uTint; uniform sampler2D lightMap, tD, tBoards; uniform float uTime; varying vec2 vUv, vLm; varying vec3 vL, vN, vV, vE; ${TONE} ${DEVELOP} ${RINGS(o.n)}
      const float LV = ${f1(o.cinema.lv)}, CW = ${f1(cw)}, HALF = ${f1(half - 0.4)};
      vec3 room(vec3 p, vec3 R, float w){ // what polished things see: the lamps that hang above, the lit boards, the counter and the light along the far wall
        vec3 c = vec3(.035,.032,.034); if (R.y > .02) { vec2 q = p.xz + R.xz*((LV + 3.35 - p.y)/R.y); float x = (q.x/HALF*.5 + .5)*${nx}.; x = (abs(fract(x) - .5))*${f1((2 * (half - 0.4)) / nx)}*step(abs(q.x), HALF); float z = min(min(abs(q.y + 1.7), abs(q.y + 4.)), min(abs(q.y + 6.6), abs(q.y + 10.4))); c += vec3(1.,.86,.66)*5.*.012/(.012 + w)*exp(-(x*x + z*z)/(.012 + w)); }
        if (R.z < -.02) { float t = (-4.48 - p.z)/R.z; vec3 h = p + R*t; h.y -= LV; float s = sqrt(w) + .01; if (t > 0. && abs(h.x) < CW && h.y < 1.05) return mix(vec3(.05,.033,.022), vec3(1.,.72,.42)*1.6, smoothstep(.05 + s, .0, abs(h.y - .98)));
          t = (-7.23 - p.z)/R.z; h = p + R*t; h.y -= LV; if (t > 0. && abs(h.x) < CW - .4 && h.y < 2.95) { float n = floor((CW*2. - .8)/1.5), u = (h.x + n*.75)/1.5; vec3 b = texture2D(tBoards, vec2(fract(u)*.25 + mod(floor(u), 4.)*.25, .875 - .125*clamp((h.y - 2.05)/.72, .02, .98)), 1.).rgb; return mix(vec3(.02), b*1.2, smoothstep(-s, s, h.y - 2.05)*smoothstep(-s, s, 2.77 - h.y)*step(0., u)*step(u, n)) + vec3(.3,.2,.12)*smoothstep(.25, 0., abs(h.y - 1.75)); }
          t = (-11.7 - p.z)/R.z; h = p + R*t; h.y -= LV; if (t > 0. && h.y < 1.1) c = mix(vec3(.05,.034,.024), vec3(1.,.72,.42)*1.3, smoothstep(.05 + s, 0., abs(h.y - 1.04))); }
        return c; }
      void main(){ vec3 N = normalize(vN), V = normalize(vV), up = vec3(0.,1.,0.), T = abs(N.y) > .75 ? vec3(1.,0.,0.) : normalize(cross(up, N)), B = abs(N.y) > .75 ? vec3(0.,0.,1.) : up; vec3 n = N, a = uCol, c;
        float pool; vec3 hue = ringHue(), ring = ringLight(vL, hue, pool);
        ${s.glow ? `${picture ? 'a = pow(texture2D(tD, vUv).rgb, vec3(1.)); vec2 e = fract(vUv*vec2(4., ' + (name === 'menu' ? '8.' : '2.6667') + ')); a *= .82 + .30*(1. - length(e - .5)); a = a + .012;' : ''} c = a*${f1(s.glow)}*(.6 + .4*abs(dot(N, V)));` : `
        ${scan ? `vec3 d = texture2D(tD, vUv*${f1(1 / (s.m ?? 1))}).rgb; a = uCol*mix(vec3(1.), d*2.5, ${floor ? '.75' : '.85'});` : `vec4 d = texture2D(tD, vUv*${f1(1 / (s.m ?? 1))}), g = texture2D(tD, vUv*${f1(0.083 / (s.m ?? 1))} + .37); n = normalize(N + (T*(d.r - .5) + B*(d.g - .5))*${f1((s.b ?? 0) * 2)}); a = uCol*(1. + (d.b - .5)*${f1(s.v ?? 0)})*(1. + (g.b - .5)*${f1((s.g ?? 0) * 2.4)});`}
        vec3 lit = texture2D(lightMap, vLm).rgb*12.*clamp(1. + 1.2*dot(n - N, vec3(.4,.6,.5)), .5, 1.6)${name === 'cut' ? ' + vec3(.62,.58,.66)*max(N.y, .3)' : ''}; lit = lit*mix(vec3(1.), hue*1.3 + .35, .05 + .15*clamp(pool, 0., 1.)) + hue*pool*${name === 'wall' || name === 'cut' ? '.02' : '.10'} + ring*${name === 'wall' || name === 'cut' ? '.05' : '.28'};
        ${name === 'corn' ? `vec3 q = vL*vec3(46.,52.,46.), id = floor(q), near = vec3(0.), tone = vec3(0.); float d1 = 9., d2 = 9.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) { vec3 o = id + vec3(i, j, k), h = fract(sin(vec3(dot(o, vec3(127.1,311.7,74.7)), dot(o, vec3(269.5,183.3,246.1)), dot(o, vec3(113.5,271.9,124.6))))*43758.5453), e = o + .15 + .7*h - q; float l = dot(e, e); if (l < d1) { d2 = d1; d1 = l; near = e; tone = h; } else if (l < d2) d2 = l; } // popped kernels, packed
        float gap = smoothstep(.0, .42, sqrt(d2) - sqrt(d1)), wob = sin(near.x*13. + tone.x*20.)*sin(near.y*12. + tone.y*20.)*sin(near.z*13.); n = normalize(mix(N, up, .35) - near*1.25 + wob*.35); a = mix(vec3(.86,.70,.34), vec3(.93,.87,.70), smoothstep(.15, .75, tone.z + wob*.4))*(.30 + .70*gap); lit = vec3(1.,.84,.60)*(.34 + .95*max(dot(n, normalize(vec3(.15,1.,.25))), 0.));` : ''}
        float nv = max(dot(n, V), 0.), F = pow(1. - nv, 5.); c = a*lit;
        ${r < 1 ? `float f = mix(${f1(s.f ?? 0.04)}, 1., F*${f1(1 - r * 0.7)}); c = c*(1. - f*.8) + ${(s.f ?? 0) > 0.3 ? 'a*2.2*' : ''}f*(room(vL, reflect(-V, n), ${f1(r * r)}) + lit*.12);` : 'c += a*lit*pow(1. - nv, 3.)*.5;'}`}
        gl_FragColor = expose(c, vE); }` });
}
