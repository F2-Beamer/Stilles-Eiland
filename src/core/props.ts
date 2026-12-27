import type { Cost } from './items';
import type { Inv } from './inventory';
import type { Station } from './recipes';
import type { FishId } from './fishing';

/** Frei aufstellbare Stationen und Möbel. blueprint: Nummer des nötigen Bauplans. light: Höhe und Reichweite. */
export interface PropDef {
  name: string; group: 'Station' | 'Maschine' | 'Möbel' | 'Garten'; cost: Cost; size: [number, number, number];
  station?: Station; light?: [number, number]; warm?: boolean; blueprint?: number; walk?: boolean; desc?: string;
}
export const PROPS = {
  workbench: { name: 'Werkbank', group: 'Station', cost: { wood: 8, stone: 4 }, size: [1.6, 1, 0.8], station: 'workbench', desc: 'Für Bretter und bessere Werkzeuge' },
  campfire: { name: 'Lagerfeuer', group: 'Station', cost: { wood: 4, stone: 5 }, size: [1, 0.4, 1], station: 'campfire', light: [0.8, 14], warm: true, walk: true, desc: 'Für Wärme, Essen und Holzkohle' },
  furnace: { name: 'Schmelzofen', group: 'Station', cost: { stone: 15, clay: 8 }, size: [1.2, 1.8, 1.2], station: 'furnace', light: [0.6, 5], warm: true, desc: 'Für Metall, Glas und Ziegel' },
  loom: { name: 'Webstuhl', group: 'Station', cost: { plank: 8, rope: 3 }, size: [1.4, 1.6, 0.8], station: 'loom', desc: 'Für Stoff und warme Kleidung' },
  chest: { name: 'Truhe', group: 'Möbel', cost: { wood: 6 }, size: [1, 0.75, 0.6], desc: '32 Plätze Stauraum' },
  bed: { name: 'Bett', group: 'Möbel', cost: { wood: 8, fiber: 12 }, size: [1.1, 0.6, 2.1], desc: 'Schlafen überspringt die Nacht' },
  table: { name: 'Tisch', group: 'Möbel', cost: { plank: 4 }, size: [1.5, 0.8, 0.9] },
  chair: { name: 'Stuhl', group: 'Möbel', cost: { plank: 2 }, size: [0.5, 1, 0.5] },
  shelf: { name: 'Regal', group: 'Möbel', cost: { plank: 5 }, size: [1.2, 1.6, 0.4] },
  lantern: { name: 'Laterne', group: 'Möbel', cost: { wood: 1, copper: 1, coal: 1 }, size: [0.3, 0.5, 0.3], light: [0.3, 11], walk: true },
  rug: { name: 'Teppich', group: 'Möbel', cost: { cloth: 3 }, size: [2, 0.03, 1.4], walk: true },
  flowerpot: { name: 'Blumentopf', group: 'Garten', cost: { clay: 2, fiber: 2 }, size: [0.4, 0.7, 0.4], walk: true },
  garden: { name: 'Beet', group: 'Garten', cost: { wood: 4 }, size: [1.8, 0.3, 1.2], walk: true, desc: 'Für Karotten oder Kürbisse' },
  fireplace: { name: 'Kamin', group: 'Möbel', cost: { brick: 12, stone: 6 }, size: [1.6, 2.4, 0.8], station: 'campfire', light: [0.6, 13], warm: true, blueprint: 2, desc: 'Wärmt und kocht wie ein Lagerfeuer' },
  bookcase: { name: 'Bücherregal', group: 'Möbel', cost: { plank: 6, cloth: 2 }, size: [1.4, 2.1, 0.4], blueprint: 3 },
  well: { name: 'Brunnen', group: 'Garten', cost: { stone: 14, plank: 4, rope: 2 }, size: [1.6, 2.3, 1.6], blueprint: 4, desc: 'Beete im Umkreis von 12 m wachsen doppelt so schnell' },
  bench: { name: 'Gartenbank', group: 'Garten', cost: { plank: 4, iron: 1 }, size: [1.6, 0.9, 0.6], blueprint: 5 },
  banner: { name: 'Banner', group: 'Möbel', cost: { wood: 2, cloth: 3 }, size: [0.4, 3.2, 0.4], blueprint: 6 },
  statue: { name: 'Hirschstatue', group: 'Garten', cost: { stone: 20 }, size: [1.2, 2.2, 1.6], blueprint: 7 },
  lamp: { name: 'Kristalllampe', group: 'Möbel', cost: { crystal: 1, copper: 2 }, size: [0.4, 1.7, 0.4], light: [1.6, 18], blueprint: 8 },
  telescope: { name: 'Fernrohr', group: 'Garten', cost: { copper: 4, glass: 2, plank: 2 }, size: [0.8, 1.6, 0.8], blueprint: 9, desc: 'Deckt mit E die weite Umgebung auf der Karte auf' },
  tent: { name: 'Reisezelt', group: 'Station', cost: { cloth: 4, wood: 3, rope: 2 }, size: [2, 1.6, 2.4], desc: 'Zum Übernachten unterwegs' },
  boat: { name: 'Segelboot', group: 'Station', cost: { plank: 12, rope: 3, cloth: 4 }, size: [1.8, 1.2, 4], desc: 'Aufs Wasser setzen und zu den Nachbarinseln segeln' },
  bigtable: { name: 'Lange Tafel', group: 'Möbel', cost: { plank: 8 }, size: [2.8, 0.8, 1.1] },
  sofa: { name: 'Sofa', group: 'Möbel', cost: { plank: 4, cloth: 4 }, size: [2, 0.9, 0.85] },
  wardrobe: { name: 'Kleiderschrank', group: 'Möbel', cost: { plank: 8 }, size: [1.4, 2.1, 0.65], desc: '32 Plätze Stauraum' },
  kitchen: { name: 'Küchenzeile', group: 'Möbel', cost: { plank: 6, stone: 6, copper: 1 }, size: [2, 1.2, 0.7], station: 'campfire', desc: 'Kochen ohne Rauch im Haus' },
  bathtub: { name: 'Badewanne', group: 'Möbel', cost: { copper: 5, clay: 4 }, size: [0.9, 0.75, 1.9] },
  piano: { name: 'Klavier', group: 'Möbel', cost: { plank: 10, iron: 2, copper: 1 }, size: [1.5, 1.3, 0.8], desc: 'Spielt mit E eine kleine Melodie' },
  globe: { name: 'Globus', group: 'Möbel', cost: { wood: 3, gold: 2 }, size: [0.6, 1.2, 0.6] },
  easel: { name: 'Staffelei', group: 'Möbel', cost: { wood: 3, cloth: 1, dye: 1 }, size: [0.8, 1.7, 0.7] },
  candles: { name: 'Kerzenständer', group: 'Möbel', cost: { copper: 1, coal: 1 }, size: [0.4, 0.6, 0.3], light: [0.5, 9], walk: true },
  pearllamp: { name: 'Perlenlampe', group: 'Möbel', cost: { pearl: 1, shell: 3, coal: 1 }, size: [0.5, 0.6, 0.5], light: [0.4, 14], walk: true },
  palmpot: { name: 'Topfpalme', group: 'Garten', cost: { clay: 3, coconut: 1 }, size: [0.6, 1.8, 0.6] },
  barrel: { name: 'Fass', group: 'Garten', cost: { plank: 3 }, size: [0.7, 0.95, 0.7] },
  crates: { name: 'Kistenstapel', group: 'Garten', cost: { plank: 5 }, size: [1.4, 1.4, 0.8] },
  path: { name: 'Wegplatte', group: 'Garten', cost: { stone: 1 }, size: [1.2, 0.08, 1.2], walk: true },
  streetlamp: { name: 'Wegleuchte', group: 'Garten', cost: { iron: 1, glass: 1, coal: 1 }, size: [0.4, 2.7, 0.4], light: [2.4, 16] },
  stonelamp: { name: 'Steinlaterne', group: 'Garten', cost: { stone: 6, coal: 1 }, size: [0.7, 1.3, 0.7], light: [0.95, 11] },
  rosearch: { name: 'Blütenbogen', group: 'Garten', cost: { wood: 5, petal: 6 }, size: [2, 2.6, 0.6], walk: true },
  hammock: { name: 'Hängematte', group: 'Garten', cost: { wood: 4, cloth: 2, rope: 2 }, size: [3, 1.4, 0.9] },
  swing: { name: 'Schaukel', group: 'Garten', cost: { wood: 8, rope: 2 }, size: [2.4, 2.5, 1.4] },
  birdhouse: { name: 'Vogelhaus', group: 'Garten', cost: { plank: 3 }, size: [0.5, 2.1, 0.5] },
  sundial: { name: 'Sonnenuhr', group: 'Garten', cost: { stone: 8, gold: 1 }, size: [0.9, 1.1, 0.9] },
  aquarium: { name: 'Aquarium', group: 'Möbel', cost: { glass: 8, plank: 3, sand: 3, shell: 2 }, size: [1.6, 1.5, 0.7], light: [1, 6], desc: 'Für bis zu vier Fische aus deiner Hand' },
  signpost: { name: 'Wegweiser', group: 'Station', cost: { wood: 4, plank: 3 }, size: [0.5, 2.3, 0.5], desc: 'Mit E reist du zu jedem anderen Wegweiser' },
  net: { name: 'Fischernetz', group: 'Station', cost: { wood: 4, rope: 6 }, size: [3.4, 1.2, 0.4], desc: 'Ins flache Wasser stellen. Fängt von selbst bis zu sechs Fische' },
  waterwheel: { name: 'Wasserrad', group: 'Maschine', cost: { plank: 10, gear: 2, iron: 2 }, size: [2, 2.6, 3.2], desc: 'Ins Wasser stellen. Treibt Maschinen im Umkreis von 25 m an' },
  sawmill: { name: 'Sägewerk', group: 'Maschine', cost: { plank: 6, gear: 2, iron: 3 }, size: [2.4, 1.5, 1.1], desc: 'Holz hineinlegen, Bretter herausnehmen. Braucht Antrieb' },
  autofurnace: { name: 'Ofen mit Zuführung', group: 'Maschine', cost: { stone: 20, clay: 8, gear: 2, copper: 3 }, size: [1.8, 2.2, 1.3], light: [0.6, 6], warm: true, desc: 'Schmilzt von selbst, was du mit Holzkohle hineinlegst' },
  sprinkler: { name: 'Bewässerung', group: 'Maschine', cost: { copper: 4, bronze: 3, gear: 2 }, size: [0.7, 1.3, 0.7], blueprint: 16, desc: 'Beete im Umkreis von 8 m wachsen doppelt so schnell und werden von selbst geerntet' },
  collector: { name: 'Sammelkorb', group: 'Maschine', cost: { plank: 6, rope: 4, bronze: 2, gear: 1 }, size: [1.3, 1.6, 1.3], blueprint: 17, desc: 'Sammelt im Umkreis von 18 m Äste, Muscheln, Früchte und mehr' },
  autoloom: { name: 'Webautomat', group: 'Maschine', cost: { plank: 8, gear: 3, bronze: 2, rope: 2 }, size: [1.7, 1.8, 1.1], blueprint: 18, desc: 'Fasern hineinlegen, Stoff herausnehmen. Braucht Antrieb' },
  corallamp: { name: 'Korallenlampe', group: 'Möbel', cost: { coral: 3, glass: 1, kelp: 1 }, size: [0.6, 0.8, 0.6], light: [0.5, 12], walk: true },
  shipbell: { name: 'Schiffsglocke', group: 'Garten', cost: { bronze: 3, plank: 2 }, size: [0.9, 1.9, 0.5], desc: 'Läutet mit E' },
  anchor: { name: 'Alter Anker', group: 'Garten', cost: { bronze: 4, rope: 1 }, size: [1.3, 1.6, 0.5] },
  windmill: { name: 'Windmühle', group: 'Maschine', cost: { stone: 30, plank: 24, cloth: 10, iron: 3 }, size: [5, 11, 5], blueprint: 12, desc: 'Treibt Maschinen im Umkreis von 40 m an' },
  fountain: { name: 'Springbrunnen', group: 'Garten', cost: { stone: 24, copper: 4, shell: 6 }, size: [3, 2.2, 3], blueprint: 13 },
  icesculpture: { name: 'Eisskulptur', group: 'Garten', cost: { frost: 6, stone: 4 }, size: [1.2, 2.4, 1.2], blueprint: 14, light: [1.4, 9] },
  shroomlamp: { name: 'Leuchtpilz-Lampe', group: 'Möbel', cost: { glowcap: 4, clay: 2 }, size: [0.6, 1.1, 0.6], blueprint: 15, light: [0.9, 13] },
  lighthouse: { name: 'Leuchtturm', group: 'Garten', cost: { stone: 80, brick: 30, glass: 20, iron: 15, crystal: 10 }, size: [6, 20, 6], blueprint: 10, light: [17, 40], desc: 'Das große Ziel: strahlt nachts über die ganze Insel' },
} satisfies Record<string, PropDef>;
export type PropType = keyof typeof PROPS;
export const propDef = (t: PropType): PropDef => PROPS[t];

