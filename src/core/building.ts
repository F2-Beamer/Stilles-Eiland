import { type Cost } from './items';

export const CELL = 2, LVL = 1.25;
export type Mat = 'wood' | 'stone' | 'brick' | 'thatch' | 'plaster' | 'glass' | 'obsidian';
export const MAT_NAME: Record<Mat, string> = { wood: 'Holz', stone: 'Stein', brick: 'Ziegel', thatch: 'Reet', plaster: 'Lehmputz', glass: 'Glas', obsidian: 'Obsidian' };
/** Farben zum Anstreichen; der gespeicherte Wert ist die Stelle in dieser Liste. */
export const COLORS: [string, number][] = [['Weiß', 0xf7f3ea], ['Sonnengelb', 0xf2c14e], ['Orange', 0xe8873a], ['Ziegelrot', 0xc4452f], ['Rosa', 0xeb9bab], ['Flieder', 0xa98bd0], ['Himmelblau', 0x7db8dd], ['Meerblau', 0x2f6f9f], ['Türkis', 0x3fa7a0], ['Moosgrün', 0x6f9447], ['Hellgrau', 0xb9bdbb], ['Anthrazit', 0x454a50]];
export type PieceType = 'foundation' | 'floor' | 'wall' | 'halfwall' | 'door' | 'window' | 'gable' | 'post' | 'fence' | 'stairs' | 'roof' | 'roofcorner' | 'roofinner' | 'roofridge' | 'roundwindow' | 'bigwindow' | 'arch' | 'railing' | 'trellis' | 'column' | 'doubledoor' | 'gate' | 'timber' | 'shutters' | 'gablewindow' | 'roofwindow' | 'chimney' | 'beam';
type Kind = 'floor' | 'edge' | 'vol' | 'post';
export interface PieceDef { name: string; kind: Kind; halves: number; mats: Mat[]; units: number }
const SOLID: Mat[] = ['stone', 'brick', 'obsidian'], ROOFS: Mat[] = ['wood', 'thatch', 'stone', 'obsidian', 'glass'], HOLED: Mat[] = ['wood', ...SOLID, 'plaster'];
const p = (name: string, kind: Kind, halves: number, units: number, mats: Mat[] = ['wood', ...SOLID]): PieceDef => ({ name, kind, halves, units, mats });
const WALLS: Mat[] = [...HOLED, 'glass'];
export const PIECES: Record<PieceType, PieceDef> = {
  foundation: p('Fundament', 'floor', 0, 4),
  floor: p('Boden', 'floor', 0, 2),
  wall: p('Wand', 'edge', 2, 3, WALLS),
  door: p('Wand mit Tür', 'edge', 2, 4, HOLED),
  window: p('Wand mit Fenster', 'edge', 2, 4, HOLED),
  halfwall: p('Halbe Wand', 'edge', 1, 2, WALLS),
  gable: p('Giebel', 'edge', 1, 2, WALLS),
  roof: p('Dach', 'vol', 1, 2, ROOFS),
  roofcorner: p('Dachecke', 'vol', 1, 2, ROOFS),
  roofinner: p('Dachkehle', 'vol', 1, 2, ROOFS),
  stairs: p('Treppe', 'vol', 1, 3),
  post: p('Pfosten', 'post', 2, 1),
  fence: p('Zaun', 'edge', 1, 1),
  roofridge: p('Dachfirst', 'vol', 1, 2, ROOFS),
  roundwindow: p('Wand mit Rundfenster', 'edge', 2, 4, HOLED),
  bigwindow: p('Panoramafenster', 'edge', 2, 4, HOLED),
  arch: p('Torbogen', 'edge', 2, 3, HOLED),
  railing: p('Geländer', 'edge', 1, 1),
  trellis: p('Rankgitter', 'edge', 2, 2, ['wood']),
  column: p('Runde Säule', 'post', 2, 2),
  doubledoor: p('Wand mit Doppeltür', 'edge', 2, 5, HOLED),
  gate: p('Gartentor', 'edge', 1, 2),
  timber: p('Fachwerkwand', 'edge', 2, 3, ['wood', 'brick', 'plaster']),
  shutters: p('Fenster mit Läden', 'edge', 2, 5, HOLED),
  gablewindow: p('Giebel mit Fenster', 'edge', 1, 3, HOLED),
  roofwindow: p('Dach mit Fenster', 'vol', 1, 3, ['wood', 'thatch', 'stone', 'obsidian']),
  chimney: p('Schornstein', 'post', 2, 2, SOLID),
  beam: p('Querbalken', 'edge', 1, 1),
};
/** Teile, die sich mit E bewegen lassen: Aufschrift im geschlossenen und im offenen Zustand. */
export const OPENS: Partial<Record<PieceType, [string, string]>> = { door: ['Tür öffnen', 'Tür schließen'], doubledoor: ['Tür öffnen', 'Tür schließen'], gate: ['Tor öffnen', 'Tor schließen'], shutters: ['Läden schließen', 'Läden öffnen'] };
export function pieceCost(t: PieceType, m: Mat): Cost {
  const u = PIECES[t].units;
  if (m === 'wood' || m === 'stone' || m === 'brick' || m === 'obsidian') return { [m]: u };
  if (m === 'thatch') return { fiber: u * 2, wood: 1 };
  if (m === 'plaster') return { clay: u, wood: 1 };
  return { glass: u, wood: 1 };
}

