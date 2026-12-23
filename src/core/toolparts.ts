import type { Part } from './parts';

/** Modelle der Werkzeuge. Stiel senkrecht (y), Schneide zeigt nach +x, Kopf auf Höhe HEAD. */
type V3 = [number, number, number];
const HEAD = 0.45, PI = Math.PI;
const WOOD = { rough: 0x85603f, mid: 0xa16d3c, dark: 0x7d5230 }, FIBER = [0xc9ad74, 0xb79a61], LEATHER = [0x5b3a26, 0x6b462e];
const STONE = 0x8d8c86, COPPER = 0xc8743f, COPPER_EDGE = 0xeda06a, STEEL = 0x7f8a94, STEEL_EDGE = 0xdfe7ec, IRON = 0x4d545b;
const METAL = 9, FLINT = 10, SMOOTH = 0, GRAIN = 1;

/** Körper aus Querschnitten entlang einer Linie: [x, y, halbe Breite, halbe Dicke, Wölbung]. */
const loft = (rings: number[][], c: number, k: number, o: Partial<Part> = {}): Part => ({ s: 'loft', p: [0, 0, 0], d: [1, 1, 1], c, k, rings, ...o });
const cyl = (p: V3, w: number, h: number, c: number, k = SMOOTH, o: Partial<Part> = {}): Part => ({ s: 'cyl', p, d: [w, h, w], c, k, n: 10, ...o });

/** Leicht geschwungener Stiel mit Knauf. bow: Stärke des Schwungs. */
const bend = (y: number, bow: number) => -bow * Math.sin(((HEAD - y) / 1.05) * PI);
function handle(c: number, bow: number, top = 0.6): Part {
  const ys = [-0.62, -0.6, -0.55, -0.48, -0.36, -0.2, -0.04, 0.12, 0.28, HEAD, top - 0.015, top], w = [0.034, 0.05, 0.054, 0.045, 0.04, 0.04, 0.042, 0.043, 0.042, 0.042, 0.042, 0.032];
  return loft(ys.map((y, i) => [bend(y, bow), y, w[i], w[i] * 0.76, 0]), c, GRAIN, { n: 12 });
}
/** Wicklung um den Stiel; jede Lage liegt etwas schräg. */
const wrap = (from: number, to: number, n: number, cs: number[], bow: number, w = 0.104): Part[] =>
  Array.from({ length: n }, (_, i) => { const y = from + ((to - from) * (i + 0.5)) / n; return { s: 'cyl', p: [bend(y, bow), y, 0], d: [w, ((to - from) / n) * 1.12, w * 0.82], c: cs[i % cs.length], k: SMOOTH, n: 10, r: [0, 0, 0.13] } as Part; });
/** Gekreuzte Schnüre, die einen Steinkopf halten. */
const lashing = (): Part[] => [...[-0.6, 0.6].flatMap(a => [-0.022, 0.022].map((o, i) => ({ s: 'cyl', p: [0.005, HEAD + o, 0], d: [0.15, 0.03, 0.15], c: FIBER[i], k: SMOOTH, n: 10, r: [0, 0, a] }) as Part)), ...wrap(0.28, 0.36, 3, FIBER, 0, 0.108)];
const rivets = (xs: number[], z: number, c: number): Part[] => xs.flatMap(x => [z, -z].map(q => cyl([x, HEAD, q], 0.026, 0.016, c, METAL, { r: [PI / 2, 0, 0], n: 8 })));

