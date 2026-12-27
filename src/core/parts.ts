import type { LBox } from './collide';
import type { Mat, PieceType } from './building';
import type { PropType } from './props';
import type { PoiKind } from './terrain';
import type { NodeType } from './nodes';
import type { ItemId } from './items';
import { rng } from './noise';
import { axeParts, pickParts, torchParts, rodParts } from './toolparts';

/** Grundform. p = Mitte, d = Ausmaße, r = Drehung in Radiant, t = Verjüngung oben, n = Seitenzahl. */
export interface Part {
  s: 'loft' | 'soft' | 'box' | 'cyl' | 'ball' | 'rock' | 'gem' | 'prism';
  p: [number, number, number]; d: [number, number, number]; c: number;
  r?: [number, number, number]; t?: number; n?: number; m?: 'glass' | 'glow'; /** Oberfläche */ k?: number;
  /** prism: Dreiecke (je drei Punkte), nach unten um d[1] verdickt */ v?: number[][][];
  /** loft: Querschnitte [x, y, halbe Breite, halbe Dicke, Wölbung]; q: 1 rund bis 0.3 kantig; j: Unregelmäßigkeit */ rings?: number[][]; q?: number; j?: number;
}
export interface Model { parts: Part[]; boxes: LBox[] }
type Opt = Partial<Pick<Part, 'r' | 't' | 'n' | 'm'>>;
const B = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, o: Opt = {}): Part => ({ s: 'box', p: [x, y, z], d: [w, h, d], c, ...o });
const C = (x: number, y: number, z: number, w: number, h: number, c: number, o: Opt = {}): Part => ({ s: 'cyl', p: [x, y, z], d: [w, h, w], c, ...o });
const O = (x: number, y: number, z: number, w: number, h: number, c: number, o: Opt = {}): Part => ({ s: 'ball', p: [x, y, z], d: [w, h, w], c, ...o });
const R = (x: number, y: number, z: number, w: number, h: number, c: number, o: Opt = {}): Part => ({ s: 'rock', p: [x, y, z], d: [w, h, w], c, ...o });
const PI = Math.PI;

export const COL = {
  wood: 0xb07a45, wood2: 0xa16d3c, wood3: 0xbd8850, beam: 0x6e4728, bark: 0x85603f,
  stone: 0x9b9a92, stone2: 0x88877f, stone3: 0xaaa89e, dark: 0x5c5d5c,
  plaster: 0xe9d9b8, glass: 0xbfe3ea, shingle: 0x9c4f35, shingle2: 0x8b432d, slate: 0x5d6b76, slate2: 0x4f5c67,
  leaf: 0x5f9444, leaf2: 0x74a84d, pine: 0x2f6650, pine2: 0x3b7558, red: 0xc0392b, cloth: 0xd9c9a3, copper: 0xc8743f, iron: 0x8d949c,
  gold: 0xe0a83a, fire: 0xffa63d, crystal: 0x7fd6e8, grass: 0x8fae4a,
};
/** Gemauerte Baustoffe mit ihren Farbtönen. */
const BLOCK: Partial<Record<Mat, number[]>> = { stone: [0x9b9a92, 0x88877f, 0xaaa89e], brick: [0xb4593e, 0xa34c34, 0xc06a4c], obsidian: [0x5a5078, 0x4b4266, 0x6b608c] };
const TILE: Partial<Record<Mat, number[]>> = { wood: [0x9c4f35, 0x8b432d], stone: [0x5d6b76, 0x4f5c67], thatch: [0xc9a75c, 0xb8954c], obsidian: [0x5a5078, 0x4b4266] };
const WOODS = [COL.wood, COL.wood2, COL.wood3], STONES = [COL.stone, COL.stone2, COL.stone3];

/** Fläche aus Brettern, Steinen, Putz oder Glas in der xy-Ebene. */
function panel(m: Mat, x: number, y: number, w: number, h: number, d = 0.16): Part[] {
  const out: Part[] = [], cx = x + w / 2;
  if (m === 'plaster') return [B(cx, y + h / 2, 0, w, h, d - 0.03, COL.plaster)];
  if (m === 'glass') return [{ ...B(cx, y + h / 2, 0, w, h, 0.05, COL.glass), m: 'glass' }];
  const S = BLOCK[m] ?? STONES, rows = Math.max(1, Math.round(h / 0.42)), rh = h / rows;
  for (let i = 0; i < rows; i++) {
    const yy = y + rh * (i + 0.5), row = Math.round(yy / 0.42);
    if (m === 'wood') { out.push(B(cx, yy, 0, w, rh - 0.015, d + (i % 2) * 0.02, WOODS[row % 3])); continue; }
    const cuts = [0];
    for (let q = row % 2 ? 0.35 : 0.65; q < w - 0.2; q += 0.65) cuts.push(q);
    cuts.push(w);
    for (let j = 0; j < cuts.length - 1; j++) out.push(B(x + (cuts[j] + cuts[j + 1]) / 2, yy, 0, cuts[j + 1] - cuts[j] - 0.015, rh - 0.015, d + ((j + row) % 3) * 0.025, S[(j * 2 + row) % 3]));
  }
  return out;
}
const beamCol = (m: Mat) => BLOCK[m]?.[1] ?? COL.beam;
const frame = (m: Mat, h: number): Part[] => (BLOCK[m] ? [] : [
  B(0, 0.05, 0, 2, 0.1, 0.22, COL.beam), B(0, h - 0.05, 0, 2, 0.1, 0.22, COL.beam), B(-0.95, h / 2, 0, 0.1, h, 0.22, COL.beam), B(0.95, h / 2, 0, 0.1, h, 0.22, COL.beam)]);

const HYP = Math.hypot(2, 1.25), ANG = Math.atan2(1.25, 2);
const steps = (f: (i: number) => LBox) => Array.from({ length: 5 }, (_, i) => f(i));

