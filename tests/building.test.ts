import { describe, it, expect } from 'vitest';
import { Builder, pose, points, type Spec, type PieceType } from '../src/core/building';
import { Boxes, worldBox } from '../src/core/collide';

const flat = { ground: () => 1, blocked: () => false };
function base(yaw = 0) { const b = new Builder(flat), f = b.placeFree(b.freeStructure(10, 20, yaw), 'wood')!; return { b, sid: f.sid, f }; }
const sp = (sid: number, type: PieceType, gx: number, gy: number, gz: number, rot = 0): Spec => ({ type, mat: 'wood', sid, gx, gy, gz, rot });

describe('Bauen', () => {
  it('eine Hütte mit Satteldach lässt sich bauen', () => {
    const { b, sid } = base(0.4), ok = (s: Spec) => expect(b.place(s), JSON.stringify(s)).not.toBeNull();
    ok(sp(sid, 'foundation', 0, 0, 1));
    for (const z of [0, 1]) { ok(sp(sid, 'wall', 0, 0, z, 1)); ok(sp(sid, 'wall', 1, 0, z, 1)); }
    ok(sp(sid, 'door', 0, 0, 0)); ok(sp(sid, 'wall', 0, 0, 2));
    ok(sp(sid, 'roof', 0, 2, 1, 0)); ok(sp(sid, 'roof', 0, 2, 0, 2));
    ok(sp(sid, 'gable', 0, 2, 0, 3)); ok(sp(sid, 'gable', 0, 2, 1, 1)); ok(sp(sid, 'floor', 0, 2, 0));
  });
  it('verweigert Doppeltes und Schwebendes', () => {
    const { b, sid } = base();
    expect(b.check(sp(sid, 'wall', 0, 2, 0))).toBe('support'); expect(b.place(sp(sid, 'wall', 0, 0, 0))).not.toBeNull();
    expect(b.check(sp(sid, 'window', 0, 0, 0, 2))).toBe('occupied'); expect(b.check(sp(sid, 'halfwall', 0, 1, 0))).toBe('occupied');
    expect(b.check(sp(sid, 'wall', 0, 2, 0))).toBeNull();
  });
  it('Treppe führt vom Fundament hinunter und hinauf', () => {
    const { b, sid } = base();
    expect(b.check(sp(sid, 'stairs', 0, -1, 1, 0))).toBeNull(); expect(b.check(sp(sid, 'stairs', 0, 0, 0, 0))).toBeNull();
    expect(b.check(sp(sid, 'stairs', 0, -1, 1, 2))).toBe('support');
  });
  it('Giebel und Dach treffen denselben hohen Punkt', () => {
    const top = (s: Spec) => points(s).filter(k => k.split(',')[1] === '3');
    expect(top(sp(1, 'roof', 0, 2, 1, 0))).toContain(top(sp(1, 'gable', 0, 2, 1, 1))[0]);
    expect(top(sp(1, 'roof', 0, 2, 0, 2))).toContain(top(sp(1, 'gable', 0, 2, 0, 3))[0]);
  });
  it('neue Teile passen ins Raster', () => {
    const { b, sid } = base(), ok = (s: Spec) => expect(b.place(s), JSON.stringify(s)).not.toBeNull(); ok(sp(sid, 'foundation', 0, 0, 1));
    ok(sp(sid, 'timber', 0, 0, 0, 1)); ok(sp(sid, 'shutters', 0, 0, 1, 1)); ok(sp(sid, 'timber', 1, 0, 0, 1)); ok(sp(sid, 'timber', 1, 0, 1, 1)); ok(sp(sid, 'doubledoor', 0, 0, 2)); ok(sp(sid, 'timber', 0, 0, 0));
    ok(sp(sid, 'roofwindow', 0, 2, 1, 0)); ok(sp(sid, 'roof', 0, 2, 0, 2)); ok(sp(sid, 'gablewindow', 0, 2, 0, 3)); ok(sp(sid, 'gable', 0, 2, 1, 1)); ok({ ...sp(sid, 'chimney', 0, 3, 1), mat: 'brick' });
    expect(b.check(sp(sid, 'gate', 0, 0, 2))).toBe('occupied');
  });
  it('Querbalken liegt auf zwei Pfosten, aber trägt nichts darüber', () => {
    const { b, sid } = base(); b.place(sp(sid, 'post', 0, 0, 1)); b.place(sp(sid, 'post', 1, 0, 1)); expect(b.place(sp(sid, 'beam', 0, 2, 1))).not.toBeNull();
    expect(b.check(sp(sid, 'wall', 0, 3, 1))).toBe('support'); expect(b.check(sp(sid, 'floor', 0, 2, 1))).toBeNull();
  });
  it('entfernt sauber', () => {
    const { b, sid, f } = base(), w = b.place(sp(sid, 'wall', 0, 0, 0))!;
    b.remove(w.id); expect(b.check(sp(sid, 'wall', 0, 0, 0))).toBeNull(); b.remove(f.id); expect(b.structures.size).toBe(0);
  });
  it('prüft Gelände, Bäume und Nachbarn', () => {
    const slope = new Builder({ ground: x => x * 0.5, blocked: () => false }), f = slope.placeFree(slope.freeStructure(20, 0, 0), 'stone')!;
    expect(slope.check(sp(f.sid, 'foundation', 1, 0, 0))).toBe('buried'); expect(slope.check(sp(f.sid, 'foundation', -1, 0, 0))).toBeNull();
    const t = new Builder({ ground: () => 1, blocked: () => true }); expect(t.checkFree(t.freeStructure(0, 0, 0))).toBe('tree');
    const { b } = base(); expect(b.checkFree(b.freeStructure(11, 20, 0))).toBe('overlap');
    const w = new Builder({ ground: () => -9, blocked: () => false }); expect(w.checkFree(w.freeStructure(0, 0, 0))).toBe('high');
  });
  it('rastet beim Zielen ein', () => {
    const { b, sid, f } = base(), c = pose(b.structures.get(sid)!, f);
    const o = [c.x, c.y + 1.6, c.z + 4], v = [c.x, c.y, c.z - 0.9].map((x, i) => x - o[i]), n = Math.hypot(...v), d = v.map(x => x / n);
    const s = b.snap('wall', 'wood', o, d, n, 0, 0)!;
    expect(s.why).toBeNull(); expect([s.spec.gx, s.spec.gy, s.spec.gz, s.spec.rot]).toEqual([0, 0, 0, 0]);
    expect(b.snap('foundation', 'wood', o, d, n, 0, 0)!.why).toBeNull();
    const again = new Builder(flat); again.load([...b.structures.values()], [...b.pieces.values()]);
    expect(again.pieces.size).toBe(1); expect(again.nextId).toBe(b.nextId);
  });
  it('Dach landet von außen gezielt über dem Haus', () => {
    const { b, sid, f } = base(), c = pose(b.structures.get(sid)!, f);
    b.place(sp(sid, 'wall', 0, 0, 0)); b.place(sp(sid, 'wall', 0, 0, 1));
    for (const [dz, yaw, rot] of [[4.6, 0, 0], [-4.6, Math.PI, 2]]) for (const h of [2.3, 2.5, 2.7]) {
      const o = [c.x, c.y + 1.4, c.z + dz], v = [c.x, c.y + h, c.z + Math.sign(dz)].map((x, i) => x - o[i]), n = Math.hypot(...v), d = v.map(x => x / n);
      const s = b.snap('roof', 'wood', o, d, h < 2.5 ? n : 7, yaw, 0)!.spec;
      expect([s.gx, s.gy, s.gz, s.rot]).toEqual([0, 2, 0, rot]);
    }
  });
  it('Wand steht auf dem Fundament, auch wenn man knapp darüber hinaus zielt', () => {
    const { b, sid, f } = base(), c = pose(b.structures.get(sid)!, f), o = [c.x, c.y + 1.62, c.z];
    for (const [h, x] of [[0.1, 0.96], [-0.3, 1.1], [0, 0.8], [1.2, 1]]) {
      const v = [x, h - 1.62, 0], n = Math.hypot(...v), s = b.snap('wall', 'wood', o, v.map(q => q / n), n, 0, 0)!.spec;
      expect([s.gx, s.gy, s.gz, s.rot]).toEqual([1, 0, 0, 1]);
    }
  });
});
describe('Letzte Wand eines Hauses', () => {
  it('schließt die Lücke, statt außen abzustehen, auch wenn der Blick hinter die Kante fällt', () => {
    const { b, sid, f } = base(), c = pose(b.structures.get(sid)!, f); b.place(sp(sid, 'foundation', 0, 0, -1));
    for (const x of [0, 1]) for (const z of [0, -1]) expect(b.place(sp(sid, 'wall', x, 0, z, 1))).not.toBeNull();
    for (const [z, h] of [[-2.95, 0.1], [-3.2, 0], [-3.6, -0.3], [-4, -0.5], [-4.4, -0.6]]) for (const x of [-0.5, 0, 0.5]) {
      const o = [c.x, c.y + 1.62, c.z - 1], v = [x, h - 1.62, z + 1], n = Math.hypot(...v), s = b.snap('wall', 'wood', o, v.map(q => q / n), n, 0, 0)!.spec;
      expect([s.gx, s.gy, s.gz, s.rot], `${x} ${z}`).toEqual([0, 0, -1, 0]);
    }
  });
});
describe('Kollision', () => {
  it('Wand hält auf, Stufe nicht', () => {
    const g = new Boxes(); g.add(worldBox([0, 1.25, 0, 2, 2.5, 0.2], 0, 0, 0, Math.PI / 4, 'w'));
    const [x, z] = g.push(0.05, 0.05, 0); expect(Math.hypot(x, z)).toBeGreaterThan(0.3);
    const s = new Boxes(); s.add(worldBox([0, 0.125, 0, 1, 0.25, 1], 0, 0, 0, 0, 's'));
    expect(s.push(0, 0, 0)).toEqual([0, 0]); expect(s.floor(0, 0, 0, 0)).toBe(0.25);
  });
  it('erkennt Überschneidung auch gedreht', () => {
    const g = new Boxes(); g.add(worldBox([0, 0.5, 0, 2, 1, 0.2], 0, 0, 0, Math.PI / 2, 'a'));
    expect(g.overlaps(worldBox([0, 0.5, 0, 0.5, 1, 0.5], 0, 0, 0.8, 0, ''))).toBe(true);
    expect(g.overlaps(worldBox([0, 0.5, 0, 0.5, 1, 0.5], 0.8, 0, 0, 0, ''))).toBe(false);
    expect(g.overlaps(worldBox([0, 1.6, 0, 0.5, 1, 0.5], 0, 0, 0, 0, ''))).toBe(false);
  });
  it('Strahl trifft und Entfernen wirkt', () => {
    const g = new Boxes(); g.add(worldBox([0, 1, 0, 1, 2, 1], 0, 0, -5, 0.3, 'a'));
    expect(g.ray([0, 1, 0], [0, 0, -1], 8)!.ref).toBe('a'); expect(g.covered(0, -1, -5)).toBe(true);
    g.removeRef('a'); expect(g.ray([0, 1, 0], [0, 0, -1], 8)).toBeNull();
  });
});
