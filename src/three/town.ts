import * as THREE from 'three';
import map from '../../shared/town.json';
import { TONE } from './shaders';
import { plain, type Kit } from './surface';
import { rng } from '../lib/audience';

/** The real surroundings of the mall: 4,900 building outlines, the streets, the light rail and the mountain line, from open map data.
 *  Traffic keeps to the right, trams run in both directions, people walk the pavement. */
type P2 = [number, number]; type Geo = Record<string, THREE.BufferGeometry>;
const Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();

function line(points: P2[]) { // a road as something you can drive along, from -x to +x
  const p = [...points].sort((a, b) => a[0] - b[0]); return { z: (x: number) => { let i = 1; while (i < p.length - 1 && p[i][0] < x) i++; const [a, b] = [p[i - 1], p[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1); } };
}
function outlines(bin: Int16Array) { // walls and roofs, all in one mesh
  const pos: number[] = [], nor: number[] = [], inf: number[] = []; let o = 1; const n = bin[0];
  for (let k = 0; k < n; k++) {
    const c = bin[o++], floors = bin[o++]; const q: P2[] = []; for (let i = 0; i < c; i++) q.push([bin[o++] / 10, bin[o++] / 10]);
    if (q.some((p) => Math.abs(p[0]) < 39 && p[1] > -45 && p[1] < 4)) continue; // the mall stands here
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

export function town(kit: Kit, a: { bin: Int16Array; ground: THREE.Texture; cars: Geo; carsFar: Geo; carTex: THREE.Texture[]; trees: Geo; leaf: THREE.Texture; people: Geo; peopleFar: Geo; faces: THREE.Texture[] }, still: boolean) {
  const g = new THREE.Group(), time = { value: 0 }, r = rng(11);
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
        gl_FragColor = vec4(dither(tone(c)), 1.); }` })); sky.frustumCulled = false; sky.renderOrder = -10; g.add(sky);
  // ---- ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { m: { value: a.ground } }, vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform sampler2D m; ${TONE} void main(){ vec2 u = (w.xz + vec2(600.,620.))/1200.; vec3 c = texture2D(m, u).rgb*1.35; float o = max(abs(u.x-.5), abs(u.y-.5)); c = mix(c, vec3(.15,.12,.13), smoothstep(.44,.5,o)); c *= .9 + .2*hash(floor(w.xz*3.)); float d = length(w.xz); c = mix(c, vec3(.42,.31,.39), smoothstep(160.,1100.,d)*.92); gl_FragColor = vec4(dither(tone(c)),1.); }` })); ground.position.y = -0.24; g.add(ground);
  // ---- the neighbourhood
  const walls = new THREE.Mesh(outlines(a.bin), new THREE.ShaderMaterial({ uniforms: { m: { value: a.ground } },
    vertexShader: 'attribute vec4 inf; varying vec4 I; flat varying vec2 K; varying vec3 w, n; void main(){ I = inf; K = inf.zw; n = normal; w = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec4 I; flat varying vec2 K; varying vec3 w, n; uniform sampler2D m; ${TONE}
      float rand(float a, float b){ return fract(sin(a*91.7 + b*47.3)*43758.5); }
      void main(){ float id = K.x, fl = K.y, y = w.y + .2, k = rand(id, 1.); bool roof = n.y > .5; float dist = length(w - cameraPosition), fine = smoothstep(260., 90., dist);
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
  const R1 = map.roads.filter((q) => q.w === 8 && Math.min(...q.p.map((p) => p[0])) < 0 && Math.max(...q.p.map((p) => p[0])) > 0).map((q) => line(q.p as P2[])).sort((x, y) => Math.abs(x.z(0)) - Math.abs(y.z(0)))[0];
  const R2 = map.roads.filter((q) => q.w > 12).map((q) => ({ l: line(q.p as P2[]), d: Math.min(...q.p.map((p) => Math.abs(p[0]))), z: line(q.p as P2[]).z(0) })).filter((q) => q.z > 20 && q.z < 60).sort((x, y) => x.d - y.d)[0].l; const T = map.rail.map((q) => line(q as P2[])).sort((x, y) => x.z(0) - y.z(0));
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, at: number[][]) => { const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, y, z, ry = 0, s = 1], i) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, ry), S.setScalar(s)))); m.frustumCulled = false; g.add(m); return m; };
  const spots: number[][] = []; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) spots.push([s * (17.4 + k * 8.4), 0.46, 6.05, r() * 6, 0.92 + r() * 0.22]);
  for (let x = -160; x < 165; x += 13) if (Math.abs(x) > 44) spots.push([x + r() * 4, 0, 4.5 - r() * 2, r() * 6, 0.9 + r() * 0.5]);
  for (let x = -150; x < 160; x += 17) if (Math.abs(x - 11) > 14) spots.push([x + r() * 6, 0, R2.z(x) + 11 + r() * 3, r() * 6, 0.9 + r() * 0.5]);
  for (let i = 0; i < 54; i++) { const an = r() * 6.28, d = 70 + r() * 330, x = Math.sin(an) * d, z = -Math.abs(Math.cos(an) * d) - 12; if (z < -66 || Math.abs(x) > 70) spots.push([x, -0.2, z, r() * 6, 0.9 + r() * 0.9]); }
  [0, 1, 2].forEach((k) => put(a.trees['tree' + k], leafy, spots.filter((_, i) => i % 3 === k)));
  put(a.trees.plant, leafy, [[-11.2, 0, 5.2, 0.4, 1.1], [11.2, 0, 5.2, 2, 1.1], [-7.4, 0.02, 1.6, 1, 0.9], [7.4, 0.02, 1.6, 3, 0.9], ...[-34, -27, -19.6, -12.6, 13.6, 20.8, 28.2, 35.4].map((x, i) => [x, 14, -2.2, i, 0.95])]);
  put(a.trees.shrub, leafy, [-1, 1].flatMap((s) => [0, 1, 2].flatMap((k) => [-0.7, 0, 0.7].map((d, i) => [s * (17.4 + k * 8.4) + d, 0.44, 5.6 + ((i * 7) % 3) * 0.35, i * 2, 0.62]))));

  // ---- traffic
  const paintJob = plain(new THREE.MeshStandardMaterial({ map: a.carTex[0], roughnessMap: a.carTex[1], metalnessMap: a.carTex[1], emissiveMap: a.carTex[2], emissive: '#ffffff', emissiveIntensity: 2.1, roughness: 1, metalness: 1, envMap: kit.env.value, envMapIntensity: 1.15 }), {
    vHead: 'attribute vec3 dye; varying vec3 vDye;', v: 'vDye = dye;', fHead: 'varying vec3 vDye; uniform sampler2D uMask;', f: 'diffuseColor.rgb *= mix(vec3(1.), vDye, step(.5, texture2D(uMask, vMapUv).r)*step(.35, diffuseColor.r));', key: 'car', uniforms: { uMask: { value: a.carTex[1] } } });
  const kinds = ['minibus', 'saloon', 'wagon'] as const; const dyes = ['#f2f3f4', '#c9ccd1', '#2a2c31', '#f2c521', '#8f1d1d', '#27406b', '#f2f3f4', '#71757c']; type Car = { k: number; i: number; road: typeof R1; off: number; dir: number; v: number; x: number };
  const lanes: { road: typeof R1; off: number; dir: number; v: number }[] = [{ road: R1, off: -1.95, dir: -1, v: 7.4 }, { road: R1, off: 1.95, dir: -1, v: 9.2 }, { road: R2, off: -5.4, dir: 1, v: 10.4 }, { road: R2, off: -1.8, dir: 1, v: 9 }, { road: R2, off: 1.8, dir: 1, v: 8.2 }, { road: R2, off: 5.4, dir: 1, v: 6.6 }];
  const cars: Car[] = [], count = [0, 0, 0]; lanes.forEach((l, n) => { let x = -150 + r() * 26; while (x < 150) { const q = r(), k = n === 0 || n === 5 ? (q < 0.6 ? 0 : 1) : q < 0.3 ? 0 : q < 0.72 ? 1 : 2; cars.push({ ...l, k, i: count[k]++, x }); x += 26 + r() * 34; } });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const fleet = kinds.map((n, k) => { const dye = Array.from({ length: count[k] }, () => new THREE.Color(k ? dyes[Math.floor(r() * dyes.length)] : '#ffffff')); return { dye, m: [a.cars, a.carsFar].map((set) => { const geo = set[n].clone(); geo.setAttribute('dye', new THREE.InstancedBufferAttribute(new Float32Array(count[k] * 3), 3)); const m = new THREE.InstancedMesh(geo, paintJob, count[k]); m.frustumCulled = false; g.add(m); return m; }) }; });
  const under = (frag: string, blend: THREE.Blending, n: number) => { const m = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; void main(){ ${frag} }` }), n); m.frustumCulled = false; g.add(m); return m; };
  const shade = under('vec2 q = abs(v-.5)*2.; float a = smoothstep(1.,.45,q.x)*smoothstep(1.,.70,q.y); gl_FragColor = vec4(.02,.02,.03,a*.78);', THREE.NormalBlending, cars.length + 2);
  const beam = under('float d = v.y, x = abs(v.x-.5)*2.; float w = .34 + d*.6; float a = smoothstep(w, w*.2, x)*smoothstep(0.,.08,d)*pow(1.-d,1.5); gl_FragColor = vec4(vec3(1.,.84,.6)*a*.55, 1.);', THREE.AdditiveBlending, cars.length);
  const tail = under('vec2 q = (v-.5)*2.; float a = smoothstep(1.,0.,length(q)); gl_FragColor = vec4(vec3(1.,.10,.04)*a*a*.34, 1.);', THREE.AdditiveBlending, cars.length);
  const dyeOne = (geo: THREE.BufferGeometry) => { const c = geo.clone(); c.setAttribute('dye', new THREE.InstancedBufferAttribute(new Float32Array(6).fill(1), 3)); return c; };
  const trams = new THREE.InstancedMesh(dyeOne(a.cars.tram), paintJob, 2); trams.frustumCulled = false; g.add(trams); const tram = [{ l: T[0], dir: -1, x: 165 }, { l: T[T.length - 1], dir: 1, x: -330 }];

  // ---- people
  const skin = a.faces.map((t) => plain(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide, envMap: kit.env.value, envMapIntensity: 1.25 }), { key: 'body', f: 'diffuseColor.rgb *= 1.2;', out: 'outgoingLight += diffuseColor.rgb*vec3(.95,.66,.40)*smoothstep(9., 2., vW.z)*step(-3., vW.z)*step(abs(vW.x), 40.);' }));
  const walkers = Array.from({ length: 16 }, (_, i) => ({ who: i % 4, x: -70 + i * 9 + r() * 5, z: i % 3 === 2 ? 0 : 7.35 - (i % 2) * 0.55, far: i % 3 === 2, dir: i % 2 ? 1 : -1, v: 1.15 + r() * 0.35, ph: r() * 8, m: null as unknown as THREE.Mesh }));
  walkers.forEach((w) => { w.m = new THREE.Mesh(a.people[`walk${w.who}_0`], skin[w.who]); g.add(w.m); });
  const groups = [[-5.2, 4.9, 1.1, 0], [-4.3, 5.4, -1.7, 1], [6.6, 5.6, 2.4, 2], [7.2, 4.8, -0.6, 3], [6.1, 4.9, 1.2, 5], [1.4, 2.6, 3.1, 4], [-1.6, -2.6, 0.2, 1], [3.9, -3.2, -2.2, 0], [22.5, 7.1, 0.3, 5], [-23, 7.0, -0.5, 4], [-22.2, 7.2, -2.1, 3], [16, 47.5, 3.2, 0], [17, 47.2, 2.6, 5], [-9, 48, 3.0, 2]];
  const up = [[-22, 14, -6.6, 0.8, 1], [-17, 14, -5.4, 3.2, 0], [0.8, 14, -3.4, 3.1, 3], [-0.4, 14, -3.2, 2.9, 5], [3.6, 14, -3.5, 3.4, 4], [-3.4, 14, -6.2, 0, 1], [2.2, 14, -6.2, 0.2, 0], [12.4, 14, -2.2, 3.4, 2], [28.4, 14, -6.8, 0.4, 5], [21, 14, -7.4, 1.8, 3], [35.6, 14, -6.9, 3, 1], [-34.8, 14, -6.9, 3.1, 2]];
  for (let k = 0; k < 6; k++) { const at = [...groups.filter((q) => q[3] === k).map(([x, z, ry]) => [x, 0, z, ry]), ...up.filter((q) => q[4] === k).map(([x, y, z, ry]) => [x, y, z, ry])]; if (at.length) put(a.people['stand' + k], skin[k], at); }
  under('float a = smoothstep(.5,.05,length(v-.5)); gl_FragColor = vec4(.03,.025,.035,a*.55);', THREE.NormalBlending, 0);
  const feet = under('float a = smoothstep(.5,.05,length(v-.5)); gl_FragColor = vec4(.03,.025,.035,a*.6);', THREE.NormalBlending, groups.length + up.length + walkers.length); [...groups.map(([x, z]) => [x, 0.03, z]), ...up.map(([x, y, z]) => [x, y + 0.02, z])].forEach(([x, y, z], i) => feet.setMatrixAt(i + walkers.length, M.compose(P.set(x, y, z), Q.identity(), S.set(0.9, 1, 0.9))));
  // mannequins in the windows
  const body = plain(new THREE.MeshStandardMaterial({ color: '#efe9df', roughness: 0.4, envMap: kit.env.value }), { key: 'doll', vHead: 'attribute vec4 color; varying float vP2; varying vec3 vI;', v: 'vP2 = color.g; vI = instanceMatrix[3].xyz;', fHead: 'varying float vP2; varying vec3 vI;', f: 'if (vP2 > .2 && vP2 < .3) discard; if (vP2 > .4) { vec3 dy = .5 + .5*cos(6.283*(fract(vI.x*.73 + vI.y*.31) + vec3(.0,.28,.61))); diffuseColor.rgb = mix(dy*dy*.7 + .03, vec3(.86,.80,.70), step(.72, fract(vI.x*1.9))); }', out: 'outgoingLight = diffuseColor.rgb*(.42 + .75*clamp(.5 + .5*(inverse(viewMatrix)*vec4(normal, 0.)).y, 0., 1.))*vec3(1.05,.95,.82);' });
  const dolls: number[][] = []; for (const s of [-1, 1]) for (const y of [0.42, 5.12, 9.62]) for (let k = 0; k < 6; k++) { const x = s * (15.6 + k * 4.3 + (y > 1 ? 1.1 : 0)); if ((k + Math.round(y)) % 3 !== 2) dolls.push([x - 0.3, y + 0.1, -1.25, 0.25 - r() * 0.5]); if (k % 2 === 0) dolls.push([x + 0.55, y + 0.1, -1.15, -0.3 + r() * 0.4]); }
  [1, 5].forEach((k, j) => put(a.peopleFar['stand' + k], body, dolls.filter((_, i) => i % 2 === j)));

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
    walkers.forEach((w, i) => { w.x += w.dir * w.v * q; if (Math.abs(w.x) > 80) w.x = -80 * w.dir; const z = w.far ? R2.z(w.x) + 9.2 : w.z; w.m.geometry = a.people[`walk${w.who}_${Math.floor(time.value * 7.4 * w.v / 1.3 * +!still + w.ph) % 8}`]; w.m.position.set(w.x, 0, z); w.m.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; feet.setMatrixAt(i, M.compose(P.set(w.x, 0.03, z), Q.identity(), S.set(0.95, 1, 0.8))); }); feet.instanceMatrix.needsUpdate = true;
  };
  move(0); return { group: g, update: move, env: [paintJob, leafy, body, ...skin] };
}

/** Clear glazing: invisible head-on, mirrors the real street at a glance. */
export const glass = (env: THREE.CubeTexture | THREE.Texture | null) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uFade: { value: 1 }, uEnv: { value: env } }, vertexShader: 'varying vec3 w, n; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; n = normal; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
  fragmentShader: `varying vec3 w, n; uniform float uFade; uniform samplerCube uEnv; ${TONE} void main(){ vec3 v = normalize(w-cameraPosition), r = reflect(v, normalize(n + vec3(sin(w.x*2.4 + floor(w.y/4.6)*2.)*.004, cos(w.x*1.3)*.004, 0.))); float f = .10 + .72*pow(1.-abs(dot(v,n)), 3.); if (w.y > 14. ) f *= uFade; vec3 c = textureCube(uEnv, vec3(-r.x, r.yz)).rgb; gl_FragColor = vec4(c, f); }` });