export function pieceModel(type: PieceType, m: Mat, open = false): Model {
  const H = 2.5, tile = TILE[m] ?? [COL.shingle, COL.shingle2], rock = BLOCK[m], S = rock ?? STONES;
  switch (type) {
    case 'foundation': {
      if (rock) return { parts: [...[-0.67, 0, 0.67].flatMap((z, i) => [-0.5, 0.5].map((x, j) => B(x, -0.06, z, 0.985, 0.12, 0.655, S[(i + j) % 3]))), B(0, -2.6, 0, 1.98, 4.98, 1.98, S[1])], boxes: [[0, -2.5, 0, 2, 5, 2]] };
      return { parts: [...[-0.8, -0.4, 0, 0.4, 0.8].map((x, i) => B(x, -0.05, 0, 0.385, 0.1, 2, WOODS[i % 3])), B(0, -0.2, -0.9, 2, 0.2, 0.18, COL.beam), B(0, -0.2, 0.9, 2, 0.2, 0.18, COL.beam),
        ...[-0.88, 0.88].flatMap(x => [-0.88, 0.88].map(z => B(x, -2.7, z, 0.2, 5, 0.2, COL.beam)))], boxes: [[0, -0.15, 0, 2, 0.3, 2]] };
    }
    case 'floor':
      return { parts: rock ? [-0.67, 0, 0.67].flatMap((z, i) => [-0.5, 0.5].map((x, j) => B(x, -0.08, z, 0.985, 0.16, 0.655, S[(i + j) % 3])))
        : [...[-0.8, -0.4, 0, 0.4, 0.8].map((x, i) => B(x, -0.04, 0, 0.385, 0.08, 2, WOODS[i % 3])), B(0, -0.12, -0.6, 2, 0.1, 0.14, COL.beam), B(0, -0.12, 0.6, 2, 0.1, 0.14, COL.beam)], boxes: [[0, -0.09, 0, 2, 0.18, 2]] };
    case 'wall': return { parts: [...panel(m, -1, 0, 2, H), ...frame(m, H), ...(m === 'plaster' ? [B(0, H / 2, 0, 0.09, 2.9, 0.18, COL.beam, { r: [0, 0, 0.62] })] : [])], boxes: [[0, H / 2, 0, 2, H, 0.2]] };
    case 'halfwall': return { parts: [...panel(m, -1, 0, 2, 1.25), ...frame(m, 1.25)], boxes: [[0, 0.625, 0, 2, 1.25, 0.2]] };
    case 'door': {
      const leaf: Part[] = [-0.42, -0.14, 0.14, 0.42].map((x, i) => open ? B(-0.52, 1.03, x + 0.55, 0.07, 2.02, 0.26, WOODS[i % 3]) : B(x * 0.98, 1.03, 0, 0.26, 2.02, 0.07, WOODS[i % 3]));
      leaf.push(open ? B(-0.52, 1.03, 0.97, 0.16, 0.12, 0.05, COL.iron) : B(0.42, 1.03, 0, 0.05, 0.12, 0.16, COL.iron));
      return { parts: [...panel(m, -1, 0, 0.42, H), ...panel(m, 0.58, 0, 0.42, H), ...panel(m, -0.58, 2.1, 1.16, 0.4), ...frame(m, H), B(-0.56, 1.05, 0, 0.08, 2.1, 0.24, beamCol(m)), B(0.56, 1.05, 0, 0.08, 2.1, 0.24, beamCol(m)), B(0, 2.1, 0, 1.2, 0.08, 0.24, beamCol(m)), ...leaf],
        boxes: [[-0.78, H / 2, 0, 0.44, H, 0.2], [0.78, H / 2, 0, 0.44, H, 0.2], [0, 2.32, 0, 1.2, 0.36, 0.2], ...(open ? [] : [[0, 1.05, 0, 1.12, 2.1, 0.12] as LBox])] };
    }
    case 'window': return { parts: [...panel(m, -1, 0, 2, 0.9), ...panel(m, -1, 1.95, 2, 0.55), ...panel(m, -1, 0.9, 0.5, 1.05), ...panel(m, 0.5, 0.9, 0.5, 1.05), ...frame(m, H),
      B(0, 0.92, 0, 1.12, 0.09, 0.3, COL.beam), B(0, 1.93, 0, 1.12, 0.08, 0.24, COL.beam), B(-0.5, 1.42, 0, 0.08, 1, 0.24, COL.beam), B(0.5, 1.42, 0, 0.08, 1, 0.24, COL.beam), B(0, 1.42, 0, 0.05, 1, 0.07, COL.beam), B(0, 1.42, 0, 1, 0.05, 0.07, COL.beam),
      { ...B(0, 1.42, 0, 0.95, 0.95, 0.03, COL.glass), m: 'glass' }], boxes: [[0, H / 2, 0, 2, H, 0.2]] };
    case 'roundwindow': {
      const R0 = 0.62, cy = 1.4, fill: number[][][] = [];
      for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const k = 0.27, A = [sx * R0, cy + sy * R0, 0.07], C1 = [sx * k, cy + sy * R0, 0.07], C2 = [sx * R0, cy + sy * k, 0.07]; fill.push(sx * sy > 0 ? [A, C1, C2] : [A, C2, C1]);
      }
      return { parts: [...panel(m, -1, 0, 2, cy - R0), ...panel(m, -1, cy + R0, 2, H - cy - R0), ...panel(m, -1, cy - R0, 1 - R0, 2 * R0), ...panel(m, R0, cy - R0, 1 - R0, 2 * R0), ...frame(m, H),
        { s: 'prism', p: [0, 0, 0], d: [0, 0, 0.14], c: rock ? S[0] : m === 'plaster' ? COL.plaster : COL.wood, v: fill },
        ...Array.from({ length: 8 }, (_, i) => { const w = (i / 8) * PI * 2; return B(Math.cos(w) * 0.62, cy + Math.sin(w) * 0.62, 0, 0.09, 0.56, 0.26, COL.beam, { r: [0, 0, w] }); }), B(0, cy, 0, 0.05, 1.2, 0.07, COL.beam), B(0, cy, 0, 1.2, 0.05, 0.07, COL.beam), { ...C(0, cy, 0, 1.3, 0.03, COL.glass, { r: [PI / 2, 0, 0], n: 20 }), m: 'glass' as const }], boxes: [[0, H / 2, 0, 2, H, 0.2]] };
    }
    case 'bigwindow': return { parts: [...panel(m, -1, 0, 2, 0.35), ...panel(m, -1, 2.2, 2, 0.3), ...frame(m, H), ...[-0.93, 0, 0.93].map(x => B(x, 1.27, 0, 0.09, 1.86, 0.2, COL.beam)), B(0, 0.36, 0, 1.96, 0.08, 0.3, COL.beam), B(0, 2.18, 0, 1.96, 0.08, 0.22, COL.beam), B(0, 1.65, 0, 1.9, 0.05, 0.08, COL.beam), { ...B(0, 1.27, 0, 1.84, 1.8, 0.03, COL.glass), m: 'glass' as const }], boxes: [[0, H / 2, 0, 2, H, 0.2]] };
    case 'arch': {
      const arc: number[][][] = [], n = 8, rad = 0.72, base = 1.45, pt = (i: number) => { const w = PI - (i / n) * PI; return [Math.cos(w) * rad, base + Math.sin(w) * rad, 0.09]; };
      for (let i = 0; i < n; i++) { const A = pt(i), Z = pt(i + 1), U = [A[0], 2.2, 0.09], V = [Z[0], 2.2, 0.09]; arc.push([A, Z, V], [A, V, U]); }
      return { parts: [...panel(m, -1, 0, 0.28, 2.2), ...panel(m, 0.72, 0, 0.28, 2.2), ...panel(m, -1, 2.2, 2, 0.3), { s: 'prism', p: [0, 0, 0], d: [0, 0, 0.18], c: rock ? S[1] : m === 'plaster' ? COL.plaster : COL.wood2, v: arc }, ...(rock ? [] : [B(-0.95, H / 2, 0, 0.1, H, 0.22, COL.beam), B(0.95, H / 2, 0, 0.1, H, 0.22, COL.beam), B(0, H - 0.05, 0, 2, 0.1, 0.22, COL.beam)])],
        boxes: [[-0.86, H / 2, 0, 0.28, H, 0.2], [0.86, H / 2, 0, 0.28, H, 0.2], [0, 2.35, 0, 1.44, 0.3, 0.2]] };
    }
    case 'railing': return { parts: [...Array.from({ length: 7 }, (_, i) => rock ? C(-0.86 + i * 0.287, 0.45, 0, 0.13, 0.8, S[2], { n: 6, t: 0.75 }) : B(-0.86 + i * 0.287, 0.45, 0, 0.06, 0.8, 0.06, COL.wood3)), B(0, 0.05, 0, 2, 0.1, 0.16, beamCol(m)), B(0, 0.9, 0, 2, 0.1, 0.2, beamCol(m)), ...[-0.95, 0.95].map(x => B(x, 0.5, 0, 0.12, 1, 0.16, beamCol(m)))], boxes: [[0, 0.5, 0, 2, 1, 0.18]] };
    case 'trellis': return { parts: [B(-0.95, H / 2, 0, 0.1, H, 0.12, COL.beam), B(0.95, H / 2, 0, 0.1, H, 0.12, COL.beam), ...[0.05, 2.45].map(y => B(0, y, 0, 2, 0.1, 0.12, COL.beam)), ...[-0.6, -0.2, 0.2, 0.6].map(x => B(x, H / 2, 0, 0.05, H, 0.05, COL.wood3)), ...[0.45, 0.85, 1.25, 1.65, 2.05].map(y => B(0, y, 0, 1.9, 0.05, 0.05, COL.wood)),
      ...Array.from({ length: 26 }, (_, i) => { const x = -0.85 + ((i * 37) % 17) / 10, y = 0.15 + ((i * 53) % 23) / 10; return i % 3 ? O(x, y, ((i % 2) - 0.5) * 0.1, 0.36, 0.3, i % 2 ? COL.leaf : COL.leaf2, { n: 0 }) : O(x, y, 0.13 * (i % 2 ? 1 : -1), 0.17, 0.16, [0xeb9bab, 0xffffff, 0xc93756][(i / 3) % 3 | 0], { n: 0 }); })], boxes: [[0, H / 2, 0, 2, H, 0.14]] };
    case 'column': return { parts: [C(0, H / 2, 0, 0.36, H, rock ? S[2] : COL.wood3, { n: 10, t: 0.88 }), C(0, 0.1, 0, 0.52, 0.2, beamCol(m), { n: 10 }), C(0, H - 0.14, 0, 0.36, 0.16, beamCol(m), { n: 10, t: 1.35 }), B(0, H - 0.04, 0, 0.52, 0.08, 0.52, beamCol(m))], boxes: [[0, H / 2, 0, 0.32, H, 0.32]] };
    case 'roofridge': {
      const A = Math.atan2(0.625, 1), L = Math.hypot(1, 0.625), boxes: LBox[] = [[0, 0.02, 0.75, 2, 0.24, 0.5], [0, 0.32, 0.3, 2, 0.24, 0.45], [0, 0.32, -0.3, 2, 0.24, 0.45], [0, 0.02, -0.75, 2, 0.24, 0.5]], parts: Part[] = [];
      for (const q of [1, -1]) {
        if (m === 'glass') parts.push({ ...B(0, 0.31, q * 0.5, 1.9, 0.05, L, COL.glass, { r: [q * A, 0, 0] }), m: 'glass' }, ...[-0.95, 0, 0.95].map(x => B(x, 0.31, q * 0.5, 0.09, 0.1, L, COL.beam, { r: [q * A, 0, 0] })));
        else { parts.push(B(0, 0.27, q * 0.5, 2, 0.08, L, COL.beam, { r: [q * A, 0, 0] })); for (let i = 0; i < 3; i++) { const f = (i + 0.5) / 3; parts.push(B(0, 0.625 * f + 0.05, q * (1 - f), 2.01, 0.06, L / 3 + 0.08, tile[i % 2], { r: [q * (A - 0.09), 0, 0] })); } }
      }
      const cap = m === 'glass' ? COL.beam : tile[1]; parts.push(B(0, 0.67, 0, 2.02, 0.1, 0.22, cap));
      // Offene Stirnseiten mit einem Dreieck schließen.
      for (const x of [-0.94, 0.94]) parts.push({ s: 'prism', p: [0, 0, 0], d: [0, 0, 0], c: COL.beam, v: [[[x, 0, 1], [x, 0, -1], [x, 0.6, 0]], [[x, 0, -1], [x, 0, 1], [x, 0.6, 0]]] });
      return { parts, boxes };
    }
    case 'gable': {
      const c = m === 'wood' ? COL.wood : rock ? S[0] : m === 'plaster' ? COL.plaster : COL.glass, z = m === 'glass' ? 0.025 : 0.08;
      const face = (zz: number) => [[-1, 0, zz], [1, 0, zz], [1, 1.25, zz]];
      const shell: Part = { s: 'prism', p: [0, 0, 0], d: [0, 0, 2 * z], c, v: [face(z)], ...(m === 'glass' ? { m: 'glass' as const } : {}) };
      return { parts: [shell, B(0, 0.05, 0, 2, 0.1, 0.2, beamCol(m)), B(0.95, 0.6, 0, 0.1, 1.2, 0.2, beamCol(m)), B(0, 0.58, 0, HYP, 0.1, 0.2, beamCol(m), { r: [0, 0, ANG] })],
        boxes: [[-0.6, 0.12, 0, 0.8, 0.25, 0.2], [0.1, 0.35, 0, 0.6, 0.7, 0.2], [0.7, 0.55, 0, 0.6, 1.1, 0.2]] };
    }
    case 'timber': {
      // Holz bekommt helles Flechtwerk zwischen den Balken, sonst sähe man das Fachwerk nicht.
      const fill = m === 'wood' ? [B(0, H / 2, 0, 1.9, H - 0.1, 0.1, 0xdcc79a)] : panel(m, -0.95, 0.05, 1.9, H - 0.1, 0.12);
      const bar = (x: number, y: number, w: number, h: number, a = 0) => B(x, y, 0, w, h, 0.21, COL.beam, a ? { r: [0, 0, a] } : {});
      return { parts: [...fill, bar(0, 0.07, 2, 0.14), bar(0, H - 0.07, 2, 0.14), bar(-0.93, H / 2, 0.14, H), bar(0.93, H / 2, 0.14, H), bar(0, 1.28, 2, 0.12), bar(0, 1.9, 0.12, 1.15), bar(-0.47, 0.67, 0.1, 1.42, -0.68), bar(0.47, 0.67, 0.1, 1.42, 0.68)], boxes: [[0, H / 2, 0, 2, H, 0.2]] };
    }
    case 'doubledoor': {
      const leaf = [-1, 1].flatMap(s => { const ps = [0.1, 0.3, 0.5, 0.7]; return [...ps.map((x, i) => open ? B(s * 0.78, 1.05, x + 0.06, 0.07, 2.06, 0.19, WOODS[i % 3]) : B(s * x, 1.05, 0, 0.19, 2.06, 0.07, WOODS[i % 3])),
        ...[0.45, 1.65].map(y => open ? B(s * 0.78, y, 0.46, 0.1, 0.09, 0.78, COL.iron) : B(s * 0.4, y, 0, 0.78, 0.09, 0.1, COL.iron)), open ? B(s * 0.78, 1.05, 0.76, 0.18, 0.14, 0.05, COL.iron) : B(s * 0.08, 1.05, 0, 0.05, 0.14, 0.18, COL.iron)]; });
      return { parts: [...panel(m, -1, 0, 0.18, H), ...panel(m, 0.82, 0, 0.18, H), ...panel(m, -0.82, 2.12, 1.64, 0.38), ...frame(m, H), B(-0.85, 1.06, 0, 0.08, 2.12, 0.25, beamCol(m)), B(0.85, 1.06, 0, 0.08, 2.12, 0.25, beamCol(m)), B(0, 2.13, 0, 1.76, 0.08, 0.25, beamCol(m)), ...leaf],
        boxes: [[-0.91, H / 2, 0, 0.18, H, 0.2], [0.91, H / 2, 0, 0.18, H, 0.2], [0, 2.32, 0, 1.64, 0.36, 0.2], ...(open ? [] : [[0, 1.05, 0, 1.64, 2.1, 0.12] as LBox])] };
    }
    case 'gate': {
      // u: Lage längs des Flügels, off: Abstand von seiner Ebene, a: Schräge. Offen hängt er links im rechten Winkel.
      const w = (u: number, y: number, off: number, l: number, h: number, th: number, c: number, a = 0) => open ? B(-0.77 + off, y, 0.77 + u, th, h, l, c, a ? { r: [-a, 0, 0] } : {}) : B(u, y, off, l, h, th, c, a ? { r: [0, 0, a] } : {});
      const wing = [...[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => w(x, 0.52, 0, 0.13, 0.78 + (2 - Math.abs(i - 2)) * 0.07, 0.05, WOODS[i % 3])), w(0, 0.32, 0.04, 1.5, 0.09, 0.05, COL.beam), w(0, 0.72, 0.04, 1.5, 0.09, 0.05, COL.beam), w(0, 0.52, 0.04, 1.36, 0.08, 0.04, COL.beam, 0.29)];
      return { parts: [...[-0.9, 0.9].flatMap(x => [B(x, 0.6, 0, 0.2, 1.2, 0.2, rock ? S[0] : COL.beam), B(x, 1.22, 0, 0.28, 0.08, 0.28, rock ? S[2] : COL.wood3)]), ...wing], boxes: [[-0.9, 0.6, 0, 0.2, 1.2, 0.2], [0.9, 0.6, 0, 0.2, 1.2, 0.2], ...(open ? [] : [[0, 0.5, 0, 1.6, 1, 0.12] as LBox])] };
    }
    case 'shutters': {
      const w = pieceModel('window', m), c = [0x5f8a86, 0x567e7a], slats = (x: number, z: number, wide: number) => [B(x, 1.42, z, wide, 1.06, 0.05, c[0]), ...[1.02, 1.18, 1.34, 1.5, 1.66, 1.82].map(y => B(x, y, z + 0.035, wide - 0.08, 0.05, 0.03, c[1]))];
      // Offen liegen die Läden außen an der Wand, geschlossen vor dem Glas.
      return { parts: [...w.parts, ...(open ? [...slats(-0.245, 0.16, 0.48), ...slats(0.245, 0.16, 0.48)] : [...slats(-0.76, 0.16, 0.44), ...slats(0.76, 0.16, 0.44)])], boxes: w.boxes };
    }
    case 'gablewindow': {
      const g = pieceModel('gable', m); return { parts: [...g.parts, { ...C(0.42, 0.46, 0, 0.46, 0.2, COL.glass, { r: [PI / 2, 0, 0], n: 18 }), c: 0x9fd0dc }, ...Array.from({ length: 10 }, (_, i) => { const w = (i / 10) * PI * 2; return B(0.42 + Math.cos(w) * 0.25, 0.46 + Math.sin(w) * 0.25, 0, 0.07, 0.18, 0.25, COL.beam, { r: [0, 0, w] }); }), B(0.42, 0.46, 0, 0.04, 0.48, 0.22, COL.beam), B(0.42, 0.46, 0, 0.48, 0.04, 0.22, COL.beam)], boxes: g.boxes };
    }
    case 'roofwindow': {
      // Die Schindeln bleiben rund um eine Öffnung von 0,9 m stehen.
      const boxes = pieceModel('roof', m).boxes, parts: Part[] = [], at = (x: number, u: number, up: number, w: number, h: number, l: number, c: number, o: Opt = {}) => B(x, 0.625 + u * Math.sin(ANG) + up * Math.cos(ANG), -u * Math.cos(ANG) + up * Math.sin(ANG), w, h, l, c, { r: [ANG, 0, 0], ...o });
      for (const x of [-0.73, 0.73]) { parts.push(at(x, 0, -0.06, 0.54, 0.08, HYP, COL.beam)); for (let i = 0; i < 5; i++) parts.push(at(x, ((i + 0.5) / 5 - 0.5) * HYP, 0.02, 0.55, 0.06, HYP / 5 + 0.09, tile[i % 2])); }
      for (const [u, l, k] of [[-0.89, 0.58, 0], [0.89, 0.58, 1]]) parts.push(at(0, u, -0.06, 0.94, 0.08, l, COL.beam), at(0, u, 0.02, 0.94, 0.06, l, tile[k]));
      parts.push(at(-0.46, 0, 0.04, 0.09, 0.2, 1.3, COL.beam), at(0.46, 0, 0.04, 0.09, 0.2, 1.3, COL.beam), at(0, -0.61, 0.04, 1, 0.2, 0.09, COL.beam), at(0, 0.61, 0.04, 1, 0.2, 0.09, COL.beam), at(0, 0, 0.08, 0.05, 0.05, 1.2, COL.beam), at(0, 0, 0.05, 0.86, 0.04, 1.16, COL.glass, { m: 'glass' }));
      return { parts, boxes };
    }
    case 'chimney': {
      // Reicht unter den Ansatzpunkt, damit am schrägen Dach keine Lücke bleibt.
      const parts: Part[] = []; for (let i = 0; i < 9; i++) for (const [x, z] of i % 2 ? [[-0.15, 0], [0.15, 0]] : [[0, -0.15], [0, 0.15]]) parts.push(B(x, -0.72 + i * 0.3, z, i % 2 ? 0.29 : 0.6, 0.29, i % 2 ? 0.6 : 0.29, S[(i + (x > 0 || z > 0 ? 1 : 0)) % 3]));
      parts.push(B(0, 1.9, 0, 0.78, 0.14, 0.78, S[1]), C(0, 2.12, 0, 0.32, 0.36, 0xb5623f, { n: 10, t: 0.85 }), C(0, 2.3, 0, 0.2, 0.03, 0x2b2420, { n: 10 })); return { parts, boxes: [[0, 0.6, 0, 0.6, 2.6, 0.6]] };
    }
    case 'beam': return { parts: [B(0, -0.15, 0, 2.3, 0.26, 0.24, rock ? S[0] : COL.beam), ...(rock ? [-0.66, 0, 0.66].map((x, i) => B(x, -0.15, 0, 0.64, 0.28, 0.27, S[i])) : [B(0, -0.01, 0, 2.3, 0.05, 0.16, COL.wood2)])], boxes: [[0, -0.15, 0, 2.1, 0.26, 0.24]] };
    case 'post': return { parts: [B(0, H / 2, 0, 0.24, H, 0.24, rock ? S[0] : COL.beam), B(0, 0.08, 0, 0.34, 0.16, 0.34, beamCol(m)), B(0, H - 0.08, 0, 0.34, 0.16, 0.34, beamCol(m))], boxes: [[0, H / 2, 0, 0.24, H, 0.24]] };
    case 'fence': return { parts: rock ? [...panel(m, -1, 0, 2, 0.8, 0.26), B(0, 0.84, 0, 2, 0.1, 0.36, S[2])]
      : [-0.9, 0, 0.9].map(x => B(x, 0.5, 0, 0.13, 1, 0.13, COL.beam)).concat([B(0, 0.8, 0.03, 2, 0.12, 0.07, COL.wood), B(0, 0.42, 0.03, 2, 0.12, 0.07, COL.wood2)]), boxes: [[0, 0.5, 0, 2, 1, 0.2]] };
    case 'stairs': return { parts: [...steps(i => [0, 0.25 * (i + 1) - 0.05, 0.8 - 0.4 * i, 1.9, 0.1, 0.44]).map((b, i) => B(b[0], b[1], b[2], b[3], b[4], b[5], rock ? S[i % 3] : WOODS[i % 3])),
      ...(rock ? steps(i => [0, 0.125 * i, 0.8 - 0.4 * i, 1.8, 0.25 * i + 0.1, 0.4]).map(b => B(b[0], b[1] + 0.02, b[2], b[3], b[4], b[5], S[1])) : [-0.88, 0.88].map(x => B(x, 0.5, 0, 0.1, 0.24, HYP, COL.beam, { r: [ANG, 0, 0] })))],
      boxes: steps(i => [0, 0.125 * (i + 1) , 0.8 - 0.4 * i, 1.9, 0.25 * (i + 1), 0.4]) };
    case 'roof': {
      const boxes = steps(i => [0, 0.25 * (i + 0.5) - 0.12, 0.8 - 0.4 * i, 2, 0.24, 0.4]);
      if (m === 'glass') return { parts: [{ ...B(0, 0.6, 0, 1.9, 0.05, HYP, COL.glass, { r: [ANG, 0, 0] }), m: 'glass' }, ...[-0.95, 0, 0.95].map(x => B(x, 0.6, 0, 0.09, 0.1, HYP, COL.beam, { r: [ANG, 0, 0] }))], boxes };
      const parts: Part[] = [B(0, 0.56, 0, 2, 0.08, HYP, COL.beam, { r: [ANG, 0, 0] })];
      for (let i = 0; i < 5; i++) { const f = (i + 0.5) / 5; parts.push(B(0, 1.25 * f + 0.05, 1 - 2 * f, 2.01, 0.06, HYP / 5 + 0.09, tile[i % 2], { r: [ANG - 0.09, 0, 0] })); }
      return { parts, boxes };
    }
    case 'roofcorner': case 'roofinner': {
      const outer = type === 'roofcorner', h = (x: number, z: number) => (outer ? Math.min((1 - z) / 2, (1 - x) / 2) : Math.max((1 - z) / 2, (1 - x) / 2)) * 1.25;
      const P = (x: number, z: number) => [x, h(x, z) + 0.06, z], c = m === 'glass' ? COL.glass : tile[0];
      const parts: Part[] = [{ s: 'prism', p: [0, 0, 0], d: [0, m === 'glass' ? 0.05 : 0.14, 0], c, v: [[P(-1, -1), P(-1, 1), P(1, 1)], [P(-1, -1), P(1, 1), P(1, -1)]], ...(m === 'glass' ? { m: 'glass' as const } : {}) }];
      const boxes: LBox[] = [];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -0.75 + i * 0.5, z = -0.75 + j * 0.5; boxes.push([x, h(x, z) - 0.12, z, 0.5, 0.24, 0.5]); }
      return { parts, boxes };
    }
  }
}

function lighthouse(): Part[] {
  const p: Part[] = [C(0, 0.5, 0, 6, 1, COL.stone2, { n: 12 })];
  for (let i = 0; i < 6; i++) p.push(C(0, 2.2 + i * 2.4, 0, 4.4 - i * 0.32, 2.4, i % 2 ? 0xc4553f : 0xf0e6d2, { t: 0.93, n: 12 }));
  p.push(C(0, 15.4, 0, 3.9, 0.3, COL.beam, { n: 12 }), C(0, 16.8, 0, 2.2, 2.6, COL.glass, { n: 8, m: 'glass' }), { ...C(0, 16.8, 0, 0.9, 1.4, 0xffe9a8, { n: 8 }), m: 'glow' }, C(0, 18.7, 0, 2.9, 1.3, 0xc4553f, { t: 0.05, n: 12 }), O(0, 19.5, 0, 0.4, 0.4, COL.gold));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; p.push(B(Math.cos(a) * 1.85, 16, Math.sin(a) * 1.85, 0.06, 1, 0.06, COL.beam)); }
  p.push(B(0, 1.9, 2.15, 1, 1.9, 0.3, COL.beam));
  return p;
}

