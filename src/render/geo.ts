import * as THREE from 'three';
import type { Part } from '../core/parts';
import { rng } from '../core/noise';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { kindOf, surface, sunU, NOISE } from './surface';

export interface Geos { solid: THREE.BufferGeometry | null; glass: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null; leaf?: THREE.BufferGeometry | null }

function shape(p: Part, r: () => number): THREE.BufferGeometry {
  let g: THREE.BufferGeometry;
  switch (p.s) {
    case 'box': g = new THREE.BoxGeometry(1, 1, 1); break;
    case 'soft': {
      // Rundliche Form in den Maßen eines Quaders, für Tierkörper.
      g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5); const a = g.attributes.position, h = p.d.map(q => q / 2), rad = Math.min(...h) * 0.96;
      for (let i = 0; i < a.count; i++) { const q = [a.getX(i) * p.d[0], a.getY(i) * p.d[1], a.getZ(i) * p.d[2]], c = q.map((v, k) => Math.max(-h[k] + rad, Math.min(h[k] - rad, v))), n = q.map((v, k) => v - c[k]), l = Math.hypot(...n) || 1; a.setXYZ(i, (c[0] + n[0] / l * rad) / p.d[0], (c[1] + n[1] / l * rad) / p.d[1], (c[2] + n[2] / l * rad) / p.d[2]); }
      break;
    }
    case 'loft': {
      const R = p.rings!, n = p.n ?? 10, q = p.q ?? 1, j = p.j ?? 0, pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), q), v: number[] = [];
      const pts = R.map(([x, y, w, z, bulge = 0], i) => {
        const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
        return Array.from({ length: n }, (_, k) => { const t = ((k + 0.5) / n) * Math.PI * 2, u = pw(Math.cos(t)), o = u * w, f = bulge * (1 - u * u), e = () => (r() - 0.5) * 2 * j; return [x + tx * f - ty * o + e(), y + ty * f + tx * o + e(), pw(Math.sin(t)) * z + e() * Math.min(1, z * 30)]; });
      });
      const mid = (c: number[][]) => [0, 1, 2].map(k => c.reduce((s, m) => s + m[k], 0) / n);
      for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n, a = pts[i][k], b = pts[i][m], c = pts[i + 1][k], d = pts[i + 1][m]; v.push(...a, ...b, ...c, ...b, ...d, ...c); }
      const A = pts[0], Z = pts[R.length - 1], am = mid(A), zm = mid(Z);
      for (let k = 0; k < n; k++) { const m = (k + 1) % n; v.push(...am, ...A[m], ...A[k], ...zm, ...Z[k], ...Z[m]); }
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.scale(...p.d); return g;
    }
    case 'cyl': g = new THREE.CylinderGeometry(0.5 * (p.t ?? 1), 0.5, 1, p.n ?? 8); break;
    case 'gem': g = new THREE.CylinderGeometry(0.5, 0.35, 0.7, 6); g.translate(0, -0.15, 0); break;
    case 'prism': {
      const v: number[] = [], [, dy, dz] = p.d;
      for (const [a, b, c] of p.v!) {
        const low = (q: number[]) => [q[0], q[1] - dy, q[2] - dz], A = low(a), B = low(b), C = low(c);
        v.push(...a, ...b, ...c, ...A, ...C, ...B);
        for (const [q, w, Q, W] of [[a, b, A, B], [b, c, B, C], [c, a, C, A]]) v.push(...q, ...Q, ...w, ...w, ...Q, ...W);
      }
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      return g;
    }
    default: g = new THREE.IcosahedronGeometry(0.5, p.s === 'rock' ? p.n ?? 3 : p.n ?? 1);
  }
  if (g.index) g = g.toNonIndexed();
  if (p.s === 'gem') { const t = new THREE.ConeGeometry(0.5, 0.3, 6).toNonIndexed(); t.translate(0, 0.35, 0); g = join([g, t]); }
  if (p.s === 'rock') {
    const a = g.attributes.position as THREE.BufferAttribute, o = [r() * 9, r() * 9, r() * 9], w = (x: number, y: number, z: number) => Math.sin(x * 4.1 + o[0] + Math.sin(z * 3 + o[1])) * 0.1 + Math.sin(y * 5.3 + o[1] + x * 2) * 0.08 + Math.sin(z * 4.7 + o[2] + y * 3) * 0.1 + Math.sin((x + z) * 11 + o[0]) * 0.03;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), f = 1 + w(x * 1.4, y * 1.4, z * 1.4); a.setXYZ(i, x * f, y * f, z * f); }
  } else if (p.s === 'ball' && p.n !== 0) {
    // Gleiche Ecken gleich verschieben, damit keine Risse entstehen.
    const a = g.attributes.position as THREE.BufferAttribute, seen = new Map<string, number>(), k = 0.1;
    for (let i = 0; i < a.count; i++) {
      const key = [a.getX(i), a.getY(i), a.getZ(i)].map(q => q.toFixed(3)).join();
      let f = seen.get(key);
      if (f === undefined) seen.set(key, (f = 1 + (r() - 0.5) * k * 2));
      a.setXYZ(i, a.getX(i) * f, a.getY(i) * f, a.getZ(i) * f);
    }
  }
  g.scale(p.d[0], p.d[1], p.d[2]);
  return g;
}

