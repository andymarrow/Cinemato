import type * as THREE from 'three';

/** Pictures every room shares, and the light from outside and from a plain room. */
export interface Kit { tex: Record<string, THREE.Texture>; env: { value: THREE.Texture | null }; soft: { value: THREE.Texture | null } }

/** Rings of the film's colour that run out from the chosen hall over the entrance floor. */
export const RINGS = (n: number) => `
  uniform vec4 uBox[${n}]; uniform float uLit[${n}], uPace; uniform sampler2D uFilm;
  vec3 ringHue(){ vec3 v = textureLod(uFilm, vec2(.5), 9.).rgb; v /= max(max(v.r, max(v.g, v.b)), .02); return mix(uTint, v*max(uTint.r, max(uTint.g, uTint.b)), .22); }
  vec3 ringLight(vec3 p, vec3 hue, out float pool){ float d = 60., l = 0.;
    for (int i = 0; i < ${n}; i++) { vec2 q = abs(p.xz - uBox[i].xy) - uBox[i].zw; float e = max(length(max(q, 0.)) + min(max(q.x, q.y), 0.), 0.) + (1. - uLit[i])*30.; if (e < d) { d = e; l = uLit[i]; } }
    float u = d/1.9 - uTime*uPace*.16, w = fwidth(d/1.9), f = abs(fract(u) - .5); pool = (exp(-d*.6)*.9 + exp(-d*.12)*.35)*l;
    return mix(hue, vec3(1.), .35)*smoothstep(.028 + w*1.3, .012, f)*exp(-d*.10)*smoothstep(.1, 1.2, d)*l*clamp(.12/max(w, .001), 0., 1.)*1.1; }`;
