import * as THREE from 'three';
import { light } from './shaders';
import { FILMS } from '../lib/programme';
import { thrifty } from '../lib/again';
import { lang } from '../lib/i18n';

/** One moment of a trailer, and how much of the file's height is picture. */ type Frame = { t: THREE.Texture; tall: number };

/** The projector. Shows frames of the real trailer, straight from YouTube, or an original picture when there is no connection. Draws into one mipmapped target that both the screen and the room's light read from. */
export class Projector {
  target = new THREE.WebGLRenderTarget(1024, 428, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private m: THREE.ShaderMaterial;
  private blank = new THREE.DataTexture(new Uint8Array([20, 22, 30, 255]), 1, 1); private now = ''; private blend = 1;
  leader = -1; // seconds into the countdown, or -1 when the film is running
  onLeaderEnd?: () => void; onTick?: (n: number) => void; private lastTick = 0; private frames = new Map<string, Frame[]>(); /** The film whose picture is up, and the one before. */ private up = ''; private before = ''; private tried = new Map<string, number>(); private hold = 0; private turn = 0;

  constructor(private stills: Record<string, THREE.Texture | null>, private open: (file: Promise<Blob>) => Promise<THREE.Texture>) {
    this.blank.needsUpdate = true; this.target.texture.colorSpace = THREE.SRGBColorSpace; // four times as many steps in the dark, at the same size
    this.m = new THREE.ShaderMaterial({
      uniforms: { a: { value: this.blank }, b: { value: this.blank }, k: { value: 1 }, lead: { value: -1 }, tint: { value: new THREE.Color('#d8d2c6') }, t: light.uTime, ca: { value: new THREE.Vector3(1, 1, 0) }, cb: { value: new THREE.Vector3(1, 1, 0) } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }',
      // countdown: a plain clock in the cinema's own colour, sweeping once a second
      fragmentShader: `uniform sampler2D a, b; uniform float k, lead, t; uniform vec3 ca, cb, tint; varying vec2 v;
        void main(){ vec3 c = mix(texture2D(a, (v-.5)*ca.xy*(1.-.06*ca.z)+.5).rgb, texture2D(b, (v-.5)*cb.xy*(1.-.06*cb.z)+.5).rgb, k);
          if (lead >= 0.) { vec2 p = (v-.5)*vec2(2.39,1.); float r = length(p), n = floor(lead), f = fract(lead); vec3 g = vec3(.012,.011,.016);
            float an = atan(p.x, p.y)/6.28318; an = an < 0. ? an+1. : an; float w = fwidth(r)*1.2; float hand = smoothstep(w, 0., abs(r - .33) - .004) + smoothstep(w, 0., abs(r - .37) - .0022), cross = (smoothstep(w, 0., abs(p.x) - .0014) + smoothstep(w, 0., abs(p.y) - .0014))*step(.05, r);
            vec3 col = mix(mix(tint*.012, tint*.045, step(an, f)), tint*.8, min(1., cross*.3 + hand)*.9);
            float left = 3.-n; float dots = 0.; for (float i = 0.; i < 3.; i++) if (i < left) dots = max(dots, smoothstep(.03,.026,length(p-vec2((i-(left-1.)*.5)*.09,0.))));
            col = mix(col, vec3(.95,.90,.82), dots); c = mix(col, c, smoothstep(2.86,3.,lead)); }
          gl_FragColor = vec4(lead >= 0. && lead < 2.9 ? c : c*c*.55 + c*1.12, 1.); }`,
      depthTest: false, depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); light.uFilm.value = this.target.texture;
  }
  private next(t: THREE.Texture, keep: [number, number]) { const u = this.m.uniforms; u.a.value = u.b.value; u.ca.value.copy(u.cb.value); u.b.value = t; u.cb.value.set(keep[0], keep[1], 0); this.blend = 0; this.hold = 0; }
  private put(id: string, f: Frame) { const [w, h] = FILMS.find((x) => x.id === id)?.keep ?? [1, 0.742]; this.up = id; this.next(f.t, [w, h * f.tall]); }
  private own(id: string) { this.up = id; this.next(this.stills[id] ?? this.card(id), [1, 1]); }
  private titled?: { id: string; t: THREE.Texture };
  /** A film nobody made a trailer for gets a title card of ours: its name under a line of light. */
  private card(id: string) {
    if (this.titled?.id === id + lang) return this.titled.t; const f = FILMS.find((x) => x.id === id); if (!f) return this.blank; const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = 1024; c.height = 428; x.fillStyle = '#' + new THREE.Color(f.tint).lerp(new THREE.Color('#17141f'), 0.5).getHexString(); x.fillRect(0, 0, 1024, 428); x.fillStyle = '#ffd08a'; x.fillRect(72, 70, 220, 7); x.fillStyle = '#f6f3ee';
    const l = lang === 'am' && f.am ? [f.am] : f.lines; let s = 104; const font = () => { x.font = `700 ${s}px 'Archivo Variable', 'Noto Sans Ethiopic Variable', sans-serif`; }; font(); while (s > 40 && Math.max(...l.map((y) => x.measureText(y).width)) > 880) { s -= 6; font(); } l.forEach((y, i) => x.fillText(y, 70, 358 - (l.length - 1 - i) * s * 1.04)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.titled?.t.dispose(); this.titled = { id: id + lang, t }; return t;
  }
  /** The wide picture, or an older square one with black bars above and below. */
  private async moment(yt: string, n: number): Promise<Frame | null> {
    for (const [size, tall] of (thrifty() ? [['sd', 0.75], ['hq', 0.75]] : [['maxres', 1], ['sd', 0.75], ['hq', 0.75]]) as [string, number][]) { const r = await fetch(`https://i.ytimg.com/vi/${yt}/${size}${n}.jpg`); if (r.ok) return { t: await this.open(r.blob()), tall }; } return null;
  }
  /** Three moments of the trailer, as YouTube publishes them. Tried again later if the phone was offline. */
  private async fetchFrames(id: string) {
    const last = this.tried.get(id) ?? -1e9; if (this.frames.has(id) || performance.now() - last < 20000) return; this.tried.set(id, performance.now()); const yt = FILMS.find((f) => f.id === id)?.trailer; if (!yt) return;
    const got = (await Promise.all([1, 2, 3].map((n) => this.moment(yt, n).catch(() => null)))).flatMap((f) => (f ? [f] : [])); if (got.length) { this.frames.set(id, got); if (this.now === id) { this.turn = 0; this.put(id, got[0]); } if (performance.now() - this.ran > 500) { this.blend = 1; this.tidy(); } }
  }
  /** Never the wrong film for long: without an answer from YouTube our own picture goes up, and the real one follows when it comes. */
  show(id: string) {
    if (id === this.now) { this.fetchFrames(id); return; } this.before = this.now; this.now = id; const f = this.frames.get(id); this.turn = 0; if (f) { this.put(id, f[0]); return; }
    this.fetchFrames(id); setTimeout(() => { if (this.now === id && this.up !== id) this.own(id); }, 700);
  }
  /** Only this film and the last one stay unpacked. */
  private tidy() { if (this.up !== this.now) return; for (const [id, f] of this.frames) if (id !== this.now && id !== this.before) { const u = this.m.uniforms; u.a.value = u.b.value; u.ca.value.copy(u.cb.value); this.frames.delete(id); this.tried.delete(id); f.forEach((x) => x.t.dispose()); } }
  /** For pictures people send each other: our own drawing stands in for the studio's while `take` runs. */
  original(r: THREE.WebGLRenderer, take: () => void) { const u = this.m.uniforms, was = [u.a.value, u.b.value, u.k.value, u.lead.value, u.ca.value.clone(), u.cb.value.clone()]; const draw = () => { r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(null); }; u.a.value = u.b.value = this.stills[this.now] ?? this.card(this.now); u.k.value = 1; u.lead.value = -1; u.ca.value.set(1, 1, 0); u.cb.value.set(1, 1, 0); draw(); try { take(); } finally { [u.a.value, u.b.value, u.k.value, u.lead.value, u.ca.value, u.cb.value] = was; draw(); } }
  /** Every cinema counts down in its own colour. */ dress(tint: string) { this.m.uniforms.tint.value.set(tint).lerp(new THREE.Color('#f2ead8'), 0.35); }
  countdown() { this.leader = 0; this.lastTick = -1; this.hold = 0; }
  skip() { this.leader = -1; }
  private ran = -1e9;
  update(r: THREE.WebGLRenderer, dt: number) {
    this.ran = performance.now();    const f = this.frames.get(this.now); this.hold += dt; if (f && this.hold > 4.2) { this.turn++; this.put(this.now, f[this.turn % f.length]); } { const u = this.m.uniforms; if (f) u.cb.value.z = Math.min(1, this.hold / 5); }
    this.blend = Math.min(1, this.blend + dt * 1.7); this.m.uniforms.k.value = this.blend; if (this.blend === 1) this.tidy();
    if (this.leader >= 0) {
      this.leader += dt; const n = Math.floor(this.leader); if (n !== this.lastTick && n < 3) { this.lastTick = n; this.onTick?.(n); }
      if (this.leader > 3) { this.leader = -1; this.onLeaderEnd?.(); }
    }
    const u = this.m.uniforms; u.lead.value = this.leader; r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(null);
  }
}