export function axeParts(tier: number): Part[] {
  if (tier === 1) return [handle(WOOD.rough, 0.02), ...lashing(),
    loft([[-0.13, HEAD, 0.05, 0.035, 0], [-0.1, HEAD, 0.075, 0.055, 0], [0.04, HEAD, 0.09, 0.062, 0], [0.18, HEAD - 0.005, 0.12, 0.052, 0], [0.29, HEAD - 0.01, 0.15, 0.03, 0.02], [0.35, HEAD - 0.015, 0.155, 0.004, 0.05]], STONE, FLINT, { n: 10, j: 0.013 })];
  if (tier === 2) return [handle(WOOD.mid, 0.035), ...wrap(-0.5, -0.24, 6, LEATHER, 0.035),
    loft([[-0.1, HEAD, 0.062, 0.05, 0], [-0.085, HEAD, 0.075, 0.062, 0], [0.06, HEAD, 0.078, 0.062, 0], [0.12, HEAD - 0.005, 0.082, 0.04, 0], [0.22, HEAD - 0.02, 0.12, 0.028, 0.01], [0.32, HEAD - 0.035, 0.175, 0.02, 0.035]], COPPER, METAL, { n: 12, q: 0.45 }),
    loft([[0.318, HEAD - 0.035, 0.174, 0.021, 0.035], [0.385, HEAD - 0.04, 0.2, 0.002, 0.055]], COPPER_EDGE, METAL, { n: 12, q: 0.45 }),
    cyl([0, 0.605, 0], 0.05, 0.02, COPPER, METAL)];
  return [handle(WOOD.dark, 0.05), ...wrap(-0.52, -0.2, 8, LEATHER, 0.05), cyl([bend(-0.185, 0.05), -0.185, 0], 0.112, 0.022, STEEL, METAL),
    loft([[-0.17, HEAD, 0.05, 0.045, 0], [-0.155, HEAD, 0.062, 0.056, 0], [-0.08, HEAD, 0.066, 0.06, 0], [0.06, HEAD, 0.078, 0.062, 0], [0.12, HEAD - 0.005, 0.08, 0.036, 0], [0.2, HEAD - 0.02, 0.115, 0.027, 0.01], [0.28, HEAD - 0.045, 0.18, 0.022, 0.03], [0.34, HEAD - 0.06, 0.225, 0.018, 0.05]], STEEL, METAL, { n: 12, q: 0.4 }),
    loft([[0.338, HEAD - 0.06, 0.224, 0.019, 0.05], [0.415, HEAD - 0.065, 0.25, 0.0015, 0.075]], STEEL_EDGE, METAL, { n: 12, q: 0.4 }),
    ...rivets([0], 0.066, STEEL_EDGE), cyl([0, 0.605, 0], 0.052, 0.022, STEEL, METAL), loft([[bend(0.33, 0.05), 0.31, 0.05, 0.04, 0], [0, 0.385, 0.056, 0.046, 0]], IRON, METAL, { n: 10 })];
}

export function pickParts(tier: number): Part[] {
  /** Arm entlang eines Bogens; tip: letzte Breite und Dicke. */
  const arm = (side: number, from: number, to: number, w: number, z: number, tip: [number, number], drop: number): number[][] => Array.from({ length: 6 }, (_, i) => { const t = from + ((to - from) * i) / 5, e = Math.pow(t, 1.4); return [side * (0.03 + t * 0.43), HEAD + 0.045 - drop * t * t, w + (tip[0] - w) * e, z + (tip[1] - z) * e, 0]; });
  if (tier === 1) return [handle(WOOD.rough, 0.02), ...lashing(), ...[1, -1].map(s => loft(arm(s, 0, 1, 0.075, 0.06, [0.012, 0.012], 0.13), STONE, FLINT, { n: 8, j: 0.012 }))];
  const cop = tier === 2, c = cop ? COPPER : STEEL, e = cop ? COPPER_EDGE : STEEL_EDGE, bow = cop ? 0.02 : 0.03, drop = cop ? 0.14 : 0.17, q = 0.5;
  return [handle(cop ? WOOD.mid : WOOD.dark, bow), ...wrap(-0.52, cop ? -0.26 : -0.2, cop ? 6 : 8, LEATHER, bow),
    loft([[-0.09, HEAD + 0.04, 0.062, 0.05, 0], [-0.07, HEAD + 0.04, 0.08, 0.066, 0], [0.07, HEAD + 0.04, 0.08, 0.066, 0], [0.09, HEAD + 0.04, 0.062, 0.05, 0]], c, METAL, { n: 12, q }),
    loft(arm(1, 0, 0.8, 0.055, 0.045, [0.009, 0.009], drop), c, METAL, { n: 8, q: 0.6 }), loft(arm(1, 0.79, 1, 0.056, 0.046, [0.004, 0.004], drop), e, METAL, { n: 8, q: 0.6 }),
    // Rückseite: beim Eisen eine flache Schaufelkante, sonst eine zweite Spitze.
    loft(arm(-1, 0, 0.8, 0.055, 0.045, cop ? [0.009, 0.009] : [0.012, 0.075], drop), c, METAL, { n: 8, q: 0.6 }), loft(arm(-1, 0.79, cop ? 1 : 0.92, 0.056, 0.046, cop ? [0.004, 0.004] : [0.003, 0.085], drop), e, METAL, { n: 8, q: 0.6 }),
    loft([[bend(0.33, bow), 0.3, 0.05, 0.04, 0], [0, 0.42, 0.058, 0.048, 0]], cop ? c : IRON, METAL, { n: 10 }), ...(cop ? [] : [cyl([bend(-0.185, bow), -0.185, 0], 0.112, 0.022, STEEL, METAL)]), cyl([0, 0.605, 0], 0.052, 0.022, c, METAL)];
}

