// In-between models: seats and guests a few rows away, trees down the road. Run whenever seats, people or trees were exported again, before or after pack.py: node blender/mid.mjs
// Everything lands in one small file. Without it the app uses the full models, so nothing breaks if it is missing or out of date.
import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { meshopt, unpartition } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier as S } from 'meshoptimizer';
const dir = new URL('../public/assets/', import.meta.url).pathname; await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, S.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const out = new Document(), buffer = out.createBuffer(), scene = out.createScene(); const flat = (a) => { const n = a.getElementSize(), f = new Float32Array(a.getCount() * n), e = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let k = 0; k < n; k++) f[i * n + k] = e[k]; } return { n, f }; };
/** Reads one model with its place in the scene already worked in. */
function read(node) {
  const p = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix(), A = Object.fromEntries(p.listSemantics().filter((s) => !/_[1-9]$/.test(s)).map((s) => [s, flat(p.getAttribute(s))])), P = A.POSITION.f, N = A.NORMAL.f;
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]], [a, b, c] = [N[i], N[i + 1], N[i + 2]]; for (let k = 0; k < 3; k++) { P[i + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]; N[i + k] = m[k] * a + m[4 + k] * b + m[8 + k] * c; } const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return { A, I: new Uint32Array(p.getIndices().getArray()) };
}
/** Fewer triangles, minding light, cloth and picture edges as well as shape. */
function fewer({ A, I }, tris, error = 0.03, uv = 0.6) {
  const n = A.POSITION.f.length / 3, parts = [[A.NORMAL, 0.35], [A.COLOR_0, 0.6], ...(A.TEXCOORD_0 ? [[A.TEXCOORD_0, uv]] : [])], w = parts.flatMap(([a, k]) => Array(a.n).fill(k)), X = new Float32Array(n * w.length); let o = 0;
  for (const [a] of parts) { for (let i = 0; i < n; i++) for (let k = 0; k < a.n; k++) X[i * w.length + o + k] = a.f[i * a.n + k]; o += a.n; }
  let r = S.simplifyWithAttributes(I, A.POSITION.f, 3, X, w.length, w, null, tris * 3, error, ['Prune'])[0]; if (r.length > tris * 3.6) r = S.simplify(r, A.POSITION.f, 3, tris * 3, error, ['Prune'])[0]; return { A, I: r };
}
/** Triangles that hang together. */
function pieces({ A, I }) {
  const P = A.POSITION.f, up = Array.from({ length: P.length / 3 }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map(); up.forEach((_, i) => { const k = `${P[i * 3].toFixed(4)},${P[i * 3 + 1].toFixed(4)},${P[i * 3 + 2].toFixed(4)}`; if (seen.has(k)) up[top(i)] = top(seen.get(k)); else seen.set(k, i); });
  for (let i = 0; i < I.length; i += 3) { up[top(I[i])] = top(I[i + 1]); up[top(I[i + 1])] = top(I[i + 2]); } const by = new Map(); for (let i = 0; i < I.length; i += 3) { const k = top(I[i]); if (!by.has(k)) by.set(k, []); by.get(k).push(I[i], I[i + 1], I[i + 2]); } return [...by.values()];
}
/** The crown stays leaf for leaf. Underneath, thin twigs that nobody can make out go, and the trunk gets fewer sides. */
function tree(t, tris) {
  const C = t.A.COLOR_0, P = t.A.POSITION.f, green = [], wood = []; for (const p of pieces(t)) (C.f[p[0] * C.n + 1] > 0.5 ? green : wood).push(p); const thick = (p) => { let a = 0; for (let i = 0; i < p.length; i += 3) { const [u, v, w] = [0, 1, 2].map((k) => P.subarray(p[i + k] * 3, p[i + k] * 3 + 3)); const e = [0, 1, 2].map((k) => v[k] - u[k]), f = [0, 1, 2].map((k) => w[k] - u[k]); a += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2; } return a; };
  const left = Math.max(60, tris - green.flat().length / 3); wood.sort((a, b) => thick(b) - thick(a)); const keep = []; for (const p of wood) { if (keep.length / 3 > left * 2.2) break; keep.push(...p); } const bark = S.simplify(new Uint32Array(keep), P, 3, left * 3, 0.05, [])[0]; return { A: t.A, I: new Uint32Array([...green.flat(), ...bark]) };
}
function write(name, { A, I }) {
  const to = new Int32Array(A.POSITION.f.length / 3).fill(-1); let n = 0; const J = new Uint32Array(I.length); I.forEach((v, i) => { if (to[v] < 0) to[v] = n++; J[i] = to[v]; }); const p = out.createPrimitive().setIndices(out.createAccessor().setType('SCALAR').setArray(n < 65536 ? new Uint16Array(J) : J).setBuffer(buffer));
  for (const [s, a] of Object.entries(A)) { const f = new Float32Array(n * a.n); to.forEach((t, v) => { if (t >= 0) f.set(a.f.subarray(v * a.n, v * a.n + a.n), t * a.n); }); p.setAttribute(s, out.createAccessor().setType(['SCALAR', 'VEC2', 'VEC3', 'VEC4'][a.n - 1]).setArray(f).setBuffer(buffer)); }
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(p))); return I.length / 3;
}
for (const [file, which, name, make] of [['props', /^seat$/, () => 'seatmid', (m) => fewer(m, 1200, 0.04)], ['people', /^sit(\d+)$/, (k) => 'sitmid' + k, (m) => fewer(m, 1500)], ['trees', /^tree(\d+)$/, (k) => 'treefar' + k, (m) => tree(m, 560)]]) {
  const d = await io.read(`${dir}${file}.glb`); for (const n of d.getRoot().listNodes()) { const m = n.getMesh() && which.exec(n.getName()); if (!m) continue; const a = read(n), was = a.I.length / 3; console.log(n.getName(), was, '->', write(name(m[1]), make(a))); }
}
await out.transform(unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high' })); await io.write(`${dir}light.glb`, out);
