import * as THREE from 'three';
import { crowd, light, TONE } from './shaders';
import { surface, type Kit } from './surface';
import { dims, seatsOf, SCREEN_RATIO, type Hall, type Seat } from '../lib/layout';
import { hash, rng } from '../lib/audience';

/** Rendering layers: the wide camera gets light seats, the seated camera gets detailed ones. */
export const FAR = 1, NEAR = 2;
const NEAREST = 42, CLOSE = 8; const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3();

/** The same shape with corners closer than `cell` metres merged: for the many small figures in a very large hall. */
function simpler(g: THREE.BufferGeometry, cell: number) {
  const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, n = P.count, to = new Uint32Array(n), seen = new Map<string, number>(); const q = (v: number) => Math.round(v / cell);
  for (let i = 0; i < n; i++) { const k = [q(P.getX(i)), q(P.getY(i)), q(P.getZ(i)), N.getZ(i) > 0 ? 1 : 0, T ? Math.floor(T.getX(i) * 10) : 0, T ? Math.floor(T.getY(i) * 10) : 0].join(); to[i] = seen.get(k) ?? i; if (to[i] === i) seen.set(k, i); }
  const I = g.index, out: number[] = [], m = I ? I.count : n; for (let i = 0; i < m; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => to[I ? I.getX(i + k) : i + k]); if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  const r = g.clone(); r.setIndex(out); return r;
}

export class HallModel {
  group = new THREE.Group(); seats: Seat[]; index: Map<string, number>;
  seatMat: THREE.ShaderMaterial; guestMat: THREE.ShaderMaterial[]; private lamp = { value: 0.9 }; private lit = { value: 1 }; screenMat: THREE.ShaderMaterial; beam: THREE.Mesh;
  house = 0.9; private to = 0.9; private pace = 3.2; get houseTo() { return this.to; } set houseTo(v: number) { this.to = v; this.pace = 3.2; }
  /** House lights with their own pace: high follows a finger, low is the slow fade before a film. */ fade(v: number, pace: number) { this.to = v; this.pace = pace; } on = 1; onTo = 1;
  private state: THREE.DataTexture; private goal: Float32Array; private fine!: THREE.InstancedMesh; private rough!: THREE.InstancedMesh; private guests: { i: number; k: number; m: THREE.Matrix4; seed: number }[] = []; private people: THREE.InstancedMesh[] = []; /** Models in between, when they are there. */ private mid: THREE.InstancedMesh[] = []; private at = new THREE.Vector3(0, -99, 0); private place: THREE.Matrix4[] = [];
  private busy = true; private shake = new Map<number, number>(); private uAttend = { value: 1 }; private uDusk = { value: 0 };

  /** How much the house is watching. 1: every head to the screen, 0: people talk and look around. */ attend(v: number) { this.uAttend.value = THREE.MathUtils.clamp(v, 0, 1); }
  /** Seats near p (in this hall's own metres, like Seat.x/y/z) warm up by their score, 0..1 for seat i. Null lets them cool. */
  warm(p: THREE.Vector3 | null, score: (i: number) => number = () => 0) { const s = this.state.image.data as Float32Array; this.seats.forEach((q, i) => (s[i * 4 + 3] = p ? THREE.MathUtils.clamp(score(i), 0, 1) * Math.exp(-((q.x - p.x) ** 2 + (q.z - p.z) ** 2) / 14) : 0)); this.state.needsUpdate = true; }
  /** House lights going out row by row from the back. 0: as set by the dimmer, 1: all out. Works on top of `houseTo`. */ dusk(v: number) { this.uDusk.value = THREE.MathUtils.clamp(v, 0, 1); }

