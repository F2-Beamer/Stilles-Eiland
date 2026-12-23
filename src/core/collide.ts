/** Quader, nur um die Hochachse gedreht. */
export interface Box { x: number; y: number; z: number; hw: number; hh: number; hd: number; c: number; s: number; ref: string }
export type LBox = [x: number, y: number, z: number, w: number, h: number, d: number];
export const STEP_UP = 0.45, RADIUS = 0.32, HEIGHT = 1.75;

export function worldBox(b: LBox, x: number, y: number, z: number, yaw: number, ref: string): Box {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: x + b[0] * c + b[2] * s, y: y + b[1], z: z - b[0] * s + b[2] * c, hw: b[3] / 2, hh: b[4] / 2, hd: b[5] / 2, c, s, ref };
}

const G = 8;
export class Boxes {
  private grid = new Map<string, Set<Box>>();
  private byRef = new Map<string, Box[]>();
  private keys(b: Box) {
    const r = Math.hypot(b.hw, b.hd), k: string[] = [];
    for (let i = Math.floor((b.x - r) / G); i <= Math.floor((b.x + r) / G); i++)
      for (let j = Math.floor((b.z - r) / G); j <= Math.floor((b.z + r) / G); j++) k.push(`${i},${j}`);
    return k;
  }
  add(b: Box) {
    for (const k of this.keys(b)) { let s = this.grid.get(k); if (!s) this.grid.set(k, (s = new Set())); s.add(b); }
    const l = this.byRef.get(b.ref);
    if (l) l.push(b); else this.byRef.set(b.ref, [b]);
  }
  removeRef(ref: string) {
    for (const b of this.byRef.get(ref) ?? []) for (const k of this.keys(b)) this.grid.get(k)?.delete(b);
    this.byRef.delete(ref);
  }
  near(x: number, z: number, r: number): Set<Box> {
    const out = new Set<Box>();
    for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++)
      for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++)
        for (const b of this.grid.get(`${i},${j}`) ?? []) out.add(b);
    return out;
  }
  ray(o: number[], d: number[], max: number): { t: number; ref: string } | null {
    let best: { t: number; ref: string } | null = null;
    for (const b of this.near(o[0] + (d[0] * max) / 2, o[2] + (d[2] * max) / 2, max / 2 + 1)) {
      const t = rayBox(o, d, b);
      if (t !== null && t <= max && (!best || t < best.t)) best = { t, ref: b.ref };
    }
    return best;
  }
  /** Höchste begehbare Fläche unter den Füßen. */
  floor(x: number, z: number, feet: number, ground: number): number {
    let y = ground;
    for (const b of this.near(x, z, 1)) {
      const top = b.y + b.hh;
      if (top <= y || top > feet + STEP_UP) continue;
      const [lx, lz] = local(b, x, z);
      if (Math.abs(lx) < b.hw + 0.12 && Math.abs(lz) < b.hd + 0.12) y = top;
    }
    return y;
  }
  ceiling(x: number, z: number, feet: number): number {
    let y = Infinity;
    for (const b of this.near(x, z, 1)) {
      const bot = b.y - b.hh;
      if (bot < feet + STEP_UP || bot > y) continue;
      const [lx, lz] = local(b, x, z);
      if (Math.abs(lx) < b.hw + 0.1 && Math.abs(lz) < b.hd + 0.1) y = bot;
    }
    return y;
  }
  /** Überschneidung mit vorhandenen Quadern (Trennachsentest in der Ebene). */
  overlaps(a: Box): boolean {
    for (const b of this.near(a.x, a.z, Math.hypot(a.hw, a.hd))) {
      if (Math.abs(a.y - b.y) >= a.hh + b.hh) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const apart = [[a.c, -a.s], [a.s, a.c], [b.c, -b.s], [b.s, b.c]].some(([ux, uz]) => {
        const ext = (q: Box) => q.hw * Math.abs(q.c * ux - q.s * uz) + q.hd * Math.abs(q.s * ux + q.c * uz);
        return Math.abs(dx * ux + dz * uz) >= ext(a) + ext(b);
      });
      if (!apart) return true;
    }
    return false;
  }
  covered(x: number, y: number, z: number): boolean { return this.ceiling(x, z, y) < y + 15; }
  /** Schiebt einen Kreis aus allen Quadern, die auf Körperhöhe liegen. */
  push(x: number, z: number, feet: number): [number, number] {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const b of this.near(x, z, 1)) {
        if (b.y + b.hh <= feet + STEP_UP || b.y - b.hh >= feet + HEIGHT) continue;
        const [lx, lz] = local(b, x, z);
        const nx = Math.min(b.hw, Math.max(-b.hw, lx)), nz = Math.min(b.hd, Math.max(-b.hd, lz));
        let dx = lx - nx, dz = lz - nz;
        const d = Math.hypot(dx, dz);
        if (d >= RADIUS) continue;
        if (d > 1e-6) { const k = (RADIUS - d) / d; dx *= k; dz *= k; }
        else if (b.hw - Math.abs(lx) < b.hd - Math.abs(lz)) { dx = (lx < 0 ? -1 : 1) * (b.hw - Math.abs(lx) + RADIUS); dz = 0; }
        else { dz = (lz < 0 ? -1 : 1) * (b.hd - Math.abs(lz) + RADIUS); dx = 0; }
        x += dx * b.c + dz * b.s;
        z += -dx * b.s + dz * b.c;
        moved = true;
      }
      if (!moved) break;
    }
    return [x, z];
  }
}
function local(b: Box, x: number, z: number): [number, number] {
  const dx = x - b.x, dz = z - b.z;
  return [dx * b.c - dz * b.s, dx * b.s + dz * b.c];
}
function rayBox(o: number[], d: number[], b: Box): number | null {
  const [ox, oz] = local(b, o[0], o[2]);
  const O = [ox, o[1] - b.y, oz], D = [d[0] * b.c - d[2] * b.s, d[1], d[0] * b.s + d[2] * b.c], H = [b.hw, b.hh, b.hd];
  let a = 0, z = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-9) { if (Math.abs(O[i]) > H[i]) return null; continue; }
    let t0 = (-H[i] - O[i]) / D[i], t1 = (H[i] - O[i]) / D[i];
    if (t0 > t1) [t0, t1] = [t1, t0];
    a = Math.max(a, t0); z = Math.min(z, t1);
    if (a > z) return null;
  }
  return a;
}
