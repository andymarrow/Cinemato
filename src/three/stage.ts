import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { light, TONE } from './shaders';
import { clearSurfaces, surface, type Kit, type Opt } from './surface';
import { Pictures } from './pictures';
import { Projector } from './film';
import { HallModel, FAR, NEAR } from './hall';
import { clearInside, relief } from './inside';
import { lounge } from './lounge';
import { screen, sides, town, glass, type Place, type TownMap } from './town';
import { GRAIN, Mirror, OUTDOOR, built, faceTo, gather, mix2, setHour, stack, world } from './outdoors';
import { signs } from './street';
import { City } from './city';
import { Loop, Pace } from '../lib/loop';
import { Quality } from '../lib/quality';
import { store } from '../lib/store';
import { again, Missing } from '../lib/again';
import { bestSide, stand, type P3 } from '../lib/above';
import { CINEMAS, LOBBY_Z, EYE, aisleTo, cinemaOf, dims, type Cinema, type CinemaId, type Hall, type HallId, type Seat } from '../lib/layout';

/** New models and pictures get a new address, so that nobody sees new code with old ones. */ const V = `?v=${__ASSETS__}`;
type Meshes = THREE.Mesh[];
type Files = { c: Cinema; mall: Meshes; T: Record<string, THREE.Texture>; bin: Int16Array; map: TownMap; place: Place; H: { h: Hall; geo: Meshes; house: THREE.Texture; film: THREE.Texture; felt: THREE.Texture }[] };
export interface Rect { x: number; y: number; w: number; h: number; r?: number }
interface Pose { p: THREE.Vector3; t: THREE.Vector3; fov: number }
const OUT = 3; // everything outside the seat you are sitting in
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 4;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const damp = (a: number, b: number, l: number, dt: number) => a + (b - a) * (1 - Math.exp(-l * dt));

/** How far a view may be turned either way, raised or lowered, and zoomed. */
type Reach = { y: number; p: [number, number]; z: [number, number] };
const STREET: Reach = { y: Math.PI / 2, p: [-0.1, 0.8], z: [0.8, 2.6] }, OPEN: Reach = { y: Math.PI / 2, p: [-0.45, 0.5], z: [0.75, 2.6] }, CITY: Reach = { y: Math.PI / 2, p: [-0.14, 0.8], z: [0.55, 2.2] }, ABOVE: Reach = { y: Math.PI / 2, p: [-0.4, 0.32], z: [0.8, 2.6] };