  constructor(public hall: Hall, shell: THREE.Mesh[], tex: { house: THREE.Texture; film: THREE.Texture }, private props: Record<string, THREE.BufferGeometry>, kit: Kit, faces: THREE.Texture[]) {
    const d = dims(hall); this.group.position.set(...d.origin); this.group.name = hall.id;
    for (const m of shell) this.group.add(new THREE.Mesh(m.geometry, surface(kit, (m.material as THREE.Material).name.replace('x:', ''), { light: tex.house, span: 8, gain: 1.25, hall: { id: hall.id, look: hall.look, film: tex.film, span: 2, uHouse: this.lamp, uOn: this.lit, screenW: hall.screenW, top: hall.height } }, hall.id)));
    this.seats = seatsOf(hall); this.index = new Map(this.seats.map((s, i) => [s.id, i])); const n = this.seats.length;

    const w = hall.screenW, h = w / SCREEN_RATIO;
    this.screenMat = new THREE.ShaderMaterial({
      uniforms: { uFilm: light.uFilm, uOn: { value: 1 }, uHouse: { value: 1 }, uFilmGain: light.uFilmGain }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D uFilm; uniform float uOn, uFilmGain, uHouse; varying vec2 v; ${TONE} void main(){ vec3 c = textureLod(uFilm, v, 0.).rgb*min(uFilmGain,1.15)*uOn; c = mix(c*c*(1.9 - .9*c) + c*1.3, c*1.15, uHouse) + vec3(.012)*uHouse; /* eyes adapt: in the dark the picture gains punch */ gl_FragColor = vec4(dither(pow(clamp(c,0.,1.), vec3(1./2.2))), 1.); }`,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.screenMat); screen.position.set(0, hall.screenY + h / 2, 0.08); this.group.add(screen);

    this.state = new THREE.DataTexture(new Float32Array(n * 4), n, 1, THREE.RGBAFormat, THREE.FloatType); this.goal = new Float32Array(n * 3);
    this.seatMat = crowd({ screenW: w, screenY: hall.screenY, palette: hall.seat, state: this.state, weave: kit.tex['t-velvet'] }); this.guestMat = faces.map((t) => crowd({ screenW: w, screenY: hall.screenY, palette: hall.seat, sheet: t }));
    const sc = hall.pitch / 0.57; this.place = this.seats.map((s) => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromAxisAngle(UP, s.yaw), new THREE.Vector3(sc, 1, 1)));
    const big = n > 600, plain = new Map<string, THREE.BufferGeometry>(); const shape = (name: string, far: boolean) => { if (!big || !far || !name.includes('far')) return props[name]; if (!plain.has(name)) plain.set(name, simpler(props[name], 0.05)); return plain.get(name)!; };
    const make = (name: string, cap: number, mat: THREE.Material, layers: number[]) => { const g = shape(name, layers[0] === FAR && layers.length === 1).clone(); g.setAttribute('aId', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)); const m = new THREE.InstancedMesh(g, mat, cap); m.frustumCulled = false; m.layers.disableAll(); layers.forEach((l) => m.layers.enable(l)); m.count = 0; this.group.add(m); return m; };
    const all = make('seat_far', n, this.seatMat, [FAR]); this.fill(all, this.place.map((m, i) => [m, i])); this.fine = make('seat', NEAREST, this.seatMat, [NEAR]); this.rough = make('seat_far', n, this.seatMat, [NEAR]);
    for (let k = 0; k < faces.length; k++) this.people.push(make('sitfar' + k, n, this.guestMat[k], [FAR]), make('sit' + k, NEAREST, this.guestMat[k], [NEAR]), make('sitfar' + k, n, this.guestMat[k], [NEAR]));
    if (props.seatmid && faces.every((_, k) => props['sitmid' + k])) this.mid = [make('seatmid', NEAREST, this.seatMat, [NEAR]), ...faces.map((_, k) => make('sitmid' + k, NEAREST, this.guestMat[k], [NEAR]))];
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
          gl_FragColor = vec4(pow(c, vec3(.45))*d*uK*uFilmGain*mix(.005,.055,z*z), 1.); }` }));
    this.beam.layers.set(NEAR); this.group.add(this.beam);
    this.setAudience(new Set(), 'x'); this.snap();
  }

  private fill(m: THREE.InstancedMesh, list: [THREE.Matrix4, number][]) { const id = m.geometry.getAttribute('aId') as THREE.InstancedBufferAttribute; m.count = Math.min(list.length, id.count); for (let j = 0; j < m.count; j++) { m.setMatrixAt(j, list[j][0]); id.setX(j, list[j][1]); } m.instanceMatrix.needsUpdate = true; id.needsUpdate = true; }
  /** Full detail goes to the chairs and people around you, the rest of the hall is lighter. */
  /** Whether the viewer has turned round. Until then nothing behind them is drawn. */ private around = false; look(v: boolean) { if (v !== this.around) { this.around = v; const p = this.at.clone(); this.at.set(0, -99, 0); this.focus(p); } }
  /** Every stitch around you when you sit there; less while the view is a small window. */ private fineView = false; closeUp(v: boolean) { if (v !== this.fineView) { this.fineView = v; const p = this.at.clone(); this.at.set(0, -99, 0); this.focus(p); } }
  /** What the overview draws of this hall besides its walls. */ crowd(v: boolean) { this.group.children.forEach((o) => { if (o instanceof THREE.InstancedMesh && o.layers.isEnabled(FAR)) o.visible = v; }); }
  focus(p: THREE.Vector3) {
    if (p.distanceToSquared(this.at) < 0.09) return; this.at.copy(p); const away = (s: Seat) => (s.x - p.x) ** 2 + (s.z - p.z) ** 2 * (s.z > p.z ? 2.5 : 0.55), near = (x: number, z: number) => (x - p.x) ** 2 + (z - p.z) ** 2 * (z > p.z ? 2.5 : 0.55) < 9.5;
    const split = (l: [THREE.Matrix4, number][], own: (id: number) => Seat, m: number, fine: THREE.InstancedMesh) => { if (!this.mid.length) { this.fill(fine, l); return; } const by = this.fineView ? [...l].sort((q, w) => away(own(q[1])) - away(own(w[1]))) : l, n = this.fineView ? CLOSE : 0; this.fill(fine, by.slice(0, n)); this.fill(this.mid[m], by.slice(n)); };
    const a: [THREE.Matrix4, number][] = [], b: [THREE.Matrix4, number][] = []; const seen = (z: number) => this.around || z < p.z + 1.6; this.seats.forEach((s, i) => seen(s.z) && (near(s.x, s.z) && a.length < NEAREST ? a : b).push([this.place[i], i])); split(a, (i) => this.seats[i], 0, this.fine); this.fill(this.rough, b);
    for (let k = 0; k < this.guestMat.length; k++) { const c: [THREE.Matrix4, number][] = [], d: [THREE.Matrix4, number][] = [], who = new Map<number, Seat>(); for (const g of this.guests) if (g.k === k && seen(this.seats[g.i].z)) (near(this.seats[g.i].x, this.seats[g.i].z) && c.length < NEAREST ? c : d).push([g.m, g.seed]), who.set(g.seed, this.seats[g.i]); split(c, (s) => who.get(s)!, k + 1, this.people[k * 3 + 1]); this.fill(this.people[k * 3 + 2], d); }
  }
  setAudience(taken: ReadonlySet<string>, seed: string) {
    const r = rng(hash(seed + this.hall.id)); this.guests = [];
    this.seats.forEach((s, i) => { const t = taken.has(s.id); this.goal[i * 3] = t ? 1 : 0; this.goal[i * 3 + 1] = 0; this.goal[i * 3 + 2] = t ? 1 : 0; if (!t) return;
      const k = Math.floor(r() * this.guestMat.length), sc = 0.97 + r() * 0.07; this.guests.push({ i, k, seed: Math.floor(r() * 900), m: new THREE.Matrix4().compose(P.set(s.x + (r() - 0.5) * 0.05, s.y, s.z + 0.06), Q.setFromAxisAngle(UP, s.yaw + (r() - 0.5) * 0.16), new THREE.Vector3(sc, sc, sc)) }); });
    for (let k = 0; k < this.guestMat.length; k++) this.fill(this.people[k * 3], this.guests.filter((g) => g.k === k).map((g) => [g.m, g.seed])); const p = this.at.clone(); this.at.set(0, -99, 0); this.focus(p); this.busy = true;
  }
  /** Seats under the spotlight: light up and tip down to meet you. */
  select(ids: string[]) {
    for (let i = 0; i < this.seats.length; i++) if (!this.goal[i * 3 + 2]) { this.goal[i * 3] = 0; this.goal[i * 3 + 1] = 0; }
    for (const id of ids) { const i = this.index.get(id)!; this.goal[i * 3] = 1; this.goal[i * 3 + 1] = 1; } this.busy = true;
  }
  /** While someone sits, their own seat must not fill the camera. */
  hideGuestsNear: number | null = null;
  snap() { for (let i = 0; i < this.seats.length; i++) for (let k = 0; k < 3; k++) (this.state.image.data as Float32Array)[i * 4 + k] = this.goal[i * 3 + k]; this.state.needsUpdate = true; this.busy = false; }
  dim(v: number) { this.lamp.value = v; for (const m of [this.seatMat, ...this.guestMat]) m.uniforms.uHouse.value = v; }
  /** Hands everything back when you go to another cinema. */
  dispose() { this.state.dispose(); this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); } }); [this.seatMat, this.screenMat, ...this.guestMat, this.beam.material as THREE.Material].forEach((m) => m.dispose()); }
  refuse(id: string) { this.shake.set(this.index.get(id)!, 0); this.busy = true; }

  update(dt: number) {
    const k = 1 - Math.exp(-dt * 3.2); this.house += (this.to - this.house) * (1 - Math.exp(-dt * this.pace)); this.on += (this.onTo - this.on) * k;
    this.lamp.value = this.house; this.lit.value = this.on; for (const m of [this.seatMat, ...this.guestMat]) { m.uniforms.uHouse.value = this.house; m.uniforms.uOn.value = this.on; } this.screenMat.uniforms.uOn.value = this.on; this.screenMat.uniforms.uHouse.value = Math.min(1, this.house);
    (this.beam.material as THREE.ShaderMaterial).uniforms.uK.value = Math.max(0, 1 - this.house * 1.6) * this.on;
    if (!this.busy) return;
    let moving = false; const s = this.state.image.data as Float32Array, e = 1 - Math.exp(-dt * 13);
    for (let i = 0; i < this.seats.length; i++) for (let j = 0; j < 3; j++) { const g = this.goal[i * 3 + j], v = s[i * 4 + j]; if (Math.abs(g - v) > 0.002) { s[i * 4 + j] = v + (g - v) * e; moving = true; } else s[i * 4 + j] = g; }
    for (const [i, t] of this.shake) { const n = t + dt; s[i * 4 + 1] = n < 0.4 ? Math.sin(n * 31) ** 2 * 0.5 * (1 - n / 0.4) : 0; if (n >= 0.4) this.shake.delete(i); else { this.shake.set(i, n); moving = true; } }
    this.state.needsUpdate = true; this.busy = moving;
  }
}