export function join(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'aT']) {
    if (!gs[0].attributes[name]) continue;
    const n = gs.reduce((s, g) => s + g.attributes[name].array.length, 0), a = new Float32Array(n);
    let o = 0; const size = gs[0].attributes[name].itemSize;
    for (const g of gs) { a.set(g.attributes[name].array as Float32Array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  return out;
}

const longest = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); const s = g.boundingBox!.getSize(new THREE.Vector3()).toArray(); return s.indexOf(Math.max(...s)); };
const euler = new THREE.Euler(), mat = new THREE.Matrix4(), col = new THREE.Color();
export function build(parts: Part[], seed = 1): Geos {
  const r = rng(seed), by: Record<string, THREE.BufferGeometry[]> = { solid: [], glass: [], glow: [] };
  for (const p of parts) {
    let g = shape(p, r); g.deleteAttribute('uv');
    if (p.s === 'box' || (p.s === 'rock' && p.n === 0) || p.s === 'prism' || p.s === 'gem') g.computeVertexNormals(); else { g.deleteAttribute('normal'); g = toCreasedNormals(g, p.s === 'loft' ? (p.j ? 0.15 : 0.6) : p.s === 'cyl' ? 1.1 : 1.5); }
    { const a = g.attributes.position, t = new Float32Array(a.count * 4), ax = p.s === 'loft' ? longest(g) : p.s === 'prism' || p.s === 'rock' ? 0 : p.d.indexOf(Math.max(...p.d)), w = (p.k ?? kindOf(p.c)) + r() * 0.9; for (let i = 0; i < a.count; i++) { const q = [a.getX(i), a.getY(i), a.getZ(i)]; t.set([q[ax], q[(ax + 1) % 3], q[(ax + 2) % 3], w], i * 4); } g.setAttribute('aT', new THREE.BufferAttribute(t, 4)); }
    if (p.r) g.applyMatrix4(mat.makeRotationFromEuler(euler.set(p.r[0], p.r[1], p.r[2], 'YXZ')));
    g.translate(p.p[0], p.p[1], p.p[2]);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      // Jede Fläche minimal anders hell: das belebt die Low-Poly-Formen.
      const f = p.m ? 1 : 0.95 + r() * 0.1;
      col.setHex(p.c);
      for (let k = 0; k < 3; k++) { c[(i + k) * 3] = col.r * f; c[(i + k) * 3 + 1] = col.g * f; c[(i + k) * 3 + 2] = col.b * f; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    by[p.m ?? 'solid'].push(g);
  }
  const fin = (l: THREE.BufferGeometry[]) => { if (!l.length) return null; const g = join(l); g.computeBoundingSphere(); return g; };
  return { solid: fin(by.solid), glass: fin(by.glass), glow: fin(by.glow) };
}

export const wind = { value: 0 };
export const MATS = {
  solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  plant: new THREE.MeshLambertMaterial({ vertexColors: true }),
  leaf: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }),
  grass: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
};
MATS.solid.onBeforeCompile = s => surface(s); MATS.solid.customProgramCacheKey = () => 'solid3';
function sway(m: THREE.Material, amount: string, thin = 0) {
  m.customProgramCacheKey = () => 'sway' + amount + thin;
  m.onBeforeCompile = s => {
    if (!thin) surface(s); else {
      s.uniforms.uSD = sunU.dir; s.uniforms.uSC = sunU.col;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTint;').replace('#include <project_vertex>', '#include <project_vertex>\nvTint=.5;\n#ifdef USE_INSTANCING\nvTint=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSD,uSC; varying float vTint;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.82,.9,.8),vec3(1.12,1.04,.95),vTint);\n#ifdef USE_MAP\n{ vec2 dx=dFdx(vMapUv)*vec2(1024.,512.),dy=dFdy(vMapUv)*vec2(1024.,512.); diffuseColor.a*=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*.42; }\n#endif')
        .replace('#include <opaque_fragment>', `float bk=pow(max(dot(normalize(vViewPosition),-normalize((viewMatrix*vec4(uSD,0.)).xyz)),0.),2.5); outgoingLight+=diffuseColor.rgb*uSC*(.13+bk*${thin.toFixed(2)});\n#include <opaque_fragment>`);
    }
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .17;
        float am = ${amount};
        ${thin === 0.4 ? 'float gd=distance((modelMatrix*instanceMatrix[3]).xyz,cameraPosition); transformed.xz*=1.+gd*.022; transformed.y*=1.-smoothstep(46.,60.,gd);' : ''}
        transformed.x += sin(uWind * 1.3 + ph) * am;
        transformed.z += cos(uWind * 1.05 + ph * 1.3) * am;
      #endif`);
    // Grashalme von beiden Seiten gleich beleuchten.
    if (m.side === THREE.DoubleSide) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
}
sway(MATS.plant, 'max(0., position.y - .3) * .014');
sway(MATS.leaf, 'max(0., position.y - .3) * .014 + sin(uWind*3.1+position.x*4.+position.y*3.)*.012', .45);
sway(MATS.grass, 'position.y * position.y * .35', .4);
void NOISE;
