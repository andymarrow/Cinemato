import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { light, TONE } from './shaders';
import { surface, type Kit, type Opt } from './surface';
import { Projector } from './film';
import { HallModel, FAR, NEAR } from './hall';
import { town, glass } from './town';
import { HALLS, LOBBY_Y, LOBBY_Z, EYE, dims, type Hall, type HallId, type Seat } from '../lib/layout';

export interface Rect { x: number; y: number; w: number; h: number; r?: number }
interface Pose { p: THREE.Vector3; t: THREE.Vector3; fov: number }
const OUT = 3; // everything outside the seat you are sitting in
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 4;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const damp = (a: number, b: number, l: number, dt: number) => a + (b - a) * (1 - Math.exp(-l * dt));

export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); wide = new THREE.PerspectiveCamera(36, 1, 1, 3000); eyes = new THREE.PerspectiveCamera(50, 1, 0.06, 80);
  halls = new Map<HallId, HallModel>(); projector!: Projector; W = 1; H = 1;
  /** Space the interface leaves free; the wide camera composes inside it. */
  free: Rect = { x: 0, y: 0, w: 1, h: 1 };
  /** Where the seat view is drawn. Grows from a window to the whole display. */
  window: { from: Rect; to: Rect; t: number; dur: number; show: boolean } = { from: { x: 0, y: 0, w: 0, h: 0 }, to: { x: 0, y: 0, w: 0, h: 0 }, t: 1, dur: 0.6, show: false };
  onFrame?: (dt: number) => void; /** The phone cannot keep up: time to simplify the glass. */ onSlow?: () => void; private lite = false; /** Middle of the seat view that no panel covers, in pixels from its centre. */ clear = { x: 0, y: 0 }; private shift = { x: 0, y: 0 }; reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private lid = new THREE.Group(); private fade = { value: 1 }; private glassMat = glass(null); private rings4: Record<string, THREE.IUniform> = {}; private kit: Kit = { tex: {}, env: { value: null }, soft: { value: null } }; private lidT = 0; private lidTo = 0;
  private outside = new THREE.Group(); private town!: ReturnType<typeof town>; private rings: THREE.Mesh[] = []; private words: THREE.Mesh[] = []; private signT = -1;
  private from: Pose = { p: v3(20, 26, 96), t: v3(-20, 88, 0), fov: 44 }; private pose: Pose = { p: this.from.p.clone(), t: this.from.t.clone(), fov: 44 }; private goal: () => Pose = () => this.pose; private k = 1; private dur = 1; private arc = 0; private done?: () => void;
  private off = { x: 0, y: 0, tx: 0, ty: 0 }; private centre = { x: 0, y: 0 };
  private eye = v3(); private eyeTo = v3(); private look = { yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1 }; private aim = v3(); private aimTo = v3(); private tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  private hall?: HallModel; private route?: THREE.Group; private routeT = 0; private running = true; private last = 0; private slow = 0; private pr = 1; private fps = 0;
  zoom = { k: 1, x: 0, z: 0, tk: 1, tx: 0, tz: 0 };

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = false; this.pr = Math.min(devicePixelRatio, 2);
    this.wide.layers.enable(FAR); this.wide.layers.enable(OUT); this.eyes.layers.enable(NEAR);
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { this.running = !document.hidden; if (this.running) { this.last = 0; this.projector?.play(); requestAnimationFrame(this.frame); } else this.projector?.pause(); });
  }
  resize() { this.W = innerWidth; this.H = innerHeight; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(this.W, this.H, false); }

  async load(films: string[], base: string, progress: (f: number) => void) {
    const SHEETS = ['mall', 'site', 'tower', 'lid', 'lid_sign', 'lobby'], SCANS = ['pavers', 'asphalt', 'tiles', 'plaster', 'carpet', 'velvet', 'wood', 'concrete'];
    let n = 0; const total = 6 + SHEETS.length + SCANS.length * 2 + 7 + 3 + 9 + films.length + 6; const tick = <T>(x: T) => { progress(Math.min(1, ++n / total)); return x; };
    const tl = new THREE.TextureLoader(), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const small = Math.min(innerWidth, innerHeight) < 600; const modest = small && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    const tex = (name: string, o: { flip?: boolean; data?: boolean; tile?: boolean; uv1?: boolean } = {}) => tl.loadAsync(`${base}${name}.webp`).then((t) => { const im = t.image as HTMLImageElement; if (modest && im.width > 512) { const c = document.createElement('canvas'); c.width = im.width / 2; c.height = im.height / 2; c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); (t as THREE.Texture).image = c; } t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = !!o.flip; t.anisotropy = o.uv1 ? 2 : small ? 4 : 8; if (o.tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.uv1) t.channel = 1; return tick(t); });
    const loose = (g: THREE.BufferGeometry) => { for (const [k, a] of Object.entries(g.attributes)) { const c = a.itemSize, f = new Float32Array(a.count * c); for (let i = 0; i < a.count; i++) for (let j = 0; j < c; j++) f[i * c + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, c)); } return g; };
    const load = async (name: string) => { const g = await gl.loadAsync(`${base}${name}.glb`); g.scene.updateMatrixWorld(true); const out: THREE.Mesh[] = []; g.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry = loose(o.geometry).applyMatrix4(o.matrixWorld); o.userData.of = o.parent && o.parent !== g.scene ? o.parent.name : o.name; out.push(o); } }); return tick(out); };
    const one = (l: THREE.Mesh[]) => Object.fromEntries(l.map((m) => [m.userData.of as string, m.geometry]));
    const [mall, props, cars, trees, people, carsFar, peopleFar, T, scans, faces, carTex, extra, H, S, bin] = await Promise.all([load('mall'), load('props'), load('vehicles'), load('trees'), load('people'), load('vehicles_far'), load('people_far'),
      Promise.all(SHEETS.map((x) => tex(x, { uv1: true }))), Promise.all(SCANS.map(async (x) => [x, await tex('t-' + x, { tile: true }), await tex('n-' + x, { tile: true, data: true })] as const)), Promise.all([0, 1, 2, 3, 4, 5].map((i) => tex('person-' + i))),
      Promise.all([tex('vehicles'), tex('vehicles_m', { data: true }), tex('vehicles_e')]), Promise.all([tex('foliage'), tex('town')]),
      Promise.all(HALLS.map(async (h) => ({ h, geo: await load(h.id), house: await tex(h.id + '_house', { uv1: true }), film: await tex(h.id + '_film', { uv1: true }) }))), Promise.all(films.map((f) => tex('film-' + f, { flip: true }))),
      fetch(`${base}town.bin`).then((r) => r.arrayBuffer()).then((b) => new Int16Array(b))]);
    const kit = this.kit; for (const [x, a, b] of scans) { kit.tex['t-' + x] = a; kit.tex['n-' + x] = b; }
    this.projector = new Projector(Object.fromEntries(films.map((f, i) => [f, S[i]])), base);
    // reflections: first the open street, then once more with the building standing in it
    const pm = new THREE.PMREMGenerator(this.renderer); kit.soft.value = pm.fromScene(new RoomEnvironment(), 0.04).texture; kit.env.value = kit.soft.value;
    const props2 = { ...one(props), ...one(people) }; this.town = town(kit, { bin, ground: extra[1], cars: one(cars), carsFar: one(carsFar), peopleFar: one(peopleFar), carTex, trees: one(trees), leaf: extra[0], people: one(people), faces }, this.reduced); this.outside.add(this.town.group);
    const boxes = HALLS.map((h) => { const d = dims(h); return new THREE.Vector4(h.x, LOBBY_Z - d.length / 2, d.width / 2, d.length / 2); }); this.rings4 = { uBox: { value: boxes }, uLit: { value: boxes.map(() => 0) }, uPace: { value: this.reduced ? 0 : 1 }, uFilm: light.uFilm };
    const lamp = (c: string) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, on: { value: 0 }, uFade: this.fade }, vertexShader: 'varying vec3 n; void main(){ n = normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 c; uniform float on, uFade; varying vec3 n; ${TONE} void main(){ if (hash(floor(gl_FragCoord.xy)) > uFade) discard; float f = .5 + .5*smoothstep(.2, .95, n.z); gl_FragColor = vec4(tone(mix(vec3(.42,.42,.48)*f, c*f*1.9 + .10*f, on)), 1.); }` });
    const ramp = ['#7a2f86', '#74338f', '#6c3a98', '#6443a2', '#5b4fae', '#525cba', '#486ac5', '#3f78cf', '#3686d6', '#3093da', '#309fdb', '#38a9da', '#45b2d8']; const letters: Record<string, THREE.Mesh> = {};
    const how: Record<string, Opt> = { mall: { light: T[0], span: 8, gain: 1.15 }, site: { light: T[1], span: 8, gain: 1.15, fog: true }, tower: { light: T[2], span: 8, gain: 1.1 }, lid: { light: T[3], span: 8, gain: 1.15, sign: T[4], fade: this.fade }, lobby: { light: T[5], span: 8, gain: 0.62, rings: { uniforms: this.rings4, n: boxes.length } } };
    for (const m of mall) {
      const of = m.userData.of as string, name = ((m.material as THREE.Material).name || '').replace('x:', '');
      if (of === 'glass') { const o = new THREE.Mesh(m.geometry, this.glassMat); o.renderOrder = 5; this.outside.add(o); continue; }
      if (how[of]) { const o = new THREE.Mesh(m.geometry, surface(kit, name, how[of], of)); (of === 'lid' ? this.lid : of === 'lobby' ? this.lobby : this.outside).add(o); continue; }
      letters[of] = new THREE.Mesh(m.geometry, lamp(of.startsWith('ring') ? ramp[+of.slice(4)] : '#ff4a30')); this.lid.add(letters[of]);
    }
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4a4852' })); cap.position.set(0, 13.98, 1.2); this.outside.add(cap); // closes the front box when the roof is off
    const room = new THREE.BoxGeometry(25.76, 13.24, 13.7, 1, 1, 1), rp = room.attributes.position, rn = room.attributes.normal, rc: number[] = []; // walls of the entrance hall, warm and brighter near the floor
    for (let i = 0; i < rp.count; i++) new THREE.Color(rp.getY(i) < 0 ? '#f6dcb4' : '#e2b37c').multiplyScalar(Math.abs(rn.getX(i)) > 0.5 ? 0.86 : 1).toArray(rc, i * 3); room.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    const walls = new THREE.Mesh(room, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })); walls.position.set(0, 6.62, -7.02); this.outside.add(walls);
    for (let i = 0; i < 13; i++) this.rings.push(letters['ring' + String(i).padStart(2, '0')]); this.words.push(letters.word0, letters.word1);
    this.outside.add(this.lobby, this.lid); const stageSet = new THREE.Scene(); stageSet.add(this.outside); this.lobby.visible = false; this.glassMat.visible = false;
    const cube = new THREE.WebGLCubeRenderTarget(small ? 256 : 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const eye = new THREE.CubeCamera(0.5, 2000, cube); eye.position.set(0, 5, 9); this.renderer.autoClear = true; eye.update(this.renderer, stageSet); this.glassMat.uniforms.uEnv.value = cube.texture;
    const street = pm.fromCubemap(cube.texture as THREE.CubeTexture).texture; this.renderer.autoClear = false; this.glassMat.visible = true; kit.env.value = street; const seen = (m: THREE.Material) => { if (m instanceof THREE.MeshStandardMaterial && m.envMap) m.envMap = street; }; this.outside.traverse((o) => { if (o instanceof THREE.Mesh) seen(o.material as THREE.Material); }); pm.dispose();
    this.outside.traverse((o) => o.layers.set(OUT)); this.scene.add(this.outside);
    for (const x of H) { const m = new HallModel(x.h, x.geo, { house: x.house, film: x.film }, props2, kit, faces); this.halls.set(x.h.id as HallId, m); this.scene.add(m.group); m.group.visible = false; }
    // warm the shaders up so that the first flight does not stutter
    this.halls.forEach((h) => (h.group.visible = true)); this.eyes.layers.enableAll(); this.renderer.compile(this.scene, this.eyes); this.eyes.layers.set(0); this.eyes.layers.enable(NEAR); this.halls.forEach((h) => (h.group.visible = false));
  }
  private lobby = new THREE.Group();
  private frameCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private frameScene = new THREE.Scene();
  private frameMat = (() => {
    const uniforms = { box: { value: new THREE.Vector4() }, r: { value: 0 } }; const mk = (inside: boolean) => new THREE.ShaderMaterial({ uniforms, depthFunc: THREE.AlwaysDepth, colorWrite: !inside, vertexShader: `void main(){ gl_Position = vec4(position.xy, ${inside ? '-1.' : '1.'}, 1.); }`, fragmentShader: `uniform vec4 box; uniform float r; void main(){ vec2 q = abs(gl_FragCoord.xy - box.xy) - box.zw + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; if (d ${inside ? '>' : '<='} 0.) discard; gl_FragColor = vec4(.027, .024, .039, 1.); }` });
    const a = mk(true), g = new THREE.PlaneGeometry(2, 2); for (const m of [a, mk(false)]) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.frameScene.add(o); } return a; })();
  start() { requestAnimationFrame(this.frame); }

  // ---- shots -------------------------------------------------------------
  /** Distance at which a box w by h metres fills the free part of the display. */
  private fit(w: number, h: number, fov: number, fill = 0.94) { const t = Math.tan((fov * Math.PI) / 360) * 2; return Math.max((w * this.H) / (this.free.w * t), (h * this.H) / (this.free.h * t)) / fill; }
  private fly(goal: () => Pose, dur: number, arc = 0) {
    this.from = { p: this.pose.p.clone(), t: this.pose.t.clone(), fov: this.pose.fov }; this.goal = goal; this.k = 0; this.dur = this.reduced ? Math.min(dur, 0.01) : dur; this.arc = this.reduced ? 0 : arc;
    return new Promise<void>((r) => { this.done?.(); this.done = r; });
  }
  arrive() {
    setTimeout(() => (this.signT = 0), this.reduced ? 0 : 2300);
    return this.fly(() => { const d = Math.max(this.fit(27, 26, 40), 44); return { p: v3(d * 0.24, 2.4, d), t: v3(-0.6, 13.2, 0), fov: 40 }; }, 5.2);
  }
  /** Back out to the street. */
  street() { this.lidTo = 0; this.signT = Math.max(this.signT, 0); this.window.show = false; return this.fly(() => { const d = Math.max(this.fit(27, 26, 40), 44); return { p: v3(d * 0.24, 2.4, d), t: v3(-0.6, 13.2, 0), fov: 40 }; }, 2.4, 14); }
  overview(id: HallId | null) {
    this.lidTo = 1; this.halls.forEach((h) => (h.group.visible = true));
    return this.fly(() => {
      const h = id ? HALLS.find((x) => x.id === id)! : HALLS[0]; const land = this.free.w > this.free.h * 1.15; const el = 0.88;
      const d = this.fit(land ? 56 : 25, land ? 34 : 27, 30); const x = land ? h.x * 0.25 : h.x * 0.93;
      return { p: v3(x + d * 0.13, 12 + d * Math.sin(el), -20 + d * Math.cos(el)), t: v3(x, 12, -21.5), fov: 30 };
    }, this.lidT < 0.5 ? 3 : 1.15, this.lidT < 0.5 ? 10 : 0);
  }
  intoHall(id: HallId) {
    const m = this.halls.get(id)!; this.hall = m; this.zoom = { k: 1, x: 0, z: 0, tk: 1, tx: 0, tz: 0 };
    const d = dims(m.hall), o = d.origin; const land = this.free.w > this.free.h; const el = land ? 0.86 : 1.0;
    return this.fly(() => {
      const dist = this.fit(d.width * 0.99, d.length * Math.sin(el) * 0.86, 30) / this.zoom.k;
      const t = v3(o[0] + this.zoom.x, o[1] + d.top * 0.45, o[2] + d.length * 0.5 + this.zoom.z); return { p: t.clone().add(v3(0, dist * Math.sin(el), dist * Math.cos(el))), t, fov: 30 };
    }, 2.1);
  }
  /** Points the live view at a seat. The camera glides from seat to seat. */
  watch(seat: Seat, instant = false) {
    const m = this.hall!; const o = m.group.position; const h = m.hall;
    this.eyeTo.set(o.x + seat.x, o.y + seat.y + EYE, o.z + seat.z - 0.04); this.aimTo.set(o.x, o.y + h.screenY + h.screenW / 4.78 - 0.25, o.z);
    if (instant) { this.eye.copy(this.eyeTo); this.aim.copy(this.aimTo); }
  }
  openWindow(to: Rect, from?: Rect, dur = 0.6) { const w = this.window; w.from = from ?? this.windowRect(); w.to = to; w.t = this.reduced ? 1 : 0; w.dur = dur; w.show = true; }
  windowRect(): Rect { const w = this.window, k = easeOut(w.t), l = (a: number, b: number) => a + (b - a) * k; return { x: l(w.from.x, w.to.x), y: l(w.from.y, w.to.y), w: l(w.from.w, w.to.w), h: l(w.from.h, w.to.h), r: l(w.from.r ?? 0, w.to.r ?? 0) }; }
  turn(dx: number, dy: number) { const s = (this.eyes.fov * Math.PI) / 180 / this.H; this.look.ty = THREE.MathUtils.clamp(this.look.ty + dx * s, -2.7, 2.7); this.look.tp = THREE.MathUtils.clamp(this.look.tp + dy * s, -0.95, 0.9); }
  centreView() { this.look.ty = this.look.tp = 0; this.look.zoom = 1; }
  pinchView(k: number) { this.look.zoom = THREE.MathUtils.clamp(this.look.zoom * k, 0.85, 2.4); }
  /** Small parallax from a moving phone or pointer, -1..1. */
  lean(x: number, y: number) { this.tilt.tx = x; this.tilt.ty = y; }

  /** Nearest seat to a point on the display, in the wide view. */
  seatAt(px: number, py: number, reach = 46): Seat | null {
    const m = this.hall!; let best: Seat | null = null, bd = reach * reach; const p = v3();
    for (const s of m.seats) { p.set(s.x, s.y + 0.62, s.z).add(m.group.position).project(this.wide); const dx = (p.x * 0.5 + 0.5) * this.W - px, dy = (-p.y * 0.5 + 0.5) * this.H - py; const d = dx * dx + dy * dy * 1.35; if (d < bd) { bd = d; best = s; } }
    return best;
  }
  toScreen(s: Seat, up = 1.1) { const p = v3(s.x, s.y + up, s.z).add(this.hall!.group.position).project(this.wide); return { x: (p.x * 0.5 + 0.5) * this.W, y: (-p.y * 0.5 + 0.5) * this.H }; }

  private hueTo = new THREE.Color('#2fae74');
  /** The colour the building takes on around this film. */
  hue(c: string) { this.hueTo.set(c); }
  filmGain(v: number) { light.uFilmGain.value = v; }
  lidOpen() { if (this.lidTo < 1) this.overview('C1'); }

  // ---- the way to your seat ---------------------------------------------
  showRoute(hall: Hall, seat: Seat) {
    this.clearRoute(); const d = dims(hall), o = v3(...d.origin);
    const a0 = -d.seatsW / 2 + hall.blocks[0] * hall.pitch + hall.aisle / 2, a1 = -a0; const ax = seat.block === 0 ? a0 : seat.block === 2 ? a1 : Math.abs(seat.x - a0) < Math.abs(seat.x - a1) ? a0 : a1;
    const wx = o.x + ax; const lift = 0.12; const pts: THREE.Vector3[] = [v3(0, LOBBY_Y + lift, -1.2)]; const side = wx < 0 ? -1 : 1;
    if (Math.abs(wx) < 8) pts.push(v3(side * 7.4, LOBBY_Y + lift, -1.9), v3(side * 7.4, LOBBY_Y + lift, -8.6)); else pts.push(v3(wx - side * 2, LOBBY_Y + lift, -1.6));
    pts.push(v3(wx, LOBBY_Y + lift, -9.4), v3(wx, LOBBY_Y + lift, LOBBY_Z - 1.7));
    const front = seat.z - 0.55; pts.push(v3(wx, o.y + seat.y + lift, o.z + front), v3(o.x + seat.x, o.y + seat.y + lift, o.z + front));
    const path = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const r = 0.7; const d1 = b.clone().sub(a), len = d1.length(); d1.normalize(); const s = i > 1 ? a.clone().addScaledVector(d1, Math.min(r, len / 3)) : a, e = i < pts.length - 1 ? b.clone().addScaledVector(d1, -Math.min(r, len / 3)) : b; path.add(new THREE.LineCurve3(s, e)); if (i < pts.length - 1) { const d2 = pts[i + 1].clone().sub(b), l2 = d2.length(); path.add(new THREE.QuadraticBezierCurve3(e, b, b.clone().addScaledVector(d2.normalize(), Math.min(r, l2 / 3)))); } }
    const L = path.getLength(), n = Math.ceil(L * 3); const pos: number[] = [], u: number[] = [], idx: number[] = []; const p = path.getSpacedPoints(n);
    p.forEach((q, i) => { const t = p[Math.min(n, i + 1)].clone().sub(p[Math.max(0, i - 1)]).setY(0).normalize(); const w = 0.14; pos.push(q.x - t.z * w, q.y, q.z + t.x * w, q.x + t.z * w, q.y, q.z - t.x * w); u.push(i / n, 0, i / n, 1); if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthTest: false, uniforms: { k: { value: 0 }, L: { value: L } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k, L; varying vec2 v; void main(){ float d = v.x*L; float ahead = step(k, v.x); if (ahead > .5 && fract(d/1.1) > .52) discard; gl_FragColor = vec4(mix(vec3(.93,.21,.12), vec3(1.), ahead), ahead > .5 ? .8 : 1.); }' });
    const line = new THREE.Mesh(g, m); line.renderOrder = 20; line.frustumCulled = false;
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true })); dot.renderOrder = 21; const core = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.93, 0.21, 0.12), depthTest: false, transparent: true })); core.renderOrder = 22; dot.add(core);
    this.route = new THREE.Group(); this.route.add(line, dot); this.route.traverse((x) => x.layers.set(OUT)); this.scene.add(this.route); this.routeT = 0; this.route.userData = { path, m, dot, L };
    this.window.show = false; this.lidTo = 1; this.halls.forEach((h) => { h.group.visible = true; h.houseTo = h.hall === hall ? 0.95 : 0.25; });
    return this.fly(() => { // follow the walker from above
      const q = path.getPointAt(this.walk()); const dist = this.fit(15, 15, 32); return { p: q.clone().add(v3(dist * 0.1, dist * 0.8, dist * 0.6)), t: q, fov: 32 }; }, 1.8);
  }
  private walk() { return ease(THREE.MathUtils.clamp((this.routeT - 0.9) / Math.max(4, (this.route?.userData.L ?? 1) / 6), 0, 1)); }
  clearRoute() { if (this.route) { this.scene.remove(this.route); this.route = undefined; } }

  /** A photograph of what you will see, for the ticket. */
  snapshot(w = 900, h = 520): string {
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); const c = this.eyes.clone(); c.layers.mask = this.eyes.layers.mask; c.position.copy(this.eyeTo); c.fov = 47; c.aspect = w / h; c.updateProjectionMatrix(); c.lookAt(this.aimTo);
    const r = this.renderer; this.hall!.dim(0.32); this.hall!.focus(this.eyeTo.clone().sub(this.hall!.group.position)); r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c); const b = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, b); r.setRenderTarget(null); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d')!; const im = x.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); return cv.toDataURL('image/jpeg', 0.82);
  }

  // ---- frame -------------------------------------------------------------
  private frame = (now: number) => {
    if (!this.running) return; requestAnimationFrame(this.frame); const raw = this.last ? (now - this.last) / 1000 : 0.016; this.last = now; this.tick(Math.min(raw, 0.05));
    // hold a smooth frame rate: give up sharpness before smoothness
    this.fps = damp(this.fps || 60, 1 / Math.max(raw, 0.004), 1.2, raw); this.slow = this.fps < 47 ? this.slow + raw : 0;
    if (this.slow > 1.6) { if (!this.lite && this.pr <= 1.5) { this.lite = true; this.onSlow?.(); } else if (this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.resize(); } this.slow = 0; this.fps = 60; }
  };
  tick(dt: number) {
    light.uTime.value += dt; const full = this.window.show && this.window.t >= 1 && this.window.to.w >= this.W - 1 && this.window.to.h >= this.H - 1;
    this.projector.update(this.renderer, dt); this.halls.forEach((h) => h.group.visible && h.update(dt)); light.uTint.value.lerp(this.hueTo, 1 - Math.exp(-dt * 3.2)); HALLS.forEach((h, i) => (this.rings4.uLit.value[i] = this.halls.get(h.id as HallId)!.on)); if (!full) this.town.update(dt, this.wide.position);
    // the lid
    this.lidT = damp(this.lidT, this.lidTo, 2.1, dt); if (Math.abs(this.lidT - this.lidTo) < 0.002) this.lidT = this.lidTo; const f = THREE.MathUtils.clamp(1.25 - this.lidT * 1.7, 0, 1);
    this.lid.position.y = 34 * this.lidT * this.lidT; this.lid.visible = f > 0; this.fade.value = f; this.glassMat.uniforms.uFade.value = f; this.lobby.visible = this.lidT > 0.001; if (!this.lidT) this.halls.forEach((h) => (h.group.visible = false));
    // the sign wakes up one segment at a time
    if (this.signT >= 0) { this.signT += dt; let s = 0; this.rings.forEach((r, i) => { const t = this.signT - i * 0.085; const on = t < 0 ? 0 : t < 0.1 ? 0.35 + 0.65 * Math.sin(t * 60) ** 2 : 1; (r.material as THREE.ShaderMaterial).uniforms.on.value = on; s += on * 0.045; }); this.words.forEach((w, i) => { const t = this.signT - 1.35 - i * 0.22; const on = t < 0 ? 0 : t < 0.16 ? 0.2 + 0.8 * +(Math.sin(t * 70) > 0) : 1; (w.material as THREE.ShaderMaterial).uniforms.on.value = on; s += on * 0.21; }); light.uSign.value = s; }
    if (this.route) { this.routeT += dt; const u = this.route.userData, k = this.walk(); u.m.uniforms.k.value = k; u.dot.position.copy(u.path.getPointAt(k)); }
    // wide camera
    const z = this.zoom; z.k = damp(z.k, z.tk, 12, dt); z.x = damp(z.x, z.tx, 12, dt); z.z = damp(z.z, z.tz, 12, dt);
    this.k = Math.min(1, this.k + dt / this.dur); const e = ease(this.k), g = this.goal(); this.pose.p.lerpVectors(this.from.p, g.p, e); this.pose.p.y += Math.sin(e * Math.PI) * this.arc; this.pose.t.lerpVectors(this.from.t, g.t, e); this.pose.fov = this.from.fov + (g.fov - this.from.fov) * e; if (this.k === 1 && this.done) { const d = this.done; this.done = undefined; d(); }
    this.tilt.x = damp(this.tilt.x, this.tilt.tx, 4, dt); this.tilt.y = damp(this.tilt.y, this.tilt.ty, 4, dt);
    const o = this.off; o.tx = this.W / 2 - (this.free.x + this.free.w / 2); o.ty = this.H / 2 - (this.free.y + this.free.h / 2); o.x = damp(o.x, o.tx, 4.5, dt); o.y = damp(o.y, o.ty, 4.5, dt);
    const w = this.wide; w.fov = this.pose.fov; w.aspect = this.W / this.H; const rel = this.pose.p.clone().sub(this.pose.t); const amp = this.reduced ? 0 : 0.05; rel.applyAxisAngle(v3(0, 1, 0), -this.tilt.x * amp + Math.sin(light.uTime.value * 0.22) * amp * 0.22); w.position.copy(this.pose.t).add(rel); w.position.y = Math.max(1.4, w.position.y + this.tilt.y * amp * rel.length() * 0.4); w.lookAt(this.pose.t); w.setViewOffset(this.W, this.H, o.x, o.y, this.W, this.H); w.updateMatrixWorld();
    const r = this.renderer; r.setScissorTest(false); r.setViewport(0, 0, this.W, this.H); r.setClearColor(0x07060a, 1); r.clear();
    // the seat's own view
    if (this.window.show) {
      const wd = this.window; wd.t = Math.min(1, wd.t + dt / wd.dur); const q = this.windowRect(); const l = this.look; l.yaw = damp(l.yaw, l.ty, 11, dt); l.pitch = damp(l.pitch, l.tp, 11, dt);
      const s = this.reduced ? 60 : 8.5; this.eye.set(damp(this.eye.x, this.eyeTo.x, s, dt), damp(this.eye.y, this.eyeTo.y, s, dt), damp(this.eye.z, this.eyeTo.z, s, dt)); this.aim.lerp(this.aimTo, 1 - Math.exp(-s * dt));
      const c = this.eyes; c.aspect = q.w / q.h; // same sense of size everywhere: about 76 degrees across, less only when the frame is tall
      const hf = THREE.MathUtils.lerp(56, 76, THREE.MathUtils.smoothstep(c.aspect, 0.5, 1.5)); c.fov = Math.min(92, (Math.atan(Math.tan((hf * Math.PI) / 360) / c.aspect) * 360) / Math.PI) / l.zoom; const sh = this.shift; sh.x = damp(sh.x, this.clear.x, 5, dt); sh.y = damp(sh.y, this.clear.y, 5, dt); c.setViewOffset(q.w, q.h, -sh.x, -sh.y, q.w, q.h);
      this.hall?.focus(this.eye.clone().sub(this.hall.group.position)); c.position.copy(this.eye); const a = this.aim.clone().sub(this.eye); const yaw = Math.atan2(-a.x, -a.z) + l.yaw - this.tilt.x * 0.05, pitch = Math.atan2(a.y, Math.hypot(a.x, a.z)) + l.pitch + this.tilt.y * 0.04; c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld();
      r.setScissorTest(true); const y = this.H - q.y - q.h; r.setViewport(q.x, y, q.w, q.h); r.setScissor(q.x, y, q.w, q.h); r.clear(); r.render(this.scene, c); r.setScissorTest(false); r.setViewport(0, 0, this.W, this.H);
      // the window has round corners: claim its shape, wipe what lies outside, then draw the hall around it
      if (!full) { const pr = r.getPixelRatio(), u = this.frameMat.uniforms; u.box.value.set((q.x + q.w / 2) * pr, (y + q.h / 2) * pr, (q.w / 2) * pr, (q.h / 2) * pr); u.r.value = Math.min(q.r ?? 0, q.w / 2, q.h / 2) * pr; r.render(this.frameScene, this.frameCam); }
    }
    if (!full) r.render(this.scene, w);
    this.onFrame?.(dt);
  }
}