/** Windmühlenflügel, getrennt, damit sie sich drehen können. */
/** Streicht alles an einem Bauteil außer den dunklen Balken; Helligkeitsunterschiede bleiben sichtbar. */
export function paint(parts: Part[], hex: number): Part[] {
  const lum = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11, can = (q: Part) => !q.m && q.c !== COL.beam, some = parts.some(can);
  const list = parts.filter(q => (some ? can(q) : !q.m)), mean = list.reduce((s, q) => s + lum(q.c), 0) / (list.length || 1);
  return parts.map(q => {
    if (!list.includes(q)) return q; const f = Math.max(0.82, Math.min(1.06, 1 + (lum(q.c) / mean - 1) * 0.7)), k = (s: number) => Math.min(255, Math.round((hex >> s & 255) * f)) << s;
    return { ...q, c: k(16) | k(8) | k(0) };
  });
}
/** Möbel streichen: nur die vorherrschende Farbe ändert sich, Kissen, Pflanzen und Beschläge bleiben. */
const PAINTED: Partial<Record<PropType, number>> = { bed: 0x5f8a86, palmpot: 0xb5623f, bathtub: 0xf4efe4 };
export function paintProp(type: PropType, parts: Part[], hex: number): Part[] {
  const rgb = (c: number) => [c >> 16 & 255, c >> 8 & 255, c & 255], sum = new Map<number, number>(), ok = (q: Part) => !q.m && q.c !== COL.beam && q.c !== COL.copper, only = PAINTED[type];
  for (const q of parts) if (ok(q)) sum.set(q.c, (sum.get(q.c) ?? 0) + q.d[0] * q.d[1] * q.d[2]);
  const close = (a: number, b: number) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) < 62;
  const weight = (c: number) => [...sum].reduce((s, [k, v]) => s + (close(k, c) ? v : 0), 0), main = only ?? [...sum.keys()].sort((a, b) => weight(b) - weight(a))[0];
  if (main === undefined) return paint(parts, hex);
  const hit = parts.map(q => ok(q) && (only ? q.c === only : close(q.c, main))), done = paint(parts.filter((_, i) => hit[i]), hex); let k = 0; return parts.map((q, i) => (hit[i] ? done[k++] : q));
}
const spin = (n: number, f: (a: number, i: number) => Part[]) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i)).flat();
/** Rad um die x-Achse, Mitte auf der Welle. */
function wheelParts(): Part[] {
  const p: Part[] = [C(0, 0, 0, 0.24, 1.9, COL.beam, { n: 8, r: [0, 0, PI / 2] }), C(0, 0, 0, 0.44, 0.9, COL.dark, { n: 10, r: [0, 0, PI / 2] })];
  for (const x of [-0.42, 0.42]) p.push(...spin(6, a => [B(x, Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.08, 1.36, 0.1, COL.beam, { r: [a, 0, 0] })]), ...spin(12, (a, i) => [B(x, Math.cos(a) * 1.36, Math.sin(a) * 1.36, 0.1, 0.16, 0.76, WOODS[i % 3], { r: [a, 0, 0] })]));
  return [...p, ...spin(12, (a, i) => [B(0, Math.cos(a + 0.26) * 1.36, Math.sin(a + 0.26) * 1.36, 0.8, 0.36, 0.06, WOODS[(i + 1) % 3], { r: [a + 0.26, 0, 0] })])];
}
const sawBlade = (): Part[] => [C(0, 0, 0, 0.86, 0.03, COL.iron, { n: 24, r: [PI / 2, 0, 0] }), C(0, 0, 0, 0.2, 0.1, COL.dark, { n: 8, r: [PI / 2, 0, 0] }), ...spin(16, a => [B(Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0, 0.09, 0.09, 0.035, 0xc3cad0, { r: [0, 0, a + 0.5] })])];
const sprayHead = (): Part[] => [C(0, 0, 0, 0.16, 0.14, 0xb98a3e, { n: 8 }), ...[1, -1].flatMap(s => [C(s * 0.22, 0.03, 0, 0.05, 0.4, 0xb98a3e, { n: 6, r: [0, 0, PI / 2 + s * 0.15] }), ...Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 9; return O(s * (0.4 + t * 2.4), 0.08 + t * 1.5 - t * t * 2.4, s * t * t * 0.7, 0.07 + t * 0.05, 0.07 + t * 0.05, 0xd8f2fa, { n: 0, m: 'glass' }); })])];
const reel2 = (): Part[] => [C(0, 0, 0, 0.36, 1.3, 0xf1e9d2, { n: 12, r: [0, 0, PI / 2] }), ...[-0.66, 0.66].flatMap(x => [C(x, 0, 0, 0.56, 0.06, COL.beam, { n: 12, r: [0, 0, PI / 2] }), B(x * 1.05, 0.2, 0, 0.05, 0.1, 0.1, COL.gold)]), B(0, 0.18, 0, 1.2, 0.02, 0.1, 0x7d9bb0)];
const rakes = (): Part[] => [C(0, 0, 0, 0.18, 0.12, 0xb98a3e, { n: 8 }), ...[0, PI].flatMap(a => { const c = Math.cos(a); return [B(c * 0.42, 0, 0, 0.8, 0.06, 0.06, COL.beam), B(c * 0.8, -0.2, 0, 0.05, 0.4, 0.05, COL.beam), ...[-0.12, 0, 0.12].map(z => B(c * 0.8, -0.42, z, 0.04, 0.16, 0.03, COL.iron)), B(c * 0.8, -0.34, 0, 0.06, 0.05, 0.32, COL.wood)]; })];
/** Teile, die sich drehen: Lage der Achse, Drehachse und Tempo. idle: dreht sich auch ohne Arbeit. */
export const MOVING: Partial<Record<PropType, { parts: () => Part[]; hub: [number, number, number]; axis: 'x' | 'y' | 'z'; speed: number; idle?: boolean }>> = {
  windmill: { parts: () => millSails(), hub: [0, 6.9, 2.35], axis: 'z', speed: -0.55, idle: true }, waterwheel: { parts: wheelParts, hub: [0, 1, 0], axis: 'x', speed: 0.8, idle: true },
  sawmill: { parts: sawBlade, hub: [0.25, 0.92, 0], axis: 'z', speed: -14 }, sprinkler: { parts: sprayHead, hub: [0, 1.22, 0], axis: 'y', speed: 1.6 }, autoloom: { parts: reel2, hub: [0, 0.95, 0.42], axis: 'x', speed: 2.2 }, collector: { parts: rakes, hub: [0, 1.45, 0], axis: 'y', speed: 0.9 },
};
export function millSails(): Part[] {
  const q: Part[] = [C(0, 0, 0, 0.5, 0.3, COL.beam, { n: 8, r: [PI / 2, 0, 0] })];
  for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, c = Math.cos(a), n = Math.sin(a); q.push(B(-n * 2, c * 2, 0, 0.13, 4, 0.1, COL.beam, { r: [0, 0, a] }), B(-n * 2.3 + c * 0.42, c * 2.3 + n * 0.42, 0.02, 0.75, 3.1, 0.04, 0xf4ecd8, { r: [0, 0, a] }), B(-n * 2.3 + c * 0.78, c * 2.3 + n * 0.78, 0.02, 0.07, 3.1, 0.07, COL.wood, { r: [0, 0, a] })); }
  return q;
}
/** Bug zeigt nach -z. Die Wasserlinie liegt bei y = 0. */
function boat(): Part[] {
  const hull = (y: number) => [[0, y + 0.18, -2.1], [-0.55, y, -1.2], [-0.8, y - 0.05, 0.2], [-0.62, y, 1.9], [0.62, y, 1.9], [0.8, y - 0.05, 0.2], [0.55, y, -1.2]], top = hull(0.5), low = hull(-0.2).map(([x, y, z]) => [x * 0.62, y - 0.08, z * 0.86]), v: number[][][] = [];
  for (let i = 0; i < 7; i++) { const j = (i + 1) % 7; v.push([top[i], low[i], top[j]], [top[j], low[i], low[j]], [top[j], low[i], top[i]], [low[j], low[i], top[j]]); }
  const deck = top.map(([x, , z]) => [x * 0.79, 0.12, z * 0.9]), d: number[][][] = []; for (let i = 1; i < 6; i++) d.push([deck[0], deck[i], deck[i + 1]]);
  return [{ s: 'prism', p: [0, 0, 0], d: [0, 0, 0], c: 0x9c5f38, v }, { s: 'prism', p: [0, 0, 0], d: [0, 0.03, 0], c: COL.wood3, v: d }, B(0, 0.36, 0.9, 1.35, 0.07, 0.34, COL.wood2), B(0, 0.36, -0.75, 1.15, 0.07, 0.3, COL.wood2),
    ...[[-0.68, -0.5, 0.21], [0.68, -0.5, -0.21], [-0.72, 1.05, -0.11], [0.72, 1.05, 0.11]].map(([x, z, a]) => B(x, 0.5, z, 0.1, 0.08, 1.6, COL.beam, { r: [0, -a * 0.8, 0] })), C(0, 2.5, -0.55, 0.1, 4.9, COL.beam, { n: 6 }), C(0.36, 2.2, 0.43, 0.07, 2.1, COL.beam, { n: 5, r: [PI / 2, 0.35, 0] }),
    { s: 'prism', p: [0, 0, 0], d: [0, 0, 0], c: 0xf6eedb, v: [[[0.05, 2.27, -0.48], [0.72, 2.27, 1.36], [0.05, 4.8, -0.48]], [[0.68, 2.27, 1.38], [0.01, 2.27, -0.46], [0.01, 4.8, -0.46]]] }, { s: 'prism', p: [0, 0, 0], d: [0, 0, 0], c: 0xd9694a, v: [[[0.02, 0.8, -1.95], [0.02, 0.95, -0.65], [0.02, 4.5, -0.6]], [[-0.02, 0.95, -0.65], [-0.02, 0.8, -1.95], [-0.02, 4.5, -0.6]]] }, B(0, 4.95, -0.36, 0.03, 0.2, 0.35, COL.gold), B(0, 0.1, 1.98, 0.07, 0.9, 0.22, COL.beam)];
}

