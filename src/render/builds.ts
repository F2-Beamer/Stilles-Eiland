import * as THREE from 'three';
import { pieceModel, propModel, nodeModel, itemParts, MOVING, paint, paintProp } from '../core/parts';
import { pose, PIECES, COLORS, type Builder, type Mat, type Piece, type PieceType, type Structure } from '../core/building';
import { propDef, GROW, type Prop, type PropType } from '../core/props';
import type { ItemId } from '../core/items';
import { build, MATS, type Geos } from './geo';
import { kindOf } from './surface';

const cache = new Map<string, Geos>();
export function geosFor(key: string): Geos {
  let g = cache.get(key);
  if (!g) {
    const [k, type, m, open, color] = key.split(':');
    let parts = k === 'p' ? pieceModel(type as PieceType, m as Mat, open === '1').parts : propModel(type as PropType).parts;
    parts = parts.map(q => ({ ...q, k: kindOf(q.c) }));
    if (color && COLORS[+color]) parts = k === 'p' ? paint(parts, COLORS[+color][1]) : paintProp(type as PropType, parts, COLORS[+color][1]);
    const mv = k === 'o' && m !== 'bare' ? MOVING[type as PropType] : undefined; if (mv) parts = [...parts, ...mv.parts().filter(q => !q.m).map(q => ({ ...q, k: kindOf(q.c), p: q.p.map((v, i) => v + mv.hub[i]) as [number, number, number] }))];
    cache.set(key, (g = build(parts)));
  }
  return g;
}
const Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1);
/** Querwände sind minimal größer, damit sich Flächen an Hausecken nicht überlagern und flimmern. */
const CROSS = new THREE.Vector3(1.006, 1.002, 1.07);
const at = (x: number, y: number, z: number, yaw: number, S1 = S) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, yaw), S1);

/** Zeichnet alle gebauten Teile gebündelt nach Art. */
export class BuildView {
  readonly group = new THREE.Group();
  private groups = new Map<string, THREE.InstancedMesh[]>();
  private crops = new THREE.Group();
  private lights: THREE.PointLight[] = [];
  private ghost = new THREE.Group(); private ghostKey = '';
  private ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  private beams = new THREE.Group(); private mills = new THREE.Group(); private boat = new THREE.Group(); private tanks = new THREE.Group();
  /** Nummer des Bootes, in dem gerade jemand sitzt; es wird einzeln gezeichnet. */
  ridden = -1;
  /** Maschinen, die gerade arbeiten; nur sie drehen sich. */
  busy = new Set<number>(); private angles = new Map<number, number>(); private last = 0;
  constructor() {
    this.group.add(this.crops, this.ghost, this.beams, this.mills, this.boat, this.tanks); const g = geosFor('o:boat'), m = new THREE.Mesh(g.solid!, MATS.solid); m.castShadow = m.receiveShadow = true; this.boat.add(m); this.boat.visible = false;
    for (let i = 0; i < 7; i++) { const l = new THREE.PointLight(0xffb46b, 0, 14, 1.6); this.lights.push(l); this.group.add(l); }
  }
  static key(p: Piece) { return `p:${p.type}:${p.mat}:${p.open ? 1 : 0}${p.color === undefined ? '' : ':' + p.color}`; }
  static propKey(p: { type: PropType; color?: number }, bare = false) { return `o:${p.type}${bare ? ':bare' : ''}${p.color === undefined ? '' : `${bare ? '' : ':'}::${p.color}`}`; }
  moveBoat(p: Prop | null, y = 0, pitch = 0, roll = 0) { this.boat.visible = !!p; if (p) { (this.boat.children[0] as THREE.Mesh).geometry = geosFor(BuildView.propKey(p)).solid!; this.boat.position.set(p.x, y, p.z); this.boat.rotation.set(pitch, p.yaw, roll, 'YXZ'); } }

