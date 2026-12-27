import { BIN, newInv, SLOTS, type Inv } from './inventory';
import { ITEMS } from './items';
import { dress, newWorn, wearIndex } from './clothes';
import { PROPS, TANK, type Prop } from './props';
import { isFish, NET } from './fishing';
import { COLORS, PIECES, type Piece, type Structure } from './building';
import type { Needs } from './needs';
import { START } from './time';
import { POI_COUNT } from './terrain';
import { RESEARCH, inherit } from './research';

export const VERSION = 1, MAPN = 116;
/** Kantenlänge der Karte in Metern. Ein Feld misst 31,25 m, wie schon in der ersten Fassung (64 Felder). */
export const MAPW = MAPN * 31.25;
const OLDN = 64;
export interface Marker { x: number; z: number }
export interface Treasure { id: number; x: number; z: number }
export interface GameState {
  v: number; name: string; seed: number; creative: boolean; time: number; played: number; saved: number;
  /** y = -999 heißt: noch nicht gestartet. */
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  inv: Inv; /** Angezogenes, Plätze wie in WEAR. */ worn: Inv; needs: Needs; gone: Record<string, number>;
  structures: Structure[]; pieces: Piece[]; props: Prop[];
  blueprints: number[]; found: number[]; hinted: number[]; poiInv: Record<number, Inv>;
  known: string[]; fog: number[]; markers: Marker[]; treasures: Treasure[]; /** Nummer des Bootes, in dem man sitzt. */ riding?: number; done: string[]; stats: Record<string, number>;
  /** Erforschtes und dafür ausgegebene Wissenspunkte. */
  research: string[]; spent: number;
  /** Fischbuch: Anzahl und größter Fang je Art. */
  fish: Record<string, { n: number; max: number }>;
}
export function newState(name: string, seed: number, creative: boolean): GameState {
  return {
    v: VERSION, name, seed, creative, time: START, played: 0, saved: 0, player: { x: 0, y: -999, z: 0, yaw: 0, pitch: 0 },
    inv: newInv(), worn: newWorn(), needs: { food: 90, warm: 100 }, gone: {}, structures: [], pieces: [], props: [],
    blueprints: [], found: [], hinted: [], poiInv: {}, known: [], fog: Array(MAPN * MAPN).fill(0), markers: [], treasures: [], done: [], stats: {}, research: [], spent: 0, fish: {},
  };
}
export const bump = (s: GameState, k: string, n = 1) => { s.stats[k] = (s.stats[k] ?? 0) + n; };

