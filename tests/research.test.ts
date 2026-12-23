import { describe, it, expect } from 'vitest';
import { RESEARCH, canStudy, earned, inherit, knows, lockedBy, missing, points, study } from '../src/core/research';
import { newState, parse } from '../src/core/state';
import { RECIPES, type Station } from '../src/core/recipes';
import { PROPS, propDef, type PropType } from '../src/core/props';
import { PIECES } from '../src/core/building';
import { ITEMS, costEntries } from '../src/core/items';
import { update } from '../src/core/journal';
import { MAIN_POIS } from '../src/core/terrain';
import { NODES, type NodeDef } from '../src/core/nodes';

describe('Forschungsbaum', () => {
  it('hat eindeutige, gültige Einträge ohne Kreise', () => {
    expect(new Set(RESEARCH.map(r => r.id)).size).toBe(RESEARCH.length); expect(new Set(RESEARCH.map(r => `${r.x},${r.y}`)).size).toBe(RESEARCH.length);
    const keys = RESEARCH.flatMap(r => r.opens); expect(new Set(keys).size).toBe(keys.length);
    // Jede Voraussetzung gibt es wirklich
    RESEARCH.forEach((r, i) => r.needs.forEach(n => expect(RESEARCH.findIndex(q => q.id === n)).toBeGreaterThanOrEqual(0)));
    const s = newState('A', 1, false); for (let k = 0; k < RESEARCH.length; k++) for (const r of RESEARCH) if (!missing(s, r).length && !s.research.includes(r.id)) s.research.push(r.id); expect(s.research.length).toBe(RESEARCH.length);
  });
  it('sperrt nichts, was schon an einem Bauplan hängt', () => { for (const r of RESEARCH) for (const k of r.opens) if (k.startsWith('prop:')) expect(propDef(k.slice(5) as PropType).blueprint).toBeUndefined(); });
  it('zieht Punkte ab und achtet auf Reihenfolge und Preis', () => {
    const s = newState('A', 1, false); expect(study(s, 'workbench')).toBe(false); s.known = ['wood', 'stone', 'fiber', 'berry'];
    expect(study(s, 'furnace')).toBe(false); expect(lockedBy(s, 'prop:workbench')?.id).toBe('workbench'); expect(study(s, 'workbench')).toBe(true); expect(points(s)).toBe(1); expect(lockedBy(s, 'prop:workbench')).toBeNull();
    expect(study(s, 'workbench')).toBe(false); expect(study(s, 'stone')).toBe(false); expect(study(s, 'gibtesnicht')).toBe(false); expect(s.spent).toBe(3);
  });
  it('lässt im Kreativmodus alles zu', () => { const s = newState('A', 1, true); expect(RESEARCH.every(r => knows(s, r.id))).toBe(true); expect(lockedBy(s, 'mat:brick', 'piece:arch')).toBeNull(); });
  it('übernimmt alte Spielstände mit allem Gebauten', () => {
    const s = newState('A', 1, false) as any; s.known = ['wood', 'stone']; s.stats = { 'made:pick2': 1, 'built:sofa': 1, 'built:foundation': 3 }; s.pieces = [{ id: 1, type: 'arch', mat: 'brick', sid: 1, gx: 0, gy: 0, gz: 0, rot: 0 }]; delete s.research; delete s.spent;
    const o = parse(JSON.stringify(s)); expect([...o.research].sort()).toEqual(['brick', 'copper', 'furnace', 'furniture', 'loom', 'stone', 'windows', 'workbench']); expect(o.spent).toBe(0); expect(points(o)).toBe(earned(o));
    expect(inherit(newState('B', 1, false))).toEqual([]);
  });
  it('speichert und liest den Stand, unbekannte Einträge fallen weg', () => {
    const s = newState('A', 1, false); s.research = ['workbench', 'quatsch']; s.spent = 3; const o = parse(JSON.stringify(s)); expect(o.research).toEqual(['workbench']); expect(o.spent).toBe(3);
  });
  it('lässt sich allein auf der Hauptinsel ganz erforschen, ohne Schätze', () => {
    const s = newState('A', 1, false), st = new Set<Station>(), has = (c: object) => costEntries(c).every(([i]) => s.known.includes(i)); let pick = 0; expect(MAIN_POIS).toBe(20);
    // Nur Hauptinsel: Dinge der Nachbarinseln zählen nicht mit
    const main = ['branch', 'pebble', 'reed', 'oak', 'rock', 'copper', 'iron', 'claypit', 'sandpile', 'berrybush', 'mushroom', 'carrot', 'appletree', 'crystal'], nodes = Object.entries(NODES as Record<string, NodeDef>).filter(([k]) => main.includes(k)).map(([, v]) => v);
    for (let k = 0; k < 60; k++) {
      if (k % 2 && s.found.length < MAIN_POIS) s.found.push(s.found.length); if (k > 20) { Object.assign(s.stats, { slept: 1, snow: 1, harvest: 1, painted: 1 }); s.blueprints = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; }
      for (const n of nodes) if (n.tool === 'hand' || (n.tool === 'pick' ? pick >= n.tier : s.known.some(i => i.startsWith('axe')))) for (const id of Object.keys(ITEMS)) if (JSON.stringify(n).includes(`"${id}"`) && !s.known.includes(id)) s.known.push(id);
      for (const r of RECIPES) if (!lockedBy(s, `make:${r.out}`) && (!r.at || st.has(r.at)) && has(r.cost)) { if (!s.known.includes(r.out)) s.known.push(r.out); s.stats['made:' + r.out] = 1; if (/^pick/.test(r.out)) pick = Math.max(pick, +r.out.slice(4)); }
      // Mit der Angel kommen die Fische der Hauptinsel dazu, ohne Boot und Nachbarinseln
      if (s.known.includes('rod')) for (const id of ['herring', 'mackerel', 'carp', 'pike', 'moonfish']) { if (!s.known.includes(id)) s.known.push(id); s.fish[id] = { n: 1, max: 50 }; }
      for (const t of Object.keys(PROPS) as PropType[]) { const d = propDef(t); if (d.blueprint === undefined && !lockedBy(s, `prop:${t}`) && has(d.cost)) { s.stats['built:' + t] = 1; if (d.station) st.add(d.station); } }
      for (const p of Object.keys(PIECES)) s.stats['built:' + p] = 1; update(s);
      const r = RESEARCH.filter(q => canStudy(s, q)).sort((a, b) => a.cost - b.cost)[0]; if (r) study(s, r.id);
    }
    expect(s.research.length).toBe(RESEARCH.length);
  });
});
