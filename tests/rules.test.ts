import { ITEMS } from '../src/core/items';
import { FISH_IDS } from '../src/core/fishing';
import { poiLoot, treasureLoot } from '../src/core/loot';
import { describe, it, expect } from 'vitest';
import { newInv, add, count, remove, exchange, move, transfer, canAdd } from '../src/core/inventory';
import { RECIPES } from '../src/core/recipes';
import { PROPS, unlocked, type PropDef } from '../src/core/props';
import { NODES, type NodeDef } from '../src/core/nodes';
import { tick, warmthRate, speedFactor, type Climate } from '../src/core/needs';
import { newState, parse, reveal, fogCell } from '../src/core/state';
import { update, current } from '../src/core/journal';
import { DAY, nextMorning, hour, sun, START } from '../src/core/time';

describe('Inventar', () => {
  it('stapelt bis 99 und meldet den Rest', () => {
    const i = newInv();
    expect(add(i, 'wood', 150)).toBe(0); expect(i[0]!.n).toBe(99); expect(i[1]!.n).toBe(51);
    expect(add(i, 'stone', 99 * 31)).toBe(99); expect(count(i, 'stone')).toBe(99 * 30);
  });
  it('tauscht nur ganz oder gar nicht', () => {
    const i = newInv(); add(i, 'wood', 5);
    expect(exchange(i, { wood: 6 }, { coal: 1 })).toBe('missing'); expect(count(i, 'wood')).toBe(5);
    add(i, 'stone', 99 * 31);
    expect(exchange(i, { wood: 2 }, { coal: 1 })).toBe('full'); expect(count(i, 'wood')).toBe(5);
    expect(exchange(i, { wood: 5 }, { coal: 1 })).toBe('ok'); expect(count(i, 'coal')).toBe(1);
  });
  it('stapelt Werkzeuge nicht', () => { const i = newInv(); add(i, 'axe1', 2); expect(i[1]).toEqual({ id: 'axe1', n: 1 }); });
  it('verschiebt ohne Verlust', () => {
    const a = newInv(), b = newInv(); add(a, 'wood', 60); add(b, 'wood', 60);
    move(a, 0, b, 0); expect(count(a, 'wood') + count(b, 'wood')).toBe(120); expect(b[0]!.n).toBe(99);
    transfer(a, 0, b); expect(count(b, 'wood')).toBe(120); expect(a[0]).toBeNull();
    move(b, 0, b, 0); expect(count(b, 'wood')).toBe(120);
    expect(remove(b, { wood: 121 })).toBe(false); expect(canAdd(b, { stone: 5 })).toBe(true);
  });
});

it('alles ist aus der Welt heraus herstellbar', () => {
  // Gold und Perlen liegen in vergrabenen Schätzen, Fische kommen aus dem Wasser.
  const have = new Set<string>([...Object.keys(treasureLoot(() => 0.5)), ...FISH_IDS]), st = new Set<string>(); let n = -1;
  expect([have.has('gold'), have.has('pearl')]).toEqual([true, true]);
  while (n !== have.size + st.size) {
    n = have.size + st.size;
    for (const d of Object.values(NODES) as NodeDef[]) if (d.tool === 'hand' || [1, 2, 3].some(t => t >= d.tier && have.has(d.tool + t))) d.drops.forEach(x => have.add(x[0]));
    for (const d of Object.values(PROPS) as PropDef[]) if (d.station && d.blueprint === undefined && Object.keys(d.cost).every(k => have.has(k))) st.add(d.station);
    for (const r of RECIPES) if ((!r.at || st.has(r.at)) && Object.keys(r.cost).every(k => have.has(k))) have.add(r.out);
  }
  for (const r of RECIPES) expect(have.has(r.out), r.out).toBe(true);
  for (const d of Object.values(PROPS) as PropDef[]) for (const k of Object.keys(d.cost)) expect(have.has(k), d.name).toBe(true);
  expect(RECIPES.length + Object.keys(PROPS).length).toBeGreaterThanOrEqual(40);
});
it('jede alte Truhe enthält nur bekannte Dinge, zweite Inselorte auch Gold und Perlen', () => {
  for (const kind of ['ruin', 'circle', 'tower', 'camp', 'shrine', 'forge', 'wreck', 'igloo', 'mushhouse', 'sunken'] as const) {
    const c = poiLoot({ id: 3, kind, blueprint: 3 }, () => 0.5); expect(Object.keys(c).length).toBeGreaterThan(1);
    for (const [k, n] of Object.entries(c)) { expect(k in ITEMS, k).toBe(true); expect(n).toBeGreaterThan(0); }
  }
  expect(poiLoot({ id: 25, kind: 'camp', blueprint: -1 }, () => 0)).toMatchObject({ gold: 1, pearl: 1 });
});
it('Leuchtturm braucht alle Baupläne', () => {
  expect(unlocked(10, [0, 1, 2], false)).toBe(false);
  expect(unlocked(10, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], false)).toBe(true);
  expect(unlocked(10, [], true)).toBe(true);
});

