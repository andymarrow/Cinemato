import * as THREE from 'three';
import { light } from './shaders';
import { FILMS } from '../lib/programme';

/** The projector. Shows frames of the real trailer, straight from YouTube, or an original picture when there is no connection. Draws into one mipmapped target that both the screen and the room's light read from. */
export class Projector {
  target = new THREE.WebGLRenderTarget(1024, 428, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private m: THREE.ShaderMaterial;
  private blank = new THREE.DataTexture(new Uint8Array([20, 22, 30, 255]), 1, 1); private now = ''; private blend = 1;
  leader = -1; // seconds into the countdown, or -1 when the film is running
  onLeaderEnd?: () => void; onTick?: (n: number) => void; private lastTick = 0; private frames = new Map<string, THREE.Texture[]>(); private tried = new Map<string, number>(); private hold = 0; private turn = 0;

  constructor(private stills: Record<string, THREE.Texture>) {
    this.blank.needsUpdate = true;
    this.m = new THREE.ShaderMaterial({
      uniforms: { a: { value: this.blank }, b: { value: this.blank }, k: { value: 1 }, lead: { value: -1 }, tint: { value: new THREE.Color('#d8d2c6') }, t: light.uTime, ca: { value: new THREE.Vector3(1, 1, 0) }, cb: { value: new THREE.Vector3(1, 1, 0) } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }',
      // countdown: a plain clock in the cinema's own colour, sweeping once a second
      fragmentShader: `uniform sampler2D a, b; uniform float k, lead, t; uniform vec3 ca, cb, tint; varying vec2 v;
        void main(){ vec3 c = mix(texture2D(a, (v-.5)*ca.xy*(1.-.06*ca.z)+.5).rgb, texture2D(b, (v-.5)*cb.xy*(1.-.06*cb.z)+.5).rgb, k);
          if (lead >= 0.) { vec2 p = (v-.5)*vec2(2.39,1.); float r = length(p), n = floor(lead), f = fract(lead); vec3 g = vec3(.012,.011,.016);
            float an = atan(p.x, p.y)/6.28318; an = an < 0. ? an+1. : an; float w = fwidth(r)*1.2; float hand = smoothstep(w, 0., abs(r - .33) - .004) + smoothstep(w, 0., abs(r - .37) - .0022), cross = (smoothstep(w, 0., abs(p.x) - .0014) + smoothstep(w, 0., abs(p.y) - .0014))*step(.05, r);
            vec3 col = mix(mix(g, mix(g, tint, .30), step(an, f)), mix(tint, vec3(1.), .35), min(1., cross*.35 + hand)*.9);
            float left = 3.-n; float dots = 0.; for (float i = 0.; i < 3.; i++) if (i < left) dots = max(dots, smoothstep(.03,.026,length(p-vec2((i-(left-1.)*.5)*.09,0.))));
            col = mix(col, vec3(.95,.90,.82), dots); c = mix(col, c, smoothstep(2.86,3.,lead)); }
          gl_FragColor = vec4(lead >= 0. && lead < 2.9 ? c : c*c*.55 + c*1.12, 1.); }`,
      depthTest: false, depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); light.uFilm.value = this.target.texture;
  }
  private next(t: THREE.Texture, keep: [number, number]) { const u = this.m.uniforms; u.a.value = u.b.value; u.ca.value.copy(u.cb.value); u.b.value = t; u.cb.value.set(keep[0], keep[1], 0); this.blend = 0; this.hold = 0; }
  private keep(id: string): [number, number] { return FILMS.find((f) => f.id === id)?.keep ?? [1, 0.742]; }
  /** Three moments of the trailer, as YouTube publishes them. Tried again later if the phone was offline. */
  private async fetchFrames(id: string) {
    const last = this.tried.get(id) ?? -1e9; if (this.frames.has(id) || performance.now() - last < 20000) return; this.tried.set(id, performance.now()); const yt = FILMS.find((f) => f.id === id)!.trailer, tl = new THREE.TextureLoader().setCrossOrigin('anonymous');
    const got = (await Promise.all([1, 2, 3].map((n) => tl.loadAsync(`https://i.ytimg.com/vi/${yt}/maxres${n}.jpg`).catch(() => null)))).flatMap((t) => (t ? [t as THREE.Texture] : [])); got.forEach((t) => (t.colorSpace = THREE.SRGBColorSpace));
    if (got.length) { this.frames.set(id, got); if (this.now === id) { this.turn = 0; this.next(got[0], this.keep(id)); } } else if (this.now === id) { this.next(this.stills[id], [1, 1]); }
  }
  show(id: string) { if (id === this.now) { this.fetchFrames(id); return; } this.now = id; const f = this.frames.get(id); this.turn = 0; if (f) this.next(f[0], this.keep(id)); else this.fetchFrames(id); }
  /** For pictures people send each other: our own drawing stands in for the studio's while `take` runs. */
  original(r: THREE.WebGLRenderer, take: () => void) { const u = this.m.uniforms, was = [u.a.value, u.b.value, u.k.value, u.lead.value, u.ca.value.clone(), u.cb.value.clone()]; const draw = () => { r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(null); }; u.a.value = u.b.value = this.stills[this.now] ?? this.blank; u.k.value = 1; u.lead.value = -1; u.ca.value.set(1, 1, 0); u.cb.value.set(1, 1, 0); draw(); try { take(); } finally { [u.a.value, u.b.value, u.k.value, u.lead.value, u.ca.value, u.cb.value] = was; draw(); } }
  /** Every cinema counts down in its own colour. */ dress(tint: string) { this.m.uniforms.tint.value.set(tint).lerp(new THREE.Color('#f2ead8'), 0.35); }
  countdown() { this.leader = 0; this.lastTick = -1; this.hold = 0; }
  skip() { this.leader = -1; }
  update(r: THREE.WebGLRenderer, dt: number) {
    const f = this.frames.get(this.now); this.hold += dt; if (f && this.hold > 4.2) { this.turn++; this.next(f[this.turn % f.length], this.keep(this.now)); } { const u = this.m.uniforms; if (f) u.cb.value.z = Math.min(1, this.hold / 5); }
    this.blend = Math.min(1, this.blend + dt * 1.7); this.m.uniforms.k.value = this.blend;
    if (this.leader >= 0) {
      this.leader += dt; const n = Math.floor(this.leader); if (n !== this.lastTick && n < 3) { this.lastTick = n; this.onTick?.(n); }
      if (this.leader > 3) { this.leader = -1; this.onLeaderEnd?.(); }
    }
    const u = this.m.uniforms; u.lead.value = this.leader; r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(null);
  }
}
