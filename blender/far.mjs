// Light versions of cars and people for when they are far away. Run before pack.py, on freshly exported models: node blender/far.mjs [folder]
import { NodeIO } from '@gltf-transform/core'; import { simplify, prune, dedup, weld } from '@gltf-transform/functions'; import { MeshoptSimplifier } from 'meshoptimizer';
const dir = process.argv[2] ?? 'public/assets/'; await MeshoptSimplifier.ready; const io = new NodeIO();
for (const [file, keep, ratio, error] of [['vehicles', /./, 0.16, 0.02], ['people', /^stand/, 0.22, 0.02]]) {
  if (process.argv[3] && process.argv[3] !== file) continue; const d = await io.read(`${dir}${file}${process.argv[2] ? '.raw' : ''}.glb`); for (const n of d.getRoot().listNodes()) if (!keep.test(n.getName())) n.dispose();
  for (const p of d.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) for (const s of p.listSemantics()) if (/^COLOR_[1-9]|TEXCOORD_[1-9]/.test(s)) p.setAttribute(s, null);
  await d.transform(prune({ keepAttributes: true, keepExtras: true }), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: false })); await io.write(`public/assets/${file}_far.glb`, d);
  for (const n of d.getRoot().listNodes()) if (n.getMesh()) console.log(n.getName(), n.getMesh().listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0));
}