export const BLUEPRINTS = ['Lehmputz für Wände', 'Glas für Wände und Dächer', 'Kamin', 'Bücherregal', 'Brunnen', 'Gartenbank', 'Banner', 'Hirschstatue', 'Kristalllampe', 'Fernrohr'];
/** Baupläne der Nachbarinseln. Für den Leuchtturm werden sie nicht gebraucht. */
export const ISLAND_BLUEPRINTS: Record<number, string> = { 11: 'Obsidian als Baustoff', 12: 'Windmühle', 13: 'Springbrunnen', 14: 'Eisskulptur', 15: 'Leuchtpilz-Lampe', 16: 'Bewässerung', 17: 'Sammelkorb', 18: 'Webautomat' };
/** Ab dieser Nummer liegen Baupläne in versunkenen Schiffen. */
export const SUNK_BLUEPRINT = 16;
export const blueprintName = (i: number) => BLUEPRINTS[i] ?? ISLAND_BLUEPRINTS[i] ?? 'Unbekannt';
export function unlocked(bp: number | undefined, have: readonly number[], creative: boolean): boolean {
  if (creative || bp === undefined) return true;
  return bp === 10 ? BLUEPRINTS.every((_, i) => have.includes(i)) : have.includes(bp);
}
export const matBlueprint = (m: string) => (m === 'plaster' ? 0 : m === 'glass' ? 1 : m === 'obsidian' ? 11 : undefined);