/** Rohstoffe, die in einem gebauten Teil stecken. */
export const pieceWorth = (q: Pick<Piece, 'type' | 'mat' | 'color'>): Cost => ({ ...pieceCost(q.type, q.mat), ...(q.color === undefined ? {} : { dye: 1 }) });

export interface Structure { id: number; x: number; y: number; z: number; yaw: number }
export interface Piece { id: number; type: PieceType; mat: Mat; sid: number; gx: number; gy: number; gz: number; rot: number; open?: boolean; color?: number }
export type Spec = Omit<Piece, 'id'>;

export function slots(q: Spec): string[] {
  const d = PIECES[q.type], at = (pre: string, gy: number) => `${q.sid}|${pre}|${q.gx},${gy},${q.gz}`;
  if (d.kind === 'floor') return [at('f', q.gy)];
  if (d.kind === 'vol') return [at('v', q.gy)];
  const pre = d.kind === 'post' ? 'p' : `e${q.rot % 2}`;
  return Array.from({ length: d.halves }, (_, i) => at(pre, q.gy + i));
}

/** Eckpunkte im Raster, an denen ein Teil Halt findet. */
export function points(q: Spec): string[] {
  const { gx, gy, gz, rot } = q, d = PIECES[q.type];
  const k = (x: number, y: number, z: number) => `${q.sid}|${x},${y},${z}`;
  if (d.kind === 'post') return [k(gx, gy, gz), k(gx, gy + 2, gz)];
  if (d.kind === 'floor') return [k(gx, gy, gz), k(gx + 1, gy, gz), k(gx, gy, gz + 1), k(gx + 1, gy, gz + 1)];
  if (d.kind === 'edge') {
    const a = [gx, gz], b = rot % 2 ? [gx, gz + 1] : [gx + 1, gz];
    const base = [k(a[0], gy, a[1]), k(b[0], gy, b[1])];
    // Ein Querbalken trägt nur auf seiner eigenen Höhe.
    if (q.type === 'beam') return base;
    if (q.type === 'gable' || q.type === 'gablewindow') { const top = rot === 0 || rot === 3 ? b : a; return [...base, k(top[0], gy + 1, top[1])]; }
    return [...base, k(a[0], gy + d.halves, a[1]), k(b[0], gy + d.halves, b[1])];
  }
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x0, z0]) => {
    let dx = x0, dz = z0;
    for (let i = 0; i < rot; i++) [dx, dz] = [dz, -dx];
    const high = q.type === 'roofridge' ? false : q.type === 'roofcorner' ? x0 < 0 && z0 < 0 : q.type === 'roofinner' ? !(x0 > 0 && z0 > 0) : z0 < 0;
    return k(gx + (dx + 1) / 2, gy + (high ? 1 : 0), gz + (dz + 1) / 2);
  });
}

/** Mittelpunkt und Drehung eines Teils in der Welt. */
export function pose(s: Structure, q: Pick<Spec, 'type' | 'gx' | 'gy' | 'gz' | 'rot'>) {
  let lx = q.gx * CELL, lz = q.gz * CELL;
  const kind = PIECES[q.type].kind;
  if (kind === 'post') { lx -= 1; lz -= 1; } else if (kind === 'edge') { if (q.rot % 2) lx -= 1; else lz -= 1; }
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  return { x: s.x + lx * c + lz * n, y: s.y + q.gy * LVL, z: s.z - lx * n + lz * c, yaw: s.yaw + (kind === 'post' ? 0 : (q.rot * Math.PI) / 2) };
}
export function toLocal(s: Structure, x: number, y: number, z: number) {
  const dx = x - s.x, dz = z - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  return { x: dx * c - dz * n, y: y - s.y, z: dx * n + dz * c };
}

