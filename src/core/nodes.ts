import { hash, rng } from './noise';
import { Terrain, PAD, SNOW, EXT, type Biome, type Theme } from './terrain';
import type { ItemId } from './items';

export const CHUNK = 100;
const GRID = 5, PER = CHUNK / GRID;

export interface NodeDef { name: string; tool: 'hand' | 'axe' | 'pick'; tier: number; hp: number; drops: [ItemId, number, number][]; regrow: boolean; solid: number; h: number; tree?: boolean }
const tree = (name: string, h: number, extra: [ItemId, number, number][] = []): NodeDef =>
  ({ name, tool: 'axe', tier: 1, hp: 5, drops: [['wood', 5, 8], ...extra], regrow: true, solid: 0.35, h, tree: true });
const pick = (name: string, id: ItemId, a: number, b: number, h = 0.3): NodeDef =>
  ({ name, tool: 'hand', tier: 0, hp: 1, drops: [[id, a, b]], regrow: true, solid: 0, h });
const ore = (name: string, tier: number, drops: [ItemId, number, number][], hp = 5): NodeDef =>
  ({ name, tool: 'pick', tier, hp, drops, regrow: false, solid: 0.85, h: 1.2 });

export const NODES = {
  oak: tree('Eiche', 6), birch: tree('Birke', 6.5), maple: tree('Ahorn', 6), pine: tree('Kiefer', 8), palm: tree('Palme', 6, [['fiber', 1, 2]]),
  appletree: tree('Apfelbaum', 5, [['apple', 2, 4]]),
  cherry: tree('Kirschbaum', 6, [['petal', 2, 4]]), cocopalm: tree('Kokospalme', 6, [['coconut', 2, 3]]), bigshroom: tree('Riesenpilz', 5, [['glowcap', 1, 3]]),
  bottle: pick('Flaschenpost', 'bottle', 1, 1), shell: pick('Muschel', 'shell', 1, 2, 0.2), glowcap: pick('Leuchtpilze', 'glowcap', 1, 3), flowers: pick('Blütenbusch', 'petal', 2, 4, 0.7),
  obsidian: ore('Obsidian', 2, [['obsidian', 5, 8]], 7), frost: ore('Frostkristall', 2, [['frost', 2, 4]], 6),
  kelp: pick('Seetang', 'kelp', 2, 4, 2.6), coral: pick('Koralle', 'coral', 1, 3, 0.9), oyster: { ...pick('Auster', 'pearl', 1, 1, 0.3), drops: [['pearl', 1, 1], ['shell', 1, 2]] }, tin: ore('Zinnader', 1, [['tin_ore', 3, 5], ['stone', 1, 2]], 5),
  berrybush: pick('Beerenbusch', 'berry', 3, 5, 0.9),
  mushroom: pick('Pilze', 'mushroom', 1, 3), branch: pick('Ast', 'wood', 1, 2, 0.2), pebble: pick('Kiesel', 'stone', 1, 2, 0.2),
  reed: pick('Faserpflanze', 'fiber', 2, 4, 0.8), carrot: pick('Wilde Karotte', 'carrot', 1, 2), pumpkin: pick('Wilder Kürbis', 'pumpkin', 1, 1, 0.5),
  sandpile: { ...pick('Sandhügel', 'sand', 3, 5, 0.4) }, claypit: { ...pick('Lehmgrube', 'clay', 3, 5, 0.4) },
  rock: ore('Felsblock', 1, [['stone', 6, 10]]),
  copper: ore('Kupferader', 1, [['copper_ore', 4, 6], ['stone', 1, 3]], 6),
  iron: ore('Eisenader', 2, [['iron_ore', 4, 6], ['stone', 1, 3]], 8),
  crystal: ore('Kristall', 3, [['crystal', 2, 4]], 9),
} satisfies Record<string, NodeDef>;
export type NodeType = keyof typeof NODES;
export const nodeDef = (t: NodeType): NodeDef => NODES[t];