const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const list = (x: unknown): any[] => (Array.isArray(x) ? x : []);
function cleanInv(x: unknown, size = SLOTS): Inv {
  const out = newInv(size), a = list(x);
  for (let i = 0; i < size; i++) { const s = a[i]; if (s && s.id in ITEMS && num(s.n) && s.n > 0) out[i] = { id: s.id, n: Math.floor(s.n) }; }
  return out;
}
function cleanWorn(x: unknown): Inv {
  const a = list(x); return newWorn().map((_, k) => (a[k] && a[k].id in ITEMS && wearIndex(a[k].id) === k ? { id: a[k].id, n: 1 } : null));
}
/** Zusätze an Möbeln nur übernehmen, wenn sie gültig sind. */
function cleanProp(p: any): Prop {
  const q = { ...p }; if (p.inv) q.inv = cleanInv(p.inv, p.out ? BIN : SLOTS); if (p.out) q.out = cleanInv(p.out, BIN);
  if (!(p.color in COLORS)) delete q.color;
  if (p.fish) q.fish = list(p.fish).filter(isFish).slice(0, p.type === 'net' ? NET : TANK);
  if (p.work !== undefined && !(num(p.work) && p.work >= 0)) delete q.work;
  if (p.name !== undefined) q.name = String(p.name).slice(0, 24);
  return q;
}
/** Karten der ersten Fassung zeigten nur die Hauptinsel; sie werden in die größere Karte eingesetzt. */
function readFog(f: number[]): number[] {
  if (f.length === MAPN * MAPN) return f;
  const out: number[] = Array(MAPN * MAPN).fill(0), d = (MAPN - OLDN) / 2;
  if (f.length === OLDN * OLDN) for (let j = 0; j < OLDN; j++) for (let i = 0; i < OLDN; i++) out[(j + d) * MAPN + i + d] = f[j * OLDN + i] ? 1 : 0;
  return out;
}
/** Liest einen Spielstand. Wirft bei unbrauchbaren Daten, damit die Sicherung geladen werden kann. */
export function parse(json: string): GameState {
  const o = JSON.parse(json);
  const ok = o && typeof o === 'object' && o.v === VERSION && num(o.seed) && num(o.time) && o.player && o.needs && Array.isArray(o.inv)
    && ['x', 'y', 'z', 'yaw', 'pitch'].every(k => num(o.player[k])) && num(o.needs.food) && num(o.needs.warm);
  if (!ok) throw new Error('Spielstand unvollständig');
  const pos = (p: any) => p && num(p.x) && num(p.y) && num(p.z) && num(p.yaw) && num(p.id);
  const poi = (x: unknown) => list(x).filter(i => num(i) && i >= 0 && i < POI_COUNT);
  const s: GameState = {
    ...newState(String(o.name ?? 'Insel'), o.seed, !!o.creative), ...o,
    inv: cleanInv(o.inv), worn: cleanWorn(o.worn),
    structures: list(o.structures).filter(pos),
    pieces: list(o.pieces).filter(p => p && p.type in PIECES && num(p.id) && num(p.gx) && num(p.gy) && num(p.gz) && num(p.rot)),
    props: list(o.props).filter(p => pos(p) && p.type in PROPS).map(cleanProp),
    poiInv: Object.fromEntries(Object.entries(o.poiInv ?? {}).map(([k, v]) => [k, cleanInv(v)])),
    found: poi(o.found), hinted: poi(o.hinted), blueprints: list(o.blueprints), known: list(o.known), done: list(o.done), markers: list(o.markers),
    treasures: list(o.treasures).filter(t => t && num(t.id) && num(t.x) && num(t.z)),
    fog: readFog(list(o.fog)), stats: o.stats && typeof o.stats === 'object' ? o.stats : {},
    research: list(o.research).filter(id => RESEARCH.some(q => q.id === id)), spent: num(o.spent) && o.spent > 0 ? o.spent : 0,
    fish: Object.fromEntries(Object.entries(o.fish ?? {}).filter(([k, v]: [string, any]) => isFish(k) && v && num(v.n) && num(v.max))) as GameState['fish'],
  };
  // Früher wärmte Kleidung schon im Inventar: Wer welche dabeihat, trägt sie jetzt.
  if (!Array.isArray(o.worn)) s.inv.forEach((x, i) => { if (x && s.worn[wearIndex(x.id)] === null) dress(s.inv, i, s.worn); });
  if (!Array.isArray(o.research)) { s.research = inherit(s); s.spent = 0; }
  return s;
}

export const fogCell = (x: number, z: number) => {
  const i = Math.floor(x / 31.25 + MAPN / 2), j = Math.floor(z / 31.25 + MAPN / 2);
  return i < 0 || j < 0 || i >= MAPN || j >= MAPN ? -1 : j * MAPN + i;
};
/** Deckt die Karte im Umkreis auf. true, wenn etwas Neues dazukam. */
export function reveal(s: GameState, x: number, z: number, r: number): boolean {
  let fresh = false;
  const w = MAPW / MAPN / 2;
  for (let dx = -r; dx <= r; dx += w) for (let dz = -r; dz <= r; dz += w) if (dx * dx + dz * dz <= r * r) {
    const k = fogCell(x + dx, z + dz);
    if (k >= 0 && !s.fog[k]) { s.fog[k] = 1; fresh = true; }
  }
  return fresh;
}
