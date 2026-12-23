import { it, expect, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { Terrain } from '../src/core/terrain';
import { scatter } from '../src/core/nodes';

/** Bestehende Spielstände bauen auf dieser Welt auf: Gelände, Orte und Rohstoffe der Hauptinsel müssen gleich bleiben. */
const proto = Terrain.prototype as unknown as { placeIslands(): void }, place = proto.placeIslands;
afterEach(() => { proto.placeIslands = place; });

it('Hauptinsel bleibt für alte Spielstände gleich', () => {
  proto.placeIslands = () => {};
  const out = [1, 4242, 777].map(seed => {
    const t = new Terrain(seed), h = createHash('sha1');
    for (let x = -1000; x <= 1000; x += 7) for (let z = -1000; z <= 1000; z += 7) h.update(t.height(x, z).toFixed(3) + t.biome(x, z));
    h.update(JSON.stringify([t.spawn, t.pois.slice(0, 20)]));
    for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) h.update(JSON.stringify(scatter(t, i, j).filter(n => (n.type as string) !== 'bottle')));
    return h.digest('hex');
  });
  expect(out).toMatchSnapshot();
});
it('Nachbarinseln verändern nur das offene Meer', () => {
  for (const seed of [1, 4242, 777, 99]) {
    const neu = new Terrain(seed); proto.placeIslands = () => {}; const alt = new Terrain(seed); proto.placeIslands = place;
    for (let x = -1040; x <= 1040; x += 8) for (let z = -1040; z <= 1040; z += 8) if (Math.hypot(x, z) < 1040 && neu.height(x, z) !== alt.height(x, z)) throw new Error(`Gelände geändert bei ${x},${z}`);
    const near = (t: Terrain) => { const o = []; for (let i = -11; i < 11; i++) for (let j = -11; j < 11; j++) o.push(...scatter(t, i, j).filter(n => Math.hypot(n.x, n.z) < 1040)); return o; };
    expect(near(neu)).toEqual(near(alt)); expect(neu.pois.slice(0, 20)).toEqual(alt.pois.slice(0, 20));
  }
});