export function propModel(type: PropType): Model {
  const legs = (w: number, d: number, h: number, c = COL.beam, s = 0.1) => [-1, 1].flatMap(a => [-1, 1].map(b => B((a * w) / 2, h / 2, (b * d) / 2, s, h, s, c)));
  const one = (w: number, h: number, d: number): LBox[] => [[0, h / 2, 0, w, h, d]];
  switch (type) {
    case 'workbench': return { parts: [...legs(1.4, 0.6, 0.85, COL.beam, 0.13), B(0, 0.9, -0.2, 1.6, 0.1, 0.38, COL.wood), B(0, 0.9, 0.2, 1.6, 0.1, 0.38, COL.wood3), B(0, 0.3, 0, 1.4, 0.06, 0.55, COL.wood2), B(0.4, 0.99, 0.1, 0.5, 0.05, 0.09, COL.beam), B(0.65, 1.02, 0.1, 0.12, 0.1, 0.24, COL.iron), B(-0.45, 1, -0.05, 0.45, 0.08, 0.3, COL.wood3, { r: [0, 0.3, 0] })], boxes: one(1.6, 0.95, 0.8) };
    case 'campfire': { const p: Part[] = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; p.push(R(Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45, 0.26, 0.22, STONES[i % 3])); } for (let i = 0; i < 4; i++) p.push(C(0, 0.2, 0, 0.11, 0.7, COL.bark, { r: [0.95, i * PI / 2, 0], n: 6 })); p.push({ ...C(0, 0.42, 0, 0.4, 0.65, COL.fire, { t: 0.1, n: 6 }), m: 'glow' }, { ...C(0.06, 0.36, 0.05, 0.22, 0.45, 0xffe08a, { t: 0.1, n: 5 }), m: 'glow' }); return { parts: p, boxes: [[0, 0.15, 0, 0.9, 0.3, 0.9]] }; }
    case 'furnace': return { parts: [B(0, 0.5, 0, 1.2, 1, 1.2, COL.stone2), B(0, 1.15, 0, 1, 0.3, 1, COL.stone), B(0, 1.55, 0, 0.6, 0.5, 0.6, COL.stone2), B(0, 0.45, 0.6, 0.6, 0.6, 0.08, 0x3a2f2a), { ...B(0, 0.36, 0.63, 0.44, 0.34, 0.06, COL.fire), m: 'glow' }, B(0, 0.82, 0.62, 0.8, 0.14, 0.12, COL.stone3), B(-0.5, 0.1, 0.5, 0.3, 0.2, 0.3, COL.stone3), B(0.5, 0.1, 0.5, 0.3, 0.2, 0.3, COL.stone3)], boxes: [[0, 0.65, 0, 1.2, 1.3, 1.2], [0, 1.55, 0, 0.6, 0.5, 0.6]] };
    case 'loom': return { parts: [...[-0.62, 0.62].flatMap(x => [B(x, 0.8, 0, 0.1, 1.6, 0.1, COL.beam), B(x, 0.06, 0, 0.12, 0.12, 0.8, COL.beam)]), B(0, 1.5, 0, 1.34, 0.12, 0.12, COL.wood), B(0, 0.5, 0, 1.34, 0.12, 0.12, COL.wood), B(0, 1.15, 0, 1, 0.6, 0.03, 0xeee3c8), B(0, 0.75, 0, 1, 0.3, 0.05, 0x7d9bb0), B(0, 0.68, 0, 1, 0.05, 0.06, COL.red)], boxes: one(1.4, 1.6, 0.4) };
    case 'chest': return { parts: [B(0, 0.25, 0, 1, 0.5, 0.6, COL.wood), B(0, 0.6, 0, 1.02, 0.22, 0.62, COL.wood2), B(0, 0.5, 0, 1.04, 0.05, 0.64, COL.beam), ...[-0.4, 0.4].map(x => B(x, 0.37, 0, 0.09, 0.74, 0.66, COL.beam)), B(0, 0.5, 0.32, 0.16, 0.2, 0.05, COL.gold)], boxes: one(1, 0.72, 0.62) };
    case 'bed': return { parts: [B(0, 0.22, 0, 1.1, 0.24, 2.1, COL.wood2), B(0, 0.42, 0.03, 1, 0.2, 1.95, 0xf2ead8), B(0, 0.46, 0.35, 1.06, 0.2, 1.35, 0x5f8a86), B(0, 0.5, -0.3, 1.06, 0.14, 0.2, 0xf2ead8), B(0, 0.58, -0.75, 0.75, 0.14, 0.4, 0xffffff), B(0, 0.5, -1.02, 1.14, 1, 0.1, COL.beam), B(0, 0.3, 1.02, 1.14, 0.6, 0.1, COL.beam)], boxes: one(1.1, 0.55, 2.1) };
    case 'table': return { parts: [...legs(1.25, 0.65, 0.75), ...[-0.3, 0, 0.3].map((z, i) => B(0, 0.78, z, 1.5, 0.08, 0.29, WOODS[i])), C(0.35, 0.88, 0.05, 0.22, 0.14, 0xa65a3c, { n: 8, t: 1.2 })], boxes: one(1.5, 0.82, 0.9) };
    case 'chair': return { parts: [...legs(0.38, 0.38, 0.45, COL.beam, 0.07), B(0, 0.47, 0, 0.48, 0.06, 0.48, COL.wood), B(-0.19, 0.75, -0.2, 0.07, 0.55, 0.07, COL.beam), B(0.19, 0.75, -0.2, 0.07, 0.55, 0.07, COL.beam), B(0, 0.88, -0.2, 0.44, 0.2, 0.05, COL.wood3)], boxes: one(0.48, 0.5, 0.48) };
    case 'shelf': return { parts: [...[-0.56, 0.56].map(x => B(x, 0.8, 0, 0.08, 1.6, 0.4, COL.beam)), ...[0.1, 0.6, 1.1, 1.56].map((y, i) => B(0, y, 0, 1.12, 0.06, 0.4, WOODS[i % 3])), C(-0.3, 0.75, 0, 0.2, 0.24, 0xa65a3c, { n: 8 }), C(0, 0.72, 0.03, 0.16, 0.18, 0x7d9bb0, { n: 8 }), B(0.3, 1.22, 0, 0.3, 0.18, 0.24, COL.cloth), C(-0.25, 0.24, 0, 0.3, 0.22, COL.wood3, { n: 8 }), C(0.25, 0.26, 0, 0.24, 0.26, COL.plaster, { n: 8 })], boxes: one(1.2, 1.6, 0.4) };
    case 'lantern': return { parts: [B(0, 0.03, 0, 0.26, 0.06, 0.26, COL.copper), { ...B(0, 0.2, 0, 0.13, 0.22, 0.13, 0xffd27a), m: 'glow' }, ...legs(0.2, 0.2, 0.36, COL.copper, 0.03), B(0, 0.38, 0, 0.27, 0.05, 0.27, COL.copper), C(0, 0.45, 0, 0.16, 0.1, COL.copper, { t: 0.2, n: 6 })], boxes: [] };
    case 'rug': return { parts: [B(0, 0.015, 0, 2, 0.03, 1.4, 0xa84f3d), B(0, 0.02, 0, 1.75, 0.03, 1.15, 0xe3c98d), B(0, 0.024, 0, 1.5, 0.03, 0.9, 0x4f7a78), B(0, 0.028, 0, 0.5, 0.03, 0.5, 0xe3c98d, { r: [0, PI / 4, 0] })], boxes: [] };
    case 'flowerpot': return { parts: [C(0, 0.16, 0, 0.34, 0.32, 0xb5623f, { t: 1.3, n: 8 }), ...[[0, 0], [0.1, 0.07], [-0.1, 0.05], [0.02, -0.11]].flatMap(([x, z], i) => [C(x, 0.42, z, 0.03, 0.3, COL.leaf, { n: 4 }), O(x * 1.4, 0.58 + (i % 2) * 0.07, z * 1.4, 0.15, 0.13, [0xf2c14e, 0xe8786b, 0xffffff, 0xb58bd6][i])])], boxes: [] };
    case 'garden': return { parts: [B(0, 0.12, 0, 1.66, 0.2, 1.06, 0x6a4a35), B(0, 0.14, -0.56, 1.8, 0.28, 0.08, COL.wood), B(0, 0.14, 0.56, 1.8, 0.28, 0.08, COL.wood), B(-0.86, 0.14, 0, 0.08, 0.28, 1.2, COL.wood2), B(0.86, 0.14, 0, 0.08, 0.28, 1.2, COL.wood2), ...[-0.3, 0, 0.3].map(z => B(0, 0.24, z, 1.6, 0.06, 0.14, 0x7a573f))], boxes: [[0, 0.14, 0, 1.8, 0.28, 1.2]] };
    case 'fireplace': return { parts: [B(-0.6, 0.6, 0, 0.36, 1.2, 0.7, 0xa8563f), B(0.6, 0.6, 0, 0.36, 1.2, 0.7, 0x9c4d38), B(0, 0.6, -0.3, 0.9, 1.2, 0.12, 0x4a322b), B(0, 0.05, 0.05, 1.6, 0.1, 0.8, COL.stone), B(0, 1.27, 0.03, 1.7, 0.14, 0.82, COL.beam), B(0, 1.85, -0.05, 1, 1.1, 0.55, 0xa8563f), C(0, 0.18, 0, 0.13, 0.7, COL.bark, { r: [0, 0, PI / 2], n: 6 }), { ...C(-0.12, 0.42, 0, 0.36, 0.55, COL.fire, { t: 0.1, n: 6 }), m: 'glow' }, { ...C(0.17, 0.38, 0.03, 0.26, 0.42, 0xffe08a, { t: 0.1, n: 5 }), m: 'glow' }], boxes: one(1.6, 2.4, 0.75) };
    case 'bookcase': { const p: Part[] = [B(0, 1.05, -0.17, 1.4, 2.1, 0.05, COL.beam), ...[-0.67, 0.67].map(x => B(x, 1.05, 0, 0.07, 2.1, 0.4, COL.beam))]; const cs = [0xa84f3d, 0x4f7a78, 0xd9a441, 0x6b5b8c, 0x7a9152, 0xe3d6b8]; for (let r = 0; r < 4; r++) { p.push(B(0, 0.08 + r * 0.5, 0, 1.3, 0.05, 0.38, COL.wood)); for (let i = 0; i < 9; i++) if ((i * 7 + r * 3) % 8) p.push(B(-0.54 + i * 0.135, 0.28 + r * 0.5, 0.02, 0.1, 0.3 + ((i * 5 + r) % 3) * 0.04, 0.24, cs[(i * 3 + r) % 6])); } p.push(B(0, 2.08, 0, 1.4, 0.06, 0.4, COL.beam)); return { parts: p, boxes: one(1.4, 2.1, 0.4) }; }
    case 'well': return { parts: [...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * PI * 2; return B(Math.cos(a) * 0.62, 0.4, Math.sin(a) * 0.62, 0.24, 0.8, 0.42, STONES[i % 3], { r: [0, -a, 0] }); }), C(0, 0.5, 0, 1.1, 0.06, 0x4a90a4, { n: 10 }), B(-0.72, 1.2, 0, 0.12, 1.6, 0.12, COL.beam), B(0.72, 1.2, 0, 0.12, 1.6, 0.12, COL.beam), C(0, 1.6, 0, 0.13, 1.4, COL.wood, { r: [0, 0, PI / 2], n: 8 }), C(0, 1.1, 0, 0.25, 0.25, COL.wood2, { n: 8 }), C(0, 1.4, 0, 0.03, 0.4, COL.cloth, { n: 4 }), B(0, 2.13, 0.36, 1.8, 0.08, 0.9, COL.shingle, { r: [0.55, 0, 0] }), B(0, 2.13, -0.36, 1.8, 0.08, 0.9, COL.shingle2, { r: [-0.55, 0, 0] })], boxes: [[0, 0.4, 0, 1.45, 0.8, 1.45]] };
    case 'bench': return { parts: [...[-0.6, 0.6].flatMap(x => [B(x, 0.22, 0, 0.07, 0.44, 0.5, COL.dark), B(x, 0.68, -0.24, 0.07, 0.5, 0.06, COL.dark)]), ...[-0.15, 0.02, 0.19].map((z, i) => B(0, 0.46, z, 1.6, 0.05, 0.15, WOODS[i])), B(0, 0.68, -0.21, 1.6, 0.13, 0.05, COL.wood), B(0, 0.86, -0.22, 1.6, 0.13, 0.05, COL.wood3)], boxes: one(1.6, 0.48, 0.55) };
    case 'banner': return { parts: [C(0, 1.6, 0, 0.09, 3.2, COL.beam, { n: 6 }), C(0, 0.05, 0, 0.4, 0.1, COL.stone, { n: 8 }), C(0, 2.95, 0.3, 0.06, 0.9, COL.beam, { r: [PI / 2, 0, 0], n: 6 }), B(0, 2.25, 0.36, 0.03, 1.35, 0.65, 0x3f7f86), B(0, 2.4, 0.36, 0.045, 0.32, 0.32, COL.gold, { r: [PI / 4, 0, 0] }), B(0, 1.55, 0.36, 0.04, 0.1, 0.65, COL.gold), O(0, 3.24, 0, 0.16, 0.16, COL.gold)], boxes: [[0, 1.6, 0, 0.2, 3.2, 0.2]] };
    case 'statue': return { parts: [B(0, 0.25, 0, 1.2, 0.5, 1.6, COL.stone2), ...deer(COL.stone3, COL.stone).map(q => ({ ...q, p: [q.p[0], q.p[1] + 0.5, q.p[2]] as [number, number, number] }))], boxes: [[0, 0.25, 0, 1.2, 0.5, 1.6], [0, 1.1, 0, 0.5, 1.2, 1.2]] };
    case 'lamp': return { parts: [C(0, 0.05, 0, 0.4, 0.1, COL.copper, { n: 8 }), C(0, 0.7, 0, 0.07, 1.3, COL.copper, { n: 6 }), C(0, 1.36, 0, 0.26, 0.08, COL.copper, { n: 6, t: 1.4 }), { s: 'gem', p: [0, 1.6, 0], d: [0.26, 0.46, 0.26], c: 0xa8f0ff, m: 'glow' }], boxes: [[0, 0.8, 0, 0.25, 1.6, 0.25]] };
    case 'telescope': return { parts: [0, 1, 2].map(i => C(Math.cos(i * 2.09) * 0.25, 0.6, Math.sin(i * 2.09) * 0.25, 0.06, 1.3, COL.beam, { r: [-Math.sin(i * 2.09) * 0.35, 0, Math.cos(i * 2.09) * 0.35], n: 5 })).concat([C(0, 1.35, -0.1, 0.18, 0.9, COL.copper, { r: [-1.25, 0, 0], n: 8, t: 1.35 }), C(0, 1.22, 0.4, 0.13, 0.3, COL.gold, { r: [-1.25, 0, 0], n: 8 })]), boxes: [[0, 0.7, 0, 0.5, 1.4, 0.5]] };
    case 'tent': return { parts: [...[-1, 1].map(q => B(q * 0.5, 0.78, 0, 0.05, 1.85, 2.4, 0xd8a45f, { r: [0, 0, q * 0.56] })), C(0, 0.8, 1.15, 0.08, 1.65, COL.beam, { n: 5 }), C(0, 0.8, -1.15, 0.08, 1.65, COL.beam, { n: 5 }), B(0, 0.06, 0, 1.3, 0.1, 2, 0x4f7a78), B(0, 0.15, -0.75, 0.8, 0.14, 0.35, 0xf2ead8), { s: 'prism', p: [0, 0, 0], d: [0, 0, 0.02], c: 0xc48f4c, v: [[[-0.95, 0, -1.18], [0.95, 0, -1.18], [0, 1.55, -1.18]], [[0.95, 0, -1.19], [-0.95, 0, -1.19], [0, 1.55, -1.19]]] }], boxes: [[-0.8, 0.4, 0, 0.3, 0.8, 2.4], [0.8, 0.4, 0, 0.3, 0.8, 2.4], [0, 0.7, -1.1, 1.4, 1.4, 0.15]] };
    case 'boat': return { parts: boat(), boxes: [[0, 0.1, 0, 1.5, 0.8, 3.6]] };
    case 'bigtable': return { parts: [...legs(2.4, 0.75, 0.75, COL.beam, 0.14), ...[-0.36, 0, 0.36].map((z, i) => B(0, 0.78, z, 2.8, 0.08, 0.35, WOODS[i])), ...[-0.9, 0, 0.9].map((x, i) => C(x, 0.86, 0.1 * (i - 1), 0.3, 0.08, [0xa65a3c, COL.gold, 0x7d9bb0][i], { n: 10, t: 1.2 }))], boxes: one(2.8, 0.82, 1.1) };
    case 'aquarium': return { parts: [B(0, 0.3, 0, 1.5, 0.5, 0.62, COL.wood), B(0, 0.57, 0, 1.6, 0.08, 0.7, COL.beam), B(-0.38, 0.3, 0.315, 0.64, 0.4, 0.02, COL.wood3), B(0.38, 0.3, 0.315, 0.64, 0.4, 0.02, COL.wood3), B(0, 0.65, 0, 1.48, 0.09, 0.58, 0xe3cf98), B(0, 1.46, 0, 1.56, 0.07, 0.66, COL.beam),
      ...[-0.76, 0.76].flatMap(x => [-0.31, 0.31].map(z => B(x, 1.02, z, 0.04, 0.84, 0.04, COL.beam))), { ...B(0, 1.02, 0, 1.52, 0.8, 0.62, 0x6fc3dc), m: 'glass' }, R(0.45, 0.76, -0.1, 0.28, 0.24, COL.stone2), R(0.6, 0.73, 0.1, 0.18, 0.16, COL.stone3), ...[[-0.55, 0.5, -0.12], [-0.45, 0.36, 0.05], [-0.62, 0.3, 0.12], [0.12, 0.42, -0.2]].map(([x, h, z], i) => C(x, 0.68 + h / 2, z, 0.07, h, i % 2 ? COL.leaf2 : COL.leaf, { t: 0.2, n: 4, r: [0, 0, i % 2 ? 0.14 : -0.1] }))], boxes: one(1.6, 1.5, 0.7) };
    case 'signpost': return { parts: [C(0, 1.1, 0, 0.14, 2.2, COL.beam, { n: 6 }), O(0, 2.24, 0, 0.2, 0.18, COL.gold), R(0.05, 0.08, 0.04, 0.5, 0.24, COL.stone), ...[[1.9, 0.12, 1, 0.12], [1.52, -0.1, -1, -0.35]].flatMap(([y, x, s, a]) => [B(x, y, 0.07, 0.8, 0.24, 0.06, s > 0 ? COL.wood3 : COL.wood, { r: [0, a, 0] }), B(x + s * 0.4 * Math.cos(a), y, 0.07 - s * 0.4 * Math.sin(a), 0.17, 0.17, 0.058, s > 0 ? COL.wood3 : COL.wood, { r: [0, a, PI / 4] }), B(x, y, 0.103, 0.5, 0.035, 0.01, COL.beam, { r: [0, a, 0] })])], boxes: [[0, 1.1, 0, 0.35, 2.2, 0.35]] };
    case 'sofa': return { parts: [B(0, 0.24, 0, 2, 0.28, 0.85, 0x3f7f86), B(-0.45, 0.44, 0.06, 0.88, 0.16, 0.7, 0x4f9099), B(0.45, 0.44, 0.06, 0.88, 0.16, 0.7, 0x4f9099), B(0, 0.62, -0.34, 2, 0.62, 0.2, 0x3f7f86), B(-0.92, 0.46, 0, 0.18, 0.48, 0.85, 0x37717a), B(0.92, 0.46, 0, 0.18, 0.48, 0.85, 0x37717a), B(-0.62, 0.64, -0.12, 0.4, 0.36, 0.14, COL.gold, { r: [-0.3, 0, 0.15] }), ...legs(1.8, 0.65, 0.12)], boxes: one(2, 0.75, 0.85) };
    case 'wardrobe': return { parts: [B(0, 1.05, 0, 1.4, 2.0, 0.6, COL.wood2), ...[-0.34, 0.34].map((x, i) => B(x, 1.08, 0.31, 0.62, 1.75, 0.04, WOODS[i * 2])), B(0, 2.08, 0, 1.5, 0.1, 0.7, COL.beam), B(0, 0.06, 0, 1.46, 0.12, 0.66, COL.beam), O(-0.07, 1.05, 0.36, 0.07, 0.07, COL.gold), O(0.07, 1.05, 0.36, 0.07, 0.07, COL.gold)], boxes: one(1.4, 2.1, 0.65) };
    case 'kitchen': return { parts: [B(0, 0.42, 0, 2, 0.84, 0.66, COL.wood), B(0, 0.88, 0, 2.06, 0.08, 0.72, COL.stone3), ...[-0.68, 0, 0.68].map((x, i) => B(x, 0.45, 0.34, 0.58, 0.66, 0.03, WOODS[(i + 1) % 3])), C(-0.6, 0.99, 0.02, 0.42, 0.16, COL.copper, { n: 10, t: 1.1 }), C(0, 0.94, 0, 0.45, 0.04, COL.dark, { n: 10 }), C(0, 1.06, 0, 0.36, 0.22, COL.iron, { n: 10 }), C(0.62, 1.04, -0.1, 0.18, 0.26, 0xa65a3c, { n: 8 }), B(0.35, 1.0, 0.15, 0.32, 0.04, 0.22, COL.wood3)], boxes: one(2, 0.92, 0.7) };
    case 'bathtub': return { parts: [B(0, 0.4, 0, 0.8, 0.55, 1.7, 0xf4efe4), B(0, 0.68, 0, 0.92, 0.08, 1.86, COL.copper), B(0, 0.7, 0, 0.7, 0.06, 1.6, 0x8fd0d8), ...[[-0.1, 0.5], [0.15, 0.3], [0, 0.1], [-0.18, 0.2], [0.12, 0.6]].map(([x, z]) => O(x, 0.74, z, 0.22, 0.16, 0xffffff)), ...legs(0.6, 1.4, 0.16, COL.copper, 0.12), C(0, 0.9, -0.84, 0.07, 0.4, COL.copper, { n: 6 }), C(0, 1.08, -0.72, 0.06, 0.28, COL.copper, { r: [PI / 2, 0, 0], n: 6 })], boxes: one(0.9, 0.72, 1.86) };
    case 'piano': return { parts: [B(0, 0.65, -0.14, 1.5, 1.3, 0.45, 0x5a3626), B(0, 0.68, 0.2, 1.5, 0.14, 0.35, 0x6e4430), B(0, 0.77, 0.22, 1.36, 0.04, 0.26, 0xfaf6ea), ...Array.from({ length: 13 }, (_, i) => i % 7 === 2 || i % 7 === 6 ? null : B(-0.6 + i * 0.1, 0.8, 0.17, 0.045, 0.03, 0.15, 0x1f1c1c)).filter(x => !!x) as Part[], ...[-0.68, 0.68].map(x => B(x, 0.32, 0.3, 0.09, 0.64, 0.09, 0x6e4430)), B(0, 1.33, -0.12, 1.56, 0.06, 0.52, 0x6e4430), B(0, 1.02, 0.1, 0.4, 0.28, 0.02, 0xfaf6ea, { r: [-0.15, 0, 0] })], boxes: one(1.5, 1.3, 0.75) };
    case 'globe': return { parts: [C(0, 0.05, 0, 0.5, 0.1, COL.beam, { n: 8 }), C(0, 0.35, 0, 0.09, 0.6, COL.beam, { n: 6 }), O(0, 0.86, 0, 0.52, 0.52, 0x3f8fb0, { n: 2 }), O(0.13, 0.95, 0.12, 0.3, 0.28, 0x86b35a), O(-0.12, 0.78, 0.14, 0.27, 0.24, 0xd8c078), O(-0.05, 0.93, -0.15, 0.3, 0.26, 0x86b35a), B(0, 0.86, 0, 0.62, 0.04, 0.1, COL.gold, { r: [0, 0, 0.4] })], boxes: one(0.5, 1.1, 0.5) };
    case 'easel': return { parts: [C(-0.25, 0.8, 0.05, 0.05, 1.7, COL.beam, { n: 5, r: [-0.12, 0, -0.12] }), C(0.25, 0.8, 0.05, 0.05, 1.7, COL.beam, { n: 5, r: [-0.12, 0, 0.12] }), C(0, 0.75, -0.25, 0.05, 1.6, COL.beam, { n: 5, r: [0.25, 0, 0] }), B(0, 1.1, 0.06, 0.75, 0.6, 0.04, 0xfaf3e0, { r: [-0.12, 0, 0] }), B(0, 1.22, 0.085, 0.67, 0.26, 0.02, 0x8cc4dc, { r: [-0.12, 0, 0] }), B(0, 0.97, 0.11, 0.67, 0.25, 0.02, 0x7fae55, { r: [-0.12, 0, 0] }), B(0.12, 1.1, 0.115, 0.1, 0.2, 0.02, 0xc4553f, { r: [-0.12, 0, 0] }), O(-0.2, 1.27, 0.1, 0.09, 0.09, COL.gold), B(0, 0.76, 0.14, 0.7, 0.04, 0.09, COL.wood)], boxes: one(0.7, 1.5, 0.5) };
    case 'candles': return { parts: [C(0, 0.03, 0, 0.24, 0.05, COL.copper, { n: 8 }), C(0, 0.18, 0, 0.04, 0.28, COL.copper, { n: 5 }), B(0, 0.3, 0, 0.34, 0.03, 0.04, COL.copper), ...[-0.16, 0, 0.16].flatMap((x, i) => [C(x, 0.39 + (i === 1 ? 0.04 : 0), 0, 0.05, 0.16, 0xf8f0dc, { n: 6 }), { ...C(x, 0.51 + (i === 1 ? 0.04 : 0), 0, 0.035, 0.08, 0xffd27a, { t: 0.1, n: 5 }), m: 'glow' as const }])], boxes: [] };
    case 'pearllamp': return { parts: [C(0, 0.06, 0, 0.36, 0.12, 0xe8c9a8, { n: 9, t: 0.7 }), ...[-0.8, -0.4, 0, 0.4, 0.8].map(a => B(Math.sin(a) * 0.17, 0.32 + Math.cos(a) * 0.08, -0.1, 0.13, 0.42, 0.04, 0xf3d9c0, { r: [-0.25, 0, -a * 0.6] })), { ...O(0, 0.28, 0.06, 0.24, 0.24, 0xfff4e6, { n: 2 }), m: 'glow' }], boxes: [] };
    case 'palmpot': return { parts: [C(0, 0.2, 0, 0.42, 0.4, 0xb5623f, { t: 1.25, n: 8 }), C(0.03, 0.8, 0, 0.1, 0.9, 0xa58055, { n: 6, r: [0, 0, -0.06] }), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * PI * 2; return B(0.06 + Math.cos(a) * 0.32, 1.26 - (i % 2) * 0.05, Math.sin(a) * 0.32, 0.7, 0.03, 0.17, i % 2 ? 0x6fa24a : 0x83b356, { r: [0, -a, -0.4] }); })], boxes: one(0.45, 0.6, 0.45) };
    case 'barrel': return { parts: [C(0, 0.24, 0, 0.56, 0.48, COL.wood2, { n: 10, t: 1.2 }), C(0, 0.71, 0, 0.67, 0.47, COL.wood, { n: 10, t: 0.83 }), C(0, 0.24, 0, 0.66, 0.07, COL.dark, { n: 10 }), C(0, 0.72, 0, 0.66, 0.07, COL.dark, { n: 10 })], boxes: one(0.62, 0.95, 0.62) };
    case 'crates': return { parts: [...[[-0.36, 0.35, 0, 0.68], [0.37, 0.3, 0.02, 0.6], [-0.1, 1.0, 0, 0.6]].flatMap(([x, y, z, w], i) => [B(x, y, z, w, w, w, WOODS[i]), B(x, y + w / 2 - 0.04, z, w + 0.03, 0.07, w + 0.03, COL.beam), B(x, y - w / 2 + 0.04, z, w + 0.03, 0.07, w + 0.03, COL.beam)])], boxes: [[0, 0.33, 0, 1.4, 0.66, 0.7], [-0.1, 1, 0, 0.62, 0.62, 0.62]] };
    case 'path': return { parts: [C(-0.22, 0.02, -0.2, 0.66, 0.09, COL.stone3, { n: 7 }), C(0.33, 0.015, 0.05, 0.5, 0.09, COL.stone, { n: 6 }), C(-0.12, 0.018, 0.36, 0.5, 0.09, COL.stone2, { n: 6 }), C(0.3, 0.01, -0.42, 0.34, 0.09, COL.stone3, { n: 6 })], boxes: [] };
    case 'streetlamp': return { parts: [C(0, 0.1, 0, 0.36, 0.2, COL.dark, { n: 8, t: 0.7 }), C(0, 1.15, 0, 0.09, 2.2, COL.dark, { n: 6 }), B(0, 2.22, 0, 0.3, 0.05, 0.3, COL.dark), { ...B(0, 2.4, 0, 0.2, 0.3, 0.2, 0xffdf98), m: 'glow' }, ...[-1, 1].flatMap(a => [-1, 1].map(b => B(a * 0.13, 2.4, b * 0.13, 0.03, 0.34, 0.03, COL.dark))), C(0, 2.64, 0, 0.42, 0.18, COL.dark, { n: 4, t: 0.15, r: [0, PI / 4, 0] })], boxes: [[0, 1.2, 0, 0.18, 2.4, 0.18]] };
    case 'stonelamp': return { parts: [C(0, 0.08, 0, 0.62, 0.16, COL.stone2, { n: 6 }), C(0, 0.42, 0, 0.24, 0.55, COL.stone, { n: 6 }), C(0, 0.74, 0, 0.42, 0.12, COL.stone3, { n: 6, t: 1.25 }), { ...B(0, 0.94, 0, 0.2, 0.24, 0.2, 0xffd48a), m: 'glow' }, ...[-1, 1].flatMap(a => [-1, 1].map(b => B(a * 0.15, 0.94, b * 0.15, 0.08, 0.28, 0.08, COL.stone))), C(0, 1.18, 0, 0.8, 0.22, COL.stone2, { n: 6, t: 0.25 }), O(0, 1.33, 0, 0.13, 0.13, COL.stone3)], boxes: one(0.45, 1.25, 0.45) };
    case 'rosearch': return { parts: [...[-0.9, 0.9].flatMap(x => [B(x, 1.1, -0.2, 0.08, 2.2, 0.08, COL.wood3), B(x, 1.1, 0.2, 0.08, 2.2, 0.08, COL.wood3)]), B(0, 2.3, 0, 1.9, 0.07, 0.5, COL.wood3), ...Array.from({ length: 34 }, (_, i) => { const t = i / 33, x = t < 0.36 ? -0.9 : t > 0.64 ? 0.9 : -0.9 + ((t - 0.36) / 0.28) * 1.8, y = t < 0.36 ? 0.3 + (t / 0.36) * 2 : t > 0.64 ? 0.3 + ((1 - t) / 0.36) * 2 : 2.38; return i % 2 ? O(x + ((i * 7) % 5 - 2) * 0.05, y, ((i * 3) % 5 - 2) * 0.12, 0.42, 0.36, i % 4 === 1 ? COL.leaf : COL.leaf2, { n: 0 }) : O(x + ((i * 5) % 5 - 2) * 0.07, y + 0.05, ((i * 7) % 5 - 2) * 0.15, 0.24, 0.22, [0xeb9bab, 0xf7c9d2, 0xd9667f][(i / 2) % 3 | 0], { n: 0 }); })], boxes: [[-0.9, 1.1, 0, 0.12, 2.2, 0.5], [0.9, 1.1, 0, 0.12, 2.2, 0.5]] };
    case 'hammock': return { parts: [...[-1.4, 1.4].map(x => C(x, 0.7, 0, 0.14, 1.4, COL.beam, { n: 6, r: [0, 0, x > 0 ? -0.12 : 0.12] })), ...[-3, -2, -1, 0, 1, 2, 3].map(i => B(i * 0.3, 0.42 + (i * i) * 0.055, 0, 0.34, 0.05, 0.75 - Math.abs(i) * 0.06, i % 2 ? 0xe9dfc4 : 0xc4553f, { r: [0, 0, i * 0.12] })), ...[-1, 1].map(q => C(q * 1.22, 1.08, 0, 0.03, 0.45, COL.cloth, { n: 4, r: [0, 0, -q * 1.0] }))], boxes: [[0, 0.45, 0, 2.2, 0.35, 0.7], [-1.4, 0.7, 0, 0.16, 1.4, 0.16], [1.4, 0.7, 0, 0.16, 1.4, 0.16]] };
    case 'swing': return { parts: [...[-1.1, 1.1].flatMap(x => [-1, 1].map(q => C(x, 1.2, q * 0.33, 0.12, 2.55, COL.beam, { n: 6, r: [-q * 0.26, 0, 0] }))), C(0, 2.42, 0, 0.13, 2.5, COL.beam, { n: 6, r: [0, 0, PI / 2] }), ...[-0.35, 0.35].map(x => C(x, 1.45, 0, 0.03, 1.9, COL.cloth, { n: 4 })), B(0, 0.5, 0, 0.9, 0.06, 0.32, COL.wood3)], boxes: [[-1.1, 1.2, 0, 0.14, 2.4, 0.9], [1.1, 1.2, 0, 0.14, 2.4, 0.9]] };
    case 'birdhouse': return { parts: [C(0, 0.75, 0, 0.1, 1.5, COL.beam, { n: 6 }), B(0, 1.68, 0, 0.38, 0.4, 0.36, 0x8cc4dc), C(0, 1.7, 0.185, 0.13, 0.02, 0x2b2420, { n: 8, r: [PI / 2, 0, 0] }), C(0, 1.58, 0.24, 0.03, 0.14, COL.beam, { n: 4, r: [PI / 2, 0, 0] }), B(-0.13, 1.95, 0, 0.36, 0.05, 0.5, COL.shingle, { r: [0, 0, 0.65] }), B(0.13, 1.95, 0, 0.36, 0.05, 0.5, COL.shingle2, { r: [0, 0, -0.65] })], boxes: [[0, 1, 0, 0.25, 2, 0.25]] };
    case 'sundial': return { parts: [C(0, 0.08, 0, 0.8, 0.16, COL.stone2, { n: 8 }), C(0, 0.5, 0, 0.4, 0.75, COL.stone, { n: 8, t: 0.8 }), C(0, 0.93, 0, 0.8, 0.12, COL.stone3, { n: 12 }), { s: 'prism', p: [0, 0.99, 0], d: [0, 0, 0.04], c: COL.gold, v: [[[-0.25, 0, 0.02], [0.2, 0, 0.02], [0.2, 0.28, 0.02]], [[0.2, 0, 0.0], [-0.25, 0, 0.0], [0.2, 0.28, 0.0]]] }, ...Array.from({ length: 8 }, (_, i) => B(Math.cos(i * PI / 4) * 0.32, 1.0, Math.sin(i * PI / 4) * 0.32, 0.06, 0.02, 0.06, COL.gold))], boxes: one(0.65, 1, 0.65) };
    case 'windmill': { const q: Part[] = [C(0, 0.4, 0, 5, 0.8, COL.stone2, { n: 8 }), C(0, 2.2, 0, 4.4, 2.8, COL.stone3, { n: 8, t: 0.86 }), C(0, 5.4, 0, 3.75, 3.6, 0xf0e6d2, { n: 8, t: 0.82 }), C(0, 3.65, 0, 4.6, 0.16, COL.beam, { n: 8 }), C(0, 8, 0, 3.7, 1.8, COL.shingle, { n: 8, t: 0.12 }), C(0, 6.9, 1.8, 0.28, 0.9, COL.beam, { n: 6, r: [PI / 2, 0, 0] }), B(0, 1.6, 2.15, 1.05, 2, 0.35, COL.beam), B(0.1, 5.5, 1.62, 0.6, 0.8, 0.2, COL.beam), { ...B(0.1, 5.5, 1.7, 0.45, 0.65, 0.12, 0xffdf98), m: 'glow' }]; return { parts: q, boxes: [[0, 0.4, 0, 4.4, 0.8, 4.4], [0, 4, 0, 3.6, 8, 3.6]] }; }
    case 'fountain': return { parts: [...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * PI * 2; return B(Math.cos(a) * 1.32, 0.28, Math.sin(a) * 1.32, 0.26, 0.56, 0.74, STONES[i % 3], { r: [0, -a, 0] }); }), C(0, 0.38, 0, 2.4, 0.08, 0x5fb4c4, { n: 12 }), C(0, 0.8, 0, 0.4, 1.1, COL.stone3, { n: 8, t: 0.7 }), C(0, 1.38, 0, 0.7, 0.2, COL.stone, { n: 10, t: 1.7 }), C(0, 1.49, 0, 1.0, 0.04, 0x7cc8d4, { n: 10 }), C(0, 1.72, 0, 0.18, 0.5, COL.stone3, { n: 6 }), { ...C(0, 2.02, 0, 0.1, 0.45, 0xd8f4f8, { n: 6, t: 0.3 }), m: 'glass' }, ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2; return { ...C(Math.cos(a) * 0.68, 0.95, Math.sin(a) * 0.68, 0.08, 1.05, 0xd8f4f8, { n: 5, r: [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16] }), m: 'glass' as const }; })], boxes: [[0, 0.3, 0, 2.6, 0.6, 2.6], [0, 1, 0, 0.7, 2, 0.7]] };
    case 'icesculpture': return { parts: [C(0, 0.18, 0, 1.1, 0.36, COL.stone2, { n: 8 }), { s: 'gem', p: [0, 1.25, 0], d: [0.55, 1.9, 0.55], c: 0xbfeaf5, m: 'glow' }, ...[[0.36, 0.9, 0.12, -0.35], [-0.36, 0.85, 0.05, 0.38], [0.05, 0.75, 0.36, 0.1], [-0.05, 0.8, -0.35, -0.1]].map(([x, y, z, a]) => ({ s: 'gem', p: [x, y, z], d: [0.3, 1.0, 0.3], c: 0x9fdcee, r: [z * 0.9, 0, a], m: 'glow' }) as Part)], boxes: one(0.9, 2, 0.9) };
    case 'shroomlamp': return { parts: [C(0, 0.12, 0, 0.42, 0.24, 0xb5623f, { n: 8, t: 1.25 }), ...[[0, 0, 1], [0.15, 0.09, 0.65], [-0.14, 0.06, 0.55]].flatMap(([x, z, k]) => [C(x, 0.24 + 0.3 * k, z, 0.1 * k, 0.6 * k, 0xe8f3ee, { n: 6 }), { ...C(x, 0.28 + 0.62 * k, z, 0.5 * k, 0.24 * k, 0x7ff0d8, { n: 9, t: 0.3 }), m: 'glow' as const }])], boxes: one(0.4, 0.9, 0.4) };
    case 'net': {
      const p: Part[] = [...[-1.6, 1.6].flatMap(x => [C(x, -2.6, 0, 0.14, 7.4, COL.beam, { n: 7 }), C(x, 1.02, 0, 0.2, 0.08, 0xb79a61, { n: 8 }), C(x, 0.9, 0, 0.19, 0.06, 0xc9ad74, { n: 8 })])], sag = (x: number) => 0.62 + 0.24 * (x / 1.6) ** 2;
      for (let i = 0; i <= 16; i++) { const x = -1.6 + i * 0.2; if (i < 16) { const y = sag(x + 0.1), a = Math.atan2(sag(x + 0.2) - sag(x), 0.2); p.push(B(x + 0.1, y, 0, 0.22, 0.05, 0.05, 0xb79a61, { r: [0, 0, a] })); } if (i % 16) p.push(B(x, (sag(x) - 1.5) / 2, 0, 0.018, sag(x) + 1.5, 0.018, 0xe3d6b4)); }
      for (let y = 0.45; y > -1.5; y -= 0.2) p.push(B(0, y, 0, 3.2, 0.018, 0.018, 0xe3d6b4)); for (let i = 0; i < 7; i++) p.push(O(-1.35 + i * 0.45, 0.03, 0.09, 0.2, 0.17, i % 2 ? 0xf2e6cc : 0xd9694a, { n: 1 }));
      return { parts: p, boxes: [[-1.6, -0.6, 0, 0.16, 3.4, 0.16], [1.6, -0.6, 0, 0.16, 3.4, 0.16], [0, 0, 0, 3.1, 1.3, 0.14]] };
    }
    case 'waterwheel': return { parts: [...[-0.86, 0.86].flatMap(x => [...[-1, 1].map(s => B(x, -1.95, s * 0.62, 0.16, 6.1, 0.18, COL.beam, { r: [-s * 0.2, 0, 0] })), B(x, 1, 0, 0.2, 0.34, 0.5, COL.wood), B(x, -0.1, 0, 0.12, 0.12, 1.9, COL.beam)]), C(1.02, 1, 0, 0.6, 0.1, 0xb98a3e, { n: 14, r: [0, 0, PI / 2] })], boxes: [[0, 0.9, 0, 1.9, 2.9, 2.6]] };
    case 'sawmill': return { parts: [...legs(2.1, 0.8, 0.72, COL.beam, 0.14), B(0, 0.78, -0.3, 2.4, 0.12, 0.44, COL.wood), B(0, 0.78, 0.3, 2.4, 0.12, 0.44, COL.wood3), B(0, 0.3, 0, 2, 0.08, 0.6, COL.wood2), C(-0.62, 0.99, 0, 0.32, 1.1, COL.bark, { n: 9, r: [0, 0, PI / 2] }), C(-0.62, 0.99, 0, 0.27, 1.12, 0xd2a469, { n: 9, r: [0, 0, PI / 2] }),
      ...[0, 1, 2].map(i => B(0.92, 0.88 + i * 0.07, 0.22 - i * 0.02, 0.52, 0.055, 0.34, WOODS[i])), C(0.25, 0.42, 0.5, 0.5, 0.08, 0xb98a3e, { n: 14, r: [PI / 2, 0, 0] }), C(-0.2, 0.36, 0.5, 0.34, 0.08, COL.iron, { n: 12, r: [PI / 2, 0, 0] }), ...[-0.5, 0.5].map(z => B(0.25, 1.1, z * 0.9, 0.1, 0.7, 0.1, COL.beam)), B(0.25, 1.46, 0, 0.14, 0.1, 1.05, COL.beam), C(0.4, 0.05, -0.15, 0.7, 0.1, 0xe0bd84, { n: 9, t: 0.4 })], boxes: one(2.4, 0.86, 1.05) };
    case 'autofurnace': return { parts: [...propModel('furnace').parts.map(q => ({ ...q, p: [q.p[0] + 0.3, q.p[1], q.p[2]] as Part['p'] })), C(0.3, 2, 0, 0.42, 0.5, COL.dark, { n: 10 }), B(-0.62, 1.55, 0, 0.62, 0.5, 0.7, COL.wood), B(-0.62, 1.82, 0, 0.7, 0.08, 0.78, COL.beam), B(-0.3, 1.24, 0, 0.62, 0.1, 0.4, COL.iron, { r: [0, 0, -0.55] }), ...[-0.28, 0.28].flatMap(z => [-0.84, -0.42].map(x => B(x, 0.65, z, 0.1, 1.3, 0.1, COL.beam))),
      R(-0.7, 1.86, 0.1, 0.26, 0.2, 0xe0823f), R(-0.52, 1.86, -0.12, 0.24, 0.2, 0x3b3838), C(-0.62, 0.95, 0.4, 0.5, 0.08, 0xb98a3e, { n: 14, r: [PI / 2, 0, 0] }), C(-0.62, 0.95, 0.42, 0.14, 0.12, COL.dark, { n: 8, r: [PI / 2, 0, 0] })], boxes: [[0.3, 0.9, 0, 1.2, 1.8, 1.2], [-0.6, 0.95, 0, 0.6, 1.9, 0.75]] };
    case 'sprinkler': return { parts: [C(0, 0.05, 0, 0.62, 0.1, COL.stone2, { n: 9 }), C(0, 0.2, 0, 0.36, 0.24, 0xb98a3e, { n: 10, t: 0.7 }), C(0, 0.68, 0, 0.11, 1, COL.copper, { n: 8 }), C(0, 0.95, 0, 0.2, 0.07, 0xb98a3e, { n: 8 }), C(0.2, 0.55, 0, 0.05, 0.32, COL.copper, { n: 6, r: [0, 0, PI / 2] }), C(0.36, 0.55, 0, 0.2, 0.04, COL.red, { n: 8, r: [0, 0, PI / 2] })], boxes: one(0.4, 1.2, 0.4) };
    case 'collector': return { parts: [...spin(14, (a, i) => [B(Math.cos(a) * 0.52, 0.42, Math.sin(a) * 0.52, 0.06, 0.8, 0.25, i % 2 ? 0xc9a75c : 0xb8954c, { r: [0, -a, 0] })]), ...[0.12, 0.45, 0.8].map(y => C(0, y, 0, 1.16, 0.08, COL.wood2, { n: 14 })), C(0, 0.72, 0, 0.98, 0.06, 0x6a4a35, { n: 12 }), C(0, 0.95, 0, 0.1, 1, COL.beam, { n: 7 }), C(0.2, 0.82, 0.15, 0.09, 0.6, COL.bark, { n: 5, r: [PI / 2, 0.5, 0] }), O(-0.22, 0.82, 0.1, 0.22, 0.22, COL.red, { n: 1 }), O(-0.1, 0.82, -0.24, 0.26, 0.26, 0x7a5638, { n: 1 })], boxes: one(1.1, 0.95, 1.1) };
    case 'autoloom': return { parts: [...[-0.78, 0.78].flatMap(x => [B(x, 0.9, -0.2, 0.12, 1.8, 0.12, COL.beam), B(x, 0.06, 0.05, 0.14, 0.12, 1.05, COL.beam), B(x, 0.5, 0.42, 0.12, 0.95, 0.12, COL.beam)]), B(0, 1.72, -0.2, 1.66, 0.14, 0.14, COL.wood), B(0, 0.5, -0.2, 1.66, 0.12, 0.12, COL.wood), B(0, 1.12, -0.2, 1.24, 1.12, 0.04, 0xeee3c8), ...[0.8, 1.0, 1.2].map(y => B(0, y, -0.17, 1.24, 0.07, 0.03, 0x7d9bb0)), B(0, 1.4, 0.1, 1.24, 0.02, 0.62, 0xf1e9d2, { r: [0.75, 0, 0] }),
      C(0.92, 0.95, 0.42, 0.5, 0.08, 0xb98a3e, { n: 14, r: [0, 0, PI / 2] }), C(0.92, 1.36, 0.1, 0.34, 0.08, COL.iron, { n: 12, r: [0, 0, PI / 2] })], boxes: one(1.7, 1.8, 1) };
    case 'corallamp': return { parts: [C(0, 0.05, 0, 0.44, 0.1, 0xe3cf98, { n: 10, t: 0.8 }), ...[[0, 0, 0.62, 0], [0.09, 0.04, 0.48, -0.45], [-0.1, 0.02, 0.52, 0.42], [0.02, -0.1, 0.4, -0.15]].flatMap(([x, z, h, a], i) => [C(x - Math.sin(a) * h * 0.4, 0.1 + h * 0.45, z, 0.09, h, [0xe8705c, 0xf08c74][i % 2], { n: 7, t: 0.6, r: [z * 2, 0, a] }), { ...O(x - Math.sin(a) * h * 0.85, 0.12 + h * 0.9, z, 0.15, 0.15, 0xffd0b8, { n: 1 }), m: 'glow' as const }])], boxes: [] };
    case 'shipbell': return { parts: [...[-0.38, 0.38].flatMap(x => [B(x, 0.9, 0, 0.1, 1.8, 0.1, COL.beam), B(x, 0.05, 0, 0.14, 0.1, 0.5, COL.beam)]), B(0, 1.8, 0, 0.96, 0.12, 0.14, COL.wood), C(0, 1.42, 0, 0.42, 0.42, 0xc9963f, { n: 14, t: 0.55 }), C(0, 1.21, 0, 0.5, 0.07, 0xb98a3e, { n: 14, t: 0.88 }), C(0, 1.68, 0, 0.09, 0.14, 0xb98a3e, { n: 8 }), O(0, 1.16, 0, 0.12, 0.12, COL.dark), C(0, 1, 0, 0.025, 0.3, COL.cloth, { n: 4 })], boxes: [[0, 0.95, 0, 0.9, 1.9, 0.3]] };
    case 'anchor': return { parts: [C(0, 0.1, 0, 0.9, 0.2, COL.stone2, { n: 8, t: 0.85 }), C(0, 0.88, 0, 0.12, 1.2, 0x9a7a45, { n: 8 }), B(0, 1.24, 0, 0.72, 0.09, 0.09, 0x9a7a45), ...spin(10, a => [C(Math.cos(a) * 0.13, 1.56 + Math.sin(a) * 0.13, 0, 0.05, 0.1, 0x9a7a45, { n: 5, r: [0, 0, a] })]), ...[-1, 1].flatMap(s => [B(s * 0.24, 0.34, 0, 0.52, 0.12, 0.11, 0x9a7a45, { r: [0, 0, s * 0.25] }), B(s * 0.54, 0.56, 0, 0.11, 0.4, 0.1, 0x9a7a45, { r: [0, 0, -s * 0.2] }), B(s * 0.54, 0.76, 0, 0.26, 0.09, 0.14, 0x9a7a45, { r: [0, 0, -s * 0.6] })]), ...[0.62, 0.7, 0.78].map(y => C(0, y, 0, 0.2, 0.06, 0xc9ad74, { n: 8, r: [0, 0, 0.12] }))], boxes: one(0.9, 1.5, 0.4) };
    case 'lighthouse': return { parts: lighthouse(), boxes: [[0, 0.5, 0, 5.4, 1, 5.4], [0, 8, 0, 3.9, 15, 3.9]] };
  }
}

