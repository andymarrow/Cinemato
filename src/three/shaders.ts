import * as THREE from 'three';

/** Shared, live light levels. Everything in the scene reads these. */
export const light = {
  uFilm: { value: null as THREE.Texture | null }, // what is on screen, with mipmaps so walls can read its average colour
  uFilmGain: { value: 0 },
  uTint: { value: new THREE.Color('#2fae74') }, // the film's own colour, for the space around the halls
  uTime: { value: 0 },
  uSign: { value: 0 },
};

export const TONE = /* glsl */ `
  vec3 tone(vec3 c){ c *= 1.12; vec3 m = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(mix(c, m, .78),0.,1.), vec3(1./2.2)); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  vec3 dither(vec3 c){ return c + (hash(gl_FragCoord.xy)-.5)/255.; }
  vec3 dusk(float y){ y = max(y, 0.); vec3 a = vec3(.87,.36,.20), b = vec3(.275,.238,.48), c = vec3(.025,.05,.21);
    vec3 s = mix(a, b, smoothstep(0.,.2,y)); return mix(s, c, smoothstep(.12,.72,y))*.82; }`;

export const FILMLIGHT = /* glsl */ `
  uniform sampler2D uFilm; uniform float uFilmGain;
  vec3 filmLight(vec3 local, vec2 screen){ // colour spilled by the picture, more left or right depending on where you are
    vec2 uv = vec2(clamp(.5 + local.x/(screen.x*1.5), .12, .88), .5);
    return (textureLod(uFilm, uv, 6.).rgb*.65 + textureLod(uFilm, vec2(.5), 9.).rgb*.35)*uFilmGain; }`;

