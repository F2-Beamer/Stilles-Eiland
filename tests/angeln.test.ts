import { describe, expect, it } from 'vitest';
import { FISH_IDS, bite, fishDef, newReel, record, reel, waitTime } from '../src/core/fishing';
import { rng } from '../src/core/noise';
import { Terrain, type Water } from '../src/core/terrain';
import { newState, parse } from '../src/core/state';
import { ITEMS } from '../src/core/items';
import { RECIPES } from '../src/core/recipes';

const pull = (p: number, player: (q: ReturnType<typeof newReel>) => boolean) => { const q = newReel(p); for (let t = 0; t < 60; t += 1 / 60) { const e = reel(q, 1 / 60, player(q)); if (e) return { e, t }; } return { e: null, t: 60 }; };
describe('Angeln', () => {
  it('jede Art lässt sich irgendwo fangen, Nachtfische nur nachts', () => {
    const r = rng(3), day = new Set<string>(), night = new Set<string>();
    for (const w of ['lake', 'coast', 'sea', 'blossom', 'volcano', 'tropic', 'ice', 'fungus'] as Water[]) for (let i = 0; i < 600; i++) {
      const a = bite(w, false, r), b = bite(w, true, r); day.add(a.id); night.add(b.id);
      for (const c of [a, b]) { expect(c.id in ITEMS).toBe(true); if (c.cm) { const f = fishDef(c.id as never); expect(f.water).toContain(w); expect(c.cm).toBeGreaterThanOrEqual(f.size[0]); expect(c.cm).toBeLessThanOrEqual(f.size[1]); } }
    }
    expect(day.has('moonfish')).toBe(false); for (const id of FISH_IDS) expect(night.has(id), id).toBe(true);
  });
  it('wer beim Ziehen loslässt, fängt jeden Fisch in erträglicher Zeit', () => {
    for (const id of FISH_IDS) { const { e, t } = pull(fishDef(id).pull, q => !q.pulling && q.tension < 0.85); expect(e, id).toBe('won'); expect(t, id).toBeLessThan(25); }
  });
  it('stures Halten reißt bei starken Fischen, Nichtstun lässt sie entkommen', () => { expect(pull(0.95, () => true).e).toBe('snapped'); expect(pull(0.15, () => true).e).toBe('won'); expect(pull(0.5, () => false).e).toBe('escaped'); });
  it('Regen und Angelkunst verkürzen das Warten', () => { const h = () => 0.5; expect(waitTime(1, false, h)).toBeLessThan(waitTime(0, false, h)); expect(waitTime(0, true, h)).toBeLessThan(waitTime(0, false, h)); });
  it('Fischbuch merkt sich Anzahl und Rekord', () => { const b = {}; expect(record(b, 'pike', 60)).toBe('new'); expect(record(b, 'pike', 50)).toBeNull(); expect(record(b, 'pike', 70)).toBe('best'); expect(b).toEqual({ pike: { n: 3, max: 70 } }); });
  it('aus jedem Fisch wird Filet', () => { for (const id of FISH_IDS) expect(RECIPES.some(r => r.out === 'fillet' && id in r.cost), id).toBe(true); });
  it('Seen, Küste und offenes Meer werden unterschieden', () => {
    for (const seed of [1, 777, 4242]) {
      const t = new Terrain(seed), n: Record<string, number> = {}; for (let x = -1800; x < 1800; x += 12) for (let z = -1800; z < 1800; z += 12) if (t.height(x, z) < -0.5) { const w = t.water(x, z); n[w] = (n[w] ?? 0) + 1; }
      for (const w of ['lake', 'coast', 'sea', 'blossom', 'volcano', 'tropic', 'ice', 'fungus']) expect(n[w], `${seed} ${w}`).toBeGreaterThan(5);
    }
  });
  it('Spielstände: alte ohne Fischbuch laden, Ungültiges fällt weg', () => {
    const s: any = newState('A', 1, false); delete s.fish; expect(parse(JSON.stringify(s)).fish).toEqual({});
    s.fish = { pike: { n: 1, max: 60 }, hai: { n: 1, max: 2 }, carp: 3 }; s.props = [{ id: 1, type: 'aquarium', x: 0, y: 1, z: 0, yaw: 0, fish: ['koi', 'hai', 'koi', 'koi', 'koi', 'koi'], color: 99 }, { id: 2, type: 'sofa', x: 0, y: 1, z: 0, yaw: 0, color: 3 }];
    const o = parse(JSON.stringify(s)); expect(Object.keys(o.fish)).toEqual(['pike']); expect(o.props[0].fish).toEqual(['koi', 'koi', 'koi', 'koi']); expect('color' in o.props[0]).toBe(false); expect(o.props[1].color).toBe(3);
  });
});