/** grown: gewachsene Sekunden seit dem Pflanzen. color: Stelle in COLORS. fish: Bewohner des Aquariums oder Fang im Netz. work: Sekunden seit dem letzten Ergebnis einer Maschine. name: Aufschrift des Wegweisers. */
export interface Prop { id: number; type: PropType; x: number; y: number; z: number; yaw: number; inv?: Inv; /** Fertiges in Maschinen */ out?: Inv; crop?: 'carrot' | 'pumpkin'; grown?: number; color?: number; fish?: FishId[]; name?: string; work?: number }
export const GROW = 2400, TANK = 4;
/** Steht im Wasser: erlaubte Tiefe in der Mitte und an den Ecken. Das Boot hat eigene Regeln. */
export const IN_WATER: Partial<Record<PropType, { min: number; max: number }>> = { net: { min: 0.7, max: 5.6 }, waterwheel: { min: 0.55, max: 5.6 } };
/** Feuer und Beete lassen sich nicht streichen. */
export const paintable = (t: PropType) => t !== 'campfire' && t !== 'garden';
/** Rohstoffe, die in einem aufgestellten Stück stecken. */
export function propWorth(p: Prop): Cost {
  const c: Cost = { ...propDef(p.type).cost }, plus = (id: keyof Cost) => (c[id] = (c[id] ?? 0) + 1);
  if (p.color !== undefined) plus('dye'); if (p.crop) plus(p.crop); p.fish?.forEach(plus); return c;
}