export function deer(c: number, belly: number): Part[] {
  return [B(0, 0.95, 0, 0.42, 0.45, 1, c), B(0, 0.8, 0, 0.34, 0.2, 0.85, belly), B(0, 1.3, 0.52, 0.2, 0.65, 0.22, c, { r: [0.45, 0, 0] }), B(0, 1.62, 0.74, 0.22, 0.22, 0.4, c), B(0, 1.57, 0.95, 0.13, 0.12, 0.1, 0x3b2c22),
    B(0, 1.05, -0.52, 0.12, 0.2, 0.08, 0xf4ecdc), ...[-1, 1].flatMap(s => [B(s * 0.135, 1.7, 0.63, 0.16, 0.06, 0.07, c, { r: [0, 0, s * 0.35] }), B(s * 0.12, 1.92, 0.62, 0.04, 0.4, 0.04, 0xcdb48c, { r: [0, 0, -s * 0.35] }), B(s * 0.198, 2.166, 0.673, 0.04, 0.28, 0.04, 0xcdb48c, { r: [0.4, 0, -s * 0.2] }), B(s * 0.2, 2.02, 0.56, 0.04, 0.22, 0.04, 0xcdb48c, { r: [-0.6, 0, -s * 0.5] })]),
    ...[-0.14, 0.14].flatMap(x => [-0.4, 0.4].map(z => B(x, 0.37, z, 0.1, 0.74, 0.1, c)))];
}

