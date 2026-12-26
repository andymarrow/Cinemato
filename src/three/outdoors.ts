import * as THREE from 'three';

/** The light outside, shared by everything under the open sky. Nothing else may write these. */
export const sky = { uHour: { value: 18.35 }, uSun: { value: new THREE.Vector3(-0.9, 0.05, 0.3) }, uLamp: { value: 1 } };
const listeners = new Set<() => void>();
/** The local hour in Addis, 0 to 24, fractions included. Every outside view follows: sky, sun, lamps, windows. Cheap enough to call every frame. */
export function setHour(h: number) { sky.uHour.value = ((h % 24) + 24) % 24; listeners.forEach((f) => f()); }
export const onHour = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
