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
