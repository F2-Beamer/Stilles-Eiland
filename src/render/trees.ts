import * as THREE from 'three';
import { rng } from '../core/noise';
import { nodeModel, type Part } from '../core/parts';
import { nodeDef, type NodeType } from '../core/nodes';
import { build, join, type Geos } from './geo';
/** TEST Mittelweg: Bäume und Büsche mit Blattwerk statt Klumpen. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
type Card = { p: THREE.Vector3; q: THREE.Quaternion; w: number; h: number; c: THREE.Vector3; k: THREE.Color; needle?: boolean };
let atlas: THREE.DataTexture | null = null;
/** Links Laubbüschel, rechts Nadelzweig. Heller Grauton, gefärbt wird je Baumart. */
export function leafAtlas(): THREE.DataTexture {
  if (atlas) return atlas; const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true })!, r = rng(11);
  const leaf = (x: number, y: number, a: number, l: number, v: number) => { c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(-l * 0.3, 0, l * 0.3, 0), s = (q: number) => { const k = Math.min(255, 255 * v * q) | 0; return `rgb(${k},${k},${k})`; }; g.addColorStop(0, s(0.72)); g.addColorStop(0.49, s(0.98)); g.addColorStop(0.51, s(0.8)); g.addColorStop(1, s(0.9)); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 0.46, -l * 0.25, l * 0.36, -l * 0.75, 0, -l); c.bezierCurveTo(-l * 0.36, -l * 0.75, -l * 0.46, -l * 0.25, 0, 0); c.fill(); c.restore(); };
  for (let i = 0; i < 44; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 170; leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + 1.57 + (r() - 0.5) * 1.6, 56 + r() * 26, 0.6 + r() * 0.4); }
  c.lineCap = 'round'; const twig = (x: number, y: number, a: number, l: number) => { c.strokeStyle = '#6b6b6b'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); for (let i = 0; i < l; i++) { const t = i / l, b = a + (i % 2 ? 1 : -1) * (0.7 + r() * 0.35), q = 27 * (1.05 - t * 0.5), k = (130 + r() * 125) | 0, X = x + Math.cos(a) * l * t, Y = y + Math.sin(a) * l * t; c.strokeStyle = `rgb(${k},${k},${k})`; c.lineWidth = 5; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(b) * q, Y + Math.sin(b) * q); c.stroke(); } };
  twig(768, 505, -1.57, 480); for (let i = 0; i < 11; i++) { const t = i / 11, y = 470 - t * 420, l = 205 * (1 - t * 0.8); twig(768, y, -0.62, l); twig(768, y, -2.52, l); }
  const d = c.getImageData(0, 0, W, H).data, o = new Uint8Array(d.length); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; for (let k = 0; k < 3; k++) o[i + k] = a > 8 ? d[i + k] : 175; o[i + 3] = a; }
  atlas = new THREE.DataTexture(o, W, H, THREE.RGBAFormat); atlas.colorSpace = THREE.SRGBColorSpace; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 8; atlas.needsUpdate = true; return atlas;
}
function cards(l: Card[]): THREE.BufferGeometry {
  const n = l.length, v = new Float32Array(n * 12), no = new Float32Array(n * 12), u = new Float32Array(n * 8), co = new Float32Array(n * 12), ix: number[] = [], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  l.forEach((k, i) => { C.forEach(([a, b], j) => { const q = V(a * k.w, (k.needle ? b + 1 : b) * k.h, k.needle ? -k.w * 0.22 : 0).applyQuaternion(k.q).add(k.p), m = q.clone().sub(k.c).normalize(), o = i * 12 + j * 3; v.set([q.x, q.y, q.z], o); no.set([m.x, m.y, m.z], o); co.set([k.k.r, k.k.g, k.k.b], o); u.set([(k.needle ? 0.5 : 0) + (a + 1) / 4, (1 - b) / 2], i * 8 + j * 2); }); const s = i * 4; ix.push(s, s + 1, s + 2, s, s + 2, s + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(co, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}
function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, c: number, kind: number, seg: number): THREE.BufferGeometry {
  const d = b.clone().sub(a), L = d.length() + rb * 0.5, g = new THREE.CylinderGeometry(rb, ra, L, seg, 1, true).toNonIndexed(); g.deleteAttribute('uv'); g.translate(0, L / 2, 0);
  const p = g.attributes.position, t = new Float32Array(p.count * 4), k = new Float32Array(p.count * 3), q = new THREE.Color(c); for (let i = 0; i < p.count; i++) { t.set([p.getY(i) + a.y, p.getX(i), p.getZ(i), kind + 0.3], i * 4); k.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('aT', new THREE.BufferAttribute(t, 4)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z); return g;
}
const rq = (r: () => number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28));
const LEAFY: Partial<Record<NodeType, { bark: number; kind: number; trunk: number; r: number; wide: number; size: number; a: number; b: number }>> = {
  oak: { bark: 0x8a6a4c, kind: 6, trunk: 2.5, r: 0.25, wide: 0.8, size: 0.95, a: 0x76a838, b: 0x9cc552 }, birch: { bark: 0xe8e4da, kind: 7, trunk: 3.3, r: 0.14, wide: 0.55, size: 0.95, a: 0x96c04c, b: 0xbcd86a },
  maple: { bark: 0x7d5e4a, kind: 6, trunk: 2.4, r: 0.23, wide: 0.78, size: 0.92, a: 0xd8641c, b: 0xf0a030 }, appletree: { bark: 0x85654a, kind: 6, trunk: 1.8, r: 0.2, wide: 0.9, size: 0.74, a: 0x7cab40, b: 0xa0c458 },
  cherry: { bark: 0x6e4e44, kind: 6, trunk: 2.1, r: 0.21, wide: 0.9, size: 0.88, a: 0xf2a2ba, b: 0xffd6e2 },
};
/** lod 0 nah, 1 mittel, 2 fern, 3 nur Schatten */
export function nodeGeos(t: NodeType, lod: 0 | 1 | 2 | 3): Geos {
  if (lod === 3 && !LEAFY[t]) lod = 2;
  const L = LEAFY[t], r = rng(t.length * 97 + t.charCodeAt(0)), none = { solid: null, glass: null, glow: null };
  if (L) {
    const wood: THREE.BufferGeometry[] = [], tips: THREE.Vector3[] = [], z = L.size;
    const grow = (p: THREE.Vector3, d: THREE.Vector3, l: number, rad: number, lv: number) => {
      const m = p.clone().addScaledVector(d, l * 0.5).add(V((r() - 0.5) * l * 0.13, 0, (r() - 0.5) * l * 0.13)), e = m.clone().addScaledVector(d, l * 0.5).add(V((r() - 0.5) * l * 0.16, l * 0.04, (r() - 0.5) * l * 0.16));
      const show = lod === 0 ? lv < 4 : lod === 1 ? lv < 2 : lv < 1; if (show) { const s = lod ? 5 : lv ? 6 : 10; wood.push(limb(p, m, rad, rad * 0.84, L.bark, L.kind, s), limb(m, e, rad * 0.84, rad * 0.66, L.bark, L.kind, s)); }
      if (lv > 1) tips.push(e, m); if (lv >= 3) return; const n = lv ? 3 : 6;
      for (let i = 0; i < n; i++) { const a = (i + r() * 0.6) / n * 6.283 + lv, sp = (lv ? 0.72 : 0.9) * L.wide; grow(!lv && i > 3 ? m.clone().lerp(e, 0.55) : e, d.clone().multiplyScalar(0.72).add(V(Math.cos(a) * sp, lv ? 0.22 : 0.3, Math.sin(a) * sp)).normalize(), (lv ? l * 0.7 : 1.42) * (0.9 + r() * 0.2), rad * 0.55, lv + 1); }
    };
    grow(V(0, -0.15, 0), V(0.05, 1, 0.03).normalize(), L.trunk, L.r, 0); if (!lod) for (let i = 0; i < 6; i++) { const a = i * 1.05; wood.push(limb(V(Math.cos(a) * L.r * 2, -0.2, Math.sin(a) * L.r * 2), V(Math.cos(a) * L.r * 0.3, 0.55, Math.sin(a) * L.r * 0.3), L.r * 0.42, L.r * 0.55, L.bark, L.kind, 6)); }
    const mid = tips.reduce((s, q) => s.add(q), V()).divideScalar(tips.length), all: Card[] = [], A = new THREE.Color(L.a), B = new THREE.Color(L.b);
    for (const p0 of tips) for (let i = 0; i < 11; i++) { const p = p0.clone().add(V((r() - 0.5) * 1.35, (r() - 0.36) * 1.5, (r() - 0.5) * 1.35)), dd = p.distanceTo(mid), f = Math.max(0.3, Math.min(1.05, 0.34 + dd * 0.24 + (p.y - mid.y) * 0.16)), s = 0.3 + r() * 0.15; all.push({ p, q: rq(r), w: s, h: s, c: mid.clone().add(V(0, -0.9, 0)).lerp(p0, 0.3), k: A.clone().lerp(B, r()).multiplyScalar(f * 1.45) }); }
    const keep = lod === 0 ? 1 : lod === 1 ? 0.17 : lod === 2 ? 0.045 : 0.05, grow2 = lod === 0 ? 1 : lod === 1 ? 2.1 : lod === 2 ? 3.4 : 2.3; const cs = all.filter(() => r() < keep).map(k => ({ ...k, w: k.w * grow2, h: k.h * grow2 }));
    if (t === 'appletree' && lod < 2) for (let i = 0; i < 16; i++) { const p = tips[(r() * tips.length) | 0], g = build([{ s: 'ball', p: [p.x * 1.12, p.y - 0.3 - r() * 0.3, p.z * 1.12], d: [0.24, 0.23, 0.24], c: 0xc8281e }]).solid!; wood.push(g); }
    const solid = join(wood), leaf = cards(cs); for (const g of [solid, leaf]) { g.scale(z, z, z); g.computeBoundingSphere(); } return { ...none, solid, leaf };
  }
  if (t === 'pine') {
    const T = 8, cs: Card[] = [], st = lod === 0 ? 0.27 : lod === 1 ? 0.4 : 1; for (let y = 1; y < T - 0.1; y += st) { const f = 1 - y / T, l = 0.3 + f * 2.25, n = Math.round((lod === 0 ? 5 : lod === 1 ? 4 : 3) + f * (lod === 0 ? 5 : lod === 1 ? 3 : 2)); for (let i = 0; i < n; i++) { const a = (i + r() * 0.7) / n * 6.283 + y * 3, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.72 - 0.5 * (1 - f) + r() * 0.15, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, a)), c = 0.72 + r() * 0.5; cs.push({ p: V(0, y + r() * 0.15, 0), q, w: l * (lod === 0 ? 0.42 : lod === 1 ? 0.55 : 0.8), h: l * 0.5 * (0.85 + r() * 0.3), c: V(0, y - 1.2, 0), k: new THREE.Color(0x5f9c5c).multiplyScalar(c * 1.35), needle: true }); } }
    return { ...none, solid: join([limb(V(0, -0.2, 0), V(0, T, 0), 0.21, 0.02, 0x7a5a42, 6, lod ? 5 : 9), ...(lod ? [limb(V(0, 1.4, 0), V(0, T - 0.6, 0), lod === 1 ? 0.95 : 1.4, 0.05, lod === 1 ? 0x44744a : 0x3f7046, 0, 7)] : [])]), leaf: cards(cs) };
  }
  if (t === 'palm' || t === 'cocopalm') {
    const base = build(nodeModel(t, lod === 2).filter(p => p.s !== 'box').map(p => ({ ...p, n: p.s === 'cyl' && lod < 2 ? 10 : p.n })), 3), v: number[] = [], no: number[] = [], u: number[] = [], co: number[] = [], ix: number[] = [], n = lod === 0 ? 15 : lod === 1 ? 10 : 7, S = lod === 0 ? 7 : 4;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.3, el = 0.75 - (i % 3) * 0.4 + r() * 0.15, l = 2.5 + r() * 0.5, k = new THREE.Color(i % 2 ? 0x7fae44 : 0x9cc456).multiplyScalar(0.8 + r() * 0.25); let x = 0, y = 0, e = el; const o = v.length / 3; for (let s = 0; s <= S; s++) { const f = s / S, w = 0.46; for (const q of [-1, 1]) { v.push(0.75 + Math.cos(a) * x - Math.sin(a) * q * w, 4.8 + y - 0.1, Math.sin(a) * x + Math.cos(a) * q * w); no.push(Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4); u.push(0.75 + q * 0.245, 0.99 - f * 0.97); co.push(k.r, k.g, k.b); } if (s < S) { const b = o + s * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } x += Math.cos(e) * l / S; y += Math.sin(e) * l / S; e -= 1.9 / S; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.setIndex(ix); g.computeBoundingSphere(); return { ...base, leaf: g };
  }
  const parts = nodeModel(t, lod === 2 && !!nodeDef(t).tree);
  if (t === 'berrybush') { const big = parts.filter(p => p.d[0] > 0.6), cs: Card[] = []; for (let i = 0; i < 230; i++) { const p: Part = big[r() < 0.7 ? 0 : 1], n = V(r() - 0.5, r() - 0.3, r() - 0.5).normalize(), f = 0.6 + r() * 0.4, q = V(p.p[0] + n.x * p.d[0] * 0.5 * f, Math.max(0.05, p.p[1] + n.y * p.d[1] * 0.5 * f), p.p[2] + n.z * p.d[2] * 0.5 * f), s = 0.13 + r() * 0.06; cs.push({ p: q, q: rq(r), w: s, h: s, c: V(p.p[0], 0, p.p[2]), k: new THREE.Color(r() < 0.5 ? 0x5f9440 : 0x7fb04e).multiplyScalar(0.5 + f * 0.5 + q.y * 0.4) }); } return { ...build(parts.filter(p => p.d[0] < 0.6).map(p => ({ ...p, p: [p.p[0] * 1.12, p.p[1] * 1.1, p.p[2] * 1.12] as [number, number, number] })), 3), leaf: cards(cs) }; }
  if (t === 'obsidian') return build(parts.map(p => (p.s === 'rock' ? { ...p, n: 0 } : p)), 3);
  if (t === 'bigshroom' && lod < 2) return build(parts.map(p => (p.s === 'cyl' ? { ...p, n: lod ? 14 : 26 } : p)), 3);
  return build(parts, 3);
}
