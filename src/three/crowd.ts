import * as THREE from 'three';
import { FILMLIGHT, TONE } from './shaders';
import { DEVELOP, HALL, roomUniforms, type Share } from './inside';
import type { Hall } from '../lib/layout';

export interface CrowdOpt { hall: Hall; share: Share; /** Light as felt all over the seating. */ felt: THREE.Texture; state?: THREE.Texture; sheet?: THREE.Texture; relief: THREE.Texture; signs: THREE.Texture; uAttend: { value: number }; uMove: { value: number } }
const FELT = `uniform sampler2D tFelt; varying vec3 vUp, vSide, vFace;
  vec3 felt(float k, vec2 q){ q.x = (k + clamp(q.x, .04, .96))/5.; vec3 c = pow(texture2D(tFelt, q).rgb, vec3(2.2))*4.; return c; }
  void feel(vec3 at, vec3 n){ vec2 q = vec2(at.x/(uRoom.x - .5) + .5, at.z/uRoom.y); vUp = felt(0., q); vSide = felt(n.x < 0. ? 3. : 4., q); vFace = felt(n.z < 0. ? 1. : 2., q); }`;
/** What a small patch of cloth or skin receives: the house as baked round it, and the picture as a real sheet of light. */
const RECEIVE = `varying vec3 vUp, vSide, vFace;
  vec3 room(vec3 n){ vec3 s = n*n; return n.y > 0. ? vUp*s.y + vSide*s.x + vFace*s.z : (vUp*.16 + vSide*.12)*s.y + vSide*s.x + vFace*s.z; }
  float form(vec3 p, out vec3 L){ vec3 d = uCentre - p; float r2 = dot(d, d), a = uScreen.x*uScreen.y; L = d/sqrt(r2); return a*max(-L.z, .05)/(3.1416*r2 + a); }`;

