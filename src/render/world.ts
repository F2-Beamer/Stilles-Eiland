import * as THREE from 'three';
import { Terrain, EXT, N, STEP, SNOW, type Biome, type PoiKind } from '../core/terrain';
import { CHUNK, NODES, nodeDef, type NodeField, type NodeType, type WNode } from '../core/nodes';
import { nodeModel, poiModel, propModel, POI_CHEST } from '../core/parts';
import { hash, rng } from '../core/noise';
import { build, MATS, wind, type Geos } from './geo';
import { nodeGeos, leafAtlas } from './trees';
import { NOISE } from './surface';

const C = (h: number) => new THREE.Color(h);
const BIOME: Record<Biome, THREE.Color> = { beach: C(0xead6a0), meadow: C(0x93bd5a), forest: C(0x6f9f4a), pine: C(0x5f8757), autumn: C(0xb99a4c),
  blossom: C(0xa4c765), volcano: C(0x57504f), tropic: C(0xa3c45c), ice: C(0xeaf3f8), fungus: C(0x7c9277) };
const ASH = C(0x625b5c), ICY = C(0xd3e2ea), LAVAROCK = C(0x403a3c), ICEROCK = C(0xa9c6d6);
const ROCK = C(0x8d8a83), ROCK2 = C(0x76746f), SNOWC = C(0xf4f8fb), DEEP = C(0x5c7f78), WET = C(0xcdb882);
const tmp = new THREE.Color();

/** Bodenfarbe an einer Stelle; auch von der Karte benutzt. */
export function groundColor(t: Terrain, x: number, z: number, h: number, slope: number, out: THREE.Color): THREE.Color {
  if (h < -0.3) return out.copy(WET).lerp(DEEP, Math.min(1, -h / 7));
  const isle = t.islandAt(x, z)?.theme, b = t.biome(x, z, h), sand = isle === 'volcano' ? ASH : isle === 'ice' ? ICY : BIOME.beach;
  out.copy(b === 'beach' ? sand : BIOME[b]);
  if (h < 3 && h > 2.2) out.lerp(sand, 0.45);
  if (h > SNOW - 8) out.lerp(SNOWC, Math.min(1, (h - SNOW + 8) / 8) * (slope > 1.25 ? 0.25 : 1));
  if (slope > 0.75) out.lerp(isle === 'volcano' ? LAVAROCK : isle === 'ice' ? ICEROCK : h > 40 ? ROCK2 : ROCK, Math.min(1, (slope - 0.75) * 2.5));
  return out;
}

