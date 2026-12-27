import * as THREE from 'three';
import type { ItemId } from '../core/items';
import type { Terrain, Water } from '../core/terrain';
import { itemParts } from '../core/parts';
import { build, MATS } from './geo';

const RANGE = 20, FISHES = 26, BUBBLES = 40;
const KINDS: Record<Water, ItemId[]> = { lake: ['carp'], coast: ['herring', 'mackerel', 'herring'], sea: ['herring', 'mackerel', 'tuna'], blossom: ['koi', 'herring'], volcano: ['emberfish', 'herring'], tropic: ['parrotfish', 'herring', 'parrotfish'], ice: ['icetrout', 'herring'], fungus: ['gloweel', 'herring'] };
interface Fish { m: THREE.Mesh; a: number; v: number; t: number }
/** Fische und Luftblasen rund um Taucher. Reine Zierde, wird nur unter Wasser bewegt. */
export class Sea {
  readonly group = new THREE.Group();
  private fish: Fish[] = []; private geos = new Map<ItemId, THREE.BufferGeometry>(); private bub: THREE.Points; private rise = new Float32Array(BUBBLES * 3).fill(99); private next = 0; private breath = 0;
  constructor(private t: Terrain) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.rise, 3));
    this.bub = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8f4fa, size: 0.07, transparent: true, opacity: 0.7, depthWrite: false })); this.bub.frustumCulled = false; this.group.add(this.bub); this.group.visible = false;
  }
  private geo(id: ItemId) { let g = this.geos.get(id); if (!g) this.geos.set(id, (g = build(itemParts(id)).solid!)); return g; }
  /** Setzt einen Fisch am Rand der Sicht neu ein. */
  private put(f: Fish, c: THREE.Vector3, near: boolean) {
    const a = Math.random() * 6.283, r = near ? 5 + Math.random() * 12 : RANGE * 0.92, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, floor = this.t.height(x, z); if (floor > -1.6) { f.m.visible = false; return; }
    const kinds = KINDS[this.t.water(x, z)], id = kinds[Math.floor(Math.random() * kinds.length)]; f.m.geometry = this.geo(id); f.m.scale.setScalar(id === 'tuna' ? 1.1 : 0.3 + Math.random() * 0.25);
    f.m.position.set(x, Math.min(-0.8, Math.max(floor + 0.6, c.y + (Math.random() - 0.5) * 7)), z); f.a = near ? Math.random() * 6.283 : a + Math.PI + (Math.random() - 0.5) * 1.6; f.v = 0.6 + Math.random() * 1.1; f.m.visible = true;
  }
  update(dt: number, c: THREE.Vector3, under: boolean) {
    const was = this.group.visible; this.group.visible = under; if (!under) return;
    if (!this.fish.length) for (let i = 0; i < FISHES; i++) { const m = new THREE.Mesh(this.geo('herring'), MATS.solid); this.fish.push({ m, a: 0, v: 1, t: Math.random() * 9 }); this.group.add(m); }
    for (const f of this.fish) {
      if (!was) this.put(f, c, true); const p = f.m.position, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (!f.m.visible || d > RANGE) { this.put(f, c, false); continue; }
      f.t += dt; const away = d < 2.6 ? 1 : 0; if (away) f.a += Math.sin(Math.atan2(dz, dx) - f.a) * dt * 6; f.a += Math.sin(f.t * 0.7) * dt * 0.5; const v = f.v * (1 + away * 2.2);
      p.x += Math.cos(f.a) * v * dt; p.z += Math.sin(f.a) * v * dt; p.y += Math.sin(f.t * 0.9) * dt * 0.12; const floor = this.t.height(p.x, p.z) + 0.5; if (floor > -1) { f.a += Math.PI; f.m.visible = false; continue; } p.y = Math.min(-0.6, Math.max(floor, p.y));
      f.m.rotation.set(0, -f.a + Math.sin(f.t * 9) * 0.16, 0);
    }
    if ((this.breath -= dt) < 0) { this.breath = 2.2 + Math.random(); for (let i = 0; i < 7; i++) this.rise.set([c.x + (Math.random() - 0.5) * 0.5, c.y - 0.35 + Math.random() * 0.35, c.z + (Math.random() - 0.5) * 0.5], (this.next++ % BUBBLES) * 3); }
    for (let i = 0; i < BUBBLES * 3; i += 3) if (this.rise[i + 1] < 50) { this.rise[i + 1] += dt * (0.9 + (i % 7) * 0.09); this.rise[i] += Math.sin(this.rise[i + 1] * 5 + i) * dt * 0.12; if (this.rise[i + 1] > 0) this.rise[i + 1] = 99; } this.bub.geometry.attributes.position.needsUpdate = true;
  }
}