/** Chairs. Colour: r shade, g what it is made of, b tips up. The second set of numbers in uv is the distance to the nearest seam and the way along it. */
export function chairs(o: CrowdOpt) {
  const U = { ...roomUniforms(o.hall, o.share), uPal: { value: o.hall.seat.map((c) => new THREE.Color(c)) }, tState: { value: o.state! }, tFelt: { value: o.felt }, tD: { value: o.relief }, tMap: { value: o.signs }, uTop: { value: o.hall.height }, uSoft: { value: o.hall.chair === 'modern' || o.hall.chair === 'recliner' ? 0 : 1 } };
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: `attribute float aId, aNo; attribute vec4 color; uniform sampler2D tState; uniform vec2 uScreen; uniform vec4 uRoom; uniform float uTop; varying vec3 vP, vN, vO, vM, vV, vE; varying vec4 vS; varying vec2 vUv; varying vec4 vK; ${FELT}
      void main(){ vec3 q = position, n = normal; vO = q; vM = n; vUv = uv; vS = texelFetch(tState, ivec2(int(aId + .5), 0), 0);
        if (color.b > .5) { float t = (1.-vS.x)*1.22, s = sin(t), c = cos(t); vec3 h = vec3(0.,.40,.13); q -= h; q.yz = mat2(c,-s,s,c)*q.yz; n.yz = mat2(c,-s,s,c)*n.yz; q += h; }
        vec4 l = instanceMatrix*vec4(q, 1.); vP = l.xyz; vN = mat3(instanceMatrix)*n; feel(instanceMatrix[3].xyz, normalize(vN)); vec4 w = modelMatrix*l; vV = cameraPosition - w.xyz; vec4 e = viewMatrix*w; vE = e.xyz; vK = vec4(floor(color.g*4. + .5), color.r, aNo, step(uTop, cameraPosition.y - modelMatrix[3].y)); gl_Position = projectionMatrix*e; }`,
    fragmentShader: `uniform vec3 uPal[4]; uniform float uSoft; uniform sampler2D tD, tMap; varying vec3 vP, vN, vO, vM, vV, vE; varying vec4 vS; varying vec2 vUv; varying vec4 vK; ${FILMLIGHT} ${HALL} ${TONE} ${DEVELOP} ${RECEIVE}
      void main(){ int part = int(vK.x + .5); vec3 N = normalize(vN), V = normalize(vV), M = abs(vM); bool soft = part == 0 || part == 3; vec2 q = M.x > .62 ? vO.zy : M.y > .7 ? vO.xz : vO.xy; vec3 T = M.x > .62 ? vec3(0.,0.,1.) : vec3(1.,0.,0.), B = M.y > .7 ? vec3(0.,0.,1.) : vec3(0.,1.,0.);
        vec4 d = texture2D(tD, q*mix(9., 5.2, uSoft) + vK.z*.37), g = texture2D(tD, q*.9 + vK.z*.13); vec3 a = uPal[min(part, 3)]; float ao = vK.y*mix(.30, 1., smoothstep(.05, .85, vO.y)), rough = .42, f0 = .045, wear = 0.;
        vec3 n = N; if (soft) { n = normalize(N + (T*(d.r - .5) + B*(d.g - .5))*mix(.16, .9, uSoft) + (T*(g.r - .5) + B*(g.g - .5))*.22); a *= 1. + (d.b - .5)*mix(.25, .8, uSoft) + (g.b - .5)*.22; rough = mix(.36, 1., uSoft); f0 = mix(.05, .02, uSoft);
          float s = abs(vUv.x), w = max(fwidth(vUv.x), .0004), near = clamp(.0035/w, 0., 1.); ao *= 1. - .62*exp(-s*s/(.000012 + w*w))*near; float th = (1. - smoothstep(.0004, .0014 + w, abs(s - .0062)))*(1. - smoothstep(.22, .30, abs(fract(vUv.y/.0072) - .5)))*clamp(.0016/w, 0., 1.); a = mix(a, a*1.5 + .05, th*.8); a *= 1. + .16*sin(vUv.y*330.)*exp(-s*70.)*near; }
        else if (part == 1) { a *= 1. + (d.b - .5)*.35; n = normalize(N + (T*(d.r - .5) + B*(d.g - .5))*.35); rough = .5; } else { rough = .3; f0 = .10; a *= .07; }
        if (part == 4) { float c = floor(vUv.x*3.), i = c < .5 ? floor(vK.z/64.) : c < 1.5 ? floor(mod(vK.z, 64.)/10.) + 26. : mod(mod(vK.z, 64.), 10.) + 26.; vec2 u = (vec2(mod(i, 16.), floor(i/16.)) + vec2(.18 + .64*fract(vUv.x*3.), 1. - vUv.y))*vec2(.0625,.125); a = mix(uPal[2]*.6, vec3(.012), textureLod(tMap, vec2(u.x, 1. - u.y), 0.).r*clamp(.004/fwidth(vUv.y)*20., 0., 1.)); f0 = .2; }
        vec3 L; float fm = form(vP, L), h = lit(vP.z); vec3 fl = filmLight(vP, uScreen)*uOn*(3. - 2.*uHouse), film = fl*fm, house = fill(room(n))*power(h); float shade = smoothstep(.15, .85, vO.y), nl = max(dot(n, L), 0.), nv = max(dot(n, V), 0.), F = pow(1. - nv, 5.); vec3 R = reflect(-V, n);
        vec3 e = house + film*(5.2*nl*shade + .16) , c = a*ao*e; float f = mix(f0, 1., F*(1. - rough*.8)); float up = max(n.y, 0.);
        c += ao*(uSoft > .5 && soft ? a*e*pow(1. - nv, 2.5)*1.5 : f*(picture(vP, R, rough)*shade*(1. - .6*uHouse) + vec3(1.,.90,.74)*lamps(vP, R, rough)*h*6.*ao + e*.16));
        float far = vK.w, rim = pow(1. - nv, 2.2); vec3 warm = vec3(1.,.66,.34);      // the ones you picked keep their cloth and catch a warm light; from above it is a small spotlight
        c *= 1. - .32*far; c = mix(c, c*.42, vS.z*far*(1. - vS.y)); c = mix(c, vec3(1.,.36,.012)*ao*(.42 + 1.45*up + .3*rim), vS.y*far); c += warm*vS.y*ao*(a*(.10 + .55*up)*2.*(1. - far) + rim*.05); c += (warm*a*(.5 + 2.2*up) + vec3(1.,.42,.10)*(.42*up + .06))*vS.w*ao*(1. - vS.z)*(.35 + .65*far); c = mix(c, vec3(.95,.30,.03)*ao*(.16 + .62*up), vS.w*far*(1. - vS.z)*(1. - vS.y)*.85);
        gl_FragColor = expose(c, vE); }` });
}