/** Baked surface: base light, plus an optional second bake that follows another source. */
export function baked(tex: THREE.Texture, o: { fade?: boolean; sign?: THREE.Texture } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, map2: { value: o.sign ?? tex }, uSign: light.uSign, uLevel: { value: 1 }, uFade: { value: 1 }, uFog: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D map, map2; uniform float uLevel, uFade, uFog, uSign; varying vec2 vUv; varying vec3 vP; ${TONE}
      void main(){ vec3 c = texture2D(map, vUv).rgb*uLevel; ${o.sign ? 'c += texture2D(map2, vUv).rgb*uSign;' : ''}
        ${o.fade ? 'if (hash(floor(gl_FragCoord.xy)) > uFade) discard;' : ''}
        float f = smoothstep(70., 210., length(vP - vec3(0.,0.,-10.)))*uFog; c = mix(c, dusk(0.02), f);
        gl_FragColor = vec4(dither(tone(c)), 1.); }`,
  });
}

/** Hall shell: house-light bake and screen-light bake, mixed live. */
export function hallShell(house: THREE.Texture, film: THREE.Texture, screenW: number, top: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uTop: { value: top }, tHouse: { value: house }, tFilm: { value: film }, uHouse: { value: 1 }, uOn: { value: 1 }, uScreen: { value: new THREE.Vector2(screenW, screenW / 2.39) }, uFilm: light.uFilm, uFilmGain: light.uFilmGain },
    vertexShader: `varying vec2 vUv; varying vec3 vL; varying float vCam; void main(){ vUv = uv; vL = position; vCam = cameraPosition.y - modelMatrix[3].y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tHouse, tFilm; uniform float uHouse, uOn, uTop; varying float vCam; uniform vec2 uScreen; varying vec2 vUv; varying vec3 vL; ${TONE}${FILMLIGHT}
      void main(){ if (vCam > uTop && vL.y > uTop - .3) discard; // light fittings vanish with the ceiling
        vec3 h = texture2D(tHouse, vUv).rgb; h = mix(vec3(dot(h, vec3(.3,.5,.2))), h, .84); if (h.r > h.b*2.) h *= .74; float strip = smoothstep(.55, 1., max(h.r, max(h.g, h.b)));
        vec3 c = h*uHouse + h*strip*(1.-uHouse)*vec3(.012,.03,.10) + texture2D(tFilm, vUv).rgb*filmLight(vL, uScreen)*uOn;
        gl_FragColor = vec4(dither(tone(c)), 1.); }`,
  });
}

/** Upholstery and guests: baked occlusion, soft house light, and the picture as a real area light. */
export function crowd(o: { screenW: number; screenY: number; palette: string[]; guest?: boolean }) {
  const p = o.palette.map((c) => new THREE.Color(c));
  return new THREE.ShaderMaterial({
    uniforms: { uHouse: { value: 1 }, uOn: { value: 1 }, uPal: { value: p }, uScreen: { value: new THREE.Vector2(o.screenW, o.screenW / 2.39) }, uCentre: { value: new THREE.Vector3(0, o.screenY + o.screenW / 4.78, 0) }, uFilm: light.uFilm, uFilmGain: light.uFilmGain },
    vertexShader: `attribute vec4 aState; // seat: fold, lit, held, seed. guest: skin, hair, cloth, seed
      uniform vec3 uPal[4]; uniform vec3 uCentre; uniform vec2 uScreen; uniform float uHouse, uOn; ${FILMLIGHT}
      attribute vec4 color; varying vec3 vC; varying vec3 vRim; varying vec3 vN; varying vec3 vV; varying vec3 vO;
      void main(){ vec3 q = position, n = normal; float part = floor(color.g*4. + .5);
        ${o.guest ? `
        vec3 skin = mix(vec3(.30,.13,.06), vec3(.10,.038,.018), aState.x);
        vec3 cloth = aState.z < .16 ? vec3(.62,.58,.5) : aState.z < .32 ? vec3(.03,.05,.13) : aState.z < .46 ? vec3(.32,.035,.03) : aState.z < .6 ? vec3(.05,.13,.09) : aState.z < .74 ? vec3(.42,.24,.04) : aState.z < .87 ? vec3(.12,.05,.2) : vec3(.05);
        vec3 hair = aState.y > .5 ? mix(vec3(.45,.4,.36), cloth, .5) : vec3(.012,.009,.008);
        vec3 a = part < .5 ? skin : part < 1.5 ? hair : part < 2.5 ? cloth : vec3(.03,.035,.055);` : `
        if (color.b > .5) { float t = (1.-aState.x)*1.22; float s = sin(t), c = cos(t); vec3 h = vec3(0.,.40,.13); q -= h; q.yz = mat2(c,-s,s,c)*q.yz; n.yz = mat2(c,-s,s,c)*n.yz; q += h; }
        vec3 a = uPal[int(part)]; vec3 cream = part < .5 || part > 2.5 ? vec3(1.,.80,.56) : a*2.;
        a = mix(a, cream, aState.y); a = mix(a, a*.5, aState.z);`}
        vec4 l = instanceMatrix*vec4(q,1.); vec3 N = normalize(mat3(instanceMatrix)*n); vec3 P = l.xyz; float ao = mix(.25, 1., color.r);
        vec3 d = uCentre - P; float r2 = dot(d,d); vec3 L = d/sqrt(r2);
        float form = uScreen.x*uScreen.y*max(L.z*-1., .05)/(3.1416*r2 + uScreen.x*uScreen.y);
        vec3 film = filmLight(P, uScreen)*uOn*form;
        vec3 house = vec3(1.,.90,.78)*(.34 + .5*max(N.y,0.) + .16*abs(N.x))*uHouse;
        vC = a*ao*(house*1.15 + film*2.6*max(dot(N,L)*.85+.15, 0.));
        ${o.guest ? '' : 'vC += vec3(1.,.80,.56)*aState.y*ao*(.20 + .34*max(N.y,0.));'}
        vRim = film*ao*(.16 + a); vN = N; vO = P; vec4 w = modelMatrix*l; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vC; varying vec3 vRim; varying vec3 vN; varying vec3 vV; varying vec3 vO; ${TONE}
      void main(){ float f = pow(1.-abs(dot(normalize(vN), normalize(vV))), 3.); gl_FragColor = vec4(dither(tone(vC + vRim*f*1.5)), 1.); }`,
  });
}

/** The solid mass between the halls is not a grey plan: it takes the colour of the film, and every hall that is
 *  showing it sends slow rings of light outwards. Where the rings start is where the film is. */
export function mass(tex: THREE.Texture, cut: number, boxes: THREE.Vector4[], still: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uCut: { value: cut }, uBox: { value: boxes }, uLit: { value: boxes.map(() => 0) }, uTime: light.uTime, uPace: { value: still ? 0 : 1 }, uFilm: light.uFilm, uTint: light.uTint },
    vertexShader: `varying vec2 vUv; varying vec3 vP, vN; void main(){ vUv = uv; vN = normal; vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `#define N ${boxes.length}
      uniform sampler2D map, uFilm; uniform float uCut, uTime, uPace; uniform vec3 uTint; uniform vec4 uBox[N]; uniform float uLit[N]; varying vec2 vUv; varying vec3 vP, vN; ${TONE}
      void main(){ vec3 base = texture2D(map, vUv).rgb; bool top = vP.y > uCut - .02, ground = vN.y > .9 && vP.y < uCut - 3.3;
        if (!top && !ground) { gl_FragColor = vec4(dither(tone(base*mix(vec3(.8), uTint + .35, .25))), 1.); return; }
        vec3 live = textureLod(uFilm, vec2(.5), 9.).rgb; live /= max(max(live.r, max(live.g, live.b)), .02); vec3 hue = mix(uTint, live*max(uTint.r, max(uTint.g, uTint.b)), .22); // breathes a little with the picture
        float d = 60., lit = 0.; for (int i = 0; i < N; i++) { vec2 q = abs(vP.xz - uBox[i].xy) - uBox[i].zw; float e = max(length(max(q, 0.)) + min(max(q.x, q.y), 0.), 0.) + (1. - uLit[i])*30.; if (e < d) { d = e; lit = uLit[i]; } }
        float u = d/1.9 - uTime*uPace*.16, w = fwidth(d/1.9), f = abs(fract(u) - .5); float ring = smoothstep(.028 + w*1.3, .012, f)*exp(-d*.10)*smoothstep(.1, 1.2, d)*lit*clamp(.12/max(w, .001), 0., 1.);
        float pool = (exp(-d*.75)*.42 + exp(-d*.13)*.20)*lit; vec3 ink = vec3(.012, .011, .026);
        vec3 c = top ? ink + hue*(.035 + pool) + mix(hue, vec3(1.), .3)*ring*.42 : ink + base*(.035 + hue*pool*.55) + hue*(.03 + pool*.55) + mix(hue, vec3(1.), .3)*ring*.36;
        gl_FragColor = vec4(dither(tone(c)), 1.); }`,
  });
}
