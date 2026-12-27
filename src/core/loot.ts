import type { Cost } from './items';
import type { Poi, PoiKind } from './terrain';
import { MAIN_POIS } from './terrain';

type Rand = () => number;
const span = (r: Rand) => (a: number, b: number) => a + Math.floor(r() * (b - a + 1));

/** Inhalt der alten Truhen. Die zweiten Orte der Nachbarinseln bergen zusätzlich Gold und Perlen. */
export function poiLoot(p: Pick<Poi, 'id' | 'kind' | 'blueprint'>, r: Rand): Cost {
  const n = span(r);
  const lists: Record<PoiKind, () => Cost> = {
    ruin: () => ({ stone: n(15, 30), brick: n(4, 8), copper_ore: n(4, 8) }), circle: () => ({ crystal: n(1, 3), fiber: n(10, 20), berry: n(5, 10) }),
    tower: () => ({ glass: n(4, 8), iron_ore: n(4, 8), rope: n(2, 4) }), camp: () => ({ wood: n(12, 25), cloth: n(2, 5), torch: n(2, 4), stew: n(1, 2) }),
    shrine: () => ({ petal: n(10, 15), cloth: n(3, 5), gold: n(1, 2) }), forge: () => ({ obsidian: n(10, 18), iron: n(4, 7), coal: n(5, 10) }),
    wreck: () => ({ rope: n(3, 6), cloth: n(4, 6), gold: n(2, 4), pearl: n(1, 2) }), igloo: () => ({ frost: n(4, 6), cloth: n(3, 5), stew: n(1, 2) }), sunken: () => ({ gold: n(2, 4), pearl: n(2, 3), bronze: n(3, 5), gear: n(1, 2) }), mushhouse: () => ({ glowcap: n(8, 12), mushroom: n(6, 10), crystal: n(1, 2) }),
  };
  const c = lists[p.kind]();
  if (p.id >= MAIN_POIS && p.blueprint < 0) { c.gold = n(1, 3); c.pearl = n(1, 2); }
  return c;
}
/** Inhalt eines vergrabenen Schatzes. */
export function treasureLoot(r: Rand): Cost {
  const n = span(r), extra: Cost[] = [{ crystal: n(1, 3) }, { iron: n(3, 6) }, { glass: n(5, 9) }, { cloth: n(4, 7) }, { copper: n(4, 7) }];
  return { gold: n(2, 5), pearl: n(1, 2), ...extra[Math.floor(r() * extra.length)] };
}
