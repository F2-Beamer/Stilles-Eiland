import { describe, expect, it } from 'vitest';
import { itemParts } from '../src/core/parts';
import { build } from '../src/render/geo';
import { doorSound } from '../src/game/door';
import { rng } from '../src/core/noise';
import type { ItemId } from '../src/core/items';

describe('Werkzeugmodelle', () => {
  for (const id of ['axe1', 'axe2', 'axe3', 'pick1', 'pick2', 'pick3', 'torch', 'rod'] as ItemId[]) it(`${id}: gültige, nach außen zeigende Flächen`, () => {
    for (const part of itemParts(id)) {
      const g = build([part]), a = (g.solid ?? g.glow)!.attributes.position.array; expect(a.every(Number.isFinite)).toBe(true);
      let vol = 0; for (let i = 0; i < a.length; i += 9) vol += (a[i] * (a[i + 4] * a[i + 8] - a[i + 5] * a[i + 7]) + a[i + 1] * (a[i + 5] * a[i + 6] - a[i + 3] * a[i + 8]) + a[i + 2] * (a[i + 3] * a[i + 7] - a[i + 4] * a[i + 6])) / 6;
      expect(vol).toBeGreaterThan(0);
    }
  });
  it('Angelspitze bleibt, wo die Schnur ansetzt', () => { const g = build(itemParts('rod')).solid!; g.computeBoundingBox(); expect(g.boundingBox!.max.y).toBeCloseTo(2.62, 1); });
});
describe('Türklang', () => {
  const R = 44100, rms = (d: Float32Array, a: number, b: number) => Math.sqrt(d.slice(a * R, b * R).reduce((s, v) => s + v * v, 0) / ((b - a) * R));
  for (const k of ['open', 'close'] as const) it(`${k}: sauber ausgesteuert, ohne Knacken an den Rändern`, () => { for (let s = 1; s < 6; s++) { const d = doorSound(k, R, rng(s)); expect(d.every(Number.isFinite)).toBe(true); expect(Math.max(...d.map(Math.abs))).toBeLessThanOrEqual(0.76); expect(Math.abs(d[0]) + Math.abs(d[d.length - 1])).toBeLessThan(0.001); } });
  it('Öffnen knarrt länger, Schließen schlägt einmal an und klingt aus', () => { const o = doorSound('open', R, rng(1)), c = doorSound('close', R, rng(1)); expect(rms(o, 0.2, 0.45)).toBeGreaterThan(0.015); expect(rms(c, 0.13, 0.23)).toBeGreaterThan(4 * rms(c, 0.45, 0.6)); });
});
