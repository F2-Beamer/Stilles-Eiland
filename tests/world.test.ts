import { describe, it, expect } from 'vitest';
import { Terrain, POI_COUNT } from '../src/core/terrain';
import { NodeField, scatter, seabed, NODES } from '../src/core/nodes';

for (const seed of [1, 42, 777, 123456]) describe(`Welt ${seed}`, () => {
  const t = new Terrain(seed);
  it('hat fünf Nachbarinseln mit Strand, Wahrzeichen und eigenen Rohstoffen', () => {
    expect(new Set(t.islands.map(i => i.theme)).size).toBe(5); expect(t.pois.slice(20, 30).map(p => p.blueprint).filter(b => b > 0).sort()).toEqual([11, 12, 13, 14, 15]);
    for (const s of t.islands) {
      let land = 0; for (let x = -s.r; x < s.r; x += 8) for (let z = -s.r; z < s.r; z += 8) if (t.height(s.x + x, s.z + z) > 0.5) land += 64;
      expect(land, s.theme).toBeGreaterThan(30000);
      for (let a = 0; a < 6.3; a += 0.3) expect(t.height(s.x + Math.cos(a) * s.r * 1.14, s.z + Math.sin(a) * s.r * 1.14)).toBeLessThan(-3);
      for (const o of t.islands) if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThan((o.r + s.r) * 1.2);
    }
  });
  it('hat 30 Orte an Land und 10 Baupläne auf der Hauptinsel', () => {
    expect(t.pois.length).toBe(POI_COUNT);
    for (const p of t.pois.slice(0, 30)) expect(t.height(p.x, p.z)).toBeGreaterThan(2.7);
    expect(new Set(t.pois.slice(0, 20).filter(p => p.blueprint >= 0).map(p => p.blueprint)).size).toBe(10);
    expect(new Set(t.pois.map(p => p.name)).size).toBe(POI_COUNT);
  });
  it('startet am Strand', () => {
    expect(Math.hypot(t.spawn.x, t.spawn.z)).toBeGreaterThan(300);
    expect(t.biome(t.spawn.x, t.spawn.z)).toBe('beach');
    expect(t.height(t.spawn.x, t.spawn.z)).toBeGreaterThan(0.5);
  });
  it('enthält alle Landschaften, Schnee und Rohstoffe', () => {
    const b = new Set<string>(); let max = 0;
    for (let x = -1000; x < 1000; x += 20) for (let z = -1000; z < 1000; z += 20) { const h = t.height(x, z); max = Math.max(max, h); if (h > 0) b.add(t.biome(x, z)); }
    b.forEach(x => ['blossom', 'volcano', 'tropic', 'ice', 'fungus'].includes(x) && b.delete(x)); expect(b.size).toBe(5); expect(max).toBeGreaterThan(65);
    const c: Record<string, number> = {};
    for (let i = -20; i < 20; i++) for (let j = -20; j < 20; j++) for (const n of [...scatter(t, i, j), ...seabed(t, i, j)]) c[n.type] = (c[n.type] ?? 0) + 1;
    for (const k of Object.keys(NODES)) expect(c[k] ?? 0, k).toBeGreaterThan(5);
  });
  it('ist am Rand Meer', () => { for (let a = 0; a < 6; a += 0.2) expect(t.height(Math.cos(a) * 1045, Math.sin(a) * 1045)).toBeLessThan(0); });
});
it('gleicher Startwert ergibt gleiche Welt', () => {
  const a = new Terrain(9), b = new Terrain(9);
  expect(a.heights).toEqual(b.heights); expect(scatter(a, 1, 2)).toEqual(scatter(b, 1, 2));
});
it('Rohstoffe verschwinden und wachsen nach', () => {
  const t = new Terrain(9), gone: Record<string, number> = {}, f = new NodeField(t, gone);
  let cx = 0; while (!f.chunk(cx, 0).length) cx++;
  const n = f.chunk(cx, 0)[0]; gone[n.id] = 100;
  expect(f.chunk(cx, 0)).not.toContain(n);
  expect(f.regrow(99).size).toBe(0); expect(f.regrow(100).has(`${cx},0`)).toBe(true); expect(f.chunk(cx, 0)).toContain(n);
  gone[n.id] = -1; f.regrow(1e9); expect(f.chunk(cx, 0)).not.toContain(n);
});
