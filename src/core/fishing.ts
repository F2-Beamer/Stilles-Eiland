import type { ItemId } from './items';
import type { Water } from './terrain';

/** pull: Kraft beim Einholen (0 bis 1). size: Länge in cm. */
export interface Fish { water: Water[]; night?: boolean; weight: number; size: [number, number]; pull: number; where: string }
export const FISH = {
  herring: { water: ['coast', 'sea'], weight: 10, size: [18, 38], pull: 0.15, where: 'Küste deiner Insel und offenes Meer' },
  mackerel: { water: ['coast'], weight: 6, size: [25, 55], pull: 0.35, where: 'Küste deiner Insel' },
  carp: { water: ['lake'], weight: 10, size: [30, 80], pull: 0.35, where: 'Seen im Inselinneren' },
  pike: { water: ['lake'], weight: 4, size: [50, 120], pull: 0.7, where: 'Seen im Inselinneren' },
  tuna: { water: ['sea'], weight: 6, size: [90, 240], pull: 0.95, where: 'Offenes Meer, vom Boot aus' },
  moonfish: { water: ['coast', 'sea', 'blossom', 'volcano', 'tropic', 'ice', 'fungus'], night: true, weight: 3, size: [60, 180], pull: 0.8, where: 'Nur nachts, überall im Meer' },
  koi: { water: ['blossom'], weight: 10, size: [30, 75], pull: 0.4, where: 'Blüteninsel' },
  emberfish: { water: ['volcano'], weight: 10, size: [25, 60], pull: 0.6, where: 'Feuerberg' },
  parrotfish: { water: ['tropic'], weight: 10, size: [25, 65], pull: 0.45, where: 'Palmenring' },
  icetrout: { water: ['ice'], weight: 10, size: [30, 80], pull: 0.5, where: 'Frostinsel' },
  gloweel: { water: ['fungus'], weight: 10, size: [50, 130], pull: 0.65, where: 'Pilzinsel' },
} satisfies Partial<Record<ItemId, Fish>>;
export type FishId = keyof typeof FISH;
export const FISH_IDS = Object.keys(FISH) as FishId[];
export const isFish = (id: unknown): id is FishId => typeof id === 'string' && Object.hasOwn(FISH, id);
export const fishDef = (id: FishId): Fish => FISH[id];

export interface Catch { id: ItemId; cm: number; pull: number }
/** Was anbeißt. Selten ist es Strandgut statt eines Fisches. */
export function bite(w: Water, night: boolean, r: () => number): Catch {
  const junk = r(); if (junk < 0.04) return { id: 'bottle', cm: 0, pull: 0.1 }; if (junk < 0.08 && w !== 'lake') return { id: 'shell', cm: 0, pull: 0.1 };
  return choose(FISH_IDS.filter(id => fishDef(id).water.includes(w) && (night || !fishDef(id).night)), r);
}
/** Fassungsvermögen des Fischernetzes und Sekunden je Fang. */
export const NET = 6, NET_SECS = 180;
/** Was ins Netz geht. Kräftige Fische reißen sich los, die gibt es nur mit der Angel. */
export const netCatch = (w: Water, r: () => number) => choose(FISH_IDS.filter(id => fishDef(id).water.includes(w) && !fishDef(id).night && fishDef(id).pull < 0.7), r);
function choose(list: FishId[], r: () => number): Catch & { id: FishId } {
  let k = r() * list.reduce((s, id) => s + fishDef(id).weight, 0);
  const id = list.find(i => (k -= fishDef(i).weight) < 0) ?? list[0], [a, b] = fishDef(id).size;
  return { id, cm: Math.round(a + (b - a) * r() ** 1.6), pull: fishDef(id).pull };
}
/** Sekunden bis zum Biss. Bei Regen und mit Angelkunst geht es schneller. */
export const waitTime = (rain: number, skilled: boolean, r: () => number) => (4 + r() * 8) * (rain > 0.3 ? 0.7 : 1) * (skilled ? 0.6 : 1);

export interface Reel { pull: number; progress: number; tension: number; t: number; pulling: boolean }
export const newReel = (pull: number): Reel => ({ pull, progress: 0.2, tension: 0, t: 0, pulling: false });
/** Einholen: Halten holt den Fisch heran und spannt die Leine, Loslassen entspannt sie. */
export function reel(q: Reel, dt: number, hold: boolean): 'won' | 'snapped' | 'escaped' | null {
  q.t += dt; q.pulling = Math.sin(q.t * 1.7 + 4) + Math.sin(q.t * 2.9 + q.pull * 5) > 0.75;
  if (hold) { q.progress += dt * (q.pulling ? 0.08 : 0.28) * (1.25 - q.pull * 0.7); q.tension += dt * (q.pulling ? 1.1 : 0.24) * (0.45 + q.pull * 0.8); }
  else { q.tension = Math.max(0, q.tension - dt * 0.9); q.progress -= dt * 0.05; }
  return q.progress >= 1 ? 'won' : q.tension >= 1 ? 'snapped' : q.progress <= 0 ? 'escaped' : null;
}
/** Trägt den Fang ins Fischbuch ein. */
export function record(book: Record<string, { n: number; max: number }>, id: FishId, cm: number): 'new' | 'best' | null {
  const b = book[id]; if (!b) { book[id] = { n: 1, max: cm }; return 'new'; }
  b.n++; if (cm <= b.max) return null; b.max = cm; return 'best';
}