/** Alles, was auf oder in einem Möbel steht, auch gestapelt. Flache Dinge wie Teppiche tragen nichts. */
export function carriedBy(props: readonly Prop[], base: Prop): Prop[] {
  const out: Prop[] = [], todo = [base];
  for (let b = todo.pop(); b; b = todo.pop()) {
    const [w, h, d] = propDef(b.type).size, c = Math.cos(b.yaw), s = Math.sin(b.yaw); if (h < 0.1) continue;
    for (const p of props) {
      if (p === base || out.includes(p)) continue;
      const x = p.x - b.x, z = p.z - b.z, y = p.y - b.y;
      if (y > 0.1 && y < h + 0.1 && Math.abs(x * c - z * s) < w / 2 && Math.abs(x * s + z * c) < d / 2) { out.push(p); todo.push(p); }
    }
  }
  return out;
}
export interface Spot { x: number; y: number; z: number; yaw: number }
/** Neuer Platz von p, wenn sein Träger von a nach b wandert. */
export function follow(p: Spot, a: Spot, b: Spot): Spot {
  const t = b.yaw - a.yaw, c = Math.cos(t), s = Math.sin(t), x = p.x - a.x, z = p.z - a.z;
  return { x: b.x + x * c + z * s, y: b.y + p.y - a.y, z: b.z - x * s + z * c, yaw: p.yaw + t };
}
