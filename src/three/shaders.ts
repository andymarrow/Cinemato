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
  // keeps colours true and only rolls off the brightest light, so rooms read as lit rather than graded
  vec3 tone(vec3 c){ c = max(c, 0.)*1.06; float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25*x*x : .04; c -= o; float p = max(c.r, max(c.g, c.b));
    if (p > .76) { float d = .24, q = 1. - d*d/(p + d - .76); c *= q/p; float g = 1. - 1./(.15*(p - q) + 1.); c = mix(c, vec3(q), g); }
    return mix(c*12.92, 1.055*pow(max(c, vec3(1e-5)), vec3(1./2.4)) - .055, step(.0031308, c)); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  vec3 dither(vec3 c){ return c + (hash(gl_FragCoord.xy)-.5)/255.; }
  vec3 dusk(float y){ y = max(y, 0.); vec3 a = vec3(1.,.50,.27), b = vec3(.56,.42,.62), c = vec3(.085,.155,.47); // the same sky the building was lit with
    return mix(mix(a, b, smoothstep(0.,.24,y)), c, smoothstep(.16,.8,y))*.92; }`;

export const FILMLIGHT = /* glsl */ `
  uniform sampler2D uFilm; uniform float uFilmGain;
  vec3 filmLight(vec3 local, vec2 screen){ // colour spilled by the picture, more left or right depending on where you are
    vec2 uv = vec2(clamp(.5 + local.x/(screen.x*1.5), .12, .88), .5);
    vec3 m = textureLod(uFilm, vec2(.5), 9.).rgb, c = (textureLod(uFilm, uv, 6.).rgb*.65 + m*.35)/(.55 + 2.6*dot(m, vec3(.3,.55,.15))); // eyes adapt: dark films spill more, bright ones less
    float l = dot(c, vec3(.3,.55,.15)); return (mix(c, vec3(l), .28) + .035)*uFilmGain; }`;

/** Upholstery and guests, lit for every pixel: soft house light from above and the walls, and the picture as a real area light. */
export function crowd(o: { screenW: number; screenY: number; palette: string[]; state?: THREE.Texture; sheet?: THREE.Texture; weave?: THREE.Texture }) {
  const p = o.palette.map((c) => new THREE.Color(c)), guest = !!o.sheet;
  return new THREE.ShaderMaterial({
    side: guest ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { uHouse: { value: 1 }, uOn: { value: 1 }, uPal: { value: p }, tState: { value: o.state ?? null }, map: { value: o.sheet ?? o.weave ?? null }, uScreen: { value: new THREE.Vector2(o.screenW, o.screenW / 2.39) }, uCentre: { value: new THREE.Vector3(0, o.screenY + o.screenW / 4.78, 0) }, uFilm: light.uFilm, uFilmGain: light.uFilmGain },
    vertexShader: `attribute float aId; attribute vec4 color; uniform sampler2D tState; varying vec3 vP, vN, vO, vV; varying vec4 vS; varying float vAo, vPart; varying vec2 vUv;
      void main(){ vec3 q = position, n = normal; vPart = floor(color.g*4. + .5); vAo = color.r; vO = position; vUv = vec2(0.);
        ${guest ? 'vUv = uv; vS = vec4(fract(aId*.618), fract(aId*.377), fract(aId*.171), 0.);' : `vS = texelFetch(tState, ivec2(int(aId + .5), 0), 0);
        if (color.b > .5) { float t = (1.-vS.x)*1.22; float s = sin(t), c = cos(t); vec3 h = vec3(0.,.40,.13); q -= h; q.yz = mat2(c,-s,s,c)*q.yz; n.yz = mat2(c,-s,s,c)*n.yz; q += h; }`}
        vec4 l = instanceMatrix*vec4(q,1.); vN = mat3(instanceMatrix)*n; vP = l.xyz; vec4 w = modelMatrix*l; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uPal[4], uCentre; uniform vec2 uScreen; uniform float uHouse, uOn; uniform sampler2D map; varying vec3 vP, vN, vO, vV; varying vec4 vS; varying float vAo, vPart; varying vec2 vUv; ${FILMLIGHT} ${TONE}
      void main(){ vec3 N = normalize(vN), V = normalize(vV); if (!gl_FrontFacing) N = -N; float gloss = 0.;
        ${guest ? `vec4 t = texture2D(map, vUv); if (t.a < .5) discard; vec3 a = pow(t.rgb, vec3(1.)); if (vPart > 1.5 && vPart < 2.5) { float g = dot(a, vec3(.33)); vec3 dye = .5 + .5*cos(6.283*(vS.x + vec3(0.,.33,.67))); a = mix(a, g*mix(vec3(1.), dye*1.25 + .1, .45), step(.42, vS.y)); } a *= 1.1; float ao = .55 + .45*smoothstep(.3, .9, vO.y);` : `
        int part = int(vPart + .5); vec3 a = uPal[part]; if (part == 2) a = a*1.2 + .04; bool soft = part == 0 || part == 3; vec2 wv = abs(normal_(vN).x) > .6 ? vO.zy : vO.xy; float weave = soft ? texture2D(map, wv*3.1).g*1.55 + (hash(floor(vO.xy*420.)) - .5)*.05 : 1.;
        a *= .55 + .45*weave; vec3 cream = soft ? vec3(1.,.82,.58)*(.55 + .45*weave) : a*1.6; a = mix(a, cream, vS.y); a = mix(a, a*.62, vS.z); float ao = mix(.30, 1., vAo); gloss = soft ? .05 : part == 2 ? .6 : .14;`}
        vec3 d = uCentre - vP; float r2 = dot(d, d); vec3 L = d/sqrt(r2); float ar = uScreen.x*uScreen.y, form = ar*max(-L.z, .05)/(3.1416*r2 + ar);
        vec3 film = filmLight(vP, uScreen)*uOn*form, house = (vec3(1.,.93,.84)*(.50 + .62*max(N.y, 0.)) + uPal[0]*.55*abs(N.x) + vec3(.10)*max(N.z, 0.))*uHouse;
        float nl = max(dot(N, L)*.82 + .18, 0.), rim = pow(1. - max(dot(N, V), 0.), 3.); vec3 H = normalize(L + V), Hd = normalize(vec3(0.,1.,0.) + V);
        vec3 c = a*ao*(house + film*8.5*nl) + film*ao*rim*(.30 + a)*3. + a*house*rim*.55*ao;          // cloth catches light at its edges
        c += gloss*ao*(film*pow(max(dot(N, H), 0.), 40.)*9. + house*pow(max(dot(N, Hd), 0.), 48.)*1.2); c += a*vS.y*ao*(.34 + .34*max(N.y, 0.));
        gl_FragColor = vec4(dither(tone(c)), 1.); }`.replace('normal_(vN)', 'normalize(vN)'),
  });
}