/** Lage der Truhe in jedem Ort (x, y, z). */
export const POI_CHEST: Record<PoiKind, [number, number, number]> = { ruin: [0, 0.2, -3.2], circle: [0, 0.5, 0], tower: [0.4, 9.9, 0.2], camp: [-2.6, 0, 0.6], shrine: [0, 0.5, -3.2], forge: [2.6, 0.2, -1.6], wreck: [0.4, 0.9, 1.4], sunken: [0.3, 1.05, 2.1], igloo: [0, 0.1, -1.7], mushhouse: [1.2, 0.2, -1.2] };

export function poiModel(kind: PoiKind, id: number): Model {
  const parts: Part[] = [], boxes: LBox[] = [], r = rng(id * 7919 + 13);
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) => { parts.push(B(x, y, z, w, h, d, c)); boxes.push([x, y, z, w, h, d]); };
  const moss = () => (r() < 0.25 ? 0x8f9880 : STONES[Math.floor(r() * 3)]);
  if (kind === 'ruin') {
    for (let i = 0; i < 25; i++) if (r() < 0.8) parts.push(B(((i % 5) - 2) * 1.9, 0.08, (Math.floor(i / 5) - 2) * 1.9, 1.85, 0.16, 1.85, moss()));
    boxes.push([0, 0.08, 0, 9.5, 0.16, 9.5]);
    for (const [ax, az, dx, dz] of [[-5, -5, 1, 0], [-5, -5, 0, 1], [5, -5, 0, 1]]) for (let i = 0; i < 5; i++) {
      const rows = 1 + Math.floor(r() * 6 * (1 - i * 0.13));
      for (let j = 0; j < rows; j++) solid(ax + dx * (i * 2 + 1), 0.3 + j * 0.6, az + dz * (i * 2 + 1), dx ? 1.98 : 0.6, 0.58, dz ? 1.98 : 0.6, moss());
    }
    for (const x of [-2.6, 2.6]) { const h = 2 + r() * 2.5; parts.push(C(x, h / 2 + 0.16, 1.5, 0.75, h, COL.stone3, { n: 8 }), B(x, 0.3, 1.5, 1.1, 0.3, 1.1, COL.stone2)); boxes.push([x, h / 2, 1.5, 0.8, h, 0.8]); }
    for (const x of [-1.5, 1.5]) solid(x, 1.7, 5, 0.7, 3.4, 0.7, moss());
    solid(0, 3.65, 5, 4, 0.6, 0.8, COL.stone3);
    parts.push(C(3.4, 0.5, -1.4, 0.7, 2.6, COL.stone, { r: [PI / 2, 0, 0.7], n: 8 })); boxes.push([3.4, 0.4, -1.4, 1.6, 0.8, 2.2]);
    for (let i = 0; i < 7; i++) parts.push(R((r() - 0.5) * 11, 0.3, (r() - 0.5) * 11, 0.7, 0.5, moss()));
  } else if (kind === 'circle') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2, h = 2.2 + r() * 1.6, x = Math.cos(a) * 6.5, z = Math.sin(a) * 6.5;
      parts.push(B(x, h / 2 - 0.1, z, 1.1, h, 0.6, moss(), { r: [(r() - 0.5) * 0.16, PI / 2 - a, (r() - 0.5) * 0.16] }), { ...B(Math.cos(a) * 6.18, h * 0.62, Math.sin(a) * 6.18, 0.22, 0.4, 0.05, 0x9be8e0, { r: [0, PI / 2 - a, 0] }), m: 'glow' });
      boxes.push([x, h / 2, z, 0.9, h, 0.9]);
    }
    parts.push(C(0, 0.12, 0, 5, 0.24, COL.stone2, { n: 9 }), C(0, 0.36, 0, 2.6, 0.26, COL.stone3, { n: 9 }));
    boxes.push([0, 0.12, 0, 4.4, 0.24, 4.4], [0, 0.36, 0, 2.3, 0.26, 2.3]);
  } else if (kind === 'shrine') {
    const red = 0xc4452f; solid(0, 0.25, -3.2, 6, 0.5, 5, COL.stone2); solid(0, 0.12, -0.4, 2.4, 0.24, 0.7, COL.stone3);
    for (const x of [-1.9, 1.9]) { parts.push(C(x, 2, 4.5, 0.4, 4.2, red, { n: 8 })); boxes.push([x, 2, 4.5, 0.4, 4.2, 0.4]); }
    parts.push(B(0, 4.1, 4.5, 5.6, 0.35, 0.5, 0x3a2f2a), B(0, 3.85, 4.5, 5.2, 0.25, 0.4, red), B(0, 3.1, 4.5, 4.2, 0.25, 0.3, red));
    for (const x of [-2.3, 2.3]) for (const z of [-5.1, -1.3]) { parts.push(C(x, 1.7, z, 0.3, 2.6, red, { n: 8 })); boxes.push([x, 1.7, z, 0.3, 2.6, 0.3]); }
    parts.push(C(0, 3.4, -3.2, 9, 1.3, 0x4f5c67, { n: 4, t: 0.45, r: [0, PI / 4, 0] }), C(0, 4.4, -3.2, 4, 1.2, 0x5d6b76, { n: 4, t: 0.02, r: [0, PI / 4, 0] }), O(0, 5.1, -3.2, 0.4, 0.4, COL.gold));
    for (const x of [-3.4, 3.4]) parts.push(...propModel('stonelamp').parts.map(q => ({ ...q, p: [q.p[0] + x, q.p[1], q.p[2] + 1.6] as [number, number, number] }))); for (let i = 0; i < 6; i++) parts.push(C((i % 2 ? 0.25 : -0.2), 0.04, 3.4 - i * 0.7, 0.9, 0.1, STONES[i % 3], { n: 7 }));
  } else if (kind === 'forge') {
    solid(0, 0.1, 0, 7.5, 0.2, 7, 0x6b608c); solid(0, 1.6, -3.4, 7.5, 3, 0.4, 0x5a5078); solid(-3.6, 1.6, -1.6, 0.4, 3, 3.6, 0x4b4266); for (const z of [0.6, 2.2]) solid(-3.6, 0.7, z, 0.4, 1.2 - z * 0.25, 1.4, 0x5a5078);
    for (const x of [-3.5, 3.5]) solid(x, 1.7, 3, 0.35, 3, 0.35, COL.beam); parts.push(B(0, 3.4, -0.4, 8.2, 0.16, 6.2, 0x5a3626, { r: [0.12, 0, 0] }));
    solid(-1.6, 0.9, -2.5, 1.8, 1.6, 1.3, 0x6b608c); parts.push({ ...B(-1.6, 0.8, -1.83, 1, 0.7, 0.08, COL.fire), m: 'glow' }, B(-1.6, 3.6, -2.6, 0.9, 4, 0.9, 0x4b4266)); solid(0.6, 0.45, 0, 0.6, 0.5, 0.6, COL.beam); parts.push(B(0.6, 0.85, 0, 1.2, 0.3, 0.42, COL.dark), B(1.3, 0.92, 0, 0.35, 0.16, 0.25, COL.dark), C(2.9, 0.6, 1.4, 0.7, 0.8, COL.wood2, { n: 9 }));
  } else if (kind === 'wreck') {
    const T = (a: number) => 0.16 * a; for (let i = 0; i < 9; i++) { const z = -5 + i * 1.25, w = 2.1 * Math.sin(PI * (0.18 + i * 0.075)) + 0.3, broken = i === 5 || i === 7; for (const q of [-1, 1]) if (!(broken && q > 0)) { parts.push(B(q * w, 1.1 + T(q) * 2, z, 0.18, 2.6, 0.2, COL.beam, { r: [0, 0, -q * 0.32] })); for (let k = 0; k < 4; k++) if ((i * 3 + k * 5 + (q > 0 ? 2 : 0)) % 7) parts.push(B(q * (w - 0.3 + k * 0.17), 0.3 + k * 0.52, z + 0.6, 0.1, 0.46, 1.28, WOODS[(i + k) % 3], { r: [0, 0, -q * 0.3] })); boxes.push([q * w, 1.1, z + 0.3, 0.6, 2.2, 1.3]); } }
    solid(0, 0.35, 0.8, 3.2, 1.1, 5, COL.wood2); solid(0, 0.12, -3.2, 2, 0.3, 3, COL.wood); solid(0, 0.35, -1.95, 1.6, 0.5, 0.5, COL.wood3); parts.push(C(-0.3, 3.4, -0.6, 0.3, 6.6, COL.beam, { n: 7, r: [0, 0, 0.22] }), C(-0.9, 4.6, -0.6, 0.16, 3.6, COL.beam, { n: 6, r: [0.2, 0, 1.3] }), B(-1.2, 3.7, -0.55, 2.4, 1.7, 0.04, 0xe9dfc4, { r: [0.1, 0, -0.15] })); boxes.push([0, 2, -0.6, 0.35, 3, 0.35]);
    parts.push(C(3.6, 0.4, 2.5, 0.65, 0.9, COL.wood2, { n: 9, r: [0, 0, 1.45] }), B(-3.8, 0.3, 1, 0.8, 0.7, 0.8, COL.wood, { r: [0.2, 0.4, 0.15] }));
  } else if (kind === 'sunken') {
    // Rumpf mit Schlagseite auf dem Meeresgrund. Der Mast ragt aus dem Wasser und verrät die Stelle.
    const hull = [0x5d5140, 0x6b5d47, 0x4f5a48];
    for (let i = 0; i < 11; i++) { const z = -6 + i * 1.2, w = 2.5 * Math.sin(PI * (0.14 + i * 0.075)) + 0.35, gap = i === 4 || i === 5; for (const q of [-1, 1]) { parts.push(B(q * w, 1.2, z, 0.2, 2.9, 0.24, 0x4a3c2c, { r: [0, 0, -q * 0.3] })); for (let k = 0; k < 5; k++) if (!(gap && q > 0 && k > 0) && r() > 0.12) parts.push(B(q * (w - 0.3 + k * 0.17), 0.25 + k * 0.52, z, 0.13, 0.48, 1.24, hull[Math.floor(r() * 3)], { r: [0, 0, -q * 0.3] })); } if (i % 2) for (const q of [-1, 1]) if (!(gap && q > 0)) boxes.push([q * (w + 0.1), 1.2, z, 0.4, 2.4, 2.4]); }
    solid(0, 0.5, 2.1, 3.4, 1.1, 4.2, 0x6b5d47); solid(0, 0.3, -2.6, 2.8, 0.5, 4.6, 0x5d5140); parts.push(B(0, 1.7, 6.2, 2, 2, 0.2, 0x5d5140), C(0, 2.2, -7.6, 0.24, 3, 0x4a3c2c, { n: 7, r: [-1.05, 0, 0] }));
    parts.push(C(-0.75, 8.4, -1, 0.42, 17, 0x6e5a42, { n: 9, t: 0.6, r: [0, 0, 0.07] }), C(-1.2, 15.4, -1, 0.16, 4.2, 0x5a4833, { n: 6, r: [0.15, 0, 1.45] }), B(-1.3, 14.7, -0.95, 2.1, 1.3, 0.04, 0xe9dfc4, { r: [0, 0, -0.12] }), B(-1.2, 16.8, -0.72, 0.03, 0.34, 0.55, 0xc4452f), B(-1.05, 12, -1, 1, 0.12, 0.12, 0x4a3c2c)); for (const [y, x] of [[2, -0.4], [6, -0.62], [10, -0.86], [14.6, -1.14]]) boxes.push([x, y, -1, 0.42, 4.2, 0.42]);
    for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = 2.8 + r() * 4.5; parts.push(r() < 0.5 ? R(Math.cos(a) * d, 0.1, Math.sin(a) * d, 0.5 + r() * 0.6, 0.4, 0x7a8478) : C(Math.cos(a) * d * 0.8, 0.35, Math.sin(a) * d, 0.12, 0.8 + r() * 0.5, [0xe8705c, 0xd9a0c0, 0xf2b25a][Math.floor(r() * 3)], { n: 6, t: 0.5, r: [(r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6] })); }
    for (let i = 0; i < 9; i++) parts.push(O((r() - 0.5) * 4.6, 1.1 + r() * 1.4, -5 + r() * 10, 0.35, 0.25, 0x5f7f4a, { n: 0 }));
    parts.push(C(1.1, 1.35, 1, 0.55, 0.75, COL.wood2, { n: 9, r: [PI / 2, 0, 0.5] }), { ...O(-1.1, 1.3, 3.3, 0.24, 0.24, 0xffe2a0, { n: 1 }), m: 'glow' }, C(-1.1, 1.14, 3.3, 0.3, 0.12, 0xb98a3e, { n: 8 }));
  } else if (kind === 'igloo') {
    const ice = [0xdff2f8, 0xcfe8f2, 0xeef9fc]; for (let k = 0; k < 6; k++) { const a = (k / 6.4) * (PI / 2), rad = 3.1 * Math.cos(a), y = 3 * Math.sin(a) + 0.25, n = Math.max(5, Math.round(rad * 9)); for (let i = 0; i < n; i++) { const w = ((i + (k % 2) / 2) / n) * PI * 2; if (k < 3 && Math.sin(w) > 0.945) continue; parts.push(B(Math.cos(w) * rad, y, Math.sin(w) * rad, 0.45, 0.62, (rad * PI * 2) / n + 0.06, ice[(i + k) % 3], { r: [0, -w, a * 0.9] })); if (k < 3) boxes.push([Math.cos(w) * rad, y, Math.sin(w) * rad, 0.6, 0.7, 0.6]); } }
    parts.push(C(0, 3.12, 0, 1.6, 0.35, ice[0], { n: 7, t: 0.6 }), C(0, 0.06, 0, 5.6, 0.12, 0xe9dfc4, { n: 12 })); for (const x of [-1.05, 1.05]) solid(x, 0.95, 3.9, 0.4, 1.9, 1.8, ice[1]); parts.push(B(0, 2.05, 3.9, 2.5, 0.35, 1.8, ice[2])); boxes.push([0, 2.05, 3.9, 2.5, 0.35, 1.8]);
    parts.push(...propModel('icesculpture').parts.map(q => ({ ...q, p: [q.p[0] + 4.6, q.p[1], q.p[2] + 4] as [number, number, number] })), { ...B(1.6, 0.45, -0.6, 0.14, 0.3, 0.14, 0xffd27a), m: 'glow' }, B(1.6, 0.2, -0.6, 0.4, 0.3, 0.4, COL.wood));
  } else if (kind === 'mushhouse') {
    parts.push(C(0, 0.1, 0, 5.8, 0.2, COL.wood2, { n: 12 })); boxes.push([0, 0.1, 0, 5, 0.2, 5]);
    for (let i = 0; i < 16; i++) { const w = (i / 16) * PI * 2 + PI / 16; if (Math.abs(w - PI / 2) < 0.35) continue; parts.push(B(Math.cos(w) * 2.7, 1.5, Math.sin(w) * 2.7, 0.35, 2.7, 1.12, i % 2 ? 0xf0e4cc : 0xe6d8bc, { r: [0, -w, 0] })); boxes.push([Math.cos(w) * 2.7, 1.5, Math.sin(w) * 2.7, 0.7, 2.7, 0.7]); }
    parts.push(C(0, 3.5, 0, 8.4, 1.4, 0xb23f5c, { n: 14, t: 0.72 }), C(0, 4.75, 0, 6.05, 1.2, 0xc04a68, { n: 14, t: 0.5 }), C(0, 5.6, 0, 3.0, 0.6, 0xcf5b78, { n: 14, t: 0.2 }), C(0, 2.78, 0, 8.2, 0.12, 0xf0e4cc, { n: 14 })); boxes.push([0, 3.6, 0, 6, 1.5, 6]);
    for (let i = 0; i < 9; i++) { const w = i * 0.7 + 0.2, k = i % 2; parts.push({ ...O(Math.cos(w) * (k ? 2.6 : 3.7), k ? 4.75 : 3.6, Math.sin(w) * (k ? 2.6 : 3.7), 0.7, 0.55, 0x9ff5e2), m: 'glow' }); }
    parts.push(B(0, 1.15, 2.75, 1.5, 0.1, 0.4, COL.beam, { r: [0, 0, 0] }), B(-1.4, 0.55, -1, 1, 0.7, 0.7, COL.wood), { ...C(-1.4, 1.05, -1, 0.25, 0.3, 0x7ff0d8, { n: 7, t: 0.3 }), m: 'glow' }); parts.splice(parts.length - 3, 1);
  } else if (kind === 'tower') {
    // Innenraum ±2,3; Treppe läuft in vier Zügen an den Wänden hoch.
    const W = 2.6, H = 11;
    solid(0, -0.9, 0, 6.2, 2, 6.2, COL.stone2);
    const wall = (ax: 'x' | 'z', s: number, door: boolean) => {
      for (let j = 0; j < H / 0.55; j++) for (let i = 0; i < 4; i++) {
        const y = 0.1 + 0.55 * (j + 0.5), u = -1.95 + i * 1.3;
        if (door && y < 2.4 && (i === 1 || i === 2)) continue;
        if ((j === 9 || j === 10) && i === 1) continue;
        parts.push(ax === 'x' ? B(u, y, s * W, 1.31, 0.552, 0.6, moss()) : B(s * W, y, u, 0.59, 0.552, 1.31, moss()));
      }
      const g = (u: number, y: number, w: number, h: number) => boxes.push(ax === 'x' ? [u, y, s * W, w, h, 0.6] : [s * W, y, u, 0.6, h, w]);
      if (door) { g(-1.95, H / 2, 1.3, H); g(1.95, H / 2, 1.3, H); g(0, H / 2 + 1.25, 2.6, H - 2.4); } else g(0, H / 2, 5.2, H);
    };
    wall('x', -1, false); wall('x', 1, false); wall('z', 1, false); wall('z', -1, true);
    // Start in der Ecke (-1,75 | -1,75), dann +x, +z, -x, -z.
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]; let y = 0.1;
    for (let k = 0; k < 4; k++) {
      const [ax, az] = cs[k], [bx, bz] = cs[k + 1], dx = (bx - ax) / 2, dz = (bz - az) / 2;
      for (let i = 0; i < 8; i++) {
        y += 0.3; const u = -1.05 + i * 0.3;
        solid(dx ? dx * u : ax * 1.75, y - 0.15, dz ? dz * u : az * 1.75, dx ? 0.32 : 1.1, 0.3, dz ? 0.32 : 1.1, WOODS[i % 3]);
      }
      if (k < 3) solid(bx * 1.75, y - 0.1, bz * 1.75, 1.1, 0.2, 1.1, COL.wood2);
    }
    // Plattform mit Öffnung über dem letzten Treppenzug (x = -1,75).
    solid(0.6, 9.8, 0, 3.4, 0.2, 4.6, COL.wood); solid(-1.7, 9.8, -1.75, 1.2, 0.2, 1.1, COL.wood2);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) solid(x * 2.55, 12.2, z * 2.55, 0.3, 2.6, 0.3, COL.beam);
    parts.push(C(0, 14.6, 0, 8.6, 2.6, COL.shingle, { t: 0.02, n: 4, r: [0, PI / 4, 0] }), C(0, 16.3, 0, 0.1, 1.4, COL.beam, { n: 5 }), B(0, 16.6, 0.45, 0.04, 0.5, 0.85, COL.gold));
  } else {
    const canvas = [0xd8c49a, 0xb9c7a0, 0xc99a7a][id % 3];
    for (const s of [-1, 1]) { parts.push(B(s * 0.75, 0.95, -2.6, 0.06, 2.45, 3, canvas, { r: [0, 0, s * 0.66] })); boxes.push([s * 1.1, 0.6, -2.6, 0.5, 1.2, 3]); }
    parts.push(C(0, 1, -1.1, 0.1, 2.1, COL.beam, { n: 5 }), C(0, 1, -4.1, 0.1, 2.1, COL.beam, { n: 5 }), B(0, 0.06, -2.7, 1.3, 0.1, 2, 0x7d9bb0));
    parts.push(...propModel('campfire').parts.filter(q => q.m !== 'glow').map(q => ({ ...q, p: [q.p[0] + 1, q.p[1], q.p[2] + 1.6] as [number, number, number] })));
    for (const [x, z, a] of [[2.8, 1.8, 0.2], [0.8, 3.6, 1.6]]) { parts.push(C(x, 0.25, z, 0.5, 1.9, COL.bark, { r: [PI / 2, 0, a], n: 7 })); boxes.push([x, 0.25, z, a > 1 ? 1.9 : 0.6, 0.5, a > 1 ? 0.6 : 1.9]); }
    solid(3.2, 0.4, -1.8, 0.8, 0.8, 0.8, COL.wood); solid(3.1, 0.3, -2.8, 0.6, 0.6, 0.6, COL.wood3); solid(3.2, 1.05, -1.8, 0.5, 0.5, 0.5, COL.wood2);
    parts.push(C(-3.4, 0.45, -1.4, 0.7, 0.9, COL.wood2, { n: 9 }), C(-3.4, 0.45, -1.4, 0.74, 0.1, COL.dark, { n: 9 })); boxes.push([-3.4, 0.45, -1.4, 0.6, 0.9, 0.6]);
    parts.push(C(-4, 1.7, 3, 0.1, 3.4, COL.beam, { n: 5 }), B(-4, 2.9, 3.5, 0.04, 0.6, 0.95, [0xc0392b, 0x3f7f86, 0xe0a83a][id % 3]));
  }
  const [x, y, z] = POI_CHEST[kind];
  return { parts, boxes: [...boxes, [x, y + 0.36, z, 1, 0.72, 0.62]] };
}