describe('Bedürfnisse', () => {
  const c: Climate = { night: false, rain: 0, snow: false, roof: false, fire: false, swim: false, wear: 0 };
  it('Sättigung hält zwei Tage, danach wird man nur langsamer', () => {
    const n = { food: 100, warm: 100 };
    for (let i = 0; i < 2 * DAY - 10; i++) tick(n, c, 1);
    expect(n.food).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) tick(n, c, 1);
    expect(n.food).toBe(0); expect(speedFactor(n)).toBe(0.65);
  });
  it('Feuer, Dach und Kleidung helfen', () => {
    const night = { ...c, night: true, rain: 1 };
    expect(warmthRate(c)).toBeGreaterThan(0); expect(warmthRate(night)).toBeLessThan(0);
    expect(warmthRate({ ...night, roof: true })).toBeGreaterThan(warmthRate(night));
    expect(warmthRate({ ...night, wear: 3.5 })).toBeGreaterThan(warmthRate(night));
    expect(warmthRate({ ...night, fire: true })).toBeGreaterThan(0);
  });
});
it('Zeit läuft richtig', () => {
  expect(hour(nextMorning(DAY * 0.9))).toBeCloseTo(7); expect(nextMorning(DAY * 1.05)).toBeCloseTo(DAY * (1 + 7 / 24));
  expect(sun(START)).toBeGreaterThan(0); expect(sun(0)).toBeLessThan(0); expect(sun(DAY * 0.95)).toBeLessThan(0);
});

describe('Spielstand', () => {
  it('übersteht Speichern und Laden', () => {
    const s = newState('A', 5, false); add(s.inv, 'wood', 7); reveal(s, 0, 0, 100); s.player.y = 3;
    expect(parse(JSON.stringify(s))).toEqual(s);
  });
  it('lehnt Kaputtes ab', () => { for (const x of ['', '{', '{}', 'null', '{"v":1,"seed":3}']) expect(() => parse(x)).toThrow(); });
  it('wirft Unbekanntes weg', () => {
    const s: any = newState('A', 5, false); s.inv[0] = { id: 'laser', n: 2 }; s.props = [{ type: 'x' }];
    const p = parse(JSON.stringify(s)); expect(p.inv[0]).toBeNull(); expect(p.props).toEqual([]);
  });
});
it('Karten alter Spielstände behalten ihre aufgedeckten Stellen', () => {
  const s: any = newState('A', 5, false); s.fog = Array(64 * 64).fill(0); s.fog[32 * 64 + 32] = 1; s.fog[0] = 1; delete s.treasures;
  const p = parse(JSON.stringify(s)); expect(p.fog.filter(Boolean).length).toBe(2); expect(p.fog[fogCell(5, 5)]).toBe(1); expect(p.fog[fogCell(-995, -995)]).toBe(1); expect(p.treasures).toEqual([]);
});
it('Tagebuch schreitet fort', () => {
  const s = newState('A', 5, false); expect(current(s)!.id).toBe('gather');
  s.known.push('wood', 'stone', 'fiber'); expect(update(s).map(g => g.id)).toEqual(['gather']);
  expect(update(s)).toEqual([]); expect(current(s)!.id).toBe('axe');
});
