import { describe, expect, it } from 'vitest';
import { MACHINES, accepts, bins, drive, gather, reapFor, status, type World } from '../src/core/machines';
import { BIN, SLOTS, add, count, newInv } from '../src/core/inventory';
import { NET, NET_SECS, netCatch, fishDef } from '../src/core/fishing';
import { GROW, TANK, propDef, propWorth, type Prop, type PropType } from '../src/core/props';
import { newState, parse } from '../src/core/state';
import { rng } from '../src/core/noise';
import { propModel } from '../src/core/parts';
import { NodeField, type WNode } from '../src/core/nodes';
import type { Water } from '../src/core/terrain';

let id = 1;
const P = (type: PropType, x = 0, z = 0): Prop => ({ id: id++, type, x, y: 1, z, yaw: 0, ...(type === 'chest' ? { inv: newInv() } : {}) });
const world = (props: Prop[], more: Partial<World> = {}): World => ({ props, creative: false, gather: () => null, ...more });

describe('Maschinen', () => {
  it('Sägewerk braucht Antrieb und Holz und sagt, was fehlt', () => {
    const m = P('sawmill'), w = P('waterwheel', 20), b = bins(m); expect(status(m, world([m])).text).toMatch(/Wasserrad/);
    expect(status(m, world([m, w])).text).toMatch(/Holz/); add(b.inv, 'wood', 3); expect(status(m, world([m, w])).run).toBe(true);
    drive(m, MACHINES.sawmill!.secs * 10, world([m, w])); expect([count(b.inv, 'wood'), count(b.out, 'plank')]).toEqual([0, 6]); expect(m.work).toBe(0);
  });
  it('Antrieb reicht nur begrenzt, die Windmühle weiter als das Wasserrad', () => {
    const m = P('sawmill'); add(bins(m).inv, 'wood', 5); const run = (q: Prop) => status(m, world([m, q])).run;
    expect(run(P('waterwheel', 24))).toBe(true); expect(run(P('waterwheel', 30))).toBe(false); expect(run(P('windmill', 30))).toBe(true); expect(run(P('windmill', 45))).toBe(false);
  });
  it('rührt Truhen daneben nicht an', () => {
    const m = P('sawmill'), c = P('chest', 2), w = P('waterwheel', 9); add(c.inv!, 'wood', 50); drive(m, 200, world([m, c, w])); expect(count(c.inv!, 'wood')).toBe(50); expect(status(m, world([m, c, w])).run).toBe(false);
  });
  it('nimmt nur, was sie verarbeiten kann', () => {
    expect(accepts('sawmill', 'wood')).toBe(true); expect(accepts('sawmill', 'stone')).toBe(false); expect(accepts('autofurnace', 'coal')).toBe(true); expect(accepts('autoloom', 'fiber')).toBe(true); expect(accepts('collector', 'wood')).toBe(false); expect(bins(P('collector')).inv).toHaveLength(0);
  });
  it('macht aus frischem Kupfer mit Zinn gleich Bronze', () => {
    const m = P('autofurnace'), b = bins(m); add(b.inv, 'copper_ore', 4); add(b.inv, 'tin_ore', 2); add(b.inv, 'coal', 3); drive(m, 999, world([m])); expect([count(b.out, 'bronze'), count(b.out, 'copper')]).toEqual([3, 0]); expect(b.inv.every(x => !x)).toBe(true);
  });
  it('verliert nichts, wenn das Fach voll ist, und arbeitet trotz vollem Materialfach', () => {
    const m = P('autofurnace'), b = bins(m); add(b.inv, 'copper_ore', 99 * 4); add(b.inv, 'coal', 99 * 4); drive(m, 12, world([m])); expect(count(b.out, 'copper')).toBe(1);
    b.out.fill({ id: 'stone', n: 99 }); const before = JSON.stringify(m.inv); drive(m, 500, world([m])); expect(JSON.stringify(m.inv)).toBe(before); expect(status(m, world([m])).text).toMatch(/voll/);
  });
  it('arbeitet in kleinen Schritten genauso viel wie auf einmal', () => {
    const go = (step: number) => { const m = P('sawmill'), w = P('waterwheel', 9); add(bins(m).inv, 'wood', 99); for (let t = 0; t < 200 - 1e-6; t += step) drive(m, step, world([m, w])); return count(m.out!, 'plank'); };
    expect(go(0.5)).toBe(go(200)); expect(go(200)).toBeGreaterThan(20);
  });
  it('Bewässerung erntet reife Beete in ihr Fach und pflanzt nach', () => {
    const m = P('sprinkler'), g = { ...P('garden', 4), crop: 'carrot' as const, grown: GROW }, far = { ...P('garden', 30), crop: 'pumpkin' as const, grown: GROW }, all = [m, g, far];
    expect(reapFor(m, all)).toBe(true); expect(count(m.out!, 'carrot')).toBe(5); expect(g.grown).toBe(0); expect(g.crop).toBe('carrot'); expect(far.grown).toBe(GROW); expect(reapFor(m, all)).toBe(false);
    g.grown = GROW; m.out!.fill({ id: 'stone', n: 99 }); expect(reapFor(m, all)).toBe(false); expect(g.grown).toBe(GROW); expect(status(m, world(all)).text).toMatch(/voll/);
  });
  it('Spielstand behält beide Fächer, Maschinen ohne Fächer bleiben gültig', () => {
    const s = newState('A', 1, false), m = P('sawmill'), b = bins(m), c = P('chest'); add(b.inv, 'wood', 7); add(b.out, 'plank', 4); s.props = [m, P('sawmill'), c]; const o = parse(JSON.stringify(s)).props;
    expect([o[0].inv!.length, o[0].out!.length, o[2].inv!.length]).toEqual([BIN, BIN, SLOTS]); expect([count(o[0].inv!, 'wood'), count(o[0].out!, 'plank')]).toEqual([7, 4]); expect(o[1].inv).toBeUndefined(); expect(bins(o[1]).inv).toHaveLength(BIN);
  });
  it('Sammelkorb nimmt nur Handgesammeltes und Früchte, Bäume bleiben stehen', () => {
    const N = (type: WNode['type'], x: number): WNode => ({ id: `0,0,${x}`, type, x, y: 2, z: 0, yaw: 0, s: 1 }), gone: Record<string, number> = {}, list = [N('branch', 3), N('rock', 4), N('cocopalm', 5)];
    const field = { gone, near: (x: number, _z: number, r: number) => list.filter(n => Math.abs(n.x - x) < r && !(n.id in gone)) } as unknown as NodeField, m = P('collector');
    const a = gather(m, field, 100, () => 0)!; expect(a.gain).toEqual({ wood: 1 }); a.done(); expect(gone['0,0,3']).toBeGreaterThan(100);
    const b = gather(m, field, 100, () => 0)!; expect(b.gain).toEqual({ coconut: 1 }); b.done(); expect(Object.keys(gone)).toEqual(['0,0,3']);
  });
  it('jede Maschine hat ein Modell in ihren Maßen', () => { for (const t of ['net', 'waterwheel', ...Object.keys(MACHINES)] as PropType[]) { expect(propModel(t).parts.length, t).toBeGreaterThan(5); expect(propDef(t).size.every(v => v > 0)).toBe(true); } });
});
describe('Fischernetz', () => {
  it('fängt in jedem Gewässer passende, nicht zu kräftige Fische', () => {
    const r = rng(4); for (const w of ['lake', 'coast', 'sea', 'blossom', 'volcano', 'tropic', 'ice', 'fungus'] as Water[]) for (let i = 0; i < 200; i++) { const c = netCatch(w, r); expect(fishDef(c.id).water).toContain(w); expect(fishDef(c.id).pull).toBeLessThan(0.7); expect(c.cm).toBeGreaterThan(0); }
    expect(NET_SECS).toBe(180);
  });
  it('Spielstand behält bis zu sechs Fische im Netz, vier im Aquarium', () => {
    const s = newState('A', 1, false), f = Array(9).fill('herring'); s.props = [{ ...P('net'), y: 0, fish: f, work: 12 }, { ...P('aquarium'), fish: f }, { ...P('sawmill'), work: 'x' as never }];
    const o = parse(JSON.stringify(s)); expect(o.props[0].fish).toHaveLength(NET); expect(o.props[0].work).toBe(12); expect(o.props[1].fish).toHaveLength(TANK); expect('work' in o.props[2]).toBe(false); expect(propWorth(o.props[0]).herring).toBe(NET);
  });
});