export interface WNode { id: string; type: NodeType; x: number; y: number; z: number; yaw: number; s: number }

const T: Record<Biome, [NodeType, number][]> = {
  beach: [['palm', 0.045], ['branch', 0.05], ['pebble', 0.06], ['sandpile', 0.05], ['claypit', 0.04], ['reed', 0.05], ['bottle', 0.005]],
  blossom: [['cherry', 0.2], ['flowers', 0.06], ['berrybush', 0.02], ['branch', 0.05], ['pebble', 0.03], ['reed', 0.04], ['rock', 0.01]],
  volcano: [['obsidian', 0.07], ['rock', 0.05], ['pebble', 0.05], ['copper', 0.03], ['iron', 0.03]],
  tropic: [['cocopalm', 0.14], ['flowers', 0.03], ['reed', 0.07], ['branch', 0.05], ['shell', 0.04]],
  ice: [['pine', 0.07], ['frost', 0.05], ['rock', 0.03], ['pebble', 0.03], ['branch', 0.02]],
  fungus: [['bigshroom', 0.13], ['glowcap', 0.09], ['mushroom', 0.07], ['reed', 0.03], ['pebble', 0.03], ['branch', 0.03]],
  meadow: [['oak', 0.02], ['appletree', 0.014], ['berrybush', 0.035], ['reed', 0.12], ['pebble', 0.04], ['branch', 0.03], ['carrot', 0.022], ['pumpkin', 0.006], ['rock', 0.014]],
  forest: [['oak', 0.22], ['birch', 0.14], ['appletree', 0.02], ['berrybush', 0.035], ['mushroom', 0.04], ['branch', 0.07], ['pebble', 0.035], ['reed', 0.05], ['rock', 0.02], ['copper', 0.004]],
  pine: [['pine', 0.33], ['rock', 0.05], ['pebble', 0.05], ['branch', 0.04], ['copper', 0.03], ['mushroom', 0.025], ['berrybush', 0.015]],
  autumn: [['maple', 0.3], ['birch', 0.05], ['pumpkin', 0.025], ['mushroom', 0.05], ['berrybush', 0.02], ['branch', 0.06], ['copper', 0.012], ['pebble', 0.035], ['reed', 0.04], ['rock', 0.015]],
};

/** Strände der Nachbarinseln. */
const SHORE: [NodeType, number][] = [['shell', 0.06], ['bottle', 0.008], ['branch', 0.05], ['pebble', 0.05], ['sandpile', 0.03]];
const PALMY: Theme[] = ['tropic', 'blossom'];

export function scatter(t: Terrain, cx: number, cz: number): WNode[] {
  const r = rng(hash(t.seed ^ 0x77, cx, cz)), out: WNode[] = [];
  for (let i = 0; i < PER * PER; i++) {
    const x = cx * CHUNK + ((i % PER) + 0.15 + r() * 0.7) * GRID, z = cz * CHUNK + (Math.floor(i / PER) + 0.15 + r() * 0.7) * GRID;
    let roll = r(); const yaw = r() * Math.PI * 2, s = 0.8 + r() * 0.45;
    if (Math.abs(x) > EXT || Math.abs(z) > EXT) continue;
    const y = t.height(x, z);
    if (y < 0.5) continue;
    if (t.pois.some(p => Math.hypot(p.x - x, p.z - z) < PAD + 2)) continue;
    if (Math.hypot(t.spawn.x - x, t.spawn.z - z) < 3) continue;
    const isle = t.islandAt(x, z), b = t.biome(x, z, y);
    if (isle?.theme === 'volcano' && Math.hypot(isle.x - x, isle.z - z) < isle.r * 0.3) continue;
    let list = isle && b === 'beach' ? (PALMY.includes(isle.theme) ? [['cocopalm', 0.04] as [NodeType, number], ...SHORE] : SHORE) : T[b];
    if (y > 32 && !isle) list = [['iron', 0.03], ...(y > 55 ? [['crystal', 0.03] as [NodeType, number]] : []), ...list];
    for (const [type, p] of list) {
      const q = y > SNOW - 6 ? (type === 'pine' ? p * 0.25 : type === 'mushroom' || type === 'berrybush' ? 0 : p) : p;
      if (roll < q) {
        if (!(NODES[type] as NodeDef).tree || t.slope(x, z) < 1) out.push({ id: `${cx},${cz},${i}`, type, x, y, z, yaw, s });
        break;
      }
      roll -= q;
    }
  }
  return out;
}

