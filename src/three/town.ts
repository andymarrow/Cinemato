import * as THREE from 'three';
import { TONE } from './shaders';
import { plain, type Kit } from './surface';
import { rng } from '../lib/audience';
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
/** The long side walls of a cinema: render, lit rooms, blinds and a base of stone. Drawn in the shader, so they stay sharp however close you come. */
export function sides(list: number[][], y0: number, y1: number, tone: string, fade?: { value: number }) {
  const pos: number[] = [], inf: number[] = [];
  for (const [x, z0, z1, h] of list) { const b = Math.min(h, y1); if (b <= y0) continue; const X = x + Math.sign(x) * 0.16, a = x > 0 ? z1 : z0, c = x > 0 ? z0 : z1; for (const [y, z] of [[y0, a], [y0, c], [b, c], [y0, a], [b, c], [b, a]]) { pos.push(X, y, z); inf.push(z - z0, z1 - z0, h); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('inf', new THREE.Float32BufferAttribute(inf, 3)); g.computeBoundingSphere();
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uFade: fade ?? { value: 1 }, uTone: { value: new THREE.Color(tone) } }, vertexShader: 'attribute vec3 inf; varying vec3 i, q, w; void main(){ i = inf; q = position; w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 i, q, w; uniform float uFade; uniform vec3 uTone; ${TONE}
      float box(vec2 p, vec2 h, vec2 e){ vec2 d = smoothstep(-e, e, h - abs(p)); return d.x*d.y; }
      void main(){ if (hash(floor(gl_FragCoord.xy)) > uFade) discard; vec2 u = vec2(i.x, q.y), px = fwidth(u) + .004; float n = floor((i.y - 2.4)/3.4 + .01), m = (i.y - n*3.4)*.5, F = 3.6, rows = floor((i.z - 5.4)/F + .01);
        vec2 c = vec2((u.x - m)/3.4, (u.y - 4.4)/F), id = floor(c), f = (fract(c) - .5)*vec2(3.4, F); bool in_ = id.x >= 0. && id.x < n && id.y >= 0. && id.y < rows; float r = hash(id + floor(q.x)), r2 = hash(id*1.7 + 3.);
        float grain = hash(floor(u*38.))*.5 + hash(floor(u*9.))*.5; vec3 wall = uTone*(.95 + .07*grain); float joint = 1. - smoothstep(0., px.y*1.5 + .03, abs(u.y - 4.1 - F*floor((u.y - 4.1)/F + .5))); wall *= 1. - .16*joint;
        wall = mix(wall, vec3(.20,.175,.165)*(.85 + .3*hash(floor(vec2(u.x/1.2, u.y/.6)))), step(u.y, 1.8)); wall *= mix(.62, 1., smoothstep(0., 2.4, u.y)); wall *= 1. - .28*smoothstep(i.z - 1.0, i.z - .5, u.y)*(1. - step(i.z - .45, u.y));
        vec3 lit = mix(vec3(.80,.55,.44), vec3(.60,.50,.62), smoothstep(0., 46., u.y))*(q.x > 0. ? 1.12 : .92), col = wall*lit; // last sun low down, sky higher up
        if (in_) { vec2 h = vec2(1.12, 1.02); vec3 v = normalize(w - cameraPosition); float frame = box(f, h + .13, px), pane = box(f, h, px); vec2 in2 = f - vec2(v.z, v.y)/max(abs(v.x), .25)*.22; float reveal = box(in2, h, px + .02);
          col *= 1. - .35*box(f + vec2(0., 1.32), vec2(1.3, .10), px + vec2(.02, .1)); col = mix(col, uTone*lit*1.18, frame); vec3 refl = dusk(abs(v.y)*.4 + .16)*vec3(.34,.42,.62); vec3 g = mix(vec3(.012,.018,.034), refl, .42 + .5*pow(1. - abs(v.x), 3.));
          float on = step(.52, r); float up = (f.y + h.y)/(2.*h.y); vec3 room = mix(vec3(1.0,.50,.17), vec3(1.0,.68,.36), r2)*(.8 + .8*up)*(.6 + .6*r2); float blind = step(.55, r2)*step(1. - .55*fract(r*7.), up); room = mix(room, vec3(.95,.72,.48)*(.62 + .12*sin(u.y*42.)), blind); room *= 1. - .45*step(abs(f.x - (r - .75)*2.), .22)*step(up, .52)*(1. - blind);
          vec3 p = mix(g, room + g*.25, on)*mix(.25, 1., reveal); p = mix(p, vec3(.05,.047,.05), max(1. - smoothstep(.03, .03 + px.x, abs(f.x)), 1. - smoothstep(.03, .03 + px.y, abs(f.y - .42)))); col = mix(col, p, pane); }
        gl_FragColor = vec4(dither(tone(col)), 1.); }` }));
}
function outlines(bin: Int16Array, half: number, back: number) { // walls and roofs, all in one mesh
  const pos: number[] = [], nor: number[] = [], inf: number[] = []; let o = 1; const n = bin[0];
  for (let k = 0; k < n; k++) {
    const c = bin[o++], floors = bin[o++]; const q: P2[] = []; for (let i = 0; i < c; i++) q.push([bin[o++] / 10, bin[o++] / 10]);
    if (q.some((p) => Math.abs(p[0]) < half + 0.25 && p[1] > back - 2 && p[1] < 4)) continue; // the cinema stands here
    const h = floors * 3.3 + (floors > 1 ? 1 : 0.4), id = (k * 0.6180339) % 1; let area = 0; for (let i = 0; i < c; i++) { const a = q[i], b = q[(i + 1) % c]; area += a[0] * b[1] - b[0] * a[1]; } if (area < 0) q.reverse();
    let run = 0;
    for (let i = 0; i < c; i++) {
      const a = q[i], b = q[(i + 1) % c], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; const u0 = -l / 2, u1 = l / 2;
      for (const [p, y, u] of [[a, 0, u0], [b, h, u1], [b, 0, u1], [a, 0, u0], [a, h, u0], [b, h, u1]] as [P2, number, number][]) { pos.push(p[0], y - 0.2, p[1]); nor.push(nx, 0, nz); inf.push(u + run * 0, l, id, floors); } run += l;
    }
    for (const t of THREE.ShapeUtils.triangulateShape(q.map((p) => new THREE.Vector2(p[0], p[1])), [])) { const v = t.map((i) => q[i]); const s = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[2][0] - v[0][0]) * (v[1][1] - v[0][1]); for (const p of s > 0 ? [v[0], v[2], v[1]] : v) { pos.push(p[0], h - 0.2, p[1]); nor.push(0, 1, 0); inf.push(p[0], 0, id, floors); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('inf', new THREE.Float32BufferAttribute(inf, 4)); return g;
}

export function town(kit: Kit, a: { gone: ReturnType<typeof screen>; map: TownMap; place: Place; half: number; back: number; lv: number; bin: Int16Array; ground: THREE.Texture; cars: Geo; carsFar: Geo; carTex: THREE.Texture[]; trees: Geo; leaf: THREE.Texture; people: Geo; peopleFar: Geo; faces: THREE.Texture[] }, still: boolean) {
  const g = new THREE.Group(), time = { value: 0 }, r = rng(11), { map, place, lv } = a, sight = new Sight();
  // ---- sky and the true skyline
  const ridge = new THREE.DataTexture(new Float32Array(map.sky.map((d) => Math.sin((d * Math.PI) / 180))), 360, 1, THREE.RedFormat, THREE.FloatType); ridge.wrapS = THREE.RepeatWrapping; ridge.needsUpdate = true;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: time, ridge: { value: ridge } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z = gl_Position.w*.99999; }',
    fragmentShader: `varying vec3 d; uniform float t; uniform sampler2D ridge; ${TONE}
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += n2(p)*w; p = p*2.03 + 17.; w *= .5; } return a; }
      float land(float x){ float i = floor(x), f = fract(x); return mix(texelFetch(ridge, ivec2(int(mod(i,360.)),0), 0).r, texelFetch(ridge, ivec2(int(mod(i+1.,360.)),0), 0).r, f*f*(3.-2.*f)); }
      void main(){ vec3 v = normalize(d); vec3 c = dusk(v.y); float an = atan(v.x, -v.z); float west = .5 + .5*dot(normalize(v.xz + 1e-4), normalize(vec2(1.,-.25))); c += vec3(.55,.20,.05)*pow(west, 5.)*exp(-max(v.y,0.)*7.);
        vec2 q = v.xz/(v.y + .13); float cl = fbm(q*vec2(.55,1.25) + vec2(t*.004,0.)); float body = smoothstep(.46,.78,cl)*smoothstep(.02,.14,v.y)*smoothstep(.95,.35,v.y); float under = fbm(q*vec2(.55,1.25) + vec2(.12,.05) + vec2(t*.004,0.));
        vec3 lit = mix(vec3(.34,.29,.50), vec3(1.05,.55,.42), clamp((cl - under)*4. + .45 + west*.3, 0., 1.)); c = mix(c, lit, body*.72);
        vec2 sp = v.xz/(v.y+.35)*70., s = floor(sp); c += step(.986, hash(s))*smoothstep(.13,.03, length(fract(sp) - .5))*smoothstep(.45,.9,v.y)*(1.-body)*vec3(.6,.65,.8)*(.6+.4*sin(t*1.7+hash(s+3.)*40.));
        float deg = an*57.29578 + 360.; float e = land(deg) + (n2(vec2(deg*2.3,1.)) - .5)*.0022; float edge = fwidth(v.y) + .0004; float haze = exp(-max(e - v.y, 0.)*9.);
        c = mix(c, mix(vec3(.20,.165,.27), vec3(.46,.33,.42), haze*.75), smoothstep(edge, -edge, v.y - e));
        gl_FragColor = vec4(dither(tone(c)), 1.); }` })); sky.frustumCulled = false; sky.renderOrder = 4; /* after everything that hides it */ g.add(sky);
  // ---- ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { m: { value: a.ground } }, vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform sampler2D m; ${TONE} void main(){ if (abs(w.x) < ${(a.half - 0.3).toFixed(2)} && w.z < -.5 && w.z > ${(a.back + 0.3).toFixed(2)}) discard; /* the building has its own floors, some below the street */ vec2 u = (w.xz + vec2(600.,620.))/1200.; vec3 c = texture2D(m, u).rgb*1.35; float o = max(abs(u.x-.5), abs(u.y-.5)); c = mix(c, vec3(.15,.12,.13), smoothstep(.44,.5,o)); c *= .9 + .2*hash(floor(w.xz*3.)); float d = length(w.xz); c = mix(c, vec3(.42,.31,.39), smoothstep(160.,1100.,d)*.92); gl_FragColor = vec4(dither(tone(c)),1.); }` })); ground.position.y = -0.24; g.add(ground);
  // ---- the neighbourhood
  const walls = new THREE.Mesh(outlines(a.bin, a.half, a.back), new THREE.ShaderMaterial({ uniforms: { m: { value: a.ground }, uId: a.gone.uId, uGone: a.gone.uGone },
    vertexShader: 'uniform float uId[16], uGone[16]; flat varying float G; attribute vec4 inf; varying vec4 I; flat varying vec2 K; varying vec3 w, n; void main(){ I = inf; K = inf.zw; G = 0.; for (int j = 0; j < 16; j++) if (abs(uId[j] - inf.z) < 3e-6) G = uGone[j]; n = normal; w = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `flat varying float G; varying vec4 I; flat varying vec2 K; varying vec3 w, n; uniform sampler2D m; ${TONE}
      float rand(float a, float b){ return fract(sin(a*91.7 + b*47.3)*43758.5); }
      void main(){ if (G > .004 && hash(floor(gl_FragCoord.xy)) < G*1.02) discard; float id = K.x, fl = K.y, y = w.y + .2, k = rand(id, 1.); bool roof = n.y > .5; float dist = length(w - cameraPosition), fine = smoothstep(260., 90., dist);
        vec3 paint = k < .22 ? vec3(.72,.62,.47) : k < .40 ? vec3(.76,.72,.66) : k < .54 ? vec3(.62,.43,.31) : k < .66 ? vec3(.50,.55,.58) : k < .78 ? vec3(.74,.60,.36) : k < .88 ? vec3(.44,.40,.38) : vec3(.55,.62,.52); vec3 a;
        vec3 sky = roof ? vec3(.62,.52,.66) : vec3(.36,.31,.42) + vec3(.50,.27,.14)*max(dot(n, normalize(vec3(.86,0.,-.28))), 0.) + vec3(.05,.07,.14)*max(-n.z, 0.); vec3 glow = vec3(0.); float shine = 0.;
        if (roof) { float low = step(fl, 2.5); float rib = .86 + .14*sin((id > .5 ? w.x : w.z)*22.); vec3 tin = k < .5 ? vec3(.46,.44,.43) : k < .72 ? vec3(.42,.24,.16) : vec3(.27,.40,.42); a = mix(vec3(.42,.40,.38)*(.85 + .3*hash(floor(w.xz*.7))), tin*mix(1., rib, fine), low); }
        else {
          float bay = fl > 5. ? 2.1 : 2.7, nb = max(1., floor(I.y/bay)), u = (I.x/I.y + .5)*nb; float f = floor(y/3.3); vec2 q = vec2(fract(u), fract(y/3.3)); float c = floor(u), h = rand(id*13. + c, f), top = step(fl*3.3 - .1, y);
          bool curtain = fl > 5. && k > .55; vec2 lo = curtain ? vec2(.03,.05) : vec2(.24,.30), hi = curtain ? vec2(.97,.80) : vec2(.76,.80); float win = step(lo.x,q.x)*step(q.x,hi.x)*step(lo.y,q.y)*step(q.y,hi.y)*(1.-top)*step(3.2, I.y);
          a = paint*(.90 + .14*hash(floor(vec2(I.x, y)*2.5))) ; a *= 1. - .16*smoothstep(.93,.97,q.y)*fine; a *= mix(1., .72, smoothstep(2.6, 0., y)*.6);
          if (f < .5 && fl > 1.5 && I.y > 6. && rand(id, 7.) > .4) { win = step(.05,q.x)*step(q.x,.95)*step(.03,q.y)*step(q.y,.74); h = h > .35 ? .95 : h; float sign = step(.79,q.y)*step(q.y,.96)*step(.05,q.x)*step(q.x,.95); vec3 sc = .5 + .5*cos(6.28*(rand(id, c) + vec3(0.,.33,.67))); a = mix(a, sc*.8, sign); glow += sc*sign*.22; }
          float mull = max(step(abs(q.x - .5), .022), step(abs(q.y - .56), .012))*fine, fr = win*(1. - step(lo.x + .025, q.x)*step(q.x, hi.x - .025)*step(lo.y + .03, q.y)*step(q.y, hi.y - .03))*fine;
          float on = step(.64, h)*win; vec3 room = mix(vec3(1.,.70,.38), vec3(.80,.90,1.), step(.9, rand(h, id)))*(.45 + .75*rand(h, 3.))*(.62 + .38*smoothstep(.25,.8,q.y)); float cloth = step(.5, rand(h, 5.))*step(q.x, mix(lo.x, hi.x, .3 + .3*rand(h, 6.)));
          vec3 pane = vec3(.05,.065,.085); a = mix(a, pane, win); shine = win*(1.-on); glow += room*on*(1. - .55*cloth)*(1. - .8*max(mull, fr)); a = mix(a, vec3(.62,.60,.57), max(fr, mull*win));
          if (!curtain && fl > 2.5 && rand(id, 9.) > .5) { float rail = step(q.y, .26)*step(.02, q.y)*step(.5, f); a = mix(a, a*.62 + .05, rail*step(.5, fract(I.x*5.))*fine + rail*.25); }
        }
        vec3 street = textureLod(m, (w.xz + n.xz*5. + vec2(600.,620.))/1200., 4.).rgb*exp(-y*.16)*1.9; vec3 v = normalize(w - cameraPosition);
        vec3 o = a*(sky*mix(.62, 1., smoothstep(0., 9., y)) + street) + glow + shine*dusk(abs(reflect(v, n).y))*(.16 + .6*pow(1. - abs(dot(v, n)), 4.));
        o = mix(o, vec3(.42,.31,.39), smoothstep(120., 1000., length(w.xz))*.85); gl_FragColor = vec4(dither(tone(o)),1.); }` })); walls.frustumCulled = false; g.add(walls);

  // ---- trees and pots
  const wind = { v: `float sway = color.g*smoothstep(1.5, 7., position.y); transformed.x += sin(uT*1.1 + instanceMatrix[3].x + position.y*1.3)*.06*sway; transformed.z += cos(uT*.9 + instanceMatrix[3].x*2.)*.05*sway; vCol = vec4(color.rgb, fract(instanceMatrix[3].x*.371)*step(2., position.y));`, vHead: 'attribute vec4 color; uniform float uT; varying vec4 vCol;', fHead: 'varying vec4 vCol;', key: 'tree', uniforms: { uT: time },
    f: `if (vCol.g < .5) { diffuseColor = vec4(vCol.b > .5 ? vec3(.86,.84,.80) : vec3(.20,.15,.115), 1.); } else { if (diffuseColor.a < .42) discard; diffuseColor.a = 1.; vec3 lf = diffuseColor.rgb*2.1*(.82 + .4*vCol.b); if (vCol.a > .62 && lf.g > lf.r*.9 && vW.y > 2.) lf = mix(lf, vec3(.42,.27,.86)*(lf.g*2.3 + .05), .78); diffuseColor.rgb = lf; } diffuseColor.rgb *= mix(.35, 1.1, vCol.r);`,
    out: `if (vCol.g > .5) outgoingLight += diffuseColor.rgb*(vec3(.40,.33,.42) + vec3(1.5,.95,.5)*smoothstep(13., 3., vW.z)*smoothstep(-2., 3., vW.z)*smoothstep(9., 1., vW.y)*step(abs(vW.x), 42.));` };
  const leafy = plain(new THREE.MeshStandardMaterial({ map: a.leaf, roughness: 0.85, side: THREE.DoubleSide, envMap: kit.env.value }), wind); a.leaf.anisotropy = 4;
  const runs = map.runs.map((q) => ({ l: line(q.z), w: q.w })), R2 = runs[runs.length - 1], T = map.rail.map(line);
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, at: number[][], far?: THREE.BufferGeometry, beyond?: number) => { const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, y, z, ry = 0, s = 1], i) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, ry), S.setScalar(s)))); m.frustumCulled = false; g.add(m); const f = far && new THREE.InstancedMesh(far, mat, at.length); if (f) { f.frustumCulled = false; g.add(f); } sight.stand(m, f, beyond); return m; };
  const spots: number[][] = place.pots.map(([x, z]) => [x, 0.46, z, r() * 6, 0.92 + r() * 0.22]);
  for (let x = -160; x < 165; x += 13) if (Math.abs(x) > a.half + 5) spots.push([x + r() * 4, 0, 4.5 - r() * 2, r() * 6, 0.9 + r() * 0.5]);
  for (let x = -150; x < 160; x += 17) if (Math.abs(x - 11) > 14) spots.push([x + r() * 6, 0, R2.l.z(x) + R2.w / 2 + 3.6 + r() * 3, r() * 6, 0.9 + r() * 0.5]);
  for (const [x, z] of place.trees) spots.push([x, 0, z, r() * 6, 0.75 + r() * 0.4]);
  for (let i = 0; i < 54; i++) { const an = r() * 6.28, d = 70 + r() * 330, x = Math.sin(an) * d, z = -Math.abs(Math.cos(an) * d) - 12; if (z < a.back - 24 || Math.abs(x) > a.half + 32) spots.push([x, -0.2, z, r() * 6, 0.9 + r() * 0.9]); }
  [0, 1, 2].forEach((k) => put(a.trees['tree' + k], leafy, spots.filter((_, i) => i % 3 === k), a.trees['treefar' + k], 60));
  put(a.trees.plant, leafy, place.plants.map(([x, y, z], i) => [x, y, z, i * 1.7, y ? 0.95 : 1.1]));
  put(a.trees.shrub, leafy, place.pots.flatMap(([x, z]) => [-0.7, 0, 0.7].map((d, i) => [x + d, 0.44, z - 0.45 + ((i * 7) % 3) * 0.35, i * 2, 0.62])));

  // ---- traffic
  const paintJob = plain(new THREE.MeshStandardMaterial({ map: a.carTex[0], roughnessMap: a.carTex[1], metalnessMap: a.carTex[1], emissiveMap: a.carTex[2], emissive: '#ffffff', emissiveIntensity: 2.1, roughness: 1, metalness: 1, envMap: kit.env.value, envMapIntensity: 1.15 }), {
    vHead: 'attribute vec3 dye; varying vec3 vDye;', v: 'vDye = dye;', fHead: 'varying vec3 vDye; uniform sampler2D uMask;', f: 'diffuseColor.rgb *= mix(vec3(1.), vDye, step(.5, texture2D(uMask, vMapUv).r)*step(.35, diffuseColor.r));', key: 'car', uniforms: { uMask: { value: a.carTex[1] } } });
  const kinds = ['minibus', 'saloon', 'wagon'] as const; const dyes = ['#f2f3f4', '#c9ccd1', '#2a2c31', '#f2c521', '#8f1d1d', '#27406b', '#f2f3f4', '#71757c']; type Lane = { road: ReturnType<typeof line>; off: number; dir: number; v: number }; type Car = Lane & { k: number; i: number; x: number };
  // two carriageways run one way each; a single road carries both, keeping to the right
  const lanes: Lane[] = runs.flatMap((q, k) => { const c = Math.max(2, Math.round((q.w - 1.2) / 3.4)), wd = (q.w - 0.6) / c; return Array.from({ length: c }, (_, i) => { const dir = runs.length > 1 ? (k ? 1 : -1) : i < c / 2 ? -1 : 1; return { road: q.l, off: -q.w / 2 + 0.3 + wd * (i + 0.5), dir, v: 6.8 + ((i * 7 + k * 3) % 5) * 0.8 }; }); });
  const cars: Car[] = [], count = [0, 0, 0]; lanes.forEach((l, n) => { let x = -150 + r() * 26; while (x < 150) { const q = r(), k = n === 0 || n === lanes.length - 1 ? (q < 0.6 ? 0 : 1) : q < 0.3 ? 0 : q < 0.72 ? 1 : 2; cars.push({ ...l, k, i: count[k]++, x }); x += 26 + r() * 34; } });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const fleet = kinds.map((n, k) => { const dye = Array.from({ length: count[k] }, () => new THREE.Color(k ? dyes[Math.floor(r() * dyes.length)] : '#ffffff')); return { dye, m: [a.cars, a.carsFar].map((set) => { const geo = set[n].clone(); geo.setAttribute('dye', new THREE.InstancedBufferAttribute(new Float32Array(count[k] * 3), 3)); const m = new THREE.InstancedMesh(geo, paintJob, count[k]); m.frustumCulled = false; g.add(m); return m; }) }; });
  const under = (frag: string, blend: THREE.Blending, n: number) => { const m = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; void main(){ ${frag} }` }), n); m.frustumCulled = false; g.add(m); return m; };
  const shade = under('vec2 q = abs(v-.5)*2.; float a = smoothstep(1.,.45,q.x)*smoothstep(1.,.70,q.y); gl_FragColor = vec4(.02,.02,.03,a*.78);', THREE.NormalBlending, cars.length + 2);
  const beam = under('float d = v.y, x = abs(v.x-.5)*2.; float w = .34 + d*.6; float a = smoothstep(w, w*.2, x)*smoothstep(0.,.08,d)*pow(1.-d,1.5); gl_FragColor = vec4(vec3(1.,.84,.6)*a*.55, 1.);', THREE.AdditiveBlending, cars.length);
  const tail = under('vec2 q = (v-.5)*2.; float a = smoothstep(1.,0.,length(q)); gl_FragColor = vec4(vec3(1.,.10,.04)*a*a*.34, 1.);', THREE.AdditiveBlending, cars.length);
  const dyeOne = (geo: THREE.BufferGeometry) => { const c = geo.clone(); c.setAttribute('dye', new THREE.InstancedBufferAttribute(new Float32Array(6).fill(1), 3)); return c; };
  const trams = new THREE.InstancedMesh(dyeOne(a.cars.tram), paintJob, 2); trams.frustumCulled = false; g.add(trams); const tram = T.length ? [{ l: T[0], dir: -1, x: 165 }, { l: T[T.length - 1], dir: 1, x: -330 }] : []; trams.count = tram.length;

  // ---- people
  const skin = a.faces.map((t) => plain(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide, envMap: kit.env.value, envMapIntensity: 1.25 }), { key: 'body', f: 'diffuseColor.rgb *= 1.2;', out: 'outgoingLight += diffuseColor.rgb*vec3(.95,.66,.40)*smoothstep(9., 2., vW.z)*step(-3., vW.z)*step(abs(vW.x), 40.);' }));
  const walkers = Array.from({ length: 16 }, (_, i) => ({ who: i % 4, x: -70 + i * 9 + r() * 5, z: i % 3 === 2 ? 0 : place.walk - (i % 2) * 0.55, far: i % 3 === 2, dir: i % 2 ? 1 : -1, v: 1.15 + r() * 0.35, ph: r() * 8, m: null as unknown as THREE.Mesh }));
  walkers.forEach((w) => { w.m = new THREE.Mesh(a.people[`walk${w.who}_0`], skin[w.who]); g.add(w.m); });
  const far = R2.l.z(12) + R2.w / 2 + 2.6, groups = [...place.out, [16, far + 0.9, 3.2, 0], [17, far + 0.6, 2.6, 5], [-9, far + 1.4, 3, 2]], up = place.up.map(([x, z, ry, k]) => [x, lv, z, ry, k]);
  for (let k = 0; k < 6; k++) { const at = [...groups.filter((q) => q[3] === k).map(([x, z, ry]) => [x, 0, z, ry]), ...up.filter((q) => q[4] === k).map(([x, y, z, ry]) => [x, y, z, ry])]; if (at.length) put(a.people['stand' + k], skin[k], at, a.peopleFar['stand' + k], 25); }
  under('float a = smoothstep(.5,.05,length(v-.5)); gl_FragColor = vec4(.03,.025,.035,a*.55);', THREE.NormalBlending, 0);
  const feet = under('float a = smoothstep(.5,.05,length(v-.5)); gl_FragColor = vec4(.03,.025,.035,a*.6);', THREE.NormalBlending, groups.length + up.length + walkers.length); [...groups.map(([x, z]) => [x, 0.03, z]), ...up.map(([x, y, z]) => [x, y + 0.02, z])].forEach(([x, y, z], i) => feet.setMatrixAt(i + walkers.length, M.compose(P.set(x, y, z), Q.identity(), S.set(0.9, 1, 0.9))));
  // mannequins in the windows
  const body = plain(new THREE.MeshStandardMaterial({ color: '#efe9df', roughness: 0.4, envMap: kit.env.value }), { key: 'doll', vHead: 'attribute vec4 color; varying float vP2; varying vec3 vI;', v: 'vP2 = color.g; vI = instanceMatrix[3].xyz;', fHead: 'varying float vP2; varying vec3 vI;', f: 'if (vP2 > .2 && vP2 < .3) discard; if (vP2 > .4) { vec3 dy = .5 + .5*cos(6.283*(fract(vI.x*.73 + vI.y*.31) + vec3(.0,.28,.61))); diffuseColor.rgb = mix(dy*dy*.7 + .03, vec3(.86,.80,.70), step(.72, fract(vI.x*1.9))); }', out: 'outgoingLight = diffuseColor.rgb*(.42 + .75*clamp(.5 + .5*(inverse(viewMatrix)*vec4(normal, 0.)).y, 0., 1.))*vec3(1.05,.95,.82);' });
  [1, 5].forEach((k, j) => put(a.peopleFar['stand' + k], body, place.dolls.filter((_, i) => i % 2 === j)));

  const eye = new THREE.Vector3(0, 0, 44); const move = (dt: number, from = eye) => {
    time.value += dt; const q = still ? 0 : dt; for (const f of fleet) for (const m of f.m) m.count = 0;
    cars.forEach((c, n) => {
      c.x += c.dir * c.v * q; if (c.x * c.dir > 165) c.x -= 330 * c.dir; const z = c.road.z(c.x) + c.off, slope = (c.road.z(c.x + 2) - c.road.z(c.x - 2)) / 4, ry = Math.atan2(-c.dir, -c.dir * slope), L = [4.7, 4.4, 4.9][c.k], fx = c.dir, fz = c.dir * slope;
      Q.setFromAxisAngle(Y, ry); const f = fleet[c.k], m = f.m[(c.x - from.x) ** 2 + (z - from.z) ** 2 + from.y ** 2 < 1300 ? 0 : 1], at = m.count++; m.setMatrixAt(at, M.compose(P.set(c.x, -0.13, z), Q, S.set(1, 1, 1))); (m.geometry.getAttribute('dye') as THREE.InstancedBufferAttribute).setXYZ(at, f.dye[c.i].r, f.dye[c.i].g, f.dye[c.i].b); shade.setMatrixAt(n, M.compose(P.set(c.x, -0.115, z), Q, S.set(2.7, 1, L + 1.1)));
      beam.setMatrixAt(n, M.compose(P.set(c.x + fx * (L / 2 + 4.6), -0.105, z + fz * (L / 2 + 4.6)), Q, S.set(5, 1, 9.4))); tail.setMatrixAt(n, M.compose(P.set(c.x - fx * (L / 2 + 0.8), -0.105, z - fz * (L / 2 + 0.8)), Q, S.set(3, 1, 3)));
    });
    tram.forEach((t, i) => { t.x += t.dir * 9.5 * q; if (t.x * t.dir > 360) t.x -= 720 * t.dir; const z = t.l.z(t.x), slope = (t.l.z(t.x + 9) - t.l.z(t.x - 9)) / 18; Q.setFromAxisAngle(Y, Math.atan2(-t.dir, -t.dir * slope)); trams.setMatrixAt(i, M.compose(P.set(t.x, 0.06, z), Q, S.set(1, 1, 1))); shade.setMatrixAt(cars.length + i, M.compose(P.set(t.x, 0.05, z), Q, S.set(4, 1, 30))); });
    for (const f of fleet) for (const m of f.m) m.geometry.getAttribute('dye').needsUpdate = true;
    for (const m of [...fleet.flatMap((f) => f.m), shade, beam, tail, trams]) m.instanceMatrix.needsUpdate = true;
    walkers.forEach((w, i) => { w.x += w.dir * w.v * q; if (Math.abs(w.x) > 80) w.x = -80 * w.dir; const z = w.far ? R2.l.z(w.x) + R2.w / 2 + 1.8 : w.z; w.m.geometry = a.people[`walk${w.who}_${Math.floor(time.value * 7.4 * w.v / 1.3 * +!still + w.ph) % 8}`]; w.m.position.set(w.x, 0, z); w.m.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; feet.setMatrixAt(i, M.compose(P.set(w.x, 0.03, z), Q.identity(), S.set(0.95, 1, 0.8))); }); feet.instanceMatrix.needsUpdate = true;
  };
  // the road and everybody on it
  const lo = Math.min(...runs.map((q) => Math.min(...[-160, -80, 0, 80, 160].map((x) => q.l.z(x))) - q.w)), hi = Math.max(...runs.map((q) => Math.max(...[-160, -80, 0, 80, 160].map((x) => q.l.z(x))) + q.w)), wheels = [...fleet.flatMap((f) => f.m), shade, beam, tail]; sight.zone(new THREE.Box3(new THREE.Vector3(-180, -1, lo - 8), new THREE.Vector3(180, 5, hi + 8)), (v) => wheels.forEach((m) => (m.visible = v)));
  move(0); return { group: g, sight, update: move, dispose: () => ridge.dispose(), env: [paintJob, leafy, body, ...skin] };
}

/** Clear glazing: invisible head-on, mirrors the real street at a glance. */
export const glass = (env: THREE.CubeTexture | THREE.Texture | null, lv = 14) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uFade: { value: 1 }, uEnv: { value: env }, uLv: { value: lv } }, vertexShader: 'varying vec3 w, n; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; n = normal; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
  fragmentShader: `varying vec3 w, n; uniform float uFade, uLv; uniform samplerCube uEnv; ${TONE} void main(){ vec3 v = normalize(w-cameraPosition), r = reflect(v, normalize(n + vec3(sin(w.x*2.4 + floor(w.y/4.6)*2.)*.004, cos(w.x*1.3)*.004, 0.))); float f = .10 + .72*pow(1.-abs(dot(v,n)), 3.); if (w.y > uLv) f *= uFade; vec3 c = textureCube(uEnv, vec3(-r.x, r.yz)).rgb; gl_FragColor = vec4(c, f); }` });