export type Refusal = 'occupied' | 'support' | 'buried' | 'high' | 'overlap' | 'tree' | 'edge';
export const REFUSAL: Record<Refusal, string> = {
  occupied: 'Hier steht schon etwas', support: 'Muss an ein anderes Teil anschließen', buried: 'Hier ragt der Boden zu hoch',
  high: 'Zu hoch über dem Boden', overlap: 'Zu nah an einem anderen Gebäude', tree: 'Hier steht etwas im Weg. Baue es erst ab.', edge: 'Hier geht es nicht weiter',
};
export interface Env { ground(x: number, z: number): number; blocked(x: number, z: number): boolean }
const CORNERS = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];

export class Builder {
  readonly structures = new Map<number, Structure>();
  readonly pieces = new Map<number, Piece>();
  private slot = new Map<string, number>();
  private pts = new Map<string, number>();
  nextId = 1;
  constructor(private env: Env) {}

  load(structures: Structure[], pieces: Piece[]) {
    for (const s of structures) { this.structures.set(s.id, s); this.nextId = Math.max(this.nextId, s.id + 1); }
    for (const q of pieces) if (this.structures.has(q.sid)) { this.index(q); this.nextId = Math.max(this.nextId, q.id + 1); }
  }
  private index(q: Piece) {
    this.pieces.set(q.id, q);
    for (const s of slots(q)) this.slot.set(s, q.id);
    for (const k of points(q)) this.pts.set(k, (this.pts.get(k) ?? 0) + 1);
  }
  private checkGround(s: Structure, q: Spec): Refusal | null {
    const c = pose(s, q);
    if (Math.hypot(c.x, c.z) > 1850) return 'edge';
    const co = Math.cos(s.yaw), si = Math.sin(s.yaw);
    for (const [a, b] of CORNERS) {
      const g = this.env.ground(c.x + a * co + b * si, c.z - a * si + b * co);
      if (g > c.y + 0.02) return 'buried';
      if (g < c.y - 5) return 'high';
    }
    if (this.env.blocked(c.x, c.z)) return 'tree';
    for (const o of this.pieces.values()) if (o.type === 'foundation' && o.sid !== s.id) {
      const e = pose(this.structures.get(o.sid)!, o);
      if (Math.abs(e.y - c.y) < 4 && Math.hypot(e.x - c.x, e.z - c.z) < 2.1) return 'overlap';
    }
    return null;
  }
  check(q: Spec): Refusal | null {
    if (slots(q).some(s => this.slot.has(s))) return 'occupied';
    const need = PIECES[q.type].kind === 'post' ? 1 : 2;
    if (points(q).filter(k => this.pts.has(k)).length < need) return 'support';
    return q.type === 'foundation' ? this.checkGround(this.structures.get(q.sid)!, q) : null;
  }
  place(q: Spec): Piece | null {
    if (this.check(q)) return null;
    const n = { ...q, id: this.nextId++ };
    this.index(n);
    return n;
  }
  /** Vorschlag für ein freistehendes erstes Fundament. */
  freeStructure(x: number, z: number, yaw: number): Structure {
    const c = Math.cos(yaw), n = Math.sin(yaw);
    let top = -Infinity;
    for (const [a, b] of CORNERS) top = Math.max(top, this.env.ground(x + a * c + b * n, z - a * n + b * c));
    return { id: 0, x, y: Math.max(top + 0.2, 0.6), z, yaw };
  }
  checkFree(s: Structure): Refusal | null {
    return this.checkGround(s, { type: 'foundation', mat: 'wood', sid: 0, gx: 0, gy: 0, gz: 0, rot: 0 });
  }
  placeFree(s: Structure, mat: Mat): Piece | null {
    if (this.checkFree(s)) return null;
    const t = { ...s, id: this.nextId++ };
    this.structures.set(t.id, t);
    const q: Piece = { id: this.nextId++, type: 'foundation', mat, sid: t.id, gx: 0, gy: 0, gz: 0, rot: 0 };
    this.index(q);
    return q;
  }
  remove(id: number): Piece | null {
    const q = this.pieces.get(id);
    if (!q) return null;
    this.pieces.delete(id);
    for (const s of slots(q)) this.slot.delete(s);
    for (const k of points(q)) { const n = this.pts.get(k)! - 1; if (n) this.pts.set(k, n); else this.pts.delete(k); }
    if (![...this.pieces.values()].some(o => o.sid === q.sid)) this.structures.delete(q.sid);
    return q;
  }

