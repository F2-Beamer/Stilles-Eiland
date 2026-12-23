import { expect, test } from 'vitest';
import { Euler, Vector3 } from 'three';
import { deer } from '../src/core/parts';

test('Hirschgeweih: jeder Ast setzt an der Stange an', () => {
  const horn = deer(1, 2).filter(p => p.c === 0xcdb48c), end = (p: (typeof horn)[number], k: number) => new Vector3(0, (p.d[1] / 2) * k, 0).applyEuler(new Euler(...(p.r ?? [0, 0, 0]))).add(new Vector3(...p.p));
  expect(horn).toHaveLength(6);
  for (const side of [horn.slice(0, 3), horn.slice(3)]) {
    const [beam, ...tines] = side, a = end(beam, -1), b = end(beam, 1);
    for (const t of tines) { const q = end(t, -1), u = b.clone().sub(a), k = Math.min(1, Math.max(0, q.clone().sub(a).dot(u) / u.lengthSq())); expect(q.distanceTo(a.clone().addScaledVector(u, k))).toBeLessThan(0.035); }
  }
});
