import * as THREE from 'three';
import type { Terrain } from '../core/terrain';
import { deer, type Part } from '../core/parts';
import { build, MATS } from './geo';

type Kind = 'deer' | 'hare' | 'bird' | 'butterfly';
interface Animal { kind: Kind; g: THREE.Group; legs: THREE.Object3D[]; wings: THREE.Object3D[]; x: number; z: number; y: number; yaw: number; goal: number; speed: number; wait: number; ph: number }
const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, r?: [number, number, number]): Part => ({ s: 'box', p: [x, y, z], d: [w, h, d], c, r });
const LIMIT: Record<Kind, number> = { deer: 7, hare: 9, bird: 9, butterfly: 12 };
const FAR: Record<Kind, number> = { deer: 170, hare: 110, bird: 200, butterfly: 40 };

/** Friedliche Tiere rund um die Spielfigur. Sie weichen aus und sind nicht verletzbar. */
export class Animals {
  readonly group = new THREE.Group();
  private list: Animal[] = [];
  private proto: Record<string, THREE.BufferGeometry> = {};
  constructor(private t: Terrain, private blocked: (x: number, z: number) => boolean) {}

  private make(kind: Kind): Animal {
    const g = new THREE.Group(), legs: THREE.Object3D[] = [], wings: THREE.Object3D[] = [];
    const add = (key: string, parts: () => Part[], x = 0, y = 0, z = 0) => { const geo = (this.proto[key] ??= build(parts().map(p => kind === 'butterfly' || p.d[1] < 0.035 ? p : { ...p, s: 'soft' as const, k: 8, d: p.d.map(v => v * (v > 0.3 ? 1.08 : v > 0.12 ? 1.15 : 0.95)) as [number, number, number] })).solid!), m = new THREE.Mesh(geo, MATS.solid); m.castShadow = kind !== 'butterfly'; m.position.set(x, y, z); g.add(m); return m; };
    if (kind === 'deer') {
      const doe = Math.random() < 0.6;
      add(doe ? 'doe' : 'stag', () => deer(doe ? 0xb98455 : 0x9c6a42, 0xe0c39b).slice(0, -4).filter((_, i) => !doe || i < 6 || (i - 6) % 4 === 0));
      for (const x of [-0.14, 0.14]) for (const z of [-0.4, 0.4]) legs.push(add('dleg', () => [b(0, -0.37, 0, 0.1, 0.76, 0.1, 0x8a5d3a)], x, 0.76, z));
    } else if (kind === 'hare') {
      add('hare', () => [b(0, 0.2, 0, 0.2, 0.22, 0.38, 0xa98a68), b(0, 0.33, 0.22, 0.16, 0.16, 0.18, 0xb39574), b(-0.05, 0.5, 0.18, 0.045, 0.22, 0.03, 0xb39574), b(0.05, 0.5, 0.18, 0.045, 0.22, 0.03, 0xb39574), b(0, 0.22, -0.21, 0.1, 0.1, 0.08, 0xf6f0e4), b(-0.08, 0.06, 0.12, 0.05, 0.12, 0.08, 0x94785a), b(0.08, 0.06, 0.12, 0.05, 0.12, 0.08, 0x94785a), b(-0.09, 0.07, -0.1, 0.06, 0.14, 0.2, 0x94785a), b(0.09, 0.07, -0.1, 0.06, 0.14, 0.2, 0x94785a)]);
    } else if (kind === 'bird') {
      add('bird', () => [b(0, 0, 0, 0.16, 0.14, 0.45, 0xf3f1ea), b(0, 0.05, 0.27, 0.12, 0.12, 0.14, 0xffffff), b(0, 0.04, 0.37, 0.04, 0.04, 0.1, 0xe8a23a), b(0, 0, -0.27, 0.14, 0.03, 0.16, 0x8d949c)]);
      for (const s of [-1, 1]) wings.push(add('wing' + s, () => [b(s * 0.32, 0, 0, 0.6, 0.03, 0.24, 0xe4e6e6), b(s * 0.72, 0, -0.03, 0.26, 0.03, 0.17, 0x6b7580)], s * 0.05, 0.05, 0));
    } else {
      const c = [0xf2b33d, 0xe9785f, 0x7fb4e6, 0xffffff][Math.floor(Math.random() * 4)];
      for (const s of [-1, 1]) wings.push(add(`bf${c}${s}`, () => [b(s * 0.07, 0, 0.02, 0.13, 0.008, 0.12, c), b(s * 0.05, 0, -0.07, 0.09, 0.008, 0.08, c)]));
    }
    this.group.add(g);
    return { kind, g, legs, wings, x: 0, y: 0, z: 0, yaw: Math.random() * 6.28, goal: 0, speed: 0, wait: 0, ph: Math.random() * 10 };
  }
  private spawn(kind: Kind, px: number, pz: number) {
    const near = kind === 'butterfly' ? 5 : 45, far = FAR[kind] * 0.8, a = Math.random() * 6.28, d = near + Math.random() * (far - near), x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d, y = this.t.height(x, z);
    if (kind !== 'bird' && (y < 2.4 || y > 55 || this.t.slope(x, z) > 0.6 || this.blocked(x, z))) return;
    const n = this.make(kind); n.x = x; n.z = z; n.y = kind === 'bird' ? Math.max(0, y) + 18 + Math.random() * 14 : y; this.list.push(n);
  }
  update(dt: number, time: number, p: THREE.Vector3, night: number, rain: number) {
    for (const k of Object.keys(LIMIT) as Kind[]) {
      const want = k === 'butterfly' && (night > 0.3 || rain > 0.3) ? 0 : k === 'bird' && night > 0.7 ? 0 : LIMIT[k];
      if (this.list.filter(a => a.kind === k).length < want && Math.random() < dt * 3) this.spawn(k, p.x, p.z);
      if (!want) for (const a of this.list) if (a.kind === k) a.wait = -99;
    }
    this.list = this.list.filter(a => { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d > FAR[a.kind] || (a.wait === -99 && d > 8)) { this.group.remove(a.g); return false; } return true; });
    for (const a of this.list) {
      const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
      if (a.kind === 'bird') {
        a.goal += Math.sin(time * 0.3 + a.ph) * dt * 0.5; a.yaw = a.goal; a.x += Math.sin(a.yaw) * 7 * dt; a.z += Math.cos(a.yaw) * 7 * dt;
        const fl = Math.sin(time * 0.6 + a.ph) > 0 ? Math.sin(time * 9 + a.ph) * 0.5 : 0.12; a.wings[0].rotation.z = -fl; a.wings[1].rotation.z = fl;
        a.y = Math.max(a.y, this.t.height(a.x, a.z) + 10); a.g.position.set(a.x, a.y + Math.sin(time + a.ph), a.z); a.g.rotation.y = a.yaw; continue;
      }
      if (a.kind === 'butterfly') {
        a.goal += (Math.random() - 0.5) * dt * 12; a.x += Math.sin(a.goal) * dt * 1.1; a.z += Math.cos(a.goal) * dt * 1.1; const f = Math.sin(time * 22 + a.ph) * 1.1; a.wings[0].rotation.z = -f; a.wings[1].rotation.z = f;
        a.g.position.set(a.x, this.t.height(a.x, a.z) + 0.8 + Math.sin(time * 1.7 + a.ph) * 0.4, a.z); a.g.rotation.y = a.goal; continue;
      }
      const scare = a.kind === 'deer' ? 9 : 5.5, run = a.kind === 'deer' ? 7.5 : 6;
      if (d < scare) { a.goal = Math.atan2(dx, dz) + Math.sin(a.ph) * 0.4; a.speed = run; a.wait = 2.5; }
      else if ((a.wait -= dt) <= 0) { if (Math.random() < 0.5) { a.speed = 0; a.wait = 2 + Math.random() * 6; } else { a.speed = a.kind === 'deer' ? 1.3 : 1.8; a.goal = Math.random() * 6.28; a.wait = 2 + Math.random() * 4; } }
      a.yaw += Math.atan2(Math.sin(a.goal - a.yaw), Math.cos(a.goal - a.yaw)) * Math.min(1, dt * 5);
      if (a.speed) {
        const nx = a.x + Math.sin(a.yaw) * a.speed * dt, nz = a.z + Math.cos(a.yaw) * a.speed * dt, y = this.t.height(nx, nz);
        if (y > 0.6 && !this.blocked(nx + Math.sin(a.yaw) * 0.6, nz + Math.cos(a.yaw) * 0.6)) { a.x = nx; a.z = nz; } else a.goal = a.yaw + 1.6;
      }
      const hop = a.kind === 'hare' && a.speed ? Math.abs(Math.sin(time * 8 + a.ph)) * 0.22 : 0; a.y += (this.t.height(a.x, a.z) - a.y) * Math.min(1, dt * 12);
      a.g.position.set(a.x, a.y + hop, a.z); a.g.rotation.y = a.yaw;
      const sw = a.speed ? Math.sin(time * (a.speed > 3 ? 15 : 7) + a.ph) * (a.speed > 3 ? 0.75 : 0.38) : 0; a.legs.forEach((l, i) => (l.rotation.x = i % 3 === 0 ? sw : -sw));
    }
  }
}