export function nodeModel(t: NodeType, far = false): Part[] {
  const crown = (y: number, a: number, b: number, w = 1): Part[] => far ? [O(0, y + 0.2, 0, 3.6 * w, 3.2 * w, a, { n: 0 })]
    : [O(0, y, 0, 3 * w, 2.5 * w, a), O(1.05 * w, y - 0.5, 0.3, 2 * w, 1.7 * w, b), O(-0.95 * w, y - 0.35, -0.45, 2.1 * w, 1.8 * w, b), O(0.1, y - 0.45, 1.0 * w, 1.9 * w, 1.6 * w, a), O(0.2, y + 0.95 * w, -0.2, 1.8 * w, 1.5 * w, b)];
  const trunk = (h: number, w: number, c: number) => C(0, h / 2 - 0.2, 0, w, h + 0.4, c, { t: 0.65, n: far ? 4 : 7 });
  switch (t) {
    case 'oak': return [trunk(3.7, 0.5, COL.bark), ...crown(4.9, COL.leaf, COL.leaf2, 1.1)];
    case 'birch': return [trunk(4.6, 0.3, 0xe6e1d3), ...(far ? [] : [B(0, 1.2, 0.02, 0.33, 0.07, 0.3, 0x4a4540), B(0, 2.1, 0, 0.3, 0.06, 0.28, 0x4a4540), B(0, 0.6, 0, 0.34, 0.06, 0.32, 0x4a4540)]), ...crown(5.5, 0x8fbf55, 0xa3cc62, 0.82)];
    case 'maple': return [trunk(3.5, 0.46, 0x7a5540), ...crown(4.7, 0xd9762f, 0xe59a3a, 1.05)];
    case 'appletree': return [trunk(2.3, 0.4, COL.bark), ...crown(3.3, 0x6fa548, 0x82b554, 0.85), ...(far ? [] : [[0.95, 2.45, 0.6], [-0.85, 2.5, 0.3], [0.2, 2.35, 1.15], [-0.7, 3.2, 0.95], [0.7, 2.7, -0.75], [-1.05, 2.65, -0.65], [1.25, 2.9, 0.75]].map(([x, y, z]) => O(x, y, z, 0.26, 0.26, COL.red, { n: 0 })))];
    case 'pine': return far ? [C(0, 4.6, 0, 3.4, 7.4, COL.pine, { t: 0.02, n: 5 })] : [trunk(2.5, 0.5, 0x7d5a3e), ...[[2.4, 3.8], [3.9, 3.1], [5.3, 2.4], [6.6, 1.6]].map(([y, w], i) => C(0, y, 0, w, 2.1, i % 2 ? COL.pine2 : COL.pine, { t: 0.05, n: 7, r: [0, i, 0] }))];
    case 'palm': return [C(0.12, 1.3, 0, 0.36, 2.8, 0xa58055, { t: 0.8, n: 6, r: [0, 0, -0.1] }), C(0.5, 3.7, 0, 0.29, 2.5, 0xb08a5c, { t: 0.8, n: 6, r: [0, 0, -0.2] }), ...Array.from({ length: far ? 5 : 8 }, (_, i) => { const n = far ? 5 : 8, a = (i / n) * PI * 2; return B(0.75 + Math.cos(a) * 1.15, 4.75 - (i % 2) * 0.12, Math.sin(a) * 1.15, 2.5, 0.07, 0.55, i % 2 ? 0x6fa24a : 0x83b356, { r: [0, -a, -0.32] }); }), ...(far ? [] : [O(0.9, 4.6, 0.2, 0.32, 0.32, 0x7a5638, { n: 0 }), O(0.6, 4.6, -0.22, 0.32, 0.32, 0x7a5638, { n: 0 })])];
    case 'cherry': return [trunk(3.1, 0.42, 0x6a4a40), ...crown(4.3, 0xf0a9bd, 0xf8c6d2, 1.05)];
    case 'cocopalm': return [...nodeModel('palm', far), ...(far ? [] : [O(0.75, 4.5, 0.32, 0.34, 0.34, 0x5f8a3a, { n: 0 }), O(1.0, 4.55, -0.1, 0.34, 0.34, 0x6f9a44, { n: 0 })])];
    case 'bigshroom': return far ? [C(0, 1.8, 0, 0.6, 3.8, 0xe9ddcc, { n: 4 }), C(0, 4, 0, 3.6, 1.6, 0x8a5fc0, { n: 6, t: 0.3 })] : [C(0, 1.7, 0, 0.75, 3.8, 0xf0e4d4, { n: 8, t: 0.65 }), C(0, 3.3, 0, 0.9, 0.2, 0xd8c8b4, { n: 9, t: 0.6 }), C(0, 3.95, 0, 3.8, 0.9, 0x7a50b0, { n: 11, t: 0.75 }), C(0, 4.7, 0, 2.85, 0.65, 0x8f64c6, { n: 11, t: 0.35 }), C(0, 3.5, 0, 3.6, 0.08, 0xe8d8f0, { n: 11 }), ...[0, 1, 2, 3, 4, 5].map(i => ({ ...O(Math.cos(i * 1.05) * (i % 2 ? 1.05 : 1.6), i % 2 ? 4.75 : 4.05, Math.sin(i * 1.05) * (i % 2 ? 1.05 : 1.6), 0.42, 0.32, 0x8ff5e0, { n: 0 }), m: 'glow' as const }))];
    case 'bottle': return [C(0, 0.09, 0, 0.16, 0.36, 0x8fd0a8, { n: 8, r: [PI / 2, 0, 0.3] }), C(0.07, 0.1, 0.24, 0.07, 0.16, 0x8fd0a8, { n: 6, r: [PI / 2, 0, 0.3] }), C(0.1, 0.1, 0.33, 0.08, 0.06, 0xb07a45, { n: 6, r: [PI / 2, 0, 0.3] }), C(-0.02, 0.1, -0.03, 0.09, 0.22, 0xf5e8c8, { n: 6, r: [PI / 2, 0, 0.3] })];
    case 'shell': return [0, 1].flatMap(i => [-0.7, -0.35, 0, 0.35, 0.7].map(a => B(i * 0.3 + Math.sin(a) * 0.1, 0.05, i * 0.22 + Math.cos(a) * 0.09, 0.075, 0.06, 0.22, i ? 0xf6d9c0 : 0xf0a898, { r: [-0.2, a, 0] })));
    case 'glowcap': return [[0, 0, 1], [0.25, 0.12, 0.7], [-0.18, 0.2, 0.6], [0.08, -0.24, 0.5]].flatMap(([x, z, k]) => [C(x, 0.14 * k, z, 0.08 * k, 0.32 * k, 0xe8f3ee, { n: 6 }), { ...C(x, 0.33 * k, z, 0.32 * k, 0.17 * k, 0x7ff0d8, { t: 0.3, n: 8 }), m: 'glow' as const }]);
    case 'flowers': return [O(0, 0.28, 0, 0.9, 0.6, COL.leaf, { n: 0 }), ...Array.from({ length: 11 }, (_, i) => O(Math.cos(i * 2.4) * 0.09 * Math.sqrt(i) * 1.5, 0.56 - i * 0.022, Math.sin(i * 2.4) * 0.09 * Math.sqrt(i) * 1.5, 0.2, 0.17, [0xeb9bab, 0xf7c9d2, 0xd9667f][i % 3], { n: 0 }))];
    case 'kelp': return Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, q = 0.12 + (i % 3) * 0.13, h = 1.7 + (i * 37 % 10) / 7, x = Math.cos(a) * q, z = Math.sin(a) * q; return [0, 1, 2].map(k => B(x + Math.sin(k * 1.9 + i) * 0.09, h * (k + 0.5) / 3, z + Math.cos(k * 2.1 + i) * 0.07, 0.17 - k * 0.035, h / 3 + 0.05, 0.025, [0x4f7a3a, 0x6b8f3f, 0x3f6b46][(i + k) % 3], { r: [Math.cos(k * 2 + i) * 0.16, i * 1.1, Math.sin(k * 1.7 + i) * 0.18] })); }).flat();
    case 'coral': return [R(0, 0.08, 0, 0.9, 0.34, 0x8d9086), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, q = 0.07 * Math.sqrt(i) * 1.7, h = 0.75 - q * 0.9; return [C(Math.cos(a) * q * 1.4, 0.12 + h / 2, Math.sin(a) * q * 1.4, 0.13, h, [0xe8705c, 0xf08c74, 0xe05a78][i % 3], { n: 6, t: 0.6, r: [Math.sin(a) * q * 1.6, 0, -Math.cos(a) * q * 1.6] }), O(Math.cos(a) * q * 2.1, 0.14 + h, Math.sin(a) * q * 2.1, 0.17, 0.15, 0xffc2b0, { n: 1 })]; }).flat(), C(0.42, 0.2, 0.2, 0.4, 0.3, 0xd9a0c0, { n: 9, t: 1.5 })];
    case 'oyster': return [R(0, 0.04, 0, 0.6, 0.2, 0x8d9086), C(0, 0.13, 0, 0.44, 0.1, 0x9a8f86, { n: 9, t: 1.15 }), C(0, 0.27, -0.15, 0.46, 0.08, 0xb0a498, { n: 9, r: [-0.8, 0, 0] }), C(0, 0.19, 0, 0.4, 0.02, 0xf0e4e8, { n: 9 }), O(0.02, 0.24, 0.03, 0.13, 0.13, 0xfbf3ee, { n: 2 })];
    case 'tin': return [R(0, 0.45, 0, 1.6, 1.3, 0x5f7078), R(-0.55, 0.25, 0.4, 0.8, 0.7, 0x4f5c60), ...[[0.45, 0.75, 0.5], [-0.2, 1, 0.35], [0.7, 0.4, -0.1], [-0.65, 0.6, -0.1], [0.1, 0.5, 0.75], [0.15, 0.9, -0.5]].map(([x, y, z], i) => R(x, y, z, 0.36, 0.3, i % 3 ? 0xdfe8ec : 0xb9c8d0))];
    case 'obsidian': return [R(0, 0.45, 0, 1.5, 1.3, 0x5a5078), R(0.5, 0.3, 0.35, 0.8, 0.8, 0x6b608c), ...[[0.1, 0.5, 0.2, 1.5], [-0.4, -0.2, -0.3, 1.1]].map(([x, z, a, h]) => ({ s: 'gem', p: [x, 0.3 + h * 0.3, z], d: [0.4, h, 0.4], c: 0x5d5088, r: [z * 0.4, 0, a] }) as Part)];
    case 'frost': return [R(0, 0.12, 0, 1.3, 0.5, 0xe4f1f6), ...[[0, 0, 1.5, 0], [0.33, 0.12, 1, -0.4], [-0.33, 0.1, 1.1, 0.4], [0.02, -0.36, 0.85, 0]].map(([x, z, h, a]) => ({ s: 'gem', p: [x, 0.2 + h * 0.35, z], d: [0.28, h, 0.28], c: 0xb8e6f5, r: [z * 0.9, 0, a], m: 'glow' }) as Part)];
    case 'berrybush': return [O(0, 0.4, 0, 1.3, 1, 0x4f8240), O(0.4, 0.3, 0.3, 0.8, 0.7, 0x5c9149), ...[[0.4, 0.75, 0.35], [-0.35, 0.65, 0.45], [0.1, 0.9, 0.1], [-0.5, 0.5, -0.2], [0.6, 0.45, -0.1], [0.05, 0.6, 0.6], [-0.1, 0.75, -0.45], [0.7, 0.45, 0.5]].map(([x, y, z]) => O(x, y, z, 0.16, 0.16, 0xc93756, { n: 0 }))];
    case 'mushroom': return [[0, 0, 1], [0.22, 0.12, 0.7], [-0.14, 0.2, 0.6]].flatMap(([x, z, s]) => [C(x, 0.11 * s, z, 0.09 * s, 0.24 * s, 0xf0e4cc, { n: 6 }), C(x, 0.26 * s, z, 0.3 * s, 0.15 * s, 0xc8553d, { t: 0.35, n: 7 })]);
    case 'branch': return [C(0, 0.06, 0, 0.09, 1.1, COL.bark, { r: [0, 0.3, PI / 2], n: 5 }), C(0.2, 0.1, 0.15, 0.06, 0.5, 0x7d583c, { r: [0.2, 0.9, 1.3], n: 5 }), C(-0.15, 0.06, -0.15, 0.06, 0.5, COL.bark, { r: [0, -0.7, 1.45], n: 5 })];
    case 'pebble': return [R(0, 0.08, 0, 0.36, 0.24, COL.stone), R(0.24, 0.05, 0.12, 0.22, 0.16, COL.stone3), R(-0.1, 0.05, 0.24, 0.2, 0.14, COL.stone2)];
    case 'reed': return Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, q = 0.05 + (i % 3) * 0.07; return C(Math.cos(a) * q, 0.45, Math.sin(a) * q, 0.07, 0.8 + (i % 3) * 0.15, i % 2 ? 0xc2b85a : 0xa9ad4e, { t: 0.1, n: 3, r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3] }); });
    case 'carrot': return [C(0, 0.04, 0, 0.13, 0.12, 0xe8842c, { n: 6 }), ...[0, 1, 2, 3, 4].map(i => C(Math.cos(i * 1.26) * 0.07, 0.22, Math.sin(i * 1.26) * 0.07, 0.07, 0.34, 0x6dae45, { t: 0.2, n: 4, r: [Math.sin(i * 1.26) * 0.4, 0, -Math.cos(i * 1.26) * 0.4] }))];
    case 'pumpkin': return [O(0, 0.24, 0, 0.62, 0.48, 0xe07b24), O(0.12, 0.24, 0.08, 0.5, 0.46, 0xeb8d33), C(0, 0.5, 0, 0.08, 0.16, 0x5f7a35, { n: 5 }), B(-0.4, 0.04, 0.2, 0.4, 0.03, 0.3, 0x5c8f3f, { r: [0, 0.5, 0.1] })];
    case 'sandpile': return [C(0, 0.14, 0, 1.3, 0.36, 0xeed9a0, { t: 0.3, n: 8 }), C(0.35, 0.09, 0.3, 0.7, 0.22, 0xf5e4b3, { t: 0.3, n: 7 })];
    case 'claypit': return [C(0, 0.08, 0, 1.3, 0.24, 0xa9674a, { t: 0.6, n: 8 }), R(0.25, 0.2, 0.15, 0.45, 0.3, 0xb87553), R(-0.3, 0.17, -0.1, 0.35, 0.25, 0x9c5c42)];
    case 'rock': return [R(0, 0.45, 0, 1.7, 1.3, COL.stone2), R(0.6, 0.25, 0.4, 0.9, 0.7, COL.stone), R(-0.55, 0.2, 0.45, 0.7, 0.55, COL.stone3)];
    case 'copper': case 'iron': {
      const c = t === 'copper' ? 0xd17a3e : 0xb98a78, d = t === 'copper' ? 0x4f9b86 : 0x8f5f50;
      return [R(0, 0.45, 0, 1.6, 1.35, t === 'copper' ? 0x7f7a72 : 0x6d7078), R(-0.55, 0.25, 0.4, 0.8, 0.7, COL.dark), ...[[0.45, 0.75, 0.5], [-0.2, 1, 0.35], [0.7, 0.4, -0.1], [-0.65, 0.6, -0.1], [0.1, 0.5, 0.75], [0.15, 0.9, -0.5]].map(([x, y, z], i) => R(x, y, z, 0.34, 0.3, i % 3 ? c : d))];
    }
    case 'crystal': return [R(0, 0.2, 0, 1.4, 0.7, 0x666c78), ...[[0, 0, 1.6, 0], [0.35, 0.15, 1.1, -0.35], [-0.35, 0.1, 1.2, 0.35], [0.05, 0.4, 0.8, 0.1], [0, -0.4, 0.9, -0.1]].map(([x, z, h, a]) => ({ s: 'gem', p: [x, 0.3 + h * 0.35, z], d: [0.34, h, 0.34], c: COL.crystal, r: [z * 0.8, 0, a], m: 'glow' }) as Part)];
  }
}