/** People. Colour: r shade, g skin/hair/cloth/shoe/eye, b how much it follows the head. */
export function guests(o: CrowdOpt) {
  const U = { ...roomUniforms(o.hall, o.share), map: { value: o.sheet! }, tFelt: { value: o.felt }, tD: { value: o.relief }, uAttend: o.uAttend, uMove: o.uMove };
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: `attribute float aId; attribute vec3 aNeck; attribute vec4 color; uniform vec2 uScreen; uniform vec4 uRoom; uniform float uTime, uAttend, uMove; varying vec3 vP, vN, vO, vV, vE; varying vec4 vS; varying vec2 vUv; varying vec3 vK; ${FELT}
      float rnd(float x){ return fract(sin(x*127.1)*43758.5453); }
      vec2 gaze(float id){ // now and then someone looks at a friend or down at the popcorn, never two at the same moment
        float every = 9. + 9.*rnd(id + .3), t = uTime/every + rnd(id), k = floor(t), f = fract(t)*every, r = rnd(id*3.1 + k), chat = 1. - uAttend, hold = mix(1.6, 4.5, chat); float on = smoothstep(0., .7, f)*(1. - smoothstep(hold, hold + .8, f))*step(r, mix(.22, .8, chat)); float side = rnd(id*7.7 + k) < .5 ? -1. : 1.;
        vec2 g = rnd(id + k*2.3) < .7 ? vec2(side*(.55 + .4*rnd(k + id)), .05) : vec2(side*.12, .38); return g*on*uMove + vec2(sin(uTime*.31 + id)*.035, sin(uTime*.23 + id*1.7)*.02)*uMove; }
      void main(){ vec3 q = position, n = normal; vO = q; vUv = uv; vS = vec4(fract(aId*.618), fract(aId*.377), fract(aId*.171), fract(aId*.839)); float w = color.b; vec2 g = gaze(aId)*w;
        float chest = smoothstep(.62, .95, q.y)*(1. - smoothstep(1.02, 1.16, q.y))*(1. - w); q += n*chest*.0045*sin(uTime*(1.25 + .5*vS.x) + aId)*uMove; q.y += (chest*.6 + w)*.0022*sin(uTime*(1.25 + .5*vS.x) + aId)*uMove;
        if (w > .001) { float c = cos(g.y), s = sin(g.y); q -= aNeck; q.yz = mat2(c,-s,s,c)*q.yz; n.yz = mat2(c,-s,s,c)*n.yz; c = cos(g.x); s = sin(g.x); q.xz = mat2(c,-s,s,c)*q.xz; n.xz = mat2(c,-s,s,c)*n.xz; q += aNeck; }
        vec4 l = instanceMatrix*vec4(q, 1.); vP = l.xyz; if (dot(n, n) < .2) n = vec3(0.,1.,0.); vN = mat3(instanceMatrix)*n; feel(instanceMatrix[3].xyz, normalize(vN)); vec4 m = modelMatrix*l; vV = cameraPosition - m.xyz; vec4 e = viewMatrix*m; vE = e.xyz; vK = vec3(floor(color.g*4. + .5), color.r, w); gl_Position = projectionMatrix*e; }`,
    fragmentShader: `uniform sampler2D map, tD; varying vec3 vP, vN, vO, vV, vE; varying vec4 vS; varying vec2 vUv; varying vec3 vK; ${FILMLIGHT} ${HALL} ${TONE} ${DEVELOP} ${RECEIVE}
      void main(){ vec4 t = texture2D(map, vUv); int part = int(vK.x + .5); vec2 gx = dFdx(vUv)*1024., gy = dFdy(vUv)*1024.; if (part == 1 && vUv.x > .385) { t = textureLod(map, clamp(vUv, vec2(.397, .616), vec2(.775, .994)), clamp(.5*log2(max(dot(gx, gx), dot(gy, gy))), 0., 2.6)); /* hair keeps to its own corner of the sheet, or the clothes shine through as specks */ } if (part == 1) { t.a = clamp((t.a - .42)/max(fwidth(t.a), .05) + .5, 0., 1.); if (t.a < .5) discard; } vec3 V = normalize(vV), N = normalize(dot(vN, vN) < .01 ? V : vN); if (!gl_FrontFacing) N = -N; vec3 a = t.rgb; float ao = vK.y*mix(.30, 1., smoothstep(.05, .80, vO.y)); vec3 n = N;
        if (part == 2) { float g = dot(a, vec3(.33)); vec3 dye = .5 + .5*cos(6.283*(vS.x + vec3(0.,.33,.67))); a = mix(a, g*mix(vec3(1.), dye*1.25 + .1, .28)*(.55 + .6*vS.z), step(.35, vS.y)); vec4 d = texture2D(tD, vO.xy*6.5 + vO.zz*vec2(4.,0.)); n = normalize(N + vec3(d.r - .5, d.g - .5, 0.)*.7); a *= .8 + .4*d.b; }
        if (part == 0) a = mix(vec3(dot(a, vec3(.3,.59,.11))), a, .74)*(1.12 + .36*vS.w); if (part == 1) a = min(a, vec3(.2))*(.75 + .5*hash(floor(vUv*vec2(700., 40.))));
        vec3 L; float fm = form(vP, L), h = lit(vP.z); vec3 film = filmLight(vP, uScreen)*uOn*(3. - 2.*uHouse)*fm, house = fill(room(n))*power(h)*1.5; float shade = smoothstep(.45, 1., vO.y), d = dot(n, L), nv = max(dot(n, V), 0.), F = pow(1. - nv, 5.); vec3 R = reflect(-V, n);
        vec3 nl = part == 0 ? max((vec3(d) + vec3(.34,.16,.10))/vec3(1.34,1.16,1.10), 0.) : vec3(max(d*.94 + .06, 0.)); // light goes a little way into skin and comes out red
        vec3 e = house + film*(5.2*nl*shade + .30), c = a*ao*e; float rough = part == 4 ? .04 : part == 0 ? .44 : part == 3 ? .3 : .55, f = mix(part == 2 ? .0 : .04, 1., F*(1. - rough));
        if (part == 1) { vec3 s = normalize(vec3(0.,1.,0.) - N*N.y + 1e-3), H = normalize(V + vec3(0.,1.,0.)), G = normalize(V + L); float th = dot(s, H), tg = dot(s, G); c += ao*(min(house, vec3(1.4))*pow(max(1. - th*th, 0.), 24.)*.018 + min(film, vec3(.8))*shade*pow(max(1. - tg*tg, 0.), 10.)*.05*max(d + .3, 0.)); }
        else if (part == 2) c += a*ao*e*pow(1. - nv, 2.5)*1.3; else c += ao*f*(picture(vP, R, rough)*shade*(1. - .6*uHouse) + vec3(1.,.90,.74)*lamps(vP, R, rough)*h*4.*(part == 4 ? 1. : .5) + e*.16);
        gl_FragColor = expose(c, vE); }` });
}
