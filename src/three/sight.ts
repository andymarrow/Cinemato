import * as THREE from 'three';

type Lot = { near: THREE.InstancedMesh; far?: THREE.InstancedMesh; beyond: number; from: Float32Array; at: THREE.Sphere[]; how: string };
type Zone = { box: THREE.Box3; show: (v: boolean) => void; on: boolean };

/** Leaves out what the camera cannot see, and draws lighter models of what stands far away. */
export class Sight {
  private lots: Lot[] = []; private zones: Zone[] = []; private view = new THREE.Frustum(); private m = new THREE.Matrix4();
  /** Things that stand still. `far` takes over `beyond` so many metres from the camera. */
  stand(near: THREE.InstancedMesh, far?: THREE.InstancedMesh, beyond = 25) {
    const from = (near.instanceMatrix.array as Float32Array).slice(0, near.count * 16), g = near.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (far) far.count = 0;
    this.lots.push({ near, far, beyond, from, how: '', at: Array.from({ length: near.count }, (_, i) => { const s = g.boundingSphere!.clone().applyMatrix4(this.m.fromArray(from, i * 16)); s.radius += 0.6; return s; }) });
  }
  /** Things that keep to one place, shown or hidden together. */
  zone(box: THREE.Box3, show: (v: boolean) => void) { this.zones.push({ box, show, on: true }); }
  /** Everything, for the reflections. */ all() { for (const l of this.lots) this.fill(l, l.at.map(() => 1).join('')); for (const z of this.zones) if (!z.on) z.show((z.on = true)); }
  private fill(l: Lot, how: string) {
    if (how === l.how) return; l.how = how; let a = 0, b = 0; const A = l.near.instanceMatrix, B = l.far?.instanceMatrix;
    for (let i = 0; i < how.length; i++) { const k = how[i]; if (k === '0') continue; const row = l.from.subarray(i * 16, i * 16 + 16); if (k === '1') (A.array as Float32Array).set(row, a++ * 16); else (B!.array as Float32Array).set(row, b++ * 16); }
    l.near.count = a; A.needsUpdate = true; if (l.far) { l.far.count = b; B!.needsUpdate = true; }
  }
  look(camera: THREE.Camera, plain = false) {
    this.view.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const p = camera.position;
    for (const l of this.lots) { const d = plain ? l.beyond * 0.5 : l.beyond; let how = ''; for (let i = 0; i < l.at.length; i++) { const s = l.at[i]; if (!this.view.intersectsSphere(s)) { how += '0'; continue; } const near = !l.far || s.center.distanceTo(p) < (l.how[i] === '1' ? d * 1.08 : d); how += near ? '1' : '2'; } this.fill(l, how); }
    for (const z of this.zones) { const v = this.view.intersectsBox(z.box); if (v !== z.on) z.show((z.on = v)); }
  }
}