export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); wide = new THREE.PerspectiveCamera(36, 1, 1, 3000); eyes = new THREE.PerspectiveCamera(50, 1, 0.06, 80);
  halls = new Map<HallId, HallModel>(); projector!: Projector; W = 1; H = 1;
  /** Space the interface leaves free; the wide camera composes inside it. */
  free: Rect = { x: 0, y: 0, w: 1, h: 1 };
  /** Where the seat view is drawn. Grows from a window to the whole display. */
  window: { from: Rect; to: Rect; t: number; dur: number; show: boolean } = { from: { x: 0, y: 0, w: 0, h: 0 }, to: { x: 0, y: 0, w: 0, h: 0 }, t: 1, dur: 0.6, show: false };
  onFrame?: (dt: number) => void; /** The phone cannot keep up: time to simplify the glass. */ onSlow?: (lite: boolean) => void; /** Middle of the seat view that no panel covers, in pixels from its centre. */ clear = { x: 0, y: 0 }; private shift = { x: 0, y: 0 }; reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private lid = new THREE.Group(); private fade = { value: 1 }; private glassMat = glass({ fade: { value: 1 }, lv: 14 }); private mirror?: Mirror; private noon = { value: null as THREE.Texture | null }; private rings4: Record<string, THREE.IUniform> = {}; private kit: Kit = { tex: {}, env: { value: null }, soft: { value: null } }; private lidT = 0; private lidTo = 0;
  private outside = new THREE.Group(); private town!: ReturnType<typeof town>; private rings: THREE.Mesh[] = []; private words: THREE.Mesh[] = []; private signT = -10;
  private from: Pose = { p: v3(20, 26, 96), t: v3(-20, 88, 0), fov: 44 }; private pose: Pose = { p: this.from.p.clone(), t: this.from.t.clone(), fov: 44 }; private goal: () => Pose = () => this.pose; private k = 1; private dur = 1; private arc = 0; private done?: () => void;
  private off = { x: 0, y: 0, tx: 0, ty: 0 }; private centre = { x: 0, y: 0 };
  private eye = v3(); private eyeTo = v3(); private look = { yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1 }; private aim = v3(); private aimTo = v3(); private tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  private hall?: HallModel; private route?: THREE.Group; private routeT = 0; private running = true; private pr = 1;
  zoom = { k: 1, x: 0, z: 0, tk: 1, tx: 0, tz: 0 };

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = false; this.pr = Math.min(devicePixelRatio, 2);
    this.wide.layers.enable(FAR); this.wide.layers.enable(OUT); this.eyes.layers.enable(NEAR);
    canvas.addEventListener('webglcontextlost', () => this.lost()); canvas.addEventListener('webglcontextrestored', () => void this.found()); if (import.meta.env.PROD) this.renderer.debug.checkShaderErrors = false;
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { this.running = !document.hidden; if (document.hidden) this.loop.stop(); else { this.quality.rest(performance.now() + 1000); this.nudge(); } });
    for (const n of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(n, () => { this.touched = performance.now(); if (this.asleep && this.lull > 2000) this.nudge(); }, { passive: true, capture: true });
  }
  resize() { if (this.asleep) this.nudge(); this.W = innerWidth; this.H = innerHeight; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(this.W, this.H, false); }

  cinema: Cinema = CINEMAS[0]; /** Over the city, or at a cinema. */ where: 'city' | 'cinema' = 'city'; city!: City; chosen: CinemaId = 'century'; private base = ''; private built?: Files; private coming = new Map<CinemaId, Promise<Files>>(); private shared!: { cars: Record<string, THREE.BufferGeometry>; carsFar: Record<string, THREE.BufferGeometry>; people: Record<string, THREE.BufferGeometry>; peopleFar: Record<string, THREE.BufferGeometry>; trees: Record<string, THREE.BufferGeometry>; carTex: THREE.Texture[]; leaf: THREE.Texture; faces: THREE.Texture[]; props: Record<string, THREE.BufferGeometry> }; private cube!: THREE.WebGLCubeRenderTarget; private street0?: THREE.WebGLRenderTarget;
  private small = Math.min(innerWidth, innerHeight) < 600; private modest = this.small && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  private tl = new THREE.TextureLoader(); private gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private pictures = new Pictures();
  /** Small phones get the paint of cars and the clothes of people at half size: they never fill the display there. */
  private share = (name: string) => (w: number) => (this.modest && w > 512) || (this.small && ((w > 1024 && /^vehicles/.test(name)) || (w > 512 && /^person/.test(name)))) ? 0.5 : 1;
  private tex = async (name: string, o: { flip?: boolean; data?: boolean; tile?: boolean; uv1?: boolean } = {}) => {
    const url = `${this.base}${name}.webp${V}`, far = name.startsWith('city/') || name.endsWith('/front'); let t: THREE.Texture | undefined; if (!far) t = await this.pictures.load(this.file(name + '.webp', (r) => r.blob()), !!o.flip, this.share(name));
    else { t = (await again(() => this.tl.loadAsync(url))) as THREE.Texture; const im = t.image as HTMLImageElement; if (this.modest && im.width > 512) { const c = document.createElement('canvas'); c.width = im.width / 2; c.height = im.height / 2; c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); t.image = c; } t.flipY = !!o.flip; } // the city comes back often: the browser keeps those
    t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = o.uv1 ? (/(mall|site)$/.test(name) ? 4 : 2) : this.small ? 4 : 8; if (o.tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.uv1) t.channel = 1; return t;
  };
  private model = async (name: string): Promise<Meshes> => {
    const loose = (g: THREE.BufferGeometry) => { for (const [k, a] of Object.entries(g.attributes)) { const c = a.itemSize, f = new Float32Array(a.count * c); for (let i = 0; i < a.count; i++) for (let j = 0; j < c; j++) f[i * c + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, c)); } return g; };
    const g = await this.gl.parseAsync(await this.file(name + '.glb', (r) => r.arrayBuffer()), ''); g.scene.updateMatrixWorld(true); const out: Meshes = []; g.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry = loose(o.geometry).applyMatrix4(o.matrixWorld); o.userData.of = o.parent && o.parent !== g.scene ? o.parent.name : o.name; out.push(o); } }); return out;
  };
  private file = <T>(name: string, take: (r: Response) => Promise<T>): Promise<T> => again(async () => { const r = await fetch(this.base + name + V); if (!r.ok) throw r.status < 500 ? new Missing(name) : new Error(name); return take(r); });

  /** The city alone, so that something can be seen soon. The rest follows while the person looks around. */
  async load(films: string[], base: string, first: CinemaId, progress: (f: number) => void) {
    this.base = base; let n = 0; const { tex, file } = this, size = { land: 1, blocks: 4, roads: 1, ground: 18, near: 1, front: 0.3, film: 0.4 }; let total = 0; const T = <X>(w: number, p: Promise<X>) => { total += w; return p.then((x) => { progress(Math.min(1, (n += w) / total)); return x; }); }, buf = (x: string, w: number) => T(w, file(x, (r) => r.arrayBuffer()));
    const [S, land, blocks, roads, ground, fronts, close] = await Promise.all([Promise.all(films.map((f) => T(size.film, tex('film-' + f, { flip: true }).catch(() => null)))), buf('city/land.bin', size.land), buf('city/blocks.bin', size.blocks), buf('city/roads.bin', size.roads), T(size.ground, tex('city/ground')), Promise.all(CINEMAS.map((c) => T(size.front, tex(c.id + '/front', { flip: true })))), T(size.near, tex('city/' + first))] as const);
    this.projector = new Projector(Object.fromEntries(films.map((f, i) => [f, S[i]])), (b) => this.pictures.load(b, true, (w) => Math.min(1, 1024 / w)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; return t; })); ground.anisotropy = 8; close.anisotropy = 8; const near = CINEMAS.map((c) => (c.id === first ? close : null)); this.city = new City({ ground, land, blocks, roads, fronts, near }, this.modest);
    this.later = async () => { for (const [i, c] of CINEMAS.entries()) if (!near[i]) { const t = await tex('city/' + c.id).catch(() => null); if (t) { t.anisotropy = 8; near[i] = t; } } };
  }
  private later?: () => Promise<void>; private parts?: Promise<void>; private part = 0;
  /** What every cinema uses inside and on its street. Asked for once, waited for by whoever needs it, tried again after a lost connection. */
  rest(): Promise<void> {
    return (this.parts ??= this.common().then(() => { this.later?.(); }).catch((e) => { this.parts = undefined; throw e; }));
  }
  private async common() {
    const DETAIL = ['cloth', 'linen', 'pile', 'leather', 'wool', 'velvet', 'tile', 'brush', 'grille'];
    const SCANS = ['pavers', 'asphalt', 'tiles', 'plaster', 'carpet', 'velvet', 'wood', 'concrete']; let n = 0, total = 0; const T = <X>(p: Promise<X>) => { total++; return p.then((x) => { this.part = ++n / total; return x; }); };
    const { tex, model } = this, grain = Promise.all(GRAIN.map(async (x) => { const [n, g] = await Promise.all([T(tex('o-' + x + 'n', { data: true })), T(tex('o-' + x + 'g', { data: true }))]); return { n, g }; })); const one = (l: Meshes) => Object.fromEntries(l.map((m) => [m.userData.of as string, m.geometry]));
    const [props, cars, trees, people, carsFar, peopleFar, scans, faces, carTex, leaf, doors, boards, ...fine] = await Promise.all([...(['props', 'vehicles', 'trees', 'people', 'vehicles_far', 'people_far'].map((x) => T(model(x)))) as [Promise<Meshes>, Promise<Meshes>, Promise<Meshes>, Promise<Meshes>, Promise<Meshes>, Promise<Meshes>],
      Promise.all(SCANS.map(async (x) => { const [a, b] = await Promise.all([T(tex('t-' + x, { tile: true })), T(tex('n-' + x, { tile: true, data: true }))]); return [x, a, b] as const; })), Promise.all([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => T(tex('person-' + i)))), Promise.all([T(tex('vehicles')), T(tex('vehicles_m', { data: true })), T(tex('vehicles_e'))]), T(tex('foliage')), T(tex('signs', { data: true, uv1: true })), T(tex('boards')), ...DETAIL.map((x) => T(tex('d-' + x, { data: true })))] as const);
    this.grains = await grain; this.scans(); world.uSigns.value = signs(this.small);
    const kit = this.kit; for (const [x, a, b] of scans) { kit.tex['t-' + x] = a; kit.tex['n-' + x] = b; } doors.channel = 0; doors.anisotropy = 8; kit.tex.signs = doors; kit.tex.boards = boards; this.grain = DETAIL.map((x, i) => [x, fine[i]]); this.reliefs();
    this.softLight();
    this.shared = { cars: one(cars), carsFar: one(carsFar), people: one(people), peopleFar: one(peopleFar), trees: one(trees), carTex, leaf, faces, props: { ...one(props), ...one(people) } };
    this.cube = new THREE.WebGLCubeRenderTarget(this.small ? 256 : 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  }
  private far = new Map<CinemaId, number>(); private hear = new Map<CinemaId, (f: number) => void>();
  /** Fetches a cinema ahead of time. */
  fetch(id: CinemaId, progress?: (f: number) => void): Promise<Files> {
    if (progress) { this.hear.set(id, progress); progress(this.far.get(id) ?? 0); } const had = this.coming.get(id); if (had) return had; this.far.set(id, 0); const c = cinemaOf(id), d = id + '/', { tex, model, file } = this; let n = 0; const had0 = this.part, two = ['mall', 'site', 'lid', ...(id === 'century' ? ['tower'] : [])], tell = () => { const k = (n / total + (had0 < 1 ? this.part : 1)) / 2; this.far.set(id, k); this.hear.get(id)?.(k); }, names = ['lounge', 'town', ...two.flatMap((x) => [x + '_s', x + '_l'])], total = names.length + 5 + c.halls.length * 4; const t = <X>(p: Promise<X>) => p.then((x) => { n++; tell(); return x; });
    const beat = setInterval(tell, 250), common = this.rest().finally(() => clearInterval(beat));
    const job = Promise.all([Promise.all([t(model(d + 'mall')), t(model(d + 'lounge'))]).then(([a, b]) => [...a, ...b]), Promise.all(names.map((x) => t(tex(d + x, { uv1: x !== 'town', data: /_[sl]$/.test(x) })))), t(file(d + 'town.bin', (r) => r.arrayBuffer())), t(file(d + 'town.json', (r) => r.json())), t(file(d + 'place.json', (r) => r.json())), Promise.all(c.halls.map(async (h) => { const [geo, house, film, felt] = await Promise.all([t(model(d + h.id)), t(tex(d + h.id + '_house', { uv1: true })), t(tex(d + h.id + '_film', { uv1: true })), t(tex(d + h.id + '_felt', { data: true }))]); felt.generateMipmaps = false; felt.minFilter = THREE.LinearFilter; return { h, geo, house, film, felt }; })), common])
      .then(([mall, T, bin, map, place, H]) => ({ c, mall, T: Object.fromEntries(names.map((x, i) => [x, T[i]])), bin: new Int16Array(bin), map, place, H }));
    this.coming.set(id, job); job.catch(() => this.coming.delete(id)).finally(() => this.hear.delete(id)); for (const k of this.coming.keys()) if (this.coming.size > 2 && k !== id && k !== this.built?.c.id) { this.coming.get(k)!.then((f) => this.toss(f)).catch(() => {}); this.coming.delete(k); } return job;
  }
  /** Fetches a cinema and hands its pictures to the graphics chip one by one, while the flight there still plays. */
  async prepare(id: CinemaId, progress?: (f: number) => void) {
    const f = await this.fetch(id, progress); if (this.where === 'city' && this.built && this.built.c.id !== id) this.leave(); for (const t of this.sheets(f)) { await new Promise((r) => setTimeout(r, 24)); if (this.where !== 'city' || !this.pictures.waiting(t)) continue; this.renderer.initTexture(t); }
  }
  /** Clears one cinema away and builds another. */
  async open(id: CinemaId, progress?: (f: number) => void) {
    if (this.built?.c.id === id) { progress?.(1); return; } const f = await this.fetch(id, progress); Object.assign(this.shared.props, await (this.lightly ??= this.model('light').then((l) => Object.fromEntries(l.map((m) => [m.userData.of as string, m.geometry]))).catch(() => ({})))); this.moving = true; try { this.leave(); this.built = f; this.build(f); await this.settleIn(); } finally { this.moving = false; this.quality.rest(performance.now() + 2000); }
  }
  private lightly?: Promise<Record<string, THREE.BufferGeometry>>; 
  private toss(f: Files) { this.sheets(f).forEach((t) => t.dispose()); }
  private sheets(f: Files) { return [...Object.values(f.T), ...f.H.flatMap((x) => [x.house, x.film, x.felt])]; }
  private leave() {
    const old = this.built; if (!old) return; this.clearRoute(); this.window.show = false; this.halls.forEach((h) => { this.scene.remove(h.group); h.dispose(); }); this.halls.clear(); this.hall = undefined;
    this.town.dispose(); this.scene.remove(this.outside); this.outside.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); [o.material].flat().forEach((m) => (m as THREE.Material).dispose()); if (o instanceof THREE.InstancedMesh) o.dispose(); } }); clearSurfaces(); clearInside(); this.toss(old); this.street0?.dispose(); this.street0 = undefined; this.mirror?.dispose(); this.mirror = undefined; this.mixed.forEach((x) => x.t?.dispose()); this.mixed = []; this.coming.delete(old.c.id); this.built = undefined;
    this.outside = new THREE.Group(); this.lid = new THREE.Group(); this.lobby = new THREE.Group(); this.rings = []; this.words = []; this.signT = -10; this.lidT = this.lidTo = 0; this.fade.value = 1; light.uSign.value = 0;
  }
  private build({ c, mall, T, bin, map, place, H }: Files) {
    const kit = this.kit, s = this.shared; this.cinema = c; kit.env.value = kit.soft.value; const century = c.id === 'century'; this.stand = map.stand; this.glassMat = glass({ fade: this.fade, lv: c.lv });
    { const [q, w] = c.front, x = (q[0] - w[0]) * Math.cos((q[1] * Math.PI) / 180), y = q[1] - w[1]; faceTo(Math.atan2(y, -x)); } const site = this.noon, sheet = (x: string) => { const to = { value: null as THREE.Texture | null }; this.mixed.push({ s: T[x + '_s'], l: T[x + '_l'], size: x === 'tower' ? 512 : this.modest ? 1024 : 2048, to }); return to; };
    this.gone = screen(bin, c.half, c.back, c.top);
    const flank = c.sides; this.outside.add(sides(flank, 0, c.lv, c.render)); this.lid.add(sides(flank, c.lv, 99, c.render, this.fade));
    this.town = town({ id: c.id, site, gone: this.gone, map, place, half: c.half, back: c.back, lv: c.lv, bin, ground: T.town, cars: s.cars, carsFar: s.carsFar, peopleFar: s.peopleFar, carTex: s.carTex, trees: { ...s.trees, ...s.props }, leaf: s.leaf, people: s.people, faces: s.faces }, this.reduced); this.outside.add(this.town.group); this.mixed.push({ s: T.site_s, l: T.site_l, size: this.small ? 1024 : 2048, to: site, ground: this.town.laid });
    const boxes = c.halls.map((h) => { const d = dims(h); return new THREE.Vector4(h.x, LOBBY_Z - h.set - d.length / 2, d.width / 2, d.length / 2); }); this.rings4 = { uBox: { value: boxes }, uLit: { value: boxes.map(() => 0) }, uPace: { value: this.reduced ? 0 : 1 }, uFilm: light.uFilm }; const solid = { value: 1 };
    const lamp = (col: string, fade: THREE.IUniform) => new THREE.ShaderMaterial({ uniforms: { ...world, c: { value: new THREE.Color(col) }, on: { value: 0 }, uFade: fade }, vertexShader: 'varying vec3 n, w; void main(){ n = normal; w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `uniform vec3 c; uniform float on, uFade; varying vec3 n, w; ${OUTDOOR} void main(){ if (hash(floor(gl_FragCoord.xy)) > uFade) discard; vec3 N = normalize(n); vec3 o = (c*.55 + .10)*(skylight(N)*(.45 + .55*max(N.z, 0.)) + uSunC*max(dot(N, uSun), 0.)*.8) + c*on*mix(.6, 2.1, uLamp)*(.35 + .65*smoothstep(.2, .95, N.z)); gl_FragColor = vec4(film(mist(o, w)), 1.); }` });
    const above = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); const b = g.boundingBox!; return (b.min.y + b.max.y) / 2 > c.lv; };
    const ramp = ['#7a2f86', '#74338f', '#6c3a98', '#6443a2', '#5b4fae', '#525cba', '#486ac5', '#3f78cf', '#3686d6', '#3093da', '#309fdb', '#38a9da', '#45b2d8']; const letters: Record<string, THREE.Mesh> = {};
    const parts: Record<string, { g: THREE.BufferGeometry; name: string }[]> = { mall: [], lid: [], tower: [] }, casts: { o: THREE.Object3D }[] = [];
    for (const m of mall) {
      const of = m.userData.of as string, name = ((m.material as THREE.Material).name || '').replace('x:', '');
      if (of === 'site' || of === 'lobby') continue; if (of === 'lounge') { this.lobby.add(new THREE.Mesh(m.geometry, lounge(name, { cinema: c, light: T.lounge, tex: kit.tex, rings: this.rings4, n: boxes.length }))); continue; } if (parts[of]) { parts[of].push({ g: m.geometry, name }); continue; }
      if (of === 'glass') { m.geometry.setAttribute('mid', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count).fill(name === 'glassg' || name === 'glassr' ? 1 : name === 'glassp' ? 2 : 0), 1)); const o = new THREE.Mesh(m.geometry, this.glassMat); o.renderOrder = 5; this.outside.add(o); continue; }
      if (of === 'led' || of === 'led_low' || of === 'board') { const up = of === 'led' || (of === 'board' && above(m.geometry)); (up ? this.lid : this.outside).add(new THREE.Mesh(m.geometry, of === 'board' ? this.board(m.geometry, up ? this.fade : solid) : this.lines(up ? this.fade : solid))); continue; }
      const up = above(m.geometry); letters[of] = new THREE.Mesh(m.geometry, lamp(of.startsWith('ring') ? ramp[+of.slice(4)] : place.signs[+of.slice(4)] ?? '#ffffff', up ? this.fade : solid)); (up ? this.lid : this.outside).add(letters[of]);
    }
    for (const x of ['mall', 'lid', 'tower']) if (parts[x].length) { const o = new THREE.Mesh(gather(parts[x]), built({ light: sheet(x), fade: x === 'lid' ? this.fade : undefined })); (x === 'lid' ? this.lid : this.outside).add(o); casts.push({ o }); }
    if (century) {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4a4852' })); cap.position.set(0, 13.98, 1.2); this.outside.add(cap); // closes the front box when the roof is off
    }
    for (let i = 0; letters['ring' + String(i).padStart(2, '0')]; i++) this.rings.push(letters['ring' + String(i).padStart(2, '0')]); for (let i = 0; letters['word' + i]; i++) this.words.push(letters['word' + i]);
    // reflections: the open street with the building standing in it
    this.outside.add(this.lobby, this.lid); this.lobby.visible = false;
    this.outside.traverse((o) => o.layers.set(OUT)); this.scene.add(this.outside); this.mirror = new Mirror(this.renderer, this.cube, v3(0, 5, 9), OUT); this.mirror.casters = [...casts, ...this.town.casters, ...this.lid.children.concat(this.outside.children).filter((o) => (o as THREE.Mesh).geometry?.attributes.inf).map((o) => ({ o }))]; this.mix();
    for (const x of H) { const m = new HallModel(x.h, x.geo, { house: x.house, film: x.film, felt: x.felt }, s.props, kit, s.faces); this.halls.set(x.h.id, m); this.scene.add(m.group); m.group.visible = false; const chairs = new THREE.Box3().setFromPoints(m.seats.map((q) => v3(q.x, q.y + 0.7, q.z))).expandByScalar(0.8).translate(m.group.position); this.town.sight.zone(chairs, (v) => m.crowd(v)); }
  }
  /** Gets everything ready behind the curtain: shaders first, so that nothing waits for them, then the reflections. */
  private async settleIn() {
    this.halls.forEach((h) => (h.group.visible = true)); this.eyes.layers.enableAll(); await this.renderer.compileAsync(this.scene, this.eyes); this.eyes.layers.set(0); this.eyes.layers.enable(NEAR); this.halls.forEach((h) => (h.group.visible = false)); this.bakeStreet();
  }
  private moving = false; private soft?: THREE.WebGLRenderTarget;
  /** Even light from a plain room, for whatever stands indoors. */
  /** Relief of cloth, leather and metal, worked out on the graphics chip. */ private grain: [string, THREE.Texture][] = []; private worked: Record<string, THREE.WebGLRenderTarget> = {};
  private reliefs() { for (const [x, t] of this.grain) { this.worked[x] = relief(this.renderer, t, this.small ? 4 : 8, this.worked[x]); this.kit.tex['d-' + x] = this.worked[x].texture; } }
  private softLight() { const pm = new THREE.PMREMGenerator(this.renderer), old = this.soft, had = this.kit.soft.value; this.soft = pm.fromScene(new RoomEnvironment(), 0.04); this.kit.soft.value = this.soft.texture; pm.dispose(); this.scene.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) if (m instanceof THREE.MeshStandardMaterial && m.envMap === had) m.envMap = this.soft!.texture; }); old?.dispose(); }
  /** Daylight and lamplight of each part, mixed on the graphics chip. */ private mixed: { s: THREE.Texture; l: THREE.Texture; size: number; to: { value: THREE.Texture | null }; ground?: { posts: number[][]; feet: number[][] }; t?: THREE.WebGLRenderTarget }[] = [];
  private mix() { for (const x of this.mixed) { x.t?.dispose(); x.t = mix2(this.renderer, x.s, x.l, x.size, x.ground); x.to.value = x.t.texture; if (x.ground) world.uSite.value = x.t.texture; this.pictures.rest(x.s); this.pictures.rest(x.l); } }
  private grains: { n: THREE.Texture; g: THREE.Texture }[] = []; private grain0?: THREE.WebGLRenderTarget;
  /** The scans of walls and paving in one stack. */ private scans() { this.grain0?.dispose(); this.grain0 = stack(this.renderer, this.grains, this.small ? 512 : 1024) as unknown as THREE.WebGLRenderTarget; for (const { n, g } of this.grains) { this.pictures.rest(n); this.pictures.rest(g); } }
  /** Reflections: the open street with the building standing in it, whole and closed. */
  private bakeStreet() {
    const lift = this.lid.position.y, faded = this.fade.value, seen = this.lid.visible, old = this.street0, lobby = this.lobby.visible, halls = [...this.halls.values()].map((h) => h.group.visible); this.town.sight.all(); this.lid.position.y = 0; this.fade.value = 1; this.lid.visible = true; this.lobby.visible = false; this.halls.forEach((h) => (h.group.visible = false));
    this.mirror!.update(this.scene, [this.glassMat], true); const pm = new THREE.PMREMGenerator(this.renderer); this.street0 = pm.fromCubemap(this.cube.texture as THREE.CubeTexture); pm.dispose(); const street = (this.kit.env.value = this.street0.texture); this.lobby.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) if (m instanceof THREE.MeshStandardMaterial && m.envMap) m.envMap = street; });
    old?.dispose(); this.lobby.visible = lobby; this.lid.position.y = lift; this.fade.value = faded; this.lid.visible = seen; [...this.halls.values()].forEach((h, i) => (h.group.visible = halls[i]));
  }
  /** The phone took the graphics chip away, usually while the app was put aside. Files come back by themselves; what was baked here is baked again. */
  private lost() { this.moving = true; }
  private async found() { try { await this.pictures.again(); if (this.grains.length) this.scans(); this.reliefs(); this.softLight(); if (this.built) { this.mirror!.wake(); this.mix(); this.bakeStreet(); } } catch (e) { console.error(e); } this.moving = false; this.quality.rest(performance.now() + 2000); if (!document.hidden) this.nudge(); }
  private stand = 48; private was = true;
  /** The big screen on a front plays the film you are looking at. */
  private board(g: THREE.BufferGeometry, fade: THREE.IUniform) {
    g.computeBoundingBox(); const b = g.boundingBox!; const w = b.max.x - b.min.x, h = b.max.y - b.min.y, k = (w / h) / 2.39;
    return new THREE.ShaderMaterial({ uniforms: { uFilm: light.uFilm, uFade: fade }, vertexShader: `varying vec2 v; void main(){ v = vec2((position.x - ${b.min.x.toFixed(2)})/${w.toFixed(2)}, (position.y - ${b.min.y.toFixed(2)})/${h.toFixed(2)}); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform sampler2D uFilm; uniform float uFade; varying vec2 v; ${TONE} void main(){ if (hash(floor(gl_FragCoord.xy)) > uFade) discard; vec2 u = vec2(.5 + (v.x - .5)*${Math.min(1, k).toFixed(3)}, .5 + (v.y - .5)*${Math.min(1, 1 / k).toFixed(3)}); vec3 c = textureLod(uFilm, u, 0.).rgb; vec2 q = v*vec2(${(w * 6).toFixed(0)}., ${(h * 6).toFixed(0)}.); vec2 g = abs(fract(q) - .5); float fine = smoothstep(.9, .2, max(fwidth(q.x), fwidth(q.y))); c *= 1.25*(1. - fine*.35*smoothstep(.34, .5, max(g.x, g.y))); gl_FragColor = vec4(tone(c + .012), 1.); }` });
  }
  /** Lines of light that drift from gold through blue to pink, as they do on the real tower. */
  private lines(fade: THREE.IUniform) {
    return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uLamp: world.uLamp, uTime: light.uTime, uFade: fade, uPace: { value: this.reduced ? 0 : 1 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uTime, uFade, uPace; varying vec3 p; ${TONE} uniform float uLamp; void main(){ if (hash(floor(gl_FragCoord.xy)) > uFade) discard; float t = uTime*.05*uPace, k = fract(p.y*.013 + p.x*.012 + t)*3.; vec3 a = vec3(1.,.62,.12), b = vec3(.16,.42,1.), c = vec3(1.,.16,.46); vec3 col = k < 1. ? mix(a, b, smoothstep(.3, .9, k)) : k < 2. ? mix(b, c, smoothstep(1.3, 1.9, k)) : mix(c, a, smoothstep(2.3, 2.9, k)); float run = .72 + .5*pow(.5 + .5*sin(p.y*.22 - uTime*1.5*uPace + p.x*1.7), 3.); gl_FragColor = vec4(tone(mix(vec3(.30,.31,.33) + col*.12, col*run*2.5, .15 + .85*uLamp)), 1.); }` });
  }
  private lobby = new THREE.Group();
  private frameCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private frameScene = new THREE.Scene();
  private frameMat = (() => {
    const uniforms = { box: { value: new THREE.Vector4() }, r: { value: 0 } }; const mk = (inside: boolean) => new THREE.ShaderMaterial({ uniforms, depthFunc: THREE.AlwaysDepth, colorWrite: !inside, vertexShader: `void main(){ gl_Position = vec4(position.xy, ${inside ? '-1.' : '1.'}, 1.); }`, fragmentShader: `uniform vec4 box; uniform float r; void main(){ vec2 q = abs(gl_FragCoord.xy - box.xy) - box.zw + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; if (d ${inside ? '>' : '<='} 0.) discard; gl_FragColor = vec4(.027, .024, .039, 1.); }` });
    const a = mk(true), g = new THREE.PlaneGeometry(2, 2); for (const m of [a, mk(false)]) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.frameScene.add(o); } return a; })();
  start() { this.apply(this.quality.level); this.nudge(); }

  // ---- shots -------------------------------------------------------------
  /** Distance at which a box w by h metres fills the free part of the display. */
  private fit(w: number, h: number, fov: number, fill = 0.94) { const t = Math.tan((fov * Math.PI) / 360) * 2; return Math.max((w * this.H) / (this.free.w * t), (h * this.H) / (this.free.h * t)) / fill; }
  private fly(goal: () => Pose, dur: number, arc = 0, reach?: Reach) {
    this.reach = reach; Object.assign(this.orbit, { ty: 0, tp: 0, tz: 1 });
    this.from = { p: this.pose.p.clone(), t: this.pose.t.clone(), fov: this.pose.fov }; this.goal = goal; this.k = 0; this.dur = this.reduced ? Math.min(dur, 0.01) : dur; this.arc = this.reduced ? 0 : arc;
    return new Promise<void>((r) => { this.done?.(); this.done = r; });
  }
  arrive() {
    this.where = 'cinema'; this.city.sleep(); this.wide.near = 1; this.wide.far = 3000; const g = this.front(); this.pose = { p: g.p.clone().add(v3(-g.p.x * 0.4, 24, g.p.z * 0.75)), t: g.t.clone().add(v3(-18, 60, 0)), fov: 46 }; this.signT = this.reduced ? 0 : -1.7;
    return this.fly(this.front, 4.4, 0, STREET);
  }
  /** From the pavement across the street, with the whole front in the frame. */
  private front = (): Pose => { const [w, h, y] = this.cinema.shot; let fov = 40, d = Math.max(this.fit(w, h, fov), this.stand * 0.92); const far = this.stand + 40; if (d > far) { fov = Math.min(64, (Math.atan(Math.tan((fov * Math.PI) / 360) * (d / far)) * 360) / Math.PI); d = Math.max(this.fit(w, h, fov), this.stand * 0.92); } return { p: v3(d * 0.24, 2.4, d), t: v3(-0.6, y, 0), fov }; };
  // ---- the city ----------------------------------------------------------
  private over = (): Pose => { const s = this.city.spot(this.chosen), wide = this.free.w > this.free.h, a = s.face.clone().applyAxisAngle(v3(0, 1, 0), 0.42), d = Math.max(this.fit(wide ? 430 : 375, 330, 38), 680) * (wide ? 1 : 0.94); return { p: s.p.clone().addScaledVector(a, d * 0.965).add(v3(0, d * (wide ? 0.25 : 0.3), 0)), t: s.p.clone().add(v3(0, s.tall * (wide ? 0.62 : 0.6), 0)), fov: 38 }; };
  /** First sight of Addis, or back up from a cinema. */
  toCity(id: CinemaId, first = false) {
    this.where = 'city'; if (this.modest) this.leave(); this.city.high = false; this.chosen = id; this.wide.near = 20; this.wide.far = 120000; this.window.show = false; const g = this.over(), s = this.city.spot(id);
    this.pose = first ? { p: v3(s.p.x + 1500, 5200, s.p.z + 8200), t: v3(s.p.x - 200, 0, s.p.z - 1800), fov: 44 } : { p: s.p.clone().addScaledVector(s.face, 330).add(v3(0, 90, 0)), t: g.t.clone(), fov: 40 }; return this.fly(this.over, first ? 4.6 : 2.2, 0, CITY);
  }
  choose(id: CinemaId) { const a = this.city.spot(this.chosen).p, b = this.city.spot(id).p, d = a.distanceTo(b); this.chosen = id; return this.fly(this.over, Math.min(2.6, 1.3 + d / 5200), d * 0.13, CITY); }
  /** Down to the front door. */
  dive() { const s = this.city.spot(this.chosen); return this.fly(() => ({ p: s.p.clone().addScaledVector(s.face, 210 + s.scale * 6).add(v3(0, s.tall * 0.3 + 20, 0)), t: s.p.clone().add(v3(0, s.tall * 0.46, 0)), fov: 40 }), 1.7); }
  /** Where the name tag of a cinema belongs on the display, or nothing when it is out of sight. */
  pin(id: CinemaId) { const s = this.city.spot(id), p = v3(0, s.tall + 26, 0).add(s.p), d = p.distanceTo(this.wide.position); p.project(this.wide); return p.z > 1 || d > 9000 ? null : { x: (p.x * 0.5 + 0.5) * this.W, y: (-p.y * 0.5 + 0.5) * this.H, d }; }
  /** Back out to the street. */
  street() { this.lidTo = 0; this.signT = Math.max(this.signT, 0); this.window.show = false; return this.fly(this.front, 2.4, 14, STREET); }
  overview(id: HallId | null) {
    this.lidTo = 1; this.halls.forEach((h) => (h.group.visible = true));
    return this.fly(() => {
      const hs = this.cinema.halls, h = hs.find((x) => x.id === id) ?? hs[0], y = this.cinema.lv - 2; const land = this.W > this.H * 1.05; const el = 0.88;
      const l = Math.min(...hs.map((q) => q.x - dims(q).width / 2)), r = Math.max(...hs.map((q) => q.x + dims(q).width / 2)), deep = Math.max(...hs.map((q) => dims(q).length + q.set)) - LOBBY_Z, mid = (l + r) / 2, W = dims(h).width;
      const d = this.fit(land ? r - l + 6 : Math.min(r - l + 3, Math.max(25, W + 5)), deep * (land ? 0.82 : 0.66), 30); const x = land ? mid + (h.x - mid) * 0.25 : mid + (h.x - mid) * 0.93;
      return { p: v3(x + d * 0.13, y + d * Math.sin(el), 1.5 - deep / 2 + d * Math.cos(el)), t: v3(x, y, -deep / 2), fov: 30 };
    }, this.lidT < 0.5 ? 3 : 1.15, this.lidT < 0.5 ? 10 : 0, OPEN);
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
  lidOpen() { if (this.lidTo < 1) this.overview(null); }

  // ---- the way to your seat ---------------------------------------------
  showRoute(hall: Hall, seat: Seat) {
    this.clearRoute(); const d = dims(hall), o = v3(...d.origin);
    const Y = hall.lv + 0.12, lift = 0.12, wx = o.x + aisleTo(hall, seat).x, first = hall.set ? hall.via! : wx, round = Math.min(6.4, this.cinema.half * 0.36) + 1; const pts: THREE.Vector3[] = [v3(0, Y, -1.2)]; const side = first < 0 ? -1 : 1;
    if (Math.abs(first) < round + 0.6) pts.push(v3(side * round, Y, -1.9), v3(side * round, Y, -8.6)); else pts.push(v3(first - side * 2, Y, -1.6));
    pts.push(v3(first, Y, -9.4)); if (hall.set) { const z = LOBBY_Z - hall.set + 1.35; pts.push(v3(first, Y, z), v3(wx, Y, z)); } pts.push(v3(wx, Y, LOBBY_Z - hall.set - 1.7));
    const front = seat.z - 0.55; pts.push(v3(wx, o.y + seat.y + lift, o.z + front), v3(o.x + seat.x, o.y + seat.y + lift, o.z + front));
    const path = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const r = 0.7; const d1 = b.clone().sub(a), len = d1.length(); d1.normalize(); const s = i > 1 ? a.clone().addScaledVector(d1, Math.min(r, len / 3)) : a, e = i < pts.length - 1 ? b.clone().addScaledVector(d1, -Math.min(r, len / 3)) : b; path.add(new THREE.LineCurve3(s, e)); if (i < pts.length - 1) { const d2 = pts[i + 1].clone().sub(b), l2 = d2.length(); path.add(new THREE.QuadraticBezierCurve3(e, b, b.clone().addScaledVector(d2.normalize(), Math.min(r, l2 / 3)))); } }
    const L = path.getLength(), n = Math.ceil(L * 3); const pos: number[] = [], u: number[] = [], idx: number[] = []; const p = path.getSpacedPoints(n);
    p.forEach((q, i) => { const t = p[Math.min(n, i + 1)].clone().sub(p[Math.max(0, i - 1)]).setY(0).normalize(); const w = 0.14; pos.push(q.x - t.z * w, q.y, q.z + t.x * w, q.x + t.z * w, q.y, q.z - t.x * w); u.push(i / n, 0, i / n, 1); if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthTest: false, uniforms: { k: { value: 0 }, L: { value: L } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k, L; varying vec2 v; void main(){ float d = v.x*L; float ahead = step(k, v.x); if (ahead > .5 && fract(d/1.1) > .52) discard; gl_FragColor = vec4(mix(vec3(.93,.21,.12), vec3(1.), ahead), ahead > .5 ? .8 : 1.); }' });
    const line = new THREE.Mesh(g, m); line.renderOrder = 20; line.frustumCulled = false;
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true })); dot.renderOrder = 21; const core = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.93, 0.21, 0.12), depthTest: false, transparent: true })); core.renderOrder = 22; dot.add(core);
    this.route = new THREE.Group(); this.route.add(line, dot); this.route.traverse((x) => x.layers.set(OUT)); this.scene.add(this.route); this.routeT = 0; this.held = null; const door = pts[pts.length - 3], row = pts[pts.length - 2], near = (q: THREE.Vector3) => p.reduce((b, x, i) => (x.distanceToSquared(q) < p[b].distanceToSquared(q) ? i : b), 0) / n, at = near(door), to = near(row); this.route.userData = { path, m, dot, L, marks: [at, at + (to - at) * 0.2, to, 0.995] };
    this.window.show = false; this.lidTo = 1; this.halls.forEach((h) => { h.group.visible = true; h.houseTo = h.hall === hall ? 0.95 : 0.25; });
    return this.fly(() => { // follow the walker from above
      const q = path.getPointAt(this.walk()); const dist = this.fit(15, 15, 32); return { p: q.clone().add(v3(dist * 0.1, dist * 0.8, dist * 0.6)), t: q, fov: 32 }; }, 1.8, 0, OPEN);
  }
  private walk() { return this.held ?? ease(THREE.MathUtils.clamp((this.routeT - 0.9) / Math.max(5, (this.route?.userData.L ?? 1) / 5), 0, 1)); }
  clearRoute() { if (this.route) { this.scene.remove(this.route); this.route.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.route = undefined; } }

  /** A photograph of what you will see, for the ticket. */
  /** Lays a page element of w by h pixels over the cinema screen, as wide as the screen and centred on it. */
  onScreen(w: number, h: number): string | null {
    const m = this.hall; if (!m || !this.window.show || this.window.t < 1) return null; const H = m.hall, o = m.group.position, s = H.screenW / w, y = H.screenY + H.screenW / 4.78 + (h * s) / 2;
    const world = new THREE.Matrix4().set(s, 0, 0, o.x - H.screenW / 2, 0, -s, 0, o.y + y, 0, 0, 1, o.z + 0.3, 0, 0, 0, 1), c = this.eyes; const e = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(world).elements;
    const a = this.aim.clone().sub(this.eye).normalize(), d = v3(); c.getWorldDirection(d); if (a.dot(d) < 0.05) return null; const X = this.W / 2, Y = this.H / 2, q = [0, 1, 3].map((i) => { const x = e[i * 4], yy = e[i * 4 + 1], ww = e[i * 4 + 3]; return [X * (x + ww), Y * (ww - yy), 0, ww]; }); const k = q[2][3];
    return `matrix3d(${[...q[0], ...q[1], 0, 0, 1, 0, ...q[2]].map((v) => (v / k).toFixed(9)).join(',')})`;
  }
  snapshot(w = 900, h = 520): string {
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); const c = this.eyes.clone(); c.layers.mask = this.eyes.layers.mask; c.position.copy(this.eyeTo); c.fov = 47; c.aspect = w / h; c.updateProjectionMatrix(); c.lookAt(this.aimTo);
    const r = this.renderer; this.hall!.dim(0.32); this.hall!.focus(this.eyeTo.clone().sub(this.hall!.group.position)); r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c); const b = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, b); r.setRenderTarget(null); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d')!; const im = x.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); return cv.toDataURL('image/jpeg', 0.82);
  }

  // ---- sitting down, arriving by a link, walking the way yourself ---------
  /** Something outside the camera is moving: lights falling, seats glowing. */ lively = false;
  /** How high above your seat your eyes still are, in metres. */ sink = 0;
  /** Already looking to one side, at whoever sits there. */ glance(yaw: number, pitch: number) { Object.assign(this.look, { yaw, ty: yaw, pitch, tp: pitch }); }
  /** Where a chair is in the seated view, or nothing when you look away from it. */ spot(s: Seat, up = 0.98) { const p = v3(s.x, s.y + up, s.z - 0.02).add(this.hall!.group.position).project(this.eyes); return p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.2 ? null : { x: (p.x * 0.5 + 0.5) * this.W, y: (-p.y * 0.5 + 0.5) * this.H }; }
  /** Straight into a hall, with no city or street before it. */
  land(id: HallId) { this.where = 'cinema'; this.wide.near = 1; this.wide.far = 3000; this.signT = 0; this.overview(id); this.lidT = 1; this.intoHall(id); this.k = 1; const o = this.off; o.x = this.W / 2 - (this.free.x + this.free.w / 2); o.y = this.H / 2 - (this.free.y + this.free.h / 2); }
  /** Brings the hall closer around a seat, which stays under the finger. */
  closer(s: Seat, k: number) { const z = this.zoom, w = s.z - dims(this.hall!.hall).length / 2; z.tx = s.x - ((s.x - z.tx) * z.tk) / k; z.tz = w - ((w - z.tz) * z.tk) / k; z.tk = k; }
  farther() { Object.assign(this.zoom, { tk: 1, tx: 0, tz: 0 }); }
  private held: number | null = null;
  /** How far along the way the dot is, 0 to 1, and where along it each step begins. */ get along() { return this.route ? this.walk() : 0; } get marks(): number[] { return this.route?.userData.marks ?? []; } get metres(): number { return this.route?.userData.L ?? 0; }
  /** Your thumb moves the dot. */ stroll(k: number) { this.held = THREE.MathUtils.clamp(k, 0, 1); }
  /** From above down into the chair at the end of the way. */
  async swoop(id: HallId, seat: Seat) {
    this.hall = this.halls.get(id)!; this.watch(seat, true); this.centreView(); this.sink = 0; if (this.route) this.route.visible = false; const c = this.clear, w = this.W / this.H, wide = THREE.MathUtils.lerp(56, 76, THREE.MathUtils.smoothstep(w, 0.5, 1.5)); this.shift = { ...c }; const p = this.eyeTo.clone(), t = this.aimTo.clone(); this.wide.near = 0.35;
    await this.fly(() => ({ p, t, fov: Math.min(92, (Math.atan(Math.tan((wide * Math.PI) / 360) / w) * 360) / Math.PI) }), 1.1); this.wide.near = 1; const full = { x: 0, y: 0, w: this.W, h: this.H, r: 0 }; if (this.route) this.window = { from: full, to: full, t: 1, dur: 1, show: true };
  }
  /** The view from a seat as a picture to send: our own scene, with our own picture on its screen. */
  postcard(id: HallId, seat: Seat, w = 1080, h = 860): HTMLCanvasElement {
    const m = this.halls.get(id)!, o = m.group.position, H = m.hall, r = this.renderer, was = m.group.visible, c = new THREE.PerspectiveCamera(46, w / h, 0.06, 80); c.layers.mask = this.eyes.layers.mask; const eye = v3(o.x + seat.x, o.y + seat.y + EYE + 0.14, o.z + seat.z - 0.04); c.position.copy(eye); c.lookAt(o.x, o.y + H.screenY + H.screenW / 4.78 - 0.9, o.z); c.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), b = new Uint8Array(w * h * 4); m.group.visible = true; m.look(0); m.dim(0.42); m.focus(eye.sub(o)); this.projector.original(r, () => { r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c); r.readRenderTargetPixels(rt, 0, 0, w, h, b); r.setRenderTarget(null); }); rt.dispose(); m.group.visible = was;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d')!, im = x.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); return cv;
  }

  // ---- frame -------------------------------------------------------------
  private loop = new Loop((s) => this.frame(s));
  private pace = new Pace(); private touched = 0; private asleep = false; private lull = 0; private since = 0;
  private frame(raw: number) {
    if (!this.running || this.moving) return; const now = performance.now(), rate = this.rate(now); if (!rate) { this.asleep = true; this.loop.stop(); return; } const s = this.pace.due(raw, rate); if (!s) return;
    if (rate === 60) this.quality.picture(s * 1000, now); this.tick(Math.min(s, 0.05));
  }
  /** Lets the picture hold still after so many milliseconds: a short time for a covered display, whatever happens on it; a long one counts from the last touch. 0: never. */
  settle(ms: number) { this.lull = ms; this.nudge(); }
  /** Draw again, at least for a moment. */
  private nudge() { this.since = performance.now(); this.asleep = false; if (this.running) this.loop.start(); }
  /** Pictures a second worth drawing now: all of them while something moves under your hand, half when you only watch, none when nobody can see them. */
  private rate(now: number) {
    const idle = now - Math.max(this.touched, this.since); if (this.lull && (this.lull > 2000 ? idle : now - this.since) > this.lull) return 0; if (idle < 3000) return 60;
    const o = this.orbit, w = this.window, t = this.tilt; return this.k < 1 || Math.abs(this.slide.x - this.slide.to) > 0.3 || (w.show && w.t < 1) || this.lidT !== this.lidTo || this.lively || this.sink !== 0 || Math.abs(this.zoom.k - this.zoom.tk) > 0.002 || this.projector.leader >= 0 || (this.route && this.walk() < 1) || (this.signT > -5 && this.signT < 3) || Math.abs(o.y - o.ty) + Math.abs(o.p - o.tp) + Math.abs(o.z - o.tz) > 0.004 || Math.abs(t.x - t.tx) + Math.abs(t.y - t.ty) > 0.08 || (w.show && this.eye.distanceToSquared(this.eyeTo) > 1e-4) ? 60 : 30;
  }
  /** Glass goes first, then detail far away, and sharpness only after that. */
  private steps = [1.75, 1.5, 1.25, 1].filter((x) => x < Math.min(devicePixelRatio, 2) - 0.05); private plain = false;
  private quality = new Quality(2 + this.steps.length, Number(store.get('century.level')) || 0, (n, sure) => { this.apply(n); if (sure) store.set('century.level', String(n)); });
  private apply(n: number) { this.onSlow?.(n > 0); this.plain = n > 1; const pr = n > 2 ? this.steps[n - 3] : Math.min(devicePixelRatio, 2); if (pr !== this.pr) { this.pr = pr; this.resize(); } }
  // ---- high above the city, and shorter ways ---------------------------------
  /** All seven cinemas below, or one of them close by. */ get high() { return !!this.city?.high; }
  private side = 0; private static EL = 0.86; private get margin() { return { l: 52, r: 52, t: 62 + (this.free.y < 30 ? 56 : 0), b: 44 }; }
  private tops = () => this.city.spots.map((s): P3 => [s.p.x, s.p.y + s.tall, s.p.z]);
  private sky = (): Pose => { const fov = 36, f = this.H / 2 / Math.tan((fov * Math.PI) / 360), q = stand(this.tops(), this.side, Stage.EL, f, this.free.w, this.free.h, this.margin); return { p: v3(...q.p), t: v3(...q.c), fov }; };
  /** Up until all of Addis lies below. The first time, down out of the evening. */
  above(first = false) {
    const f = this.H / 2 / Math.tan((36 * Math.PI) / 360); this.side = bestSide(this.tops(), Stage.EL, f, this.free.w, this.free.h, this.margin); const was = this.where; this.where = 'city'; if (this.modest) this.leave(); /* a small phone has no room for both */ this.city.high = true; this.city.facing = this.side; this.wide.near = 20; this.wide.far = 120000; this.window.show = false; const g = this.sky();
    if (first) this.pose = { p: g.t.clone().add(g.p.clone().sub(g.t).multiplyScalar(1.3)).add(v3(0, 900, 0)), t: g.t.clone(), fov: 40 }; else if (was === 'cinema') { const s = this.city.spot(this.cinema.id); this.pose = { p: s.p.clone().addScaledVector(s.face, 900).add(v3(0, 700, 0)), t: s.p.clone(), fov: 40 }; }
    return this.fly(this.sky, first ? 3.2 : 1.6, 0, ABOVE);
  }
  /** From high above down to one cinema. */
  settleOn(id: CinemaId) { this.chosen = id; this.city.high = false; return this.fly(this.over, 2, 0, CITY); }
  /** Where a cinema stands on the display: the top of its building. */
  roof(id: CinemaId) { const s = this.city.spot(id), p = v3(0, s.c.face[1] * 0.75, -14).multiplyScalar(s.group.scale.x).applyAxisAngle(v3(0, 1, 0), s.group.rotation.y).add(s.group.position).project(this.wide); return { x: (p.x * 0.5 + 0.5) * this.W, y: (-p.y * 0.5 + 0.5) * this.H }; }
  /** The plate a cinema stands on: its middle, half its width, and its front edge, in pixels. */
  plate() { const s = this.city.spot(this.chosen), R = Math.max(s.c.face[0], 26) * 1.28 * s.scale, at = (p: THREE.Vector3) => { p.project(this.wide); return { x: (p.x * 0.5 + 0.5) * this.W, y: (-p.y * 0.5 + 0.5) * this.H }; }; const c = s.p.clone().addScaledVector(s.face, -20 * s.scale), eye = this.wide.position.clone().sub(c).setY(0).normalize(), m = at(c.clone()), e = at(c.clone().add(v3(eye.z, 0, -eye.x).multiplyScalar(R))), f = at(c.clone().addScaledVector(eye, R)), top = at(c.clone().add(v3(0, s.tall, 0))); return { x: m.x, y: m.y, r: Math.abs(e.x - m.x), low: f.y, x2: f.x, top: top.y }; }
  /** The land follows the finger a little way before you let go and travel. */
  drift(px: number) { this.slide.to = px; } private slide = { x: 0, to: 0 };
  /** How far the view is zoomed out: 1 at the end of its reach. */ get far0() { const r = this.reach; return r ? this.orbit.tz <= r.z[0] * 1.001 : false; } get near0() { const r = this.reach; return r ? this.orbit.tz >= r.z[1] * 0.92 : false; }
  /** On the way somewhere. */ get flying() { return this.k < 1 && (1 - this.k) * this.dur > 0.35; }
  /** A touch cuts any flight short: it arrives in a moment, without a jump. */
  hurry() { if (!this.flying) return false; this.from = { p: this.pose.p.clone(), t: this.pose.t.clone(), fov: this.pose.fov }; this.k = 0.5; this.dur = 0.5; this.arc = 0; const g = this.goal; this.from.p.multiplyScalar(2).sub(g().p); this.from.t.multiplyScalar(2).sub(g().t); this.from.fov = 2 * this.from.fov - g().fov; return true; } // half way along a line that starts as far behind as the goal is ahead
  /** Straight into an open building, without stopping on the street. */
  dropIn() {
    this.where = 'cinema'; this.city.sleep(); this.wide.near = 1; this.wide.far = 3000; this.signT = 0; this.lidT = this.lidTo = 1; this.halls.forEach((h) => (h.group.visible = true)); const c = this.cinema; this.reach = undefined; Object.assign(this.orbit, { y: 0, p: 0, z: 1, ty: 0, tp: 0, tz: 1 });
    this.pose = { p: v3(16, c.lv + 120, 84), t: v3(0, c.lv, c.back / 2), fov: 40 }; this.goal = () => this.pose; this.k = 1;
  }
  private ray(x: number, y: number) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((x / this.W) * 2 - 1, 1 - (y / this.H) * 2), this.wide); return r.ray; }
  /** Is this point of the display on the building? */
  onBuilding(x: number, y: number) { const c = this.cinema; return this.ray(x, y).intersectsBox(new THREE.Box3(v3(-c.half, 0, c.back), v3(c.half, Math.max(c.top, c.face[1]), 7))); }
  /** The open hall at this point of the display. */
  hallAt(x: number, y: number): Hall | undefined { const r = this.ray(x, y); let best: Hall | undefined, bd = Infinity; const p = v3(); for (const h of this.cinema.halls) { const d = dims(h), o = d.origin; if (r.intersectBox(new THREE.Box3(v3(o[0] - d.width / 2, o[1], o[2]), v3(o[0] + d.width / 2, h.lv + 0.4, o[2] + d.length)), p)) { const q = p.distanceTo(r.origin); if (q < bd) { bd = q; best = h; } } } return best; }
  /** The hour in Addis, for everything under the open sky. */
  setHour = setHour;

  // ---- turning the building in your hand -----------------------------------
  private reach?: Reach; private orbit = { y: 0, p: 0, z: 1, ty: 0, tp: 0, tz: 1 }; private gone!: ReturnType<typeof screen>;
  /** Drag across the display: half a turn from edge to edge, with some give at the ends. */
  orbitBy(dx: number, dy: number) { const r = this.reach, o = this.orbit; if (!r) return; const k = Math.PI / Math.max(420, Math.min(this.W, 1100)); const soft = (v: number, d: number, a: number, b: number) => v + d * ((v > b && d > 0) || (v < a && d < 0) ? 0.18 : 1); o.ty = soft(o.ty, -dx * k, -r.y, r.y); o.tp = soft(o.tp, dy * k * 0.8, r.p[0], r.p[1]); }
  orbitZoom(k: number) { const r = this.reach; if (r) this.orbit.tz = THREE.MathUtils.clamp(this.orbit.tz * k, r.z[0], r.z[1]); }
  /** Let go: it glides on a little and settles inside its reach. */
  orbitFree(vx: number, vy: number) { const r = this.reach, o = this.orbit; if (!r) return; if (!this.reduced) this.orbitBy(vx * 0.22, vy * 0.22); o.ty = THREE.MathUtils.clamp(o.ty, -r.y, r.y); o.tp = THREE.MathUtils.clamp(o.tp, r.p[0], r.p[1]); }
  orbitHome() { Object.assign(this.orbit, { ty: 0, tp: 0, tz: 1 }); }
  private turned(rel: THREE.Vector3, at: THREE.Vector3, dt: number) {
    const o = this.orbit; o.y = damp(o.y, o.ty, 7, dt); o.p = damp(o.p, o.tp, 7, dt); o.z = damp(o.z, o.tz, 8, dt); const a = Math.abs(o.y); if (a < 1e-4 && Math.abs(o.p) < 1e-4 && Math.abs(o.z - 1) < 1e-4) return;
    const side = this.where === 'cinema' && !this.lidTo ? Math.sin(Math.min(a, 1.5708)) ** 2 : 0; const R = (rel.length() + this.cinema.half * 0.75 * side) / o.z, el0 = Math.asin(rel.y / rel.length()) + o.p + 0.4 * side, az = Math.atan2(rel.x, rel.z) + o.y; const set = (el: number) => rel.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R);
    at.z += (this.cinema.back / 2) * side; set(Math.min(1.3, el0)); // round the side: aim at the heart of the building
  }
  private camera(dt: number) {
    // wide camera
    const z = this.zoom; z.k = damp(z.k, z.tk, 12, dt); z.x = damp(z.x, z.tx, 12, dt); z.z = damp(z.z, z.tz, 12, dt);
    this.k = Math.min(1, this.k + dt / this.dur); const e = ease(this.k), g = this.goal(); this.pose.p.lerpVectors(this.from.p, g.p, e); this.pose.p.y += Math.sin(e * Math.PI) * this.arc; this.pose.t.lerpVectors(this.from.t, g.t, e); this.pose.fov = this.from.fov + (g.fov - this.from.fov) * e; if (this.k === 1 && this.done) { const d = this.done; this.done = undefined; d(); }
    this.tilt.x = damp(this.tilt.x, this.tilt.tx, 4, dt); this.tilt.y = damp(this.tilt.y, this.tilt.ty, 4, dt);
    const o = this.off; o.tx = this.W / 2 - (this.free.x + this.free.w / 2); o.ty = this.H / 2 - (this.free.y + this.free.h / 2); o.x = damp(o.x, o.tx, 4.5, dt); o.y = damp(o.y, o.ty, 4.5, dt);
    const w = this.wide; w.fov = this.pose.fov; w.aspect = this.W / this.H; const rel = this.pose.p.clone().sub(this.pose.t); const amp = this.reduced ? 0 : 0.05; const at = this.pose.t.clone(); this.turned(rel, at, dt); { const s = this.slide; s.x = damp(s.x, s.to, s.to ? 24 : 7, dt); if (Math.abs(s.x) > 0.3) { const k = (s.x * rel.length() * 2 * Math.tan((this.pose.fov * Math.PI) / 360)) / this.H, l = Math.hypot(rel.x, rel.z); at.x -= (rel.z / l) * k; at.z += (rel.x / l) * k; } } rel.applyAxisAngle(v3(0, 1, 0), -this.tilt.x * amp + Math.sin(light.uTime.value * 0.22) * amp * 0.22); w.position.copy(at).add(rel); w.position.y = Math.max(1.4, w.position.y + this.tilt.y * amp * rel.length() * 0.4); w.lookAt(at); w.setViewOffset(this.W, this.H, o.x, o.y, this.W, this.H); w.updateProjectionMatrix(); w.updateMatrixWorld();
  }
  tick(dt: number) {
    if (this.moving) return; // the last picture stays while rooms are being changed
    light.uTime.value += dt; if (this.where === 'city') { this.camera(dt); if (this.city.high) this.city.facing = this.side + this.orbit.y; this.projector.update(this.renderer, dt); this.city.update(dt, this.chosen, this.renderer.getPixelRatio()); const r = this.renderer; r.setScissorTest(false); r.setViewport(0, 0, this.W, this.H); r.setClearColor(0x07060a, 1); r.clear(); r.render(this.city.scene, this.wide); this.onFrame?.(dt); return; }
    const full = this.window.show && this.window.t >= 1 && this.window.to.w >= this.W - 1 && this.window.to.h >= this.H - 1;
    this.projector.update(this.renderer, dt); this.halls.forEach((h) => h.group.visible && h.update(dt)); light.uTint.value.lerp(this.hueTo, 1 - Math.exp(-dt * 3.2)); this.cinema.halls.forEach((h, i) => (this.rings4.uLit.value[i] = this.halls.get(h.id)!.on)); if (!full) { this.town.update(dt, this.wide.position); this.gone.update(this.wide.position, Math.abs(this.orbit.y) > 0.06 || this.orbit.z < 0.95, dt); }
    // the lid
    this.lidT = damp(this.lidT, this.lidTo, 2.1, dt); if (Math.abs(this.lidT - this.lidTo) < 0.002) this.lidT = this.lidTo; const f = THREE.MathUtils.clamp(1.25 - this.lidT * 1.7, 0, 1);
    this.lid.position.y = 34 * this.lidT * this.lidT; this.lid.visible = f > 0; this.fade.value = f; this.glassMat.uniforms.uFade.value = f; this.lobby.visible = this.lidT > 0.001; if (!this.lidT) this.halls.forEach((h) => (h.group.visible = false));
    // the sign wakes up one segment at a time
    if (this.signT > -5) { this.signT += dt; let s = 0; this.rings.forEach((r, i) => { const t = this.signT - i * 0.085; const on = t < 0 ? 0 : t < 0.1 ? 0.35 + 0.65 * Math.sin(t * 60) ** 2 : 1; (r.material as THREE.ShaderMaterial).uniforms.on.value = on; s += on * 0.045; }); this.words.forEach((w, i) => { const t = this.signT - 1.35 - i * 0.22; const on = t < 0 ? 0 : t < 0.16 ? 0.2 + 0.8 * +(Math.sin(t * 70) > 0) : 1; (w.material as THREE.ShaderMaterial).uniforms.on.value = on; s += on * 0.21; }); light.uSign.value = s; }
    if (this.route) { this.routeT += dt; const u = this.route.userData, k = this.walk(); u.m.uniforms.k.value = k; u.dot.position.copy(u.path.getPointAt(k)); }
    this.camera(dt); const w = this.wide; if (!full) { if (this.mirror?.due) this.town.sight.all(); if (this.lid.visible !== this.was) { this.was = this.lid.visible; this.mirror?.moved(); } this.mirror?.update(this.scene, [this.glassMat]); }
    if (!full) this.town.sight.look(w, this.plain);
    const r = this.renderer; r.setScissorTest(false); r.setViewport(0, 0, this.W, this.H); r.setClearColor(0x07060a, 1); r.clear();
    // the seat's own view
    if (this.window.show) {
      const wd = this.window; wd.t = Math.min(1, wd.t + dt / wd.dur); const q = this.windowRect(); const l = this.look; l.yaw = damp(l.yaw, l.ty, 11, dt); l.pitch = damp(l.pitch, l.tp, 11, dt);
      const s = this.reduced ? 60 : 8.5; this.eye.set(damp(this.eye.x, this.eyeTo.x, s, dt), damp(this.eye.y, this.eyeTo.y, s, dt), damp(this.eye.z, this.eyeTo.z, s, dt)); this.aim.lerp(this.aimTo, 1 - Math.exp(-s * dt));
      this.hall!.closeUp(!this.plain && wd.to.w >= this.W - 1 && wd.to.h >= this.H - 1); { const y = Math.abs(l.yaw); this.hall!.look(y > 2.3 ? 2 : y > 0.75 || Math.abs(l.pitch) > 0.8 ? 1 : 0); }
      const c = this.eyes; c.aspect = q.w / q.h; // same sense of size everywhere: about 76 degrees across, less only when the frame is tall
      const hf = THREE.MathUtils.lerp(56, 76, THREE.MathUtils.smoothstep(c.aspect, 0.5, 1.5)); c.fov = Math.min(92, (Math.atan(Math.tan((hf * Math.PI) / 360) / c.aspect) * 360) / Math.PI) / l.zoom; const sh = this.shift; sh.x = damp(sh.x, this.clear.x, 5, dt); sh.y = damp(sh.y, this.clear.y, 5, dt); c.setViewOffset(q.w, q.h, -sh.x, -sh.y, q.w, q.h);
      this.hall?.focus(this.eye.clone().sub(this.hall.group.position)); c.position.copy(this.eye); c.position.y += this.sink; const a = this.aim.clone().sub(c.position); const yaw = Math.atan2(-a.x, -a.z) + l.yaw - this.tilt.x * 0.05, pitch = Math.atan2(a.y, Math.hypot(a.x, a.z)) + l.pitch + this.tilt.y * 0.04; c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld();
      r.setScissorTest(true); const y = this.H - q.y - q.h; r.setViewport(q.x, y, q.w, q.h); r.setScissor(q.x, y, q.w, q.h); r.clear(); this.halls.forEach((h) => (h.group.visible = h === this.hall)); r.render(this.scene, c); this.halls.forEach((h) => (h.group.visible = this.lidT > 0)); r.setScissorTest(false); r.setViewport(0, 0, this.W, this.H);
      // the window has round corners: claim its shape, wipe what lies outside, then draw the hall around it
      if (!full) { const pr = r.getPixelRatio(), u = this.frameMat.uniforms; u.box.value.set((q.x + q.w / 2) * pr, (y + q.h / 2) * pr, (q.w / 2) * pr, (q.h / 2) * pr); u.r.value = Math.min(q.r ?? 0, q.w / 2, q.h / 2) * pr; r.render(this.frameScene, this.frameCam); }
    }
    if (!full) r.render(this.scene, w);
    this.onFrame?.(dt);
  }
}