function chunkGeo(t: Terrain, cx: number, cz: number, step: number): THREE.BufferGeometry {
  const n = CHUNK / step, x0 = cx * CHUNK, z0 = cz * CHUNK, W = n + 1;
  const h = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) h[j * W + i] = t.height(x0 + i * step, z0 + j * step);
  const pos = new Float32Array((n * n * 6 + n * 4 * 6) * 3), col = new Float32Array(pos.length), nor = new Float32Array(pos.length);
  const NX = new Float32Array(W * W * 3), CO = new Float32Array(W * W * 3), c0 = new THREE.Color(), e0 = Math.max(2, step * 0.6), taps = step === STEP ? [[0, 0], [4, 1.5], [-1.5, 4], [-4, -1.5], [1.5, -4]] : [[0, 0]];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = x0 + i * step, z = z0 + j * step, k = (j * W + i) * 3, gx = (t.height(x + e0, z) - t.height(x - e0, z)) / (2 * e0), gz = (t.height(x, z + e0) - t.height(x, z - e0)) / (2 * e0), l = Math.hypot(gx, 1, gz), sl = Math.hypot(gx, gz); NX[k] = -gx / l; NX[k + 1] = 1 / l; NX[k + 2] = -gz / l;
    for (const [a, b] of taps) { groundColor(t, x + a, z + b, taps.length > 1 ? t.height(x + a, z + b) : h[j * W + i], sl, c0); CO[k] += c0.r / taps.length; CO[k + 1] += c0.g / taps.length; CO[k + 2] += c0.b / taps.length; } }
  let o = 0; const smoothTri = (l: number[]) => { for (const q of l) { pos[o] = x0 + (q % W) * step; pos[o + 1] = h[q]; pos[o + 2] = z0 + Math.floor(q / W) * step; for (let k = 0; k < 3; k++) { nor[o + k] = NX[q * 3 + k]; col[o + k] = CO[q * 3 + k]; } o += 3; } };
  const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, dx: number, dy: number, dz: number, c: THREE.Color, up: boolean) => {
    let nx = (by - ay) * (dz - az) - (bz - az) * (dy - ay), ny = (bz - az) * (dx - ax) - (bx - ax) * (dz - az), nz = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (up) { nx = 0; ny = 1; nz = 0; }
    const v = [ax, ay, az, bx, by, bz, dx, dy, dz];
    for (let k = 0; k < 9; k += 3) {
      pos[o] = v[k]; pos[o + 1] = v[k + 1]; pos[o + 2] = v[k + 2]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; o += 3;
    }
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * W + i; smoothTri([a, a + W + 1, a + 1, a, a + W, a + W + 1]); }
  // Schürzen verdecken Spalten zwischen verschiedenen Detailstufen.
  const D = step * 1.5, e = CHUNK;
  for (let i = 0; i < n; i++) for (const [ax, az, bx, bz] of [[i * step + step, 0, i * step, 0], [i * step, e, i * step + step, e], [0, i * step, 0, i * step + step], [e, i * step + step, e, i * step]]) {
    const ya = h[(az / step) * W + ax / step], yb = h[(bz / step) * W + bx / step], X = x0 + ax, Z = z0 + az, U = x0 + bx, V = z0 + bz;
    groundColor(t, X, Z, ya, 0, tmp);
    tri(X, ya, Z, X, ya - D, Z, U, yb, V, tmp, true); tri(U, yb, V, X, ya - D, Z, U, yb - D, V, tmp, true);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

interface Chunk { cx: number; cz: number; lod: number; ground: THREE.Mesh | null; nodes: THREE.Group | null; nodeLod: number; cells?: { x: number; z: number; near: THREE.Group; mid: THREE.Group }[] }
/** Unsichtbar, wirft nur Schatten. */
const SHADE = MATS.leaf.clone(); SHADE.colorWrite = false; SHADE.depthWrite = false; SHADE.alphaToCoverage = false;
export interface Quality { view: number; tree: number; grass: number; shadow: number; ratio: number }
export const QUALITY: Record<'low' | 'mid' | 'high', Omit<Quality, 'view'>> = {
  low: { tree: 80, grass: 0, shadow: 1024, ratio: 1 },
  mid: { tree: 110, grass: 5000, shadow: 2048, ratio: 1.25 },
  high: { tree: 150, grass: 46000, shadow: 4096, ratio: 1.5 },
};

export class WorldView {
  readonly group = new THREE.Group();
  private chunks = new Map<string, Chunk>();
  private near = new Map<NodeType, Geos>(); private mid = new Map<NodeType, Geos>(); private shade = new Map<NodeType, Geos>(); private far = new Map<NodeType, Geos>();
  private groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private grass: THREE.InstancedMesh; private flowers: THREE.InstancedMesh; private grassAt = new THREE.Vector2(1e9, 0);
  private falling: { m: THREE.Object3D; t: number; axis: THREE.Vector3; y: number }[] = [];
  quality: Quality = { ...QUALITY.high, view: 900 };

  constructor(private t: Terrain, private field: NodeField) {
    for (const k of Object.keys(NODES) as NodeType[]) { this.near.set(k, nodeGeos(k, 0)); this.mid.set(k, nodeDef(k).tree ? nodeGeos(k, 1) : this.near.get(k)!); if (nodeDef(k).tree) { this.far.set(k, nodeGeos(k, 2)); this.shade.set(k, nodeGeos(k, 3)); } } MATS.leaf.map = SHADE.map = leafAtlas(); groundShader(this.groundMat);
    for (const p of t.pois) {
      const g = build(poiModel(p.kind, p.id).parts, p.id + 1), c = build(propModel('chest').parts), h = new THREE.Group();
      this.addGeos(h, g); const ch = new THREE.Group(); this.addGeos(ch, c); ch.position.set(...POI_CHEST[p.kind]); h.add(ch);
      h.position.set(p.x, p.y, p.z); h.rotation.y = p.yaw; h.traverse(o => { o.castShadow = o.receiveShadow = true; });
      this.group.add(h);
    }
    this.addVolcano();
    const blade = (n: number, hgt: number, cols: number[], flower = false) => {
      const v: number[] = [], c: number[] = [], r = rng(5);
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28, x = Math.cos(a) * r() * 0.3, z = Math.sin(a) * r() * 0.3, w = flower ? 0.006 : 0.024, h = hgt * (0.6 + r() * 0.6), b = r() * 6.28, dx = Math.cos(b) * w, dz = Math.sin(b) * w;
        v.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + dz * 3, h, z + dx * 3);
        const k = C(cols[i % cols.length]), d = k.clone().multiplyScalar(0.72); if (flower) k.multiplyScalar(0.5); c.push(d.r, d.g, d.b, d.r, d.g, d.b, k.r, k.g, k.b);
        if (flower) for (let q = 0; q < 6; q++) { const X = x + dz * 3, Z = z + dx * 3, e = q * 1.047 + b, P = (u: number, l: number, y: number) => v.push(X + Math.cos(e + u) * l, h + y, Z + Math.sin(e + u) * l); P(0, 0, 0); P(-0.42, 0.03, 0.012); P(0, 0.042, 0.018); P(0, 0, 0); P(0, 0.042, 0.018); P(0.42, 0.03, 0.012); for (let u = 0; u < 6; u++) { const f = u % 3 ? 1.15 : 0.5; c.push(f, f, f); } }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g;
    };
    this.grass = new THREE.InstancedMesh(tuft(), MATS.grass, 1);
    this.flowers = new THREE.InstancedMesh(blade(3, 0.4, [0x8fbf5a], true), MATS.grass, 1);
    for (const m of [this.grass, this.flowers]) { m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.setColorAt(0, tmp.set(1, 1, 1)); this.group.add(m); }
  }
  private smoke: THREE.Mesh[] = []; private smokeT = 0; private vent = new THREE.Vector3();
  /** Glühende, begehbare Lavakruste im Krater und eine Rauchfahne, die man von weitem sieht. */
  private addVolcano() {
    const v = this.t.islands.find(i => i.theme === 'volcano'); if (!v) return; const r = rng(this.t.seed ^ 0x1a7a), R = v.r * 0.15;
    const lava = new THREE.Mesh(new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a26 })); lava.position.set(v.x, Terrain.LAVA + 0.07, v.z); this.group.add(lava);
    const parts: Parameters<typeof build>[0] = [];
    for (let a = -R; a < R; a += 2.3) for (let b = -R; b < R; b += 2.3) if (Math.hypot(a, b) < R) parts.push({ s: 'cyl', p: [a + r() * 0.7, 0.06, b + r() * 0.7], d: [2.2 + r() * 0.5, 0.12, 2 + r() * 0.5], c: r() < 0.5 ? 0x2c2628 : 0x383032, n: 6, t: 0.92, r: [0, r() * 3, 0] });
    const g = new THREE.Group(); this.addGeos(g, build(parts, 3)); g.position.copy(lava.position); g.traverse(o => { o.receiveShadow = true; }); this.group.add(g);
    this.vent.set(v.x, Terrain.LAVA + 2, v.z); const puff = new THREE.PlaneGeometry(3, 3), fog = puffTexture();
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(puff, new THREE.MeshLambertMaterial({ color: 0xb9b2b0, map: fog, transparent: true, depthWrite: false })); this.smoke.push(m); this.group.add(m); }
  }
  private addGeos(p: THREE.Object3D, g: Geos) {
    for (const k of ['solid', 'glass', 'glow', 'leaf'] as const) if (g[k]) p.add(new THREE.Mesh(g[k]!, MATS[k]));
  }
  heightTexture(): THREE.DataTexture {
    const n = (N + 1) / 2, d = new Uint16Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = THREE.DataUtils.toHalfFloat(this.t.heights[j * 2 * N + i * 2]);
    const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }

  /** Baut höchstens `budget` Abschnitte neu, die nächsten zuerst. Gibt offene Arbeit zurück. */
  update(px: number, pz: number, budget: number): number {
    const V = this.quality.view, R = Math.ceil(V / CHUNK) + 1, cx0 = Math.floor(px / CHUNK), cz0 = Math.floor(pz / CHUNK), M = EXT / CHUNK;
    const todo: { d: number; f: () => void }[] = [], seen = new Set<string>();
    for (let cz = Math.max(-M, cz0 - R); cz <= Math.min(M - 1, cz0 + R); cz++) for (let cx = Math.max(-M, cx0 - R); cx <= Math.min(M - 1, cx0 + R); cx++) {
      const d = Math.hypot(Math.max(0, Math.abs((cx + 0.5) * CHUNK - px) - 50), Math.max(0, Math.abs((cz + 0.5) * CHUNK - pz) - 50));
      if (d > V + 40) continue;
      const k = `${cx},${cz}`; seen.add(k);
      let c = this.chunks.get(k); if (!c) this.chunks.set(k, (c = { cx, cz, lod: 0, ground: null, nodes: null, nodeLod: 0 }));
      const lod = d < 170 ? STEP : d < 420 ? 4 : 10, nl = d < 60 ? 1 : d < this.quality.tree ? 2 : 3;
      if (c.lod !== lod) todo.push({ d, f: () => this.setGround(c, lod) });
      if (c.nodeLod !== nl) todo.push({ d: d + 1, f: () => this.setNodes(c, nl) });
    }
    for (const [k, c] of this.chunks) if (!seen.has(k)) { this.drop(c.ground); this.dropNodes(c); this.chunks.delete(k); }
    todo.sort((a, b) => a.d - b.d).slice(0, budget).forEach(x => x.f());
    for (const c of this.chunks.values()) if (c.cells) for (const q of c.cells) { const d = Math.hypot(q.x - px, q.z - pz), n = d < (q.near.visible ? 38 : 34); q.near.visible = n; q.mid.visible = !n; }
    this.plantGrass(px, pz);
    return Math.max(0, todo.length - budget);
  }
  private drop(m: THREE.Mesh | null) { if (m) { this.group.remove(m); m.geometry.dispose(); } }
  private setGround(c: Chunk, lod: number) {
    this.drop(c.ground); c.lod = lod;
    const m = new THREE.Mesh(chunkGeo(this.t, c.cx, c.cz, lod), this.groundMat);
    m.receiveShadow = true; m.castShadow = lod === STEP; this.group.add(m); c.ground = m;
  }
  private dropNodes(c: Chunk) { if (c.nodes) { this.group.remove(c.nodes); c.nodes.traverse(m => { if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose(); }); c.nodes = null; c.cells = undefined; } }
  private setNodes(c: Chunk, lod: number) {
    this.dropNodes(c); c.nodeLod = lod;
    const by = new Map<NodeType, WNode[]>();
    for (const n of this.field.chunk(c.cx, c.cz)) {
      const d = nodeDef(n.type); if (lod === 3 ? !d.tree : lod === 2 ? !d.tree && !d.solid : false) continue;
      const l = by.get(n.type); if (l) l.push(n); else by.set(n.type, [n]);
    }
    const g = new THREE.Group();
    const put = (p: THREE.Group, type: NodeType, list: WNode[], geos: Geos, cast: boolean, leafCast = cast) => {
      const plant = nodeDef(type).tree || nodeDef(type).tool === 'hand';
      for (const k of ['solid', 'glow', 'leaf'] as const) {
        if (!geos[k]) continue;
        const m = new THREE.InstancedMesh(geos[k]!, k === 'glow' ? MATS.glow : k === 'leaf' ? MATS.leaf : plant ? MATS.plant : MATS.solid, list.length);
        list.forEach((n, i) => m.setMatrixAt(i, nodeMatrix(n))); m.castShadow = k === 'leaf' ? leafCast : cast; m.receiveShadow = lod < 3; m.computeBoundingSphere(); p.add(m);
      }
    };
    if (c.cells) c.cells = undefined;
    if (lod !== 1) for (const [type, list] of by) put(g, type, list, lod === 3 ? this.far.get(type)! : this.mid.get(type)!, false);
    else {
      const cells = new Map<string, Map<NodeType, WNode[]>>(); c.cells = [];
      for (const [type, list] of by) for (const n of list) { const k = `${Math.floor(n.x / 25)},${Math.floor(n.z / 25)}`; let q = cells.get(k); if (!q) cells.set(k, (q = new Map())); const l = q.get(type); if (l) l.push(n); else q.set(type, [n]); }
      for (const [k, q] of cells) { const [i, j] = k.split(',').map(Number), near = new THREE.Group(), mid = new THREE.Group(); near.visible = false;
        for (const [type, list] of q) { if (!nodeDef(type).tree) { put(g, type, list, this.near.get(type)!, true); continue; } put(near, type, list, this.near.get(type)!, true, false); put(mid, type, list, this.mid.get(type)!, true, false);
          const sh = this.shade.get(type)!.leaf; if (sh) { const m = new THREE.InstancedMesh(sh, SHADE, list.length); list.forEach((n, i) => m.setMatrixAt(i, nodeMatrix(n))); m.castShadow = true; m.computeBoundingSphere(); g.add(m); } }
        g.add(near, mid); c.cells.push({ x: i * 25 + 12.5, z: j * 25 + 12.5, near, mid }); }
    }
    this.group.add(g); c.nodes = g;
  }
  refresh(key: string) { const c = this.chunks.get(key); if (c && c.nodeLod) this.setNodes(c, c.nodeLod); }
  rebuild() { for (const c of this.chunks.values()) { c.lod = 0; c.nodeLod = 0; } this.grassAt.x = 1e9; }

  /** Baum fällt sichtbar um; Felsen sinken weg. */
  fell(n: WNode, from: THREE.Vector3) {
    const g = new THREE.Group(); this.addGeos(g, this.near.get(n.type)!); nodeMatrix(n).decompose(g.position, g.quaternion, g.scale);
    const a = new THREE.Vector3(n.z - from.z, 0, -(n.x - from.x)).normalize(); this.group.add(g);
    this.falling.push({ m: g, t: 0, axis: nodeDef(n.type).tree ? a : new THREE.Vector3(), y: n.y });
  }
  animate(dt: number, eye: THREE.Vector3) {
    this.smokeT += dt; this.smoke.forEach((m, i) => { const f = (this.smokeT * 0.022 + i / this.smoke.length) % 1; m.position.set(this.vent.x + f * 46 + Math.sin(i * 2.4) * 5, this.vent.y + f * 95, this.vent.z + f * 16 + Math.cos(i * 1.7) * 5); m.scale.setScalar(5 + f * 17); m.lookAt(eye); m.rotateZ(i + f * 1.5); (m.material as THREE.MeshLambertMaterial).opacity = 0.42 * Math.min(1, f * 8) * (1 - f) * Math.max(0, Math.min(1, (m.position.distanceTo(eye) - m.scale.x * 1.4) / 40)); m.visible = (m.material as THREE.Material).opacity > 0.01; });
    for (const f of this.falling) {
      f.t += dt;
      if (f.axis.lengthSq()) { if (f.t < 1.3) f.m.rotateOnWorldAxis(f.axis, dt * Math.min(2.6, f.t * 2.4)); else f.m.position.y -= dt * 1.5; } else f.m.scale.multiplyScalar(1 - Math.min(0.9, dt * 6));
      if (f.t > (f.axis.lengthSq() ? 2.6 : 0.6)) this.group.remove(f.m);
    }
    this.falling = this.falling.filter(f => f.m.parent);
  }

  private mask: (x: number, z: number) => (x: number, z: number) => boolean = () => () => false;
  /** Der Filter wird einmal je Bepflanzung für die Umgebung vorbereitet. */
  setGrassFilter(f: (x: number, z: number) => (x: number, z: number) => boolean) { this.mask = f; }
  replant() { this.grassAt.x = 1e9; }
  private tiles = new Map<string, { x: number; z: number; g: THREE.InstancedMesh; f: THREE.InstancedMesh; n: number }>();
  private plantGrass(px: number, pz: number) {
    const T = 12, R = 60, max = this.quality.grass;
    if (this.grassAt.x > 1e8) { this.grassAt.x = 0; for (const t of this.tiles.values()) { this.group.remove(t.g, t.f); t.g.dispose(); t.f.dispose(); } this.tiles.clear(); }
    if (!max) return; const want: [number, number, number][] = [], i0 = Math.floor(px / T), j0 = Math.floor(pz / T), w = Math.ceil(R / T);
    for (let j = j0 - w; j <= j0 + w; j++) for (let i = i0 - w; i <= i0 + w; i++) { const d = Math.hypot((i + 0.5) * T - px, (j + 0.5) * T - pz); if (d < R && !this.tiles.has(`${i},${j}`)) want.push([d, i, j]); }
    want.sort((a, b) => a[0] - b[0]); for (const [, i, j] of want.slice(0, this.tiles.size < 40 ? 99 : 1)) this.tiles.set(`${i},${j}`, this.tile(i, j, T));
    for (const [k, t] of this.tiles) { const d = Math.hypot(t.x - px, t.z - pz); if (d > R + T) { this.group.remove(t.g, t.f); t.g.dispose(); t.f.dispose(); this.tiles.delete(k); continue; } t.g.count = Math.round(t.n * Math.min(1, 17 / Math.max(1, d - 6)) * (max > 8000 ? 1 : 0.62)); t.g.visible = t.g.count > 0 && d < R; t.f.visible = t.f.count > 0 && d < R; }
  }
  private tile(ti: number, tj: number, T: number) {
    const S = 0.37, x0 = ti * T, z0 = tj * T, cx = x0 + T / 2, cz = z0 + T / 2, hidden = this.mask(cx, cz), pois = this.t.pois.filter(q => Math.hypot(q.x - cx, q.z - cz) < 24), W = Math.ceil(T / S), G: [number, THREE.Matrix4, THREE.Color][] = [], F: [THREE.Matrix4, number][] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const h = hash(this.t.seed, ti * W + i, tj * W + j), r = (h % 1000) / 1000, x = x0 + (i + ((h >> 10) & 255) / 256) * S, z = z0 + (j + ((h >>> 18) & 255) / 256) * S, y = this.t.height(x, z); if (y < 2.3 || y > SNOW - 6) continue;
      const b = this.t.biome(x, z, y), dens = b === 'meadow' || b === 'blossom' ? 1 : b === 'pine' ? 0.45 : b === 'fungus' ? 0.55 : b === 'volcano' || b === 'ice' ? 0 : 0.75; if (r > dens || !dens || hidden(x, z) || pois.some(p => Math.hypot(p.x - x, p.z - z) < CLEAR[p.kind])) continue;
      const sl = this.t.slope(x, z); if (sl > 0.7) continue; const k = 0.7 + ((h >> 5) & 31) / 45, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.02, z), q.setFromAxisAngle(up, r * 40), new THREE.Vector3(k, k * 0.95, k));
      if (b !== 'pine' && ((h >> 12) & 63) < (b === 'blossom' ? 6 : b === 'meadow' ? 2 : 1) && (h & 3)) F.push([m, (b === 'blossom' ? [0xf7b9ca, 0xffffff, 0xf08fa9, 0xffd6e0] : b === 'fungus' ? [0x9ff5e2, 0xc9a8f0, 0x9ff5e2, 0xffffff] : [0xffe27a, 0xff9d8f, 0xd3b2f0, 0xffffff])[(h >> 7) & 3]]);
      else G.push([hash(5, ti * W + i, tj * W + j), m, groundColor(this.t, x, z, y, sl, new THREE.Color()).multiplyScalar((b === 'fungus' ? 1.25 : 0.82) + ((h >> 9) & 15) / 60)]);
    }
    G.sort((a, b) => a[0] - b[0]); const g = new THREE.InstancedMesh(this.grass.geometry, MATS.grass, Math.max(1, G.length)), f = new THREE.InstancedMesh(this.flowers.geometry, MATS.grass, Math.max(1, F.length)); g.setColorAt(0, tmp.set(1, 1, 1)); f.setColorAt(0, tmp);
    G.forEach(([, m, c], i) => { g.setMatrixAt(i, m); g.setColorAt(i, c); }); F.forEach(([m, c], i) => { f.setMatrixAt(i, m); f.setColorAt(i, tmp.setHex(c)); }); g.count = G.length; f.count = F.length;
    for (const m of [g, f]) { m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); } return { x: cx, z: cz, g, f, n: G.length };
  }
}
/** Grasbüschel aus gebogenen Halmen, unten dunkel, oben hell. */
function tuft(): THREE.BufferGeometry {
  const v: number[] = [], c: number[] = [], n: number[] = [], ix: number[] = [], r = rng(5);
  for (let i = 0; i < 17; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.34, x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * 6.28, h = 0.17 + r() * 0.2, w = 0.008 + r() * 0.006, le = 0.05 + r() * 0.13, o = v.length / 3, dry = r() < 0.08, k = 0.85 + r() * 0.3;
    for (const [t, q] of [[0, 1], [0.55, 0.8]]) for (const s of [-1, 1]) v.push(x + Math.cos(b) * w * q * s - Math.sin(b) * le * t * t, h * t, z + Math.sin(b) * w * q * s + Math.cos(b) * le * t * t); v.push(x - Math.sin(b) * le, h * 0.97, z + Math.cos(b) * le);
    for (const t of [0.36, 0.36, 0.8, 0.8, 1.2]) { const f = t * k; c.push(f * (dry ? 1.6 : 1), f, f * (dry ? 1.5 : 1)); n.push(Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25); } ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
}
/** Weicher Rauchballen. */
function puffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), r = rng(8); c.width = c.height = 128; const x = c.getContext('2d')!;
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 34, X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, R = 14 + r() * 14, k = (205 + r() * 50) | 0, g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(${k},${k},${k},.42)`); g.addColorStop(1, `rgba(${k},${k},${k},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function groundShader(m: THREE.MeshLambertMaterial) {
  m.customProgramCacheKey = () => 'boden3'; m.onBeforeCompile = s => { s.uniforms.uWave = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uWave; float gH=0.;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
      { float D=length(vViewPosition), near=1.-smoothstep(12.,60.,D), gr=smoothstep(1.95,2.5,diffuseColor.g/max(diffuseColor.b,.001)); float a=f3(vW*.07),b=f3(vW*.9),c=near>0.?f3(vW*11.):.5;
        vec3 g=diffuseColor.rgb*mix(.5,.6,smoothstep(20.,70.,D))*(.55+a*.55+b*.35)*(.72+c*.56); g=mix(g,g*vec3(1.35,1.08,.8),smoothstep(.5,.68,a)*.55);
        vec3 o=diffuseColor.rgb*(.72+b*.3+c*.26); diffuseColor.rgb=mix(o,g,gr); float rip=sin(vW.x*3.2+vW.z*1.6+f3(vW*.5)*11.)*.5+.5; if(vW.y<-.3){ vec2 k=vW.xz*.85; float q=sin(k.x+sin(k.y*1.3+uWave*.9))+sin(k.y*1.1+sin(k.x*1.2-uWave*.7)); diffuseColor.rgb*=1.+1.1*pow(1.-abs(q)*.5,5.)*smoothstep(-17.,-1.,vW.y)*smoothstep(-.3,-1.,vW.y); } gH=near*mix(c*.03+rip*.012*step(abs(vW.y-1.2),1.2),c*.05,gr); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(gH!=0.) normal=bumpN(normal,vViewPosition,gH);'); };
}
/** Radius ohne Gras rund um Orte mit festem Boden. */
const CLEAR: Record<PoiKind, number> = { ruin: 0, circle: 2.6, tower: 4, camp: 0, shrine: 4.8, forge: 4.6, wreck: 0, sunken: 0, igloo: 3.2, mushhouse: 3.2 };
const Y = new THREE.Vector3(0, 1, 0);
function nodeMatrix(n: WNode): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(n.x, n.y - 0.03, n.z), new THREE.Quaternion().setFromAxisAngle(Y, n.yaw), new THREE.Vector3(n.s, n.s, n.s));
}
