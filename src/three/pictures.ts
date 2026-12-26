import * as THREE from 'three';

type Kept = { blob: Blob; flip: boolean; fit: (w: number) => number };
const how = (flip: boolean): ImageBitmapOptions => ({ imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
/** Pictures are unpacked beside the page, not in its way, and let go of as soon as the graphics chip has its copy. The small packed file stays, so any of them can be brought back. */
export class Pictures {
  private kept = new Map<THREE.Texture, Kept>(); private full = new Map<THREE.Texture, ImageBitmap>();
  private async open(k: Kept) { const b = await createImageBitmap(k.blob, how(k.flip)), f = k.fit(b.width); if (f >= 1) return b; const c = await createImageBitmap(b, { resizeWidth: Math.round(b.width * f), resizeHeight: Math.round(b.height * f), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); b.close(); return c; }
  private fill(t: THREE.Texture, b: ImageBitmap) { t.image = b; t.needsUpdate = true; this.full.set(t, b); }
  /** `fit` says how much of its size a picture keeps, from its width. */
  async load(file: Promise<Blob>, flip: boolean, fit: (w: number) => number) {
    const k = { blob: await file, flip, fit }, t = new THREE.Texture(); this.fill(t, await this.open(k)); t.flipY = false; this.kept.set(t, k);
    t.onUpdate = () => { this.full.get(t)?.close(); this.full.delete(t); }; t.addEventListener('dispose', () => { t.onUpdate?.(t); this.kept.delete(t); }); return t;
  }
  /** Off the graphics chip until it is asked for again; the packed file stays. */ rest(t: THREE.Texture) { const k = this.kept.get(t); t.dispose(); if (k) this.kept.set(t, k); }
  /** Unpacked, but not on the graphics chip yet. */ waiting(t: THREE.Texture) { return this.full.has(t); }
  /** After the graphics chip has forgotten everything. */
  async again() { await Promise.all([...this.kept].map(async ([t, k]) => { if (!this.full.has(t)) this.fill(t, await this.open(k)); })); }
}