  sync(b: Builder, props: Prop[]) {
    const by = new Map<string, THREE.Matrix4[]>(), put = (k: string, m: THREE.Matrix4) => { const l = by.get(k); if (l) l.push(m); else by.set(k, [m]); };
    for (const p of b.pieces.values()) { const c = pose(b.structures.get(p.sid)!, p); put(BuildView.key(p), at(c.x, c.y, c.z, c.yaw, PIECES[p.type].kind === 'edge' && p.rot % 2 ? CROSS : S)); }
    for (const p of props) if (p.id !== this.ridden) put(BuildView.propKey(p, !!MOVING[p.type]), at(p.x, p.y, p.z, p.yaw));
    for (const [k, l] of this.groups) if (!by.has(k)) { l.forEach(m => { this.group.remove(m); m.dispose(); }); this.groups.delete(k); }
    for (const [k, list] of by) {
      let ms = this.groups.get(k);
      if (!ms || ms[0].instanceMatrix.count < list.length) {
        ms?.forEach(m => { this.group.remove(m); m.dispose(); });
        const g = geosFor(k), cap = Math.ceil(list.length * 1.5) + 4; ms = [];
        for (const t of ['solid', 'glass', 'glow'] as const) if (g[t]) {
          const m = new THREE.InstancedMesh(g[t]!, MATS[t], cap); m.castShadow = t === 'solid'; m.receiveShadow = t === 'solid'; m.frustumCulled = false; if (t === 'glass') m.renderOrder = 2; this.group.add(m); ms.push(m);
        }
        this.groups.set(k, ms);
      }
      for (const m of ms) { list.forEach((x, i) => m.setMatrixAt(i, x)); m.count = list.length; m.instanceMatrix.needsUpdate = true; }
    }
    this.syncCrops(props);
    this.mills.clear();
    for (const p of props) { const mv = MOVING[p.type]; if (!mv) continue;
      const g = new THREE.Group(), q = new THREE.Group(), geo = moveGeo(p.type); q.position.set(...mv.hub); for (const k of ['solid', 'glass'] as const) if (geo[k]) { const m = new THREE.Mesh(geo[k]!, MATS[k]); m.castShadow = k === 'solid'; q.add(m); } g.add(q); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.userData = { id: p.id, mv, a: this.angles.get(p.id) ?? 0 }; this.mills.add(g);
    }
    this.tanks.clear();
    for (const p of props) if ((p.type === 'aquarium' || p.type === 'net') && p.fish?.length) {
      const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; this.tanks.add(g);
      p.fish.forEach(id => { const m = new THREE.Mesh(fishGeo(id), MATS.solid); m.scale.setScalar(p.type === 'net' ? 0.42 : 0.26); g.add(m); }); g.userData.net = p.type === 'net';
    }
    this.beams.clear();
    for (const p of props) if (p.type === 'lighthouse') {
      const g = new THREE.ConeGeometry(14, 260, 20, 1, true); g.translate(0, -130, 0); g.setAttribute('color', new THREE.Float32BufferAttribute([...Array(g.attributes.position.count)].flatMap((_, i) => { const f = 1 + g.attributes.position.getY(i) / 260; return [f, f, f]; }), 3)); g.rotateX(Math.PI / 2 - 0.02);
      const beam = new THREE.Group(); beam.position.set(p.x, p.y + 16.8, p.z);
      for (const r of [0, Math.PI]) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffe3a0, vertexColors: true, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.rotation.y = r; beam.add(m); }
      this.beams.add(beam);
    }
  }
  syncCrops(props: Prop[]) {
    this.crops.clear();
    for (const p of props) if (p.type === 'garden' && p.crop) {
      const g = cropGeo(p.crop), f = 0.25 + 0.95 * Math.min(1, (p.grown ?? 0) / GROW), q = new THREE.Group(); q.position.set(p.x, p.y + 0.24, p.z); q.rotation.y = p.yaw;
      const spots = p.crop === 'carrot' ? [-0.6, -0.2, 0.2, 0.6].flatMap(x => [-0.3, 0, 0.3].map(z => [x, z])) : [[-0.5, 0.1], [0.05, -0.2], [0.55, 0.15]];
      for (const [x, z] of spots) { const m = new THREE.Mesh(g, MATS.solid); m.position.set(x, 0, z); m.scale.setScalar(f); m.castShadow = true; q.add(m); }
      this.crops.add(q);
    }
  }
  /** Verteilt die wenigen Punktlichter auf die nächsten Lichtquellen. */
  updateLights(props: Prop[], cam: THREE.Vector3, time: number, night: number, torch: THREE.Vector3 | null) {
    const src = props.filter(p => propDef(p.type).light && p.type !== 'lighthouse').map(p => ({ p, d: Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) })).filter(x => x.d < 60).sort((a, b) => a.d - b.d);
    let k = 0;
    if (torch) { const l = this.lights[k++]; l.position.copy(torch); const wet = cam.y < 0; l.color.setHex(wet ? 0xdff6ee : 0xffb060); l.distance = wet ? 26 : 17; l.intensity = wet ? 34 : 11 + Math.sin(time * 11) * 0.8; }
    for (const { p } of src.slice(0, this.lights.length - k)) {
      const l = this.lights[k++], [h, r] = propDef(p.type).light!, fire = propDef(p.type).warm;
      l.position.set(p.x + Math.sin(p.yaw) * (fire && p.type !== 'campfire' ? 0.7 : 0), p.y + h, p.z + Math.cos(p.yaw) * (fire && p.type !== 'campfire' ? 0.7 : 0));
      l.color.setHex(p.type === 'lamp' ? 0x9fe6ff : p.type === 'shroomlamp' ? 0x7ff0d8 : p.type === 'icesculpture' ? 0xbfeaf5 : p.type === 'pearllamp' ? 0xffe6cc : p.type === 'corallamp' ? 0xffb8a0 : 0xffa850); l.distance = r; l.intensity = (r * 0.75) * (0.45 + night * 0.55) * (fire ? 0.92 + Math.sin(time * 9 + p.id) * 0.06 + Math.sin(time * 23 + p.id) * 0.03 : 1);
    }
    for (; k < this.lights.length; k++) this.lights[k].intensity = 0;
    const dt = Math.min(0.1, Math.max(0, time - this.last)); this.last = time;
    for (const g of this.mills.children) { const u = g.userData as { id: number; mv: NonNullable<(typeof MOVING)[PropType]>; a: number }, on = u.mv.idle || this.busy.has(u.id); if (on) u.a += dt * u.mv.speed; this.angles.set(u.id, u.a); g.children[0].rotation[u.mv.axis] = u.a; if (g.children[0].children[1]) g.children[0].children[1].visible = on; }
    for (const g of this.tanks.children) if (g.userData.net) g.children.forEach((m, i) => { m.position.set(-1.2 + i * 0.48, -0.32 - (i % 3) * 0.3 + Math.sin(time * 1.3 + i * 2) * 0.03, 0.05); m.rotation.set(0, Math.sin(time * 5 + i * 1.7) * 0.25 + (i % 2) * Math.PI, 0.35); }); else g.children.forEach((m, i) => { const a = time * (0.45 + i * 0.07) + i * 1.9 + g.position.x; m.position.set(Math.sin(a) * 0.5, 0.88 + i * 0.13 + Math.sin(a * 1.7) * 0.03, Math.cos(a) * 0.13); m.rotation.y = Math.atan2(Math.sin(a) * 0.13, Math.cos(a) * 0.5) + Math.sin(time * 7 + i) * 0.12; });
    this.beams.visible = night > 0.25; this.beams.children.forEach(b => (b.rotation.y = time * 0.35));
  }

  /** on: Dinge, die auf dem Möbel stehen, mit Lage relativ zu ihm. */
  setGhost(key: string | null, x = 0, y = 0, z = 0, yaw = 0, ok = true, on: { key: string; x: number; y: number; z: number; yaw: number }[] = []) {
    const sig = key ? key + (on.length ? JSON.stringify(on) : '') : '';
    if (sig !== this.ghostKey) {
      this.ghostKey = sig; this.ghost.clear();
      if (key) for (const q of [{ key, x: 0, y: 0, z: 0, yaw: 0 }, ...on]) { const g = geosFor(q.key); for (const t of ['solid', 'glass', 'glow'] as const) if (g[t]) { const m = new THREE.Mesh(g[t]!, this.ghostMat); m.position.set(q.x, q.y, q.z); m.rotation.y = q.yaw; m.renderOrder = 3; this.ghost.add(m); } }
    }
    this.ghost.position.set(x, y, z); this.ghost.rotation.y = yaw; this.ghost.scale.setScalar(1.003); this.ghostMat.color.setHex(ok ? 0x8dff9a : 0xff7a66);
  }
  static ghostPose(s: Structure, q: Parameters<typeof pose>[1]) { return pose(s, q); }
}
const fishes = new Map<string, THREE.BufferGeometry>();
function fishGeo(id: ItemId) { let g = fishes.get(id); if (!g) fishes.set(id, (g = build(itemParts(id)).solid!)); return g; }
const moves = new Map<PropType, Geos>();
function moveGeo(t: PropType) { let g = moves.get(t); if (!g) moves.set(t, (g = build(MOVING[t]!.parts()))); return g; }
const crops = new Map<string, THREE.BufferGeometry>();
function cropGeo(c: 'carrot' | 'pumpkin') { let g = crops.get(c); if (!g) crops.set(c, (g = build(nodeModel(c)).solid!)); return g; }