export function itemParts(id: ItemId): Part[] {
  const bar = (c: number): Part[] => [[-0.22, 0], [0.22, 0], [0, 0.24]].map(([x, y]) => ({ s: 'box', p: [x, y, 0], d: [0.38, 0.2, 0.85], c }) as Part);
  const ores = (c: number): Part[] => [R(0, 0, 0, 0.8, 0.7, 0x77736c), ...[[0.25, 0.2, 0.25], [-0.2, 0.15, 0.3], [0.05, 0.32, 0], [0.3, -0.05, -0.1], [-0.3, 0.1, -0.05]].map(([x, y, z]) => R(x, y, z, 0.25, 0.22, c))];
  const bowl = (c: number, bits: number): Part[] => [C(0, 0, 0, 0.55, 0.35, COL.wood2, { t: 1.6, n: 10 }), C(0, 0.17, 0, 0.8, 0.04, c, { n: 10 }), O(0.15, 0.2, 0.1, 0.16, 0.1, bits), O(-0.15, 0.2, -0.05, 0.16, 0.1, bits), O(0.02, 0.2, -0.2, 0.14, 0.1, bits)];
  const E = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, o: Opt = {}): Part => ({ s: 'ball', p: [x, y, z], d: [w, h, d], c, ...o });
  // Maul zeigt nach +x. l: Länge, h: Höhe
  const swim = (c: number, belly: number, fin: number, l = 1, h = 0.42): Part[] => [E(0, 0, 0, l, h, h * 0.5, c, { n: 2 }), E(0.04, -h * 0.16, 0, l * 0.86, h * 0.72, h * 0.49, belly, { n: 2 }), B(-l * 0.55, h * 0.24, 0, 0.32, 0.13, 0.05, fin, { r: [0, 0, -0.6] }), B(-l * 0.55, -h * 0.24, 0, 0.32, 0.13, 0.05, fin, { r: [0, 0, 0.6] }), B(-0.04, h * 0.52, 0, l * 0.34, 0.14, 0.04, fin, { r: [0, 0, 0.12] }), B(0.1, -h * 0.2, h * 0.27, 0.2, 0.1, 0.04, fin, { r: [0.5, 0, -0.5] }), ...[1, -1].map(s => O(l * 0.35, h * 0.1, s * h * 0.17, 0.08, 0.08, 0x1c2226, { n: 0 }))];
  const bars = (c: number, xs: number[], h: number): Part[] => xs.map(x => E(x, 0.03, 0, 0.07, h, h * 0.52, c, { n: 1 }));
  switch (id) {
    case 'herring': return swim(0x7f9fb5, 0xe4ecee, 0x5d7c92, 0.85, 0.3); case 'mackerel': return [...swim(0x3f8f8a, 0xe6eee6, 0x2f6a68, 1, 0.32), ...bars(0x234f55, [-0.24, -0.1, 0.04, 0.18], 0.3)];
    case 'carp': return swim(0xa8823f, 0xe0c27a, 0x7f5a2c, 0.95, 0.52); case 'pike': return [...swim(0x64803c, 0xd9d7a0, 0x8a5a2e, 1.3, 0.3), B(0.62, -0.02, 0, 0.26, 0.09, 0.12, 0x64803c)];
    case 'tuna': return [...swim(0x2f4f77, 0xcfd8de, 0xe0b23a, 1.25, 0.55), B(-0.72, 0, 0, 0.1, 0.75, 0.05, 0x2f4f77)]; case 'moonfish': return [E(0, 0, 0, 0.95, 0.95, 0.24, 0xcfd6ea, { n: 2 }), B(0.02, 0.58, 0, 0.2, 0.5, 0.05, 0x8f9bc4, { r: [0, 0, 0.25] }), B(0.02, -0.58, 0, 0.2, 0.5, 0.05, 0x8f9bc4, { r: [0, 0, -0.25] }), B(-0.5, 0, 0, 0.14, 0.6, 0.06, 0x8f9bc4), ...[1, -1].map(s => O(0.3, 0.12, s * 0.1, 0.1, 0.1, 0x1c2226, { n: 0 }))];
    case 'koi': return [...swim(0xf6efe4, 0xffffff, 0xf2c9a8, 1, 0.42), E(-0.18, 0.08, 0, 0.32, 0.34, 0.235, 0xe8602c, { n: 1 }), E(0.24, 0.1, 0, 0.26, 0.26, 0.21, 0xe8602c, { n: 1 })]; case 'emberfish': return [...swim(0xb5321f, 0xf08a2e, 0xffb43a, 0.9, 0.5), ...bars(0x4a1c1c, [-0.16, 0.06], 0.46)];
    case 'parrotfish': return [...swim(0x2fa9a4, 0xf08fb0, 0xf2c14e, 0.95, 0.5), B(0.47, -0.02, 0, 0.12, 0.14, 0.12, 0xf2c14e)]; case 'icetrout': return [...swim(0x9fd3e6, 0xf4fbff, 0x5fa6cc, 1.05, 0.38), ...bars(0xd99ab5, [0], 0.12).map(q => ({ ...q, d: [0.8, 0.08, 0.2] as [number, number, number] }))];
    case 'gloweel': return [...Array.from({ length: 8 }, (_, i) => E(0.55 - i * 0.17, Math.sin(i * 0.95) * 0.11, 0, 0.26, 0.24 - i * 0.018, 0.2 - i * 0.015, i % 2 ? 0x4fd6b0 : 0x2f7f8a, { n: 1 })), ...[1, -1].map(s => O(0.58, 0.05, s * 0.08, 0.07, 0.07, 0x101820, { n: 0 }))];
    case 'fillet': return [B(0, 0, 0, 0.95, 0.16, 0.45, 0xf2a58c, { r: [0, 0.2, 0] }), B(0.1, 0.14, 0.06, 0.85, 0.14, 0.4, 0xf7bfa8, { r: [0, -0.15, 0] }), ...[-0.2, 0.05, 0.3].map(x => B(x, 0.215, 0.06, 0.03, 0.02, 0.36, 0xffe6dc, { r: [0, 0.3, 0] }))];
    case 'grilled_fish': return [C(0, -0.16, 0, 1.15, 0.07, COL.plaster, { n: 14 }), ...swim(0xa8652f, 0xc98a45, 0x7a4622, 0.8, 0.32), ...bars(0x5a3218, [-0.14, 0, 0.14], 0.32), O(0.2, -0.08, 0.36, 0.2, 0.12, 0xf2d64e)];
    case 'fish_soup': return bowl(0xe6a35a, 0xf7d6c4); case 'coco_fish': return [...bowl(0xfaf0da, 0xe8842c), B(0, 0.24, 0.02, 0.42, 0.09, 0.16, 0xc98a45, { r: [0, 0.5, 0] })];
    case 'rod': return rodParts(); case 'torch': return torchParts();
    case 'wood': return [[-0.2, 0], [0.2, 0], [0, 0.32]].flatMap(([x, y]) => [C(x, y, 0, 0.36, 1, COL.bark, { r: [PI / 2, 0, 0], n: 8 }), C(x, y, 0.01, 0.28, 1.01, 0xd2a469, { r: [PI / 2, 0, 0], n: 8 })]);
    case 'stone': return [R(0, 0, 0, 0.8, 0.65, COL.stone), R(0.35, -0.15, 0.25, 0.4, 0.32, COL.stone3)];
    case 'fiber': return nodeModel('reed'); case 'clay': return [R(0, 0, 0, 0.8, 0.6, 0xb06a4a), R(0.3, -0.1, 0.25, 0.4, 0.35, 0xc07a57)];
    case 'sand': return nodeModel('sandpile'); case 'copper_ore': return ores(0xe0823f); case 'iron_ore': return ores(0xd0a595);
    case 'crystal': return nodeModel('crystal').slice(1).map(q => ({ ...q, m: undefined }));
    case 'plank': return [0, 1, 2].map(i => B(0, i * 0.14, i * 0.04, 0.3, 0.1, 1.2, WOODS[i], { r: [0, (i - 1) * 0.25, 0] }));
    case 'rope': return [0, 1, 2].map(i => C(0, i * 0.13, 0, 0.75 - i * 0.05, 0.12, i % 2 ? 0xc9ad74 : 0xb79a61, { n: 12 })).concat(C(0, 0.2, 0, 0.25, 0.42, 0x6b5a3c, { n: 8 }));
    case 'cloth': return [B(0, 0, 0, 0.9, 0.12, 0.6, 0xe9dfc4), B(0, 0.12, 0, 0.88, 0.11, 0.58, 0xd8caa6), B(0, 0.24, 0, 0.86, 0.12, 0.56, 0xf1e9d2)];
    case 'coal': return [R(0, 0, 0, 0.55, 0.45, 0x2f2d2d), R(0.35, -0.08, 0.15, 0.4, 0.3, 0x3b3838), R(-0.2, -0.08, 0.35, 0.38, 0.3, 0x444040)];
    case 'brick': return bar(0xb4593e); case 'copper': return bar(0xd58148); case 'iron': return bar(0xaab2ba);
    case 'bronze': return bar(0xb98a3e); case 'tin_ore': return ores(0xdfe8ec);
    case 'gear': return [C(0, 0, 0, 0.8, 0.18, 0xb98a3e, { n: 20, r: [PI / 2, 0, 0] }), ...spin(10, a => [B(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0, 0.17, 0.16, 0.18, 0xb98a3e, { r: [0, 0, a] })]), C(0, 0, 0, 0.46, 0.22, COL.iron, { n: 14, r: [PI / 2, 0, 0] }), C(0, 0, 0, 0.2, 0.24, 0x3b3838, { n: 10, r: [PI / 2, 0, 0] })];
    case 'kelp': return nodeModel('kelp').slice(0, 15).map(q => ({ ...q, p: [q.p[0], q.p[1] * 0.55, q.p[2]] as Part['p'], d: [q.d[0], q.d[1] * 0.55, q.d[2]] as Part['d'] })); case 'coral': return nodeModel('coral').slice(1);
    case 'algae_soup': return bowl(0x6b8f3f, 0x3f6b46);
    case 'helmet': return [O(0, 0.12, 0, 0.92, 0.92, 0xc8843f, { n: 2 }), C(0, -0.36, 0, 0.98, 0.18, 0xb98a3e, { n: 14 }), C(0, 0.12, 0.42, 0.52, 0.14, 0xb98a3e, { n: 14, r: [PI / 2, 0, 0] }), C(0, 0.12, 0.47, 0.4, 0.08, 0x2f5a66, { n: 14, r: [PI / 2, 0, 0] }), ...[-1, 1].flatMap(s => [C(s * 0.44, 0.12, 0.04, 0.34, 0.1, 0xb98a3e, { n: 10, r: [0, 0, PI / 2] }), C(s * 0.48, 0.12, 0.04, 0.22, 0.06, 0x2f5a66, { n: 10, r: [0, 0, PI / 2] })]), O(0, 0.6, 0.12, 0.18, 0.18, 0xffe2a0, { n: 1 })];
    case 'glass': return [B(0, 0, 0, 0.9, 0.9, 0.07, 0xc6ecf2), B(-0.15, 0.12, 0.04, 0.08, 0.5, 0.02, 0xffffff, { r: [0, 0, -0.6] })];
    case 'berry': return [O(0, 0, 0, 0.42, 0.42, 0xc93756), O(0.32, 0.05, 0.1, 0.38, 0.38, 0xd84a68), O(0.1, 0.25, -0.1, 0.36, 0.36, 0xb52c4a), B(0.12, 0.42, 0, 0.35, 0.04, 0.18, COL.leaf)];
    case 'mushroom': return [C(0, 0, 0, 0.26, 0.5, 0xf0e4cc, { n: 8 }), C(0, 0.36, 0, 0.9, 0.42, 0xc8553d, { t: 0.35, n: 9 })];
    case 'apple': return [O(0, 0, 0, 0.75, 0.7, COL.red), C(0, 0.4, 0, 0.05, 0.22, COL.bark, { n: 4 }), B(0.13, 0.45, 0, 0.26, 0.03, 0.14, COL.leaf, { r: [0, 0, 0.3] })];
    case 'carrot': return [C(0, 0, 0, 0.1, 0.9, 0xe8842c, { t: 3.2, n: 8 }), ...[-0.3, 0, 0.3].map(a => C(a * 0.4, 0.62, 0, 0.12, 0.4, 0x6dae45, { t: 0.2, n: 4, r: [0, 0, -a] }))];
    case 'pumpkin': return nodeModel('pumpkin').slice(0, 3);
    case 'roast_mushroom': return [C(0, 0, 0, 0.04, 1.3, COL.wood, { n: 4, r: [0, 0, 0.6] }), ...[-0.3, 0, 0.3].map(q => C(-q * 0.56, q * 0.82, 0, 0.36, 0.22, 0xa35a35, { t: 0.5, n: 7, r: [0, 0, 0.6] }))];
    case 'baked_apple': return [C(0, -0.3, 0, 0.9, 0.08, COL.plaster, { n: 12 }), O(0, 0, 0, 0.7, 0.6, 0xa8502c), O(0, 0.27, 0, 0.3, 0.14, 0xf3dfae)];
    case 'jam': return [C(0, 0, 0, 0.6, 0.6, 0x9e2a4a, { n: 10 }), C(0, 0.36, 0, 0.66, 0.16, 0xe9dfc4, { n: 10 }), B(0, 0, 0.29, 0.34, 0.26, 0.04, 0xf5ecd4)];
    case 'stew': return bowl(0xb8692f, 0xe8842c); case 'soup': return bowl(0xe8952f, 0xf6d9a0);
    case 'tea': return [C(0, 0, 0, 0.5, 0.5, 0x5f8a86, { t: 1.15, n: 10 }), C(0, 0.24, 0, 0.5, 0.04, 0xa8374f, { n: 10 }), B(0.38, 0, 0, 0.2, 0.3, 0.08, 0x5f8a86)];
    case 'axe1': return axeParts(1); case 'axe2': return axeParts(2); case 'axe3': return axeParts(3);
    case 'pick1': return pickParts(1); case 'pick2': return pickParts(2); case 'pick3': return pickParts(3);
    case 'obsidian': return [R(0, 0, 0, 0.75, 0.7, 0x5a5078), R(0.3, -0.1, 0.25, 0.42, 0.4, 0x5d5088)];
    case 'frost': return nodeModel('frost').slice(1).map(q => ({ ...q, m: undefined }));
    case 'petal': return [0, 1, 2, 3, 4].map(i => O(Math.cos(i * 1.257) * 0.27, 0, Math.sin(i * 1.257) * 0.27, 0.42, 0.12, 0xf3b0c2, { n: 1 })).concat([O(0, 0.05, 0, 0.22, 0.16, 0xf2c14e, { n: 0 })]);
    case 'glowcap': return nodeModel('glowcap').map(q => ({ ...q, m: undefined }));
    case 'shell': return nodeModel('shell').slice(0, 5);
    case 'pearl': return [O(0, 0, 0, 0.7, 0.7, 0xfbf3ee, { n: 2 }), O(-0.14, 0.2, 0.22, 0.16, 0.16, 0xffffff, { n: 0 })];
    case 'gold': return [[0, 0], [0.08, 0.13], [-0.05, 0.26]].map(([x, y]) => C(x, y, 0, 0.75, 0.11, y ? 0xf2c14e : COL.gold, { n: 14 }));
    case 'dye': return [C(0, 0, 0, 0.6, 0.55, COL.iron, { n: 10 }), C(0, 0.27, 0, 0.54, 0.05, 0x3fa7a0, { n: 10 }), C(0.2, 0.4, 0, 0.07, 0.8, COL.wood, { n: 5, r: [0, 0, -0.4] }), B(-0.24, 0.1, 0.2, 0.12, 0.3, 0.05, 0x3fa7a0)];
    case 'bottle': return nodeModel('bottle');
    case 'coconut': return [O(0, 0, 0, 0.75, 0.75, 0x7a5638), C(0.42, -0.1, 0.25, 0.66, 0.2, 0x7a5638, { n: 10, t: 1.05, r: [0.5, 0, -0.3] }), C(0.46, 0.01, 0.31, 0.56, 0.06, 0xffffff, { n: 10, r: [0.5, 0, -0.3] })];
    case 'petal_tea': return [C(0, 0, 0, 0.5, 0.5, 0xeb9bab, { t: 1.15, n: 10 }), C(0, 0.24, 0, 0.5, 0.04, 0xd98a4a, { n: 10 }), B(0.38, 0, 0, 0.2, 0.3, 0.08, 0xeb9bab), O(0, 0.27, 0, 0.18, 0.06, 0xf7c9d2, { n: 0 })];
    case 'coco_pudding': return bowl(0xfaf6ea, 0xc93756);
    case 'hat': return [O(0, 0.1, 0, 0.8, 0.8, 0x5f8a86), C(0, -0.08, 0, 0.86, 0.22, 0xe9dfc4, { n: 10 }), O(0, 0.55, 0, 0.26, 0.26, 0xe9dfc4)];
    case 'cloak': return [C(0, -0.1, 0, 1, 1.05, 0x55704b, { t: 0.45, n: 8 }), C(0, 0.45, 0, 0.55, 0.2, 0x445c3d, { n: 8 }), O(0, 0.4, 0.24, 0.14, 0.14, COL.gold)];
    case 'boots': return [-0.22, 0.22].flatMap(x => [B(x, 0.05, -0.08, 0.3, 0.6, 0.34, 0x7a5638), B(x, -0.18, 0.12, 0.3, 0.2, 0.6, 0x6a4a30), B(x, 0.36, -0.08, 0.36, 0.14, 0.4, 0xf1e9d2)]);
  }
}
