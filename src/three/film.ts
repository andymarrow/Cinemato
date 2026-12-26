import * as THREE from 'three';
import { light } from './shaders';

/** The projector. Plays loops into one mipmapped target that both the screen and the room's light read from. */
export class Projector {
  target = new THREE.WebGLRenderTarget(1024, 428, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private m: THREE.ShaderMaterial; private vids = new Map<string, HTMLVideoElement>(); private tex = new Map<string, THREE.Texture>();
  private blank = new THREE.DataTexture(new Uint8Array([20, 22, 30, 255]), 1, 1); private now = ''; private blend = 1;
  leader = -1; // seconds into the countdown, or -1 when the film is running
  onLeaderEnd?: () => void; onTick?: (n: number) => void; private lastTick = 0;

  constructor(private stills: Record<string, THREE.Texture>, private base: string) {
    this.blank.needsUpdate = true;
    this.m = new THREE.ShaderMaterial({
      uniforms: { a: { value: this.blank }, b: { value: this.blank }, raw: { value: new THREE.Vector2() }, k: { value: 1 }, lead: { value: -1 }, t: light.uTime },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }',
      // countdown: the sign's segmented ring, sweeping once a second
      fragmentShader: `uniform sampler2D a, b; uniform float k, lead, t; uniform vec2 raw; varying vec2 v;
        vec3 lin(vec3 c, float on){ return mix(c, mix(pow((c + .055)/1.055, vec3(2.4)), c/12.92, step(c, vec3(.04045))), on); } // video arrives still gamma-encoded, stills do not
        void main(){ vec3 c = mix(lin(texture2D(a,v).rgb, raw.x), lin(texture2D(b,v).rgb, raw.y), k);
          if (lead >= 0.) { vec2 p = (v-.5)*vec2(2.39,1.); float r = length(p), n = floor(lead), f = fract(lead); vec3 g = vec3(.012,.011,.016);
            float an = atan(p.x, p.y)/6.28318; an = an < 0. ? an+1. : an; float seg = floor(an*16.); float ring = smoothstep(.206,.21,r)*smoothstep(.384,.38,r);
            float gap = smoothstep(.0,.05,abs(fract(an*16.)-.5)*-1.+.5); float on = step(seg/16., f);
            vec3 vio = mix(vec3(.30,.05,.42), vec3(.04,.36,.72), seg/15.); vec3 col = mix(g, vio*1.5, ring*gap*(on*.92+.08));
            float left = 3.-n; float dots = 0.; for (float i = 0.; i < 3.; i++) if (i < left) dots = max(dots, smoothstep(.03,.026,length(p-vec2((i-(left-1.)*.5)*.09,0.))));
            col = mix(col, vec3(.95,.90,.82), dots); c = mix(col, c, smoothstep(2.86,3.,lead)); }
          gl_FragColor = vec4(lead >= 0. && lead < 2.9 ? c : c*c*.55 + c*1.12, 1.); }`,
      depthTest: false, depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); light.uFilm.value = this.target.texture;
  }
  private get(id: string) {
    if (this.tex.has(id)) return this.tex.get(id)!;
    const v = document.createElement('video'); Object.assign(v, { src: `${this.base}film-${id}.webm`, loop: true, muted: true, playsInline: true, preload: 'auto' });
    v.setAttribute('playsinline', ''); this.vids.set(id, v);
    this.tex.set(id, this.stills[id]);           // the still stands in until the first frame arrives
    v.addEventListener('playing', () => { const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; this.tex.set(id, t); if (this.now === id) this.m.uniforms.b.value = t; }, { once: true });
    return this.stills[id];
  }
  show(id: string) {
    if (id === this.now) return;
    this.m.uniforms.a.value = this.m.uniforms.b.value; this.m.uniforms.b.value = this.get(id); this.now = id; this.blend = 0; this.play();
  }
  play() { for (const [k, v] of this.vids) if (k === this.now) v.play().catch(() => {}); else v.pause(); }
  pause() { this.vids.forEach((v) => v.pause()); }
  countdown() { this.leader = 0; this.lastTick = -1; const v = this.vids.get(this.now); if (v) v.currentTime = 0; }
  skip() { this.leader = -1; }
  update(r: THREE.WebGLRenderer, dt: number) {
    this.blend = Math.min(1, this.blend + dt * 2.2); this.m.uniforms.k.value = this.blend;
    if (this.leader >= 0) {
      this.leader += dt; const n = Math.floor(this.leader); if (n !== this.lastTick && n < 3) { this.lastTick = n; this.onTick?.(n); }
      if (this.leader > 3) { this.leader = -1; this.onLeaderEnd?.(); }
    }
    const u = this.m.uniforms; u.raw.value.set(+!!u.a.value.isVideoTexture, +!!u.b.value.isVideoTexture); u.lead.value = this.leader; r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(null);
  }
}
