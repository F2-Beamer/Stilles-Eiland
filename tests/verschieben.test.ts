import { describe, expect, it } from 'vitest';
import { carriedBy, follow, type Prop, type PropType } from '../src/core/props';

let id = 0;
const put = (type: PropType, x: number, y: number, z: number, yaw = 0): Prop => ({ id: ++id, type, x, y, z, yaw });
describe('Verschieben', () => {
  it('nimmt mit, was auf dem Möbel steht, auch gestapelt', () => {
    const table = put('table', 10, 5, 10), crate = put('barrel', 10.2, 5.8, 10), lamp = put('lantern', 10.2, 6.75, 10), chair = put('chair', 10, 5, 11), far = put('lantern', 13, 5.8, 10);
    expect(carriedBy([table, crate, lamp, chair, far], table).map(p => p.id)).toEqual([crate.id, lamp.id]);
    expect(carriedBy([table, crate, lamp], crate)).toEqual([lamp]);
  });
  it('beachtet die Drehung des Möbels', () => {
    const table = put('table', 0, 0, 0, Math.PI / 2), a = put('lantern', 0, 0.8, 0.65), b = put('lantern', 0.65, 0.8, 0);
    expect(carriedBy([table, a, b], table)).toEqual([a]);
  });
  it('lässt Möbel auf einem Teppich stehen', () => { const rug = put('rug', 0, 0, 0); expect(carriedBy([rug, put('table', 0, 0.03, 0)], rug)).toEqual([]); });
  it('hält den Abstand zum Träger beim Drehen', () => {
    const q = follow({ x: 1, y: 2, z: 0, yaw: 0.3 }, { x: 0, y: 1, z: 0, yaw: 0 }, { x: 5, y: 3, z: 5, yaw: Math.PI / 2 });
    expect(q.x).toBeCloseTo(5); expect(q.z).toBeCloseTo(4); expect(q.y).toBe(4); expect(q.yaw).toBeCloseTo(0.3 + Math.PI / 2);
  });
});
