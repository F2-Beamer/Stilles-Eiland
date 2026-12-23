import { it, expect } from 'vitest';
import { newInv } from '../src/core/inventory';
import { dress, undress, moveWorn, newWorn, warmthOf, wearIndex, WEAR } from '../src/core/clothes';
import { ITEMS, type ItemId } from '../src/core/items';
import { newState, parse } from '../src/core/state';
import { shield } from '../src/core/needs';

const one = (id: ItemId) => ({ id, n: 1 });
it('jedes Kleidungsstück hat einen Platz, alles andere keinen', () => {
  for (const [id, d] of Object.entries(ITEMS)) expect(wearIndex(id as ItemId) >= 0, id).toBe('wear' in d);
  WEAR.forEach((w, k) => expect(wearIndex(w.icon)).toBe(k));
});
it('Anziehen leert den Inventarplatz und wärmt, Ausziehen legt zurück', () => {
  const i = newInv(), w = newWorn(); i[5] = one('cloak'); i[6] = one('wood'); expect(warmthOf(w)).toBe(0);
  expect(dress(i, 5, w)).toBe(true); expect(i[5]).toBeNull(); expect(w[1]).toEqual(one('cloak')); expect(shield(warmthOf(w))).toBe(0.375);
  expect(dress(i, 6, w)).toBe(false); expect(dress(i, 7, w)).toBe(false); expect(i[6]).toEqual(one('wood'));
  i[7] = one('cloak'); expect(dress(i, 7, w)).toBe(true); expect(i[7]).toEqual(one('cloak'));
  expect(undress(i, w, 1)).toBe(true); expect(w[1]).toBeNull(); expect(i[0]).toEqual(one('cloak')); expect(undress(i, w, 1)).toBe(false);
});
it('volles Inventar verliert nichts', () => {
  const i = newInv().map(() => one('wood')), w = newWorn(); w[0] = one('hat'); expect(undress(i, w, 0)).toBe(false); expect(w[0]).toEqual(one('hat'));
});
it('Ziehen: nur Passendes kommt auf die Kleidungsplätze', () => {
  const i = newInv(), w = newWorn(); i[0] = one('hat'); i[1] = one('wood');
  expect(moveWorn(i, 1, w, 0, w)).toBe(false); expect(moveWorn(i, 0, w, 2, w)).toBe(false); expect(moveWorn(i, 0, w, 0, w)).toBe(true); expect(w[0]).toEqual(one('hat')); expect(i[0]).toBeNull();
  expect(moveWorn(w, 0, i, 1, w)).toBe(false); expect(moveWorn(w, 0, w, 1, w)).toBe(false); expect(moveWorn(w, 0, i, 9, w)).toBe(true); expect(i[9]).toEqual(one('hat')); expect(w[0]).toBeNull();
  expect(moveWorn(i, 1, i, 2, w)).toBe(true); expect(i[2]).toEqual(one('wood'));
});
it('alte Spielstände: mitgeführte Kleidung wird angezogen, Doppeltes bleibt', () => {
  const s: any = newState('A', 1, false); delete s.worn; s.inv[3] = one('hat'); s.inv[4] = one('hat'); s.inv[5] = one('boots');
  const o = parse(JSON.stringify(s)); expect(o.worn).toEqual([one('hat'), null, one('boots')]); expect(o.inv[3]).toBeNull(); expect(o.inv[4]).toEqual(one('hat')); expect(o.inv[5]).toBeNull();
  expect(parse(JSON.stringify(o))).toEqual(o);
});
it('Ausgezogenes bleibt ausgezogen, Ungültiges fällt weg', () => {
  const s: any = newState('A', 1, false); s.inv[0] = one('hat'); expect(parse(JSON.stringify(s)).worn).toEqual([null, null, null]);
  s.worn = [one('boots'), { id: 'quatsch', n: 1 }, { id: 'boots', n: 7 }, one('hat')]; expect(parse(JSON.stringify(s)).worn).toEqual([null, null, one('boots')]);
});
