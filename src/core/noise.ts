export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(seed: number, x: number, y: number): number {
  let h = seed ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export function smooth(a: number, b: number, v: number): number {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Gradientenrauschen, Werte ungefähr -1..1. */
export class Noise {
  private p = new Uint8Array(512);
  constructor(seed: number) {
    const r = rng(seed);
    const a = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    for (let i = 0; i < 512; i++) this.p[i] = a[i & 255];
  }
  private g(h: number, x: number, y: number): number {
    return GX[h & 15] * x + GY[h & 15] * y;
  }
  at(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255, p = this.p;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = p[X] + Y, b = p[X + 1] + Y;
    return 1.5 * lerp(
      lerp(this.g(p[a], xf, yf), this.g(p[b], xf - 1, yf), u),
      lerp(this.g(p[a + 1], xf, yf - 1), this.g(p[b + 1], xf - 1, yf - 1), u), v);
  }
  fbm(x: number, y: number, oct: number): number {
    let s = 0, a = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      s += this.at(x, y) * a; n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7;
    }
    return s / n;
  }
}
const GX = Array.from({ length: 16 }, (_, i) => Math.cos((i / 16) * Math.PI * 2));
const GY = Array.from({ length: 16 }, (_, i) => Math.sin((i / 16) * Math.PI * 2));
