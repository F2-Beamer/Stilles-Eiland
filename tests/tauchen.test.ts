import { describe, expect, it } from 'vitest';
import { AIR, AIR_HELMET, airSecs, breathe } from '../src/core/dive';
import { NODES, NodeField, scatter, seabed, SEA_NODES } from '../src/core/nodes';
import { SUNK_POIS, Terrain, POI_COUNT } from '../src/core/terrain';
import { newWorn } from '../src/core/clothes';
import { newState } from '../src/core/state';
import { poiLoot } from '../src/core/loot';
import { ISLAND_BLUEPRINTS, PROPS, propDef } from '../src/core/props';
import { ITEMS } from '../src/core/items';

describe('Tauchen', () => {
  it('Luft reicht 45 Sekunden, mit Helm länger, und füllt sich oben wieder', () => {
    const w = newWorn(); expect(airSecs(w)).toBe(AIR); w[0] = { id: 'helmet', n: 1 }; expect(airSecs(w)).toBe(AIR_HELMET); expect(AIR_HELMET).toBeGreaterThan(AIR * 3);
    let a = 1; for (let i = 0; i < 44; i++) a = breathe(a, true, 1, AIR); expect(a).toBeGreaterThan(0); a = breathe(breathe(a, true, 1, AIR), true, 1, AIR); expect(a).toBe(0); for (let i = 0; i < 5; i++) a = breathe(a, false, 1, AIR); expect(a).toBe(1);
  });
  for (const seed of [1, 42, 777, 4242]) it(`Welt ${seed}: Meeresgrund und drei erreichbare Schiffe`, () => {
    const t = new Terrain(seed), n: Record<string, number> = {}; let max = 0;
    for (let i = -14; i < 14; i++) for (let j = -14; j < 14; j++) { const l = seabed(t, i, j); max = Math.max(max, l.length); for (const q of l) { n[q.type] = (n[q.type] ?? 0) + 1; expect(q.y).toBeLessThan(-2); expect(q.id).toMatch(/^-?\d+,-?\d+,s\d+$/); } }
    for (const k of SEA_NODES) expect(n[k] ?? 0, k).toBeGreaterThan(20); expect(max).toBeLessThan(90);
    const s = t.pois.slice(POI_COUNT - SUNK_POIS); expect(s.map(p => p.kind)).toEqual(['sunken', 'sunken', 'sunken']); expect(s.map(p => p.blueprint)).toEqual([16, 17, 18]);
    for (const p of s) { expect(p.y).toBeLessThan(-12); expect(t.islandAt(p.x, p.z)).toBeNull(); expect(Math.hypot(p.x, p.z)).toBeLessThan(1500); }
    expect(Math.hypot(s[0].x - t.spawn.x, s[0].z - t.spawn.z)).toBeLessThan(550);
  });
  it('Landschaft an Land ändert sich durch den Meeresgrund nicht', () => { const t = new Terrain(9), f = new NodeField(t, {}); for (const [i, j] of [[0, 0], [3, -4], [-8, 2]]) expect(f.all(i, j).filter(q => q.y > 0)).toEqual(scatter(t, i, j)); });
  it('jeder neue Bauplan gehört zu einer Maschine und liegt in einem Schiff', () => {
    for (const b of [16, 17, 18]) { expect(ISLAND_BLUEPRINTS[b]).toBeTruthy(); expect(Object.keys(PROPS).filter(k => propDef(k as never).blueprint === b)).toHaveLength(1); }
    for (const k of Object.keys(poiLoot({ id: 30, kind: 'sunken', blueprint: 16 }, () => 0.5))) expect(k in ITEMS).toBe(true);
    expect(SEA_NODES.every(k => k in NODES)).toBe(true); expect(newState('A', 1, false).v).toBe(1);
  });
});