/** Was am Meeresgrund wächst. Eigener Zufall, damit die Funde an Land in alten Spielständen gleich bleiben. */
export const SEA_NODES: NodeType[] = ['kelp', 'coral', 'oyster', 'tin'];
export function seabed(t: Terrain, cx: number, cz: number): WNode[] {
  const r = rng(hash(t.seed ^ 0x5eab, cx, cz)), out: WNode[] = [];
  for (let i = 0; i < PER * PER; i++) {
    const x = cx * CHUNK + ((i % PER) + 0.15 + r() * 0.7) * GRID, z = cz * CHUNK + (Math.floor(i / PER) + 0.15 + r() * 0.7) * GRID; let roll = r(); const yaw = r() * Math.PI * 2, s = 0.8 + r() * 0.45;
    if (Math.abs(x) > EXT || Math.abs(z) > EXT) continue; const y = t.height(x, z); if (y > -2.6) continue;
    const lake = t.water(x, z) === 'lake', list: [NodeType, number][] = lake ? [['kelp', y < -4 ? 0.04 : 0]] : [['kelp', y < -4 ? 0.055 : 0], ['coral', 0.04], ['oyster', 0.006], ['tin', y < -6 ? 0.012 : 0]];
    if (t.pois.some(p => p.kind === 'sunken' && Math.hypot(p.x - x, p.z - z) < 7)) continue;
    for (const [type, p] of list) { if (roll < p) { out.push({ id: `${cx},${cz},s${i}`, type, x, y, z, yaw, s }); break; } roll -= p; }
  }
  return out;
}

export function rollDrops(n: WNode, rand: () => number): Partial<Record<ItemId, number>> {
  const o: Partial<Record<ItemId, number>> = {};
  for (const [id, a, b] of nodeDef(n.type).drops) o[id] = a + Math.floor(rand() * (b - a + 1));
  return o;
}

export const FOREVER = -1;
/** Alle Rohstoffe der Welt, abschnittsweise erzeugt. `gone` merkt sich abgebaute (Zeitpunkt des Nachwachsens). */
export class NodeField {
  private chunks = new Map<string, WNode[]>();
  constructor(readonly terrain: Terrain, readonly gone: Record<string, number>) {}
  all(cx: number, cz: number): WNode[] {
    const k = `${cx},${cz}`; let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, (c = [...scatter(this.terrain, cx, cz), ...seabed(this.terrain, cx, cz)]));
    return c;
  }
  chunk(cx: number, cz: number) { return this.all(cx, cz).filter(n => !(n.id in this.gone)); }
  near(x: number, z: number, r: number): WNode[] {
    const out: WNode[] = [];
    for (let cz = Math.floor((z - r) / CHUNK); cz <= Math.floor((z + r) / CHUNK); cz++)
      for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++)
        for (const n of this.all(cx, cz)) if (Math.hypot(n.x - x, n.z - z) < r && !(n.id in this.gone)) out.push(n);
    return out;
  }
  /** Lässt fällige Rohstoffe nachwachsen und meldet betroffene Abschnitte. */
  regrow(time: number): Set<string> {
    const dirty = new Set<string>();
    for (const [id, at] of Object.entries(this.gone)) if (at !== FOREVER && time >= at) {
      delete this.gone[id]; dirty.add(id.split(',').slice(0, 2).join(','));
    }
    return dirty;
  }
}