  /** Setzt ein abgerissenes Teil genau so wieder ein. */
  restore(q: Piece, s: Structure): boolean {
    if (this.pieces.has(q.id) || slots(q).some(k => this.slot.has(k)) || (q.type === 'foundation' && this.checkGround(s, q))) return false;
    if (!this.structures.has(s.id)) this.structures.set(s.id, s);
    this.index(q); return true;
  }

  private above(sid: number, gx: number, gy: number, gz: number): boolean {
    for (let y = gy - 1; y >= gy - 8; y--) if (this.slot.has(`${sid}|f|${gx},${y},${gz}`)) return true;
    return false;
  }
  /** Bester Rasterplatz entlang des Blicks. t = Entfernung bis zum anvisierten Punkt. */
  snap(type: PieceType, mat: Mat, o: number[], d: number[], t: number, camYaw: number, turn: number): { spec: Spec; why: Refusal | null } | null {
    const P = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const near = new Set<number>();
    for (const q of this.pieces.values()) if (!near.has(q.sid)) {
      const c = pose(this.structures.get(q.sid)!, q);
      if (Math.hypot(c.x - P[0], c.y - P[1], c.z - P[2]) < 5) near.add(q.sid);
    }
    let best: Spec | null = null, bs = Infinity, alt: Spec | null = null, as = Infinity, altWhy: Refusal | null = null;
    const kind = PIECES[type].kind, h = (PIECES[type].halves * LVL) / 2;
    for (const sid of near) {
      const s = this.structures.get(sid)!, l = toLocal(s, P[0], P[1], P[2]);
      const face = (((Math.round((camYaw - s.yaw) / (Math.PI / 2)) + turn) % 4) + 4) % 4;
      const rots = kind === 'floor' || kind === 'post' ? [0] : kind === 'vol' ? [face] : turn % 2 ? [2, 3] : [0, 1];
      const cx = Math.round(l.x / CELL), cz = Math.round(l.z / CELL), cy = Math.round(l.y / LVL);
      for (let gx = cx - 2; gx <= cx + 2; gx++) for (let gz = cz - 2; gz <= cz + 2; gz++) for (let gy = cy - 3; gy <= cy + 3; gy++) for (const rot of rots) {
        const spec: Spec = { type, mat, sid, gx, gy, gz, rot }, c = pose(s, spec);
        const v = [c.x - o[0], c.y + h - o[1], c.z - o[2]], along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
        if (along < 0.6 || along > 9) continue;
        const off = Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - along ** 2));
        // Entweder nah am getroffenen Punkt oder, etwas schwächer gewichtet, nah an der Blicklinie.
        const hit = Math.hypot(c.x - P[0], Math.max(0, c.y - P[1], P[1] - c.y - 2 * h), c.z - P[2]);
        let score = Math.min(hit, off + 0.3 * Math.abs(along - t) + 0.4);
        // Teile, die unten aufsitzen, gehen vor hängenden. Treppen dürfen nach unten führen.
        if (type !== 'stairs') {
          const base = points(spec).filter(k => k.split(',')[1] === String(gy)), held = base.filter(k => this.pts.has(k)).length;
          // Steht eine Wand nur an einem Ende auf, ragt sie seitlich ins Leere: nur wählen, wenn nichts Besseres passt.
          score += !held ? 1.5 : kind === 'edge' && held < base.length ? 0.9 : 0;
        }
        // Dächer und Decken gehören über das Haus, nicht daneben.
        if ((type.startsWith('roof') || type === 'floor') && !this.above(sid, gx, gy, gz)) score += 1.5;
        if ((off > 1.7 && hit > 1.7) || score >= bs) continue;
        const why = this.check(spec);
        if (!why) { best = spec; bs = score; }
        else if (why !== 'support' && why !== 'occupied' && score < as) { alt = spec; as = score; altWhy = why; }
      }
    }
    if (best) return { spec: best, why: null };
    return alt ? { spec: alt, why: altWhy } : null;
  }
}
