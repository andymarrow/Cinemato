import * as THREE from 'three';
import { TONE } from './shaders';
import { rng } from '../lib/audience';

/** Addis at dusk: the sky, the Entoto ridge, lit windows, jacaranda-lined pavement and blue-and-white minibuses. */
export function city(props: Record<string, THREE.BufferGeometry>) {
  const g = new THREE.Group(); const time = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: time },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z = gl_Position.w*.99999; }',
    fragmentShader: `varying vec3 d; uniform float t; ${TONE}
      float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(hash(vec2(i,1.)), hash(vec2(i+1.,1.)), f); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec3 v = normalize(d); vec3 c = dusk(v.y); float a = atan(v.x, -v.z);
        vec2 q = v.xz/(v.y+.16); float cl = n2(q*vec2(.7,2.1)+t*.004)*.6 + n2(q*vec2(1.7,5.)+7.)*.4; cl = smoothstep(.52,.86,cl)*smoothstep(.02,.16,v.y)*smoothstep(.75,.25,v.y);
        c = mix(c, vec3(.92,.42,.30)*.8, cl*.42);
        vec2 s = floor(v.xz/(v.y+.35)*150.); float st = step(.9972, hash(s))*smoothstep(.38,.8,v.y); c += st*vec3(.75,.8,1.)*(.55+.45*sin(t*1.7+hash(s+3.)*40.));
        float r1 = .052 + .05*n1(a*3.+2.) + .018*n1(a*11.) + .004*n1(a*47.); c = mix(c, vec3(.20,.13,.24), smoothstep(r1+.002, r1-.002, v.y)*.9);
        float r2 = .022 + .03*n1(a*4.6+9.) + .006*n1(a*31.); c = mix(c, vec3(.105,.075,.15), smoothstep(r2+.0015, r2-.0015, v.y));
        gl_FragColor = vec4(dither(tone(c)), 1.); }` })); sky.frustumCulled = false; sky.renderOrder = -10; g.add(sky);

  const r = rng(11); const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); const N = 170;
  const blocks = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({
    vertexShader: `varying vec3 p, n, s, w; varying float id; void main(){ s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); p = position*s; n = normal; vec4 q = instanceMatrix*vec4(position,1.); w = q.xyz; id = instanceMatrix[3].x; gl_Position = projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `varying vec3 p, n, s, w; varying float id; ${TONE}
      void main(){ vec2 u = abs(n.x) > .5 ? p.zy : p.xy; vec2 c = floor(u/vec2(2.4,3.2)), f = fract(u/vec2(2.4,3.2)); float h = hash(c + id); float win = step(.2,f.x)*step(f.x,.8)*step(.3,f.y)*step(f.y,.78)*step(abs(n.y),.5);
        vec3 b = mix(vec3(.10,.085,.15), vec3(.19,.12,.17), hash(vec2(id,2.)))*(n.x > .5 ? 1.25 : n.z > .5 ? .85 : 1.); vec3 l = mix(vec3(1.,.62,.28), vec3(.75,.85,1.), step(.86,hash(c.yx+id)))*(.35+.65*hash(c+id*2.));
        b = mix(b, mix(b*.55, l, step(.70,h)), win); float d = length(w.xz); b = mix(b, dusk(.03)*.62, smoothstep(80., 420., d)*.85); gl_FragColor = vec4(dither(tone(b)),1.); }` }), N);
  const m = new THREE.Matrix4(); let k = 0;
  while (k < N) { const a = r() * Math.PI * 2, d = 105 + r() ** 1.3 * 330, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (z > 26 && Math.abs(x) < 26 && z < 90) continue; if (z > 5 && z < 45) continue;
    const h = 7 + r() ** 3 * 62; m.makeScale(12 + r() * 16, h, 12 + r() * 14); m.setPosition(x, -0.2, z); blocks.setMatrixAt(k++, m); }
  g.add(blocks);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 w; ${TONE} void main(){ gl_FragColor = vec4(dither(tone(mix(vec3(.055,.045,.08), dusk(.0)*.6, smoothstep(90.,520.,length(w.xz))))),1.); }` })); far.position.y = -0.3; g.add(far);

  const leaf = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: time }, vertexShader: `attribute vec4 color; uniform float t; varying vec3 c; varying vec3 p; void main(){ vec3 q = position; vec4 w = instanceMatrix*vec4(q,1.); float s = color.g*smoothstep(2.,6.,q.y); w.x += sin(t*1.1+w.x+q.y*1.3)*.05*s; w.z += cos(t*.9+w.z*2.)*.04*s; p = w.xyz;
      vec3 leafc = mix(vec3(.05,.11,.05), vec3(.13,.09,.25), step(.5, fract(instanceMatrix[3].x*.37))); vec3 base = mix(vec3(.11,.07,.055), leafc, color.g); float warm = smoothstep(16.,4.,w.z)*smoothstep(7.,1.5,q.y);
      c = base*mix(.3,1.,color.r)*(vec3(.75,.7,1.15) + vec3(1.9,1.15,.6)*warm); gl_Position = projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec3 c, p; ${TONE} void main(){ gl_FragColor = vec4(dither(tone(c)),1.); }` });
  const spots = [[-18.5, 10.7], [-27.5, 10.7], [18.5, 10.7], [27.5, 10.7], [-38, 11.4], [-49, 11.2], [38, 11.4], [49, 11.2], [44, -6], [52, -16], [-22, 32], [24, 33]];
  for (const kind of [1, 2]) { const s = spots.filter((_, i) => i % 2 === kind - 1); const t = new THREE.InstancedMesh(props['tree' + kind], leaf, s.length); s.forEach(([x, z], i) => { const c = 0.95 + r() * 0.35; m.makeRotationY(r() * 6).scale(new THREE.Vector3(c, c, c)).setPosition(x, 0.4, z); t.setMatrixAt(i, m); }); t.frustumCulled = false; g.add(t); }

  const cab = new THREE.ShaderMaterial({ vertexShader: `attribute vec4 color; varying vec3 c; varying vec3 n, w; varying float part; void main(){ n = mat3(modelMatrix)*normal; vec4 q = modelMatrix*vec4(position,1.); w = q.xyz; part = floor(color.g*4.+.5);
      vec3 b = part < .5 ? vec3(.03,.13,.42) : part < 1.5 ? vec3(.62,.62,.64) : part < 2.5 ? vec3(.06,.055,.08) : part < 3.5 ? vec3(.015) : (color.b > .5 ? vec3(1.6,.10,.05) : vec3(1.9,1.6,1.1));
      c = part > 3.5 ? b : b*mix(.4,1.,color.r)*(vec3(.42,.4,.62)*(.55+.45*n.y) + vec3(1.15,.68,.38)*max(-n.z,0.)*.9 + .12); gl_Position = projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `varying vec3 c, n, w; varying float part; ${TONE} void main(){ vec3 o = c; if (part > 1.5 && part < 2.5) { vec3 r = reflect(normalize(w-cameraPosition), normalize(n)); o += dusk(abs(r.y))*.35 + vec3(.5,.3,.14)*.35; } gl_FragColor = vec4(dither(tone(o)),1.); }` });
  // headlight pools on the asphalt
  const pool = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ float d = 1.-v.y; float w = .18+d*.6; float a = smoothstep(w,0.,abs(v.x-.5))*smoothstep(0.,.1,d)*pow(1.-d,1.6); gl_FragColor = vec4(vec3(1.,.8,.5)*a*.5,1.); }' });
  const cars = [[17.2, 1, 9.5, -70], [17.4, 1, 8.2, 15], [25.2, -1, 10.5, 60], [25, -1, 8.8, -30]].map(([z, dir, v, x]) => {
    const c = new THREE.Group(); const b = new THREE.Mesh(props.minibus, cab); const l = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 9).rotateX(-Math.PI / 2), pool); l.position.set(0, 0.02, -6.6); l.rotation.y = 0; c.add(b, l);
    c.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2; c.position.set(x, -0.13, z); g.add(c); return { c, dir, v };
  });
  return { group: g, update(dt: number) { time.value += dt; for (const { c, dir, v } of cars) { c.position.x += dir * v * dt; if (c.position.x * dir > 130) c.position.x = -130 * dir; } } };
}
/** Clear glazing: invisible head-on, mirrors the dusk at a glance. */
export const glass = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uFade: { value: 1 } }, vertexShader: 'varying vec3 w, n; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; n = normal; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
  fragmentShader: `varying vec3 w, n; uniform float uFade; ${TONE} void main(){ vec3 v = normalize(w-cameraPosition); vec3 r = reflect(v, normalize(n)); float f = .07 + .75*pow(1.-abs(dot(v,n)), 3.); if (w.y > 14. ) f *= uFade; gl_FragColor = vec4(tone(dusk(abs(r.y))), f); }` });
