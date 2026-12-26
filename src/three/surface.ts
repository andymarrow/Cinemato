import * as THREE from 'three';
import { FILMLIGHT, light, TONE } from './shaders';

/** What every named surface is made of. Light arrives separately, so these stay sharp however close you stand. */
type Look = { c: string; t?: string; m?: number; r?: number; k?: number; n?: number; glow?: number };
const LOOK: Record<string, Look> = {
  white: { c: '#efede7', t: 'plaster', m: 3, r: 0.62 }, slab: { c: '#d8d5ce', t: 'plaster', m: 3, r: 0.7 }, panel: { c: '#f1efea', t: 'plaster', m: 2.4, r: 0.38 }, louv: { c: '#2b2d34', r: 0.42, k: 0.55 }, louvb: { c: '#0e0f13', r: 0.8 }, dark: { c: '#26272c', r: 0.45, k: 0.4 }, metal: { c: '#b4b8be', r: 0.32, k: 0.85 },
  pave: { c: '#b3aa9e', t: 'pavers', m: 2.6, r: 0.72, n: 1 }, road: { c: '#45464b', t: 'asphalt', m: 3.2, r: 0.62, n: 1.2 }, line: { c: '#eeece4', t: 'asphalt', m: 3.2, r: 0.6 }, kerb: { c: '#bdb9b1', t: 'concrete', m: 2, r: 0.8 }, soil: { c: '#4a3a2b', t: 'carpet', m: 1, r: 1 }, wood: { c: '#b07a4c', t: 'wood', m: 1.6, r: 0.46, n: 0.4 },
  shopw: { c: '#f4eee4', t: 'plaster', m: 3, r: 0.8 }, stone: { c: '#e4ddd0', t: 'tiles', m: 3.4, r: 0.16, n: 0.35 }, counter: { c: '#d63a22', r: 0.28 }, brass: { c: '#d9ac5a', r: 0.28, k: 0.9 }, roof: { c: '#9c9993', t: 'concrete', m: 4, r: 0.9 }, blue: { c: '#2f6a9e', r: 0.3, k: 0.5 }, glassb: { c: '#17456e', r: 0.06, k: 0.75 },
  ballast: { c: '#77726d', t: 'asphalt', m: 1.6, r: 0.95, n: 1.5 }, concrete: { c: '#b2aea6', t: 'concrete', m: 2.6, r: 0.85 }, rail: { c: '#c2c4c8', r: 0.22, k: 0.95 }, carpet: { c: '#7a3040', t: 'carpet', m: 1.1, r: 1, n: 1 }, fabric: { c: '#d6ccbc', t: 'velvet', m: 0.8, r: 0.95, n: 1 },
  red: { c: '#dc3422', r: 0.55 }, teal: { c: '#22827f', t: 'velvet', m: 0.9, r: 0.9 }, navy: { c: '#2a3f70', r: 0.8 }, mustard: { c: '#dda233', r: 0.8 }, cream: { c: '#f0e4cc', r: 0.75 }, plum: { c: '#7a4470', t: 'velvet', m: 0.9, r: 0.9 }, olive: { c: '#77814f', r: 0.8 }, black: { c: '#17171b', r: 0.35 }, paper: { c: '#f7f4ee', r: 0.7 },
  warm: { c: '#ffdcae', glow: 2.2 }, warmsoft: { c: '#ffd3a0', glow: 1.3 }, cool: { c: '#eef4ff', glow: 1.7 }, lamp: { c: '#ffe6c2', glow: 3 }, redl: { c: '#ff5238', glow: 1.3 }, screen: { c: '#86bcff', glow: 0.95 }, menu: { c: '#ffe6c0', glow: 1.05 }, tw: { c: '#ffd296', glow: 0.95 }, tc: { c: '#b4d2ff', glow: 0.75 }, cove: { c: '#ffcf96', glow: 2 }, green: { c: '#39d67a', glow: 1.2 },
  stucco: { c: '#efe3c8', t: 'plaster', m: 2.6, r: 0.82, n: 0.6 }, granite: { c: '#6f6c6a', t: 'tiles', m: 2, r: 0.35, n: 0.4 }, terra: { c: '#b86246', t: 'plaster', m: 3, r: 0.75 }, gold: { c: '#d3a84a', r: 0.3, k: 0.9 }, grass: { c: '#8a8f55', t: 'carpet', m: 1.1, r: 1, n: 1.6 },
  // halls
  wash: { c: '#ffffff', glow: 1.7 }, step: { c: '#ffd8a8', glow: 1.3 }, down: { c: '#fff0dc', glow: 2.4 }, exit: { c: '#46e08a', glow: 1 }, hcove: { c: '#ffd9ac', glow: 1.7 }, cloud: { c: '#d6d1c8', t: 'plaster', m: 2, r: 0.9 },
};
const CLOTH: Record<string, Look> = { wall: { c: '', t: 'velvet', m: 1.4, r: 0.95, n: 1 }, panel: { c: '', t: 'velvet', m: 0.9, r: 0.92, n: 1.4 }, carpet: { c: '', t: 'carpet', m: 0.9, r: 1, n: 1 }, ceil: { c: '', t: 'plaster', m: 2, r: 0.95 }, drape: { c: '', t: 'velvet', m: 0.7, r: 0.85, n: 1 } };