export function torchParts(): Part[] {
  const flame = (x: number, z: number, y: number, h: number, w: number, c: number, lean: number): Part => loft([[0, 0, w * 0.45, w * 0.45, 0], [lean * 0.1, h * 0.16, w * 0.92, w * 0.92, 0], [lean * 0.2, h * 0.32, w, w, 0], [lean * 0.45, h * 0.55, w * 0.68, w * 0.68, 0], [lean * 0.7, h * 0.78, w * 0.3, w * 0.3, 0], [lean, h, 0.003, 0.003, 0]], c, SMOOTH, { p: [x, y, z], n: 9, m: 'glow' });
  return [loft([[0, -0.56, 0.034, 0.034, 0], [0, -0.53, 0.044, 0.044, 0], [0.012, -0.2, 0.046, 0.044, 0], [0, 0.1, 0.053, 0.05, 0], [0, 0.32, 0.062, 0.06, 0]], WOOD.rough, GRAIN, { n: 10 }),
    ...wrap(0.2, 0.42, 5, [0x4a3a2c, 0x5c4937, 0x3b2e24], 0, 0.17).map(p => ({ ...p, d: [0.17, p.d[1], 0.17] as V3 })), cyl([0, 0.19, 0], 0.145, 0.028, IRON, METAL), cyl([0, 0.43, 0], 0.15, 0.03, 0x2a211b),
    flame(0, 0, 0.42, 0.42, 0.095, 0xf5761a, 0.03), flame(0.05, 0.035, 0.41, 0.26, 0.06, 0xffa22b, 0.05), flame(-0.05, 0.03, 0.41, 0.29, 0.058, 0xfb8a1e, -0.045), flame(0.01, -0.055, 0.41, 0.24, 0.055, 0xffc244, 0.01)];
}

export function rodParts(): Part[] {
  const ring = (y: number, r: number): Part[] => [cyl([0, y, 0], r + 0.012, 0.05, IRON, METAL, { n: 8 }), cyl([0, y, -0.045], 0.05, 0.012, STEEL_EDGE, METAL, { r: [PI / 2, 0, 0], n: 10 })];
  return [loft([[0, -0.7, 0.04, 0.04, 0], [0, -0.68, 0.055, 0.055, 0], [0, -0.52, 0.05, 0.05, 0], [0, -0.3, 0.043, 0.043, 0], [0, -0.08, 0.05, 0.05, 0], [0, 0, 0.036, 0.036, 0]], 0xc49a68, SMOOTH, { n: 12 }),
    ...[-0.55, -0.44, -0.33, -0.22, -0.11].map(y => cyl([0, y, 0], y < -0.5 || y > -0.15 ? 0.1 : 0.092, 0.008, 0x9a7145)), cyl([0, 0.03, 0], 0.08, 0.06, COPPER, METAL),
    cyl([0, 0.8, 0], 0.055, 1.6, WOOD.dark, GRAIN, { n: 8, t: 0.6 }), cyl([0, 2.1, 0], 0.032, 1.04, WOOD.mid, GRAIN, { n: 6, t: 0.4 }), ...ring(0.62, 0.05), ...ring(1.15, 0.042), ...ring(1.6, 0.036), ...ring(2.1, 0.026),
    cyl([0, 1.36, -0.05], 0.005, 2.46, 0xf1ead8, SMOOTH, { n: 4 }),
    // Rolle mit Spule und Kurbel
    cyl([0.03, 0.14, 0], 0.03, 0.16, IRON, METAL, { r: [0, 0, PI / 2], n: 8 }), ...[0.07, 0.17].map(x => cyl([x, 0.14, 0], 0.2, 0.016, COPPER, METAL, { r: [0, 0, PI / 2], n: 16 })), cyl([0.12, 0.14, 0], 0.15, 0.09, 0xf1ead8, SMOOTH, { r: [0, 0, PI / 2], n: 14 }),
    { s: 'box', p: [0.19, 0.165, 0.03], d: [0.014, 0.1, 0.022], c: IRON, k: METAL, r: [0.8, 0, 0] }, cyl([0.22, 0.2, 0.065], 0.03, 0.06, WOOD.dark, SMOOTH, { r: [0, 0, PI / 2], n: 8 })];
}
