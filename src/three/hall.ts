import * as THREE from 'three';
import { crowd, hallShell, light, TONE } from './shaders';
import { dims, seatsOf, SCREEN_RATIO, type Hall, type Seat } from '../lib/layout';
import { hash, rng } from '../lib/audience';

/** Rendering layers: the wide camera gets light seats, the seated camera gets detailed ones. */
export const FAR = 1, NEAR = 2;
const PAL: Record<string, string[]> = { // fabric, shell, metal, headrest
  C1: ['#2a44c4', '#14151b', '#4a4b52', '#3350d8'], C2: ['#c22a22', '#141722', '#50525a', '#1e2a52'], C3: ['#6a3fc0', '#17141f', '#4a4b52', '#7a50d2'],
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();

export class HallModel {
  group = new THREE.Group(); seats: Seat[]; index: Map<string, number>;
  shell: THREE.ShaderMaterial; seatMat: THREE.ShaderMaterial; guestMat: THREE.ShaderMaterial; screenMat: THREE.ShaderMaterial; beam: THREE.Mesh;
  house = 0.9; houseTo = 0.9; on = 1; onTo = 1;
  private state: THREE.InstancedBufferAttribute; private goal: Float32Array; private seatMeshes: THREE.InstancedMesh[] = []; private guests: THREE.InstancedMesh[] = [];
  private busy = true; private shake = new Map<number, number>();

  constructor(public hall: Hall, shellGeo: THREE.BufferGeometry, tex: { house: THREE.Texture; film: THREE.Texture }, private props: Record<string, THREE.BufferGeometry>) {
    const d = dims(hall); this.group.position.set(...d.origin); this.group.name = hall.id;
    this.shell = hallShell(tex.house, tex.film, hall.screenW, hall.height); this.group.add(new THREE.Mesh(shellGeo, this.shell));
    this.seats = seatsOf(hall); this.index = new Map(this.seats.map((s, i) => [s.id, i])); const n = this.seats.length;

    const w = hall.screenW, h = w / SCREEN_RATIO;
    this.screenMat = new THREE.ShaderMaterial({
      uniforms: { uFilm: light.uFilm, uOn: { value: 1 }, uHouse: { value: 1 }, uFilmGain: light.uFilmGain }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D uFilm; uniform float uOn, uFilmGain, uHouse; varying vec2 v; ${TONE} void main(){ vec3 c = textureLod(uFilm, v, 0.).rgb*min(uFilmGain,1.15)*uOn; c = mix(c*c*(1.9 - .9*c) + c*.95, c, uHouse) + vec3(.012)*uHouse; /* eyes adapt: in the dark the picture gains punch */ gl_FragColor = vec4(dither(pow(clamp(c,0.,1.), vec3(1./2.2))), 1.); }`,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.screenMat); screen.position.set(0, hall.screenY + h / 2, 0.08); this.group.add(screen);

    this.state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.goal = new Float32Array(n * 3);
    this.seatMat = crowd({ screenW: w, screenY: hall.screenY, palette: PAL[hall.id] }); this.guestMat = crowd({ screenW: w, screenY: hall.screenY, palette: PAL[hall.id], guest: true });
    for (const [name, layer] of [['seat_far', FAR], ['seat', NEAR]] as const) {
      const g = props[name].clone(); g.setAttribute('aState', this.state);
      const m = new THREE.InstancedMesh(g, this.seatMat, n); m.frustumCulled = false; m.layers.set(layer);
      const sc = hall.pitch / 0.57; this.seats.forEach((s, i) => { M.compose(P.set(s.x, s.y, s.z), Q.setFromAxisAngle(UP, s.yaw), ONE.clone().set(sc, 1, 1)); m.setMatrixAt(i, M); });
      this.group.add(m); this.seatMeshes.push(m);
    }
    // light from the projection window to the screen
    const oy = Math.min(hall.height - 0.7, d.top + 2.8), oz = d.length - 0.1, y0 = hall.screenY, y1 = y0 + h, a = w / 2;
    const c = [[-a, y0, 0.1], [a, y0, 0.1], [a, y1, 0.1], [-a, y1, 0.1]]; const pos: number[] = [];
    for (let i = 0; i < 4; i++) pos.push(0, oy, oz, ...c[i], ...c[(i + 1) % 4]);
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uFilm: light.uFilm, uFilmGain: light.uFilmGain, uTime: light.uTime, uL: { value: d.length }, uK: { value: 0 } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D uFilm; uniform float uFilmGain, uTime, uL, uK; varying vec3 p;
        void main(){ float z = p.z/uL; vec3 c = textureLod(uFilm, vec2(.5+p.x/14.,.5), 6.).rgb; float d = .75 + .25*sin(p.x*3.1/(1.05-z) + uTime*.3)*sin(p.y*4.3 + uTime*.21);
          gl_FragColor = vec4(pow(c, vec3(.45))*d*uK*uFilmGain*mix(.015,.13,z*z), 1.); }` }));
    this.beam.layers.set(NEAR); this.group.add(this.beam);
    this.setAudience(new Set(), 'x'); this.snap();
  }

  setAudience(taken: ReadonlySet<string>, seed: string) {
    this.guests.forEach((g) => { this.group.remove(g); g.geometry.dispose(); g.dispose(); }); this.guests = [];
    const r = rng(hash(seed + this.hall.id)); const by: { i: number; s: number[] }[][] = [[], [], [], []];
    this.seats.forEach((s, i) => { const t = taken.has(s.id); this.goal[i * 3] = t ? 1 : 0; this.goal[i * 3 + 1] = 0; this.goal[i * 3 + 2] = t ? 1 : 0;
      if (t) { const k = [0, 0, 1, 2, 3, 0, 1][Math.floor(r() * 7)]; by[k].push({ i, s: [r(), k === 3 ? 1 : 0, r(), r()] }); } });
    by.forEach((list, k) => {
      if (!list.length) return;
      const g = this.props['guest' + k].clone(); g.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((x) => x.s)), 4));
      const m = new THREE.InstancedMesh(g, this.guestMat, list.length); m.frustumCulled = false; m.layers.enable(FAR); m.layers.enable(NEAR); m.layers.disable(0);
      list.forEach((x, j) => { const s = this.seats[x.i], sc = 0.96 + x.s[3] * 0.08; M.compose(P.set(s.x + (x.s[0] - 0.5) * 0.05, s.y, s.z), Q.setFromAxisAngle(UP, s.yaw + (x.s[2] - 0.5) * 0.2), new THREE.Vector3(sc, sc, sc)); m.setMatrixAt(j, M); });
      this.group.add(m); this.guests.push(m);
    });
    this.busy = true;
  }
  /** Seats under the spotlight: light up and tip down to meet you. */
  select(ids: string[]) {
    for (let i = 0; i < this.seats.length; i++) if (!this.goal[i * 3 + 2]) { this.goal[i * 3] = 0; this.goal[i * 3 + 1] = 0; }
    for (const id of ids) { const i = this.index.get(id)!; this.goal[i * 3] = 1; this.goal[i * 3 + 1] = 1; } this.busy = true;
  }
  /** While someone sits, their own seat must not fill the camera. */
  hideGuestsNear: number | null = null;
  snap() { for (let i = 0; i < this.seats.length; i++) for (let k = 0; k < 3; k++) this.state.array[i * 4 + k] = this.goal[i * 3 + k]; this.state.needsUpdate = true; this.busy = false; }
  refuse(id: string) { this.shake.set(this.index.get(id)!, 0); this.busy = true; }

  update(dt: number) {
    const k = 1 - Math.exp(-dt * 3.2); this.house += (this.houseTo - this.house) * k; this.on += (this.onTo - this.on) * k;
    for (const m of [this.shell, this.seatMat, this.guestMat]) { m.uniforms.uHouse.value = this.house; m.uniforms.uOn.value = this.on; } this.screenMat.uniforms.uOn.value = this.on; this.screenMat.uniforms.uHouse.value = this.house;
    (this.beam.material as THREE.ShaderMaterial).uniforms.uK.value = Math.max(0, 1 - this.house * 1.6) * this.on;
    if (!this.busy) return;
    let moving = false; const s = this.state.array as Float32Array, e = 1 - Math.exp(-dt * 13);
    for (let i = 0; i < this.seats.length; i++) for (let j = 0; j < 3; j++) { const g = this.goal[i * 3 + j], v = s[i * 4 + j]; if (Math.abs(g - v) > 0.002) { s[i * 4 + j] = v + (g - v) * e; moving = true; } else s[i * 4 + j] = g; }
    for (const [i, t] of this.shake) { const n = t + dt; s[i * 4 + 1] = n < 0.4 ? Math.sin(n * 31) ** 2 * 0.5 * (1 - n / 0.4) : 0; if (n >= 0.4) this.shake.delete(i); else { this.shake.set(i, n); moving = true; } }
    this.state.needsUpdate = true; this.busy = moving;
  }
}