export interface Kit { tex: Record<string, THREE.Texture>; env: { value: THREE.Texture | null }; soft: { value: THREE.Texture | null } }
export interface Opt {
  light: THREE.Texture; span: number; gain?: number; sign?: THREE.Texture; fade?: { value: number }; fog?: boolean; strength?: number;
  /** An auditorium: the second sheet holds the light of a white screen. */ hall?: { id: string; look: Record<string, string>; film: THREE.Texture; span: number; uHouse: { value: number }; uOn: { value: number }; screenW: number; top: number };
  /** Rings of the film's colour around the halls. */ rings?: { uniforms: Record<string, THREE.IUniform>; n: number };
}
const cache = new Map<string, THREE.MeshStandardMaterial>();
/** Before another cinema moves in. */
export function clearSurfaces() { cache.forEach((m) => m.dispose()); cache.clear(); }

export function surface(kit: Kit, name: string, o: Opt, group: string) {
  const key = group + ':' + name; if (cache.has(key)) return cache.get(key)!;
  let L = LOOK[name] ?? { c: '#ff00ff' }; if (o.hall?.look[name]) L = { ...(CLOTH[name] ?? L), c: o.hall.look[name] };
  const cut = name === 'cut'; if (cut) L = { c: '#ffffff', t: 'plaster', m: 3, r: 0.6 };
  const m = new THREE.MeshStandardMaterial({ color: L.c, roughness: L.r ?? 0.6, metalness: L.k ?? 0, dithering: false }); m.name = key;
  if (L.t) { m.map = kit.tex['t-' + L.t]; m.color.multiplyScalar(2.5); if (L.n) { m.normalMap = kit.tex['n-' + L.t]; m.normalScale.setScalar(L.n); } }
  if (L.glow) { m.color.set('#000'); m.emissive.set(L.c); m.emissiveIntensity = L.glow * (o.strength ?? 1); m.roughness = 1; }
  if (name === 'line') { m.side = THREE.DoubleSide; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; }
  m.lightMap = o.light; m.lightMapIntensity = o.span * (o.gain ?? 1);   // sheets hold the light as seen on white, which is what the shader below expects
  m.envMap = (o.hall ? kit.soft : kit.env).value; m.envMapIntensity = o.hall ? 0.35 : 1;
  const u: Record<string, THREE.IUniform> = { uScale: { value: 1 / (L.m ?? 1) }, uFade: o.fade ?? { value: 1 }, uSign: light.uSign, tSign: { value: o.sign ?? null }, uTime: light.uTime, uTint: light.uTint, ...(o.rings?.uniforms ?? {}) };
  if (o.hall) Object.assign(u, { tFilm: { value: o.hall.film }, uSpan: { value: o.hall.span }, uHouse: o.hall.uHouse, uOn: o.hall.uOn, uScreen: { value: new THREE.Vector2(o.hall.screenW, o.hall.screenW / 2.39) }, uTop: { value: o.hall.top }, uFilm: light.uFilm, uFilmGain: light.uFilmGain, uCam: { value: 0 } });
  const lampStays = name === 'step' || name === 'exit' ? 0.55 : 0.05;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vL; varying float vCam; uniform float uScale;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n${L.t ? 'vMapUv = uv*uScale;' : ''}\n${L.t && L.n ? 'vNormalMapUv = uv*uScale;' : ''}\n vL = position; vW = (modelMatrix*vec4(position,1.)).xyz; vCam = cameraPosition.y - modelMatrix[3].y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vL; varying float vCam; uniform float uFade, uTime, uSign; uniform vec3 uTint; ${TONE} ${name === 'grass' ? 'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.,1.)), f.x), f.y); }' : ''} ${o.sign ? 'uniform sampler2D tSign;' : ''}
        ${o.hall ? `uniform sampler2D tFilm; uniform float uSpan, uHouse, uOn, uTop; uniform vec2 uScreen; ${FILMLIGHT}` : ''} ${o.rings ? RINGS(o.rings.n) : ''}`)
      .replace('#include <clipping_planes_fragment>', `${o.fade ? 'if (hash(floor(gl_FragCoord.xy)) > uFade) discard;' : ''} ${o.hall ? 'if (vCam > uTop && vL.y > uTop - .75) discard;' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${name === 'grass' ? `{ // highland grass: dry patches, worn earth and blades that catch the last sun, softened with distance
          vec2 g = vW.xz; float a = noise(g*.13), b = noise(g*.55 + 7.), c = noise(g*2.3), near = 1. - smoothstep(.02, .3, fwidth(g.x*9.) + fwidth(g.y*2.)), bl = noise(g*vec2(9., 2.2) + b*3.)*noise(g*vec2(23., 7.));
          vec3 lush = vec3(.115,.150,.045), dry = vec3(.33,.27,.115), soil = vec3(.26,.165,.105); vec3 k = mix(lush, dry, smoothstep(.30, .78, a*.6 + b*.4)); k = mix(k, soil, smoothstep(.62, .82, b*.55 + c*.45)*.4);
          diffuseColor.rgb = k*(.72 + .5*c)*mix(1., .55 + 1.7*bl, near); }` : ''}`)
      .replace('#include <lights_fragment_maps>', `
        vec3 lit = texture2D(lightMap, vLightMapUv).rgb*lightMapIntensity;
        ${o.sign ? 'lit += texture2D(tSign, vLightMapUv).rgb*4.*uSign;' : ''}
        ${o.hall ? 'lit = lit*uHouse + texture2D(tFilm, vLightMapUv).rgb*uSpan*filmLight(vL, uScreen)*uOn*5.6*(vec3(.72) + vec3(.10)/max(material.diffuseColor, vec3(.05)));' : ''}
        ${o.rings ? 'float pool; vec3 hue = ringHue(); vec3 ring = ringLight(vW, hue, pool); lit = lit*mix(vec3(1.), hue*1.3 + .35, .26 + .5*clamp(pool, 0., 1.)) + hue*pool*.8 + ring;' : ''}
        ${L.n ? 'vec3 gn = normalize(vNormal); lit *= clamp(1. + 1.1*(dot(normal, normalize(viewMatrix[1].xyz*.35 + geometryViewDir)) - dot(gn, normalize(viewMatrix[1].xyz*.35 + geometryViewDir))), .5, 1.5);' : ''}
        ${o.hall || o.rings ? '' : 'lit *= vec3(1.0,1.07,.90);'} ${name === 'line' ? 'lit = max(lit, vec3(.42,.38,.40));' : ''}
        irradiance += lit*PI;
        #if defined( USE_ENVMAP )
          float seen = clamp(dot(lit, vec3(.333))*${o.hall ? '1.6' : '2.2'}, 0., 1.); radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness)*seen;
        #endif`)
      .replace('#include <opaque_fragment>', `${o.hall && L.glow ? `outgoingLight *= mix(${lampStays.toFixed(2)}, 1., uHouse)*uOn;` : ''}
        ${o.fog ? 'outgoingLight = mix(outgoingLight, dusk(.02)*.8, smoothstep(90., 330., length(vW - vec3(0.,0.,-10.)))*.8);' : ''} gl_FragColor = vec4(dither(tone(outgoingLight)), 1.);`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  };
  m.customProgramCacheKey = () => [L.t ?? '', L.n ? 1 : 0, L.glow ? 1 : 0, lampStays, o.sign ? 1 : 0, o.fade ? 1 : 0, o.hall ? 1 : 0, o.rings ? 1 : 0, o.fog ? 1 : 0, name === 'line' ? 1 : name === 'grass' ? 2 : 0].join();
  cache.set(key, m); return m;
}
const RINGS = (n: number) => `
  uniform vec4 uBox[${n}]; uniform float uLit[${n}], uPace; uniform sampler2D uFilm;
  vec3 ringHue(){ vec3 v = textureLod(uFilm, vec2(.5), 9.).rgb; v /= max(max(v.r, max(v.g, v.b)), .02); return mix(uTint, v*max(uTint.r, max(uTint.g, uTint.b)), .22); }
  vec3 ringLight(vec3 p, vec3 hue, out float pool){ float d = 60., l = 0.;
    for (int i = 0; i < ${n}; i++) { vec2 q = abs(p.xz - uBox[i].xy) - uBox[i].zw; float e = max(length(max(q, 0.)) + min(max(q.x, q.y), 0.), 0.) + (1. - uLit[i])*30.; if (e < d) { d = e; l = uLit[i]; } }
    float u = d/1.9 - uTime*uPace*.16, w = fwidth(d/1.9), f = abs(fract(u) - .5); pool = (exp(-d*.6)*.9 + exp(-d*.12)*.35)*l;
    return mix(hue, vec3(1.), .35)*smoothstep(.028 + w*1.3, .012, f)*exp(-d*.10)*smoothstep(.1, 1.2, d)*l*clamp(.12/max(w, .001), 0., 1.)*1.1; }`;

/** Ordinary things that move: lit by the sky they stand under. */
export function plain(m: THREE.MeshStandardMaterial, extra?: { v?: string; vHead?: string; f?: string; fHead?: string; out?: string; key: string; uniforms?: Record<string, THREE.IUniform> }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, extra?.uniforms ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${extra?.vHead ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${extra?.v ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n vec4 w_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n w_ = instanceMatrix*w_;\n#endif\n vW = (modelMatrix*w_).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${TONE} ${extra?.fHead ?? ''}`).replace('#include <map_fragment>', `#include <map_fragment>\n${extra?.f ?? ''}`)
      .replace('#include <opaque_fragment>', `${extra?.out ?? ''} gl_FragColor = vec4(dither(tone(outgoingLight)), diffuseColor.a);`).replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  };
  m.customProgramCacheKey = () => 'plain' + (extra?.key ?? ''); return m;
}
