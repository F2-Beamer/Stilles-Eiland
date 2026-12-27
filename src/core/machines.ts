import { BIN, addAll, canAdd, count, newInv, remove, type Inv } from './inventory';
import { costEntries, item, type Cost, type ItemId } from './items';
import { nodeDef, rollDrops, type NodeField } from './nodes';
import { GROW, type Prop, type PropType } from './props';
import { RECIPES } from './recipes';
import { DAY } from './time';

/** Maschinen haben eigene Fächer: Material (inv) kommt hinein, Fertiges (out) heraus. Truhen spielen keine Rolle. */
export interface Machine { secs: number; power?: boolean; jobs: { cost: Cost; gain: Cost }[]; need: string }
const jobs = (at: string, out?: string) => RECIPES.filter(r => r.at === at && (!out || r.out === out)).map(r => ({ cost: r.cost, gain: { [r.out]: r.n } as Cost }));
export const MACHINES: Partial<Record<PropType, Machine>> = {
  sawmill: { secs: 8, power: true, jobs: jobs('workbench', 'plank'), need: 'Leg Holz hinein' },
  autoloom: { secs: 15, power: true, jobs: jobs('loom', 'cloth'), need: 'Leg Fasern hinein' },
  // Bronze zuerst, sonst bliebe Zinn liegen, solange noch Kupfererz da ist.
  autofurnace: { secs: 12, jobs: jobs('furnace').sort((a, b) => +('bronze' in b.gain) - +('bronze' in a.gain)), need: 'Leg Erz, Sand oder Lehm und Holzkohle hinein' },
  collector: { secs: 20, jobs: [], need: 'Hier liegt gerade nichts zum Sammeln' },
  sprinkler: { secs: 0, jobs: [], need: 'Stell Beete im Umkreis von 8 m auf' },
};
/** Reichweite der Antriebe in Metern. */
const POWER: Partial<Record<PropType, number>> = { waterwheel: 25, windmill: 40 };
export const WATERED = 8, GATHER = 18;

const dist = (a: Prop, b: Prop) => Math.hypot(a.x - b.x, a.z - b.z);
/** Legt fehlende Fächer an. Nur Maschinen mit Rezepten haben ein Fach für Material. */
export function bins(m: Prop): { inv: Inv; out: Inv } { if (takes(m.type)) m.inv ??= newInv(BIN); return { inv: m.inv ?? [], out: (m.out ??= newInv(BIN)) }; }
export const takes = (t: PropType) => !!MACHINES[t]?.jobs.length;
/** Kann diese Maschine den Gegenstand verarbeiten? */
export const accepts = (t: PropType, id: ItemId) => !!MACHINES[t]?.jobs.some(j => id in j.cost);
export const powered = (m: Prop, props: readonly Prop[]) => props.some(p => dist(p, m) < (POWER[p.type] ?? 0));
export const beds = (m: Prop, props: readonly Prop[]) => props.filter(p => p.type === 'garden' && dist(p, m) < WATERED);

export interface Find { gain: Cost; done(): void }
export interface World { props: readonly Prop[]; creative: boolean; /** Nächster Fund eines Sammelkorbs. */ gather(m: Prop): Find | null }

/** Führt einen Auftrag aus oder ändert nichts. Zutaten dürfen auch schon Fertiges sein: So wird aus frischem Kupfer mit Zinn Bronze. */
function swap(m: Prop, cost: Cost, gain: Cost, dry: boolean): 'ok' | 'missing' | 'full' {
  const b = bins(m), need = costEntries(cost); if (need.some(([id, n]) => count(b.inv, id) + count(b.out, id) < n)) return 'missing';
  const copy = (v: Inv) => v.map(x => (x ? { ...x } : null)), inv = copy(b.inv), out = copy(b.out);
  for (const [id, n] of need) { const k = Math.min(n, count(inv, id)); if (k) remove(inv, { [id]: k }); if (n > k) remove(out, { [id]: n - k }); }
  if (!canAdd(out, gain)) return 'full'; if (dry) return 'ok';
  addAll(out, gain); inv.forEach((x, i) => (b.inv[i] = x)); out.forEach((x, i) => (b.out[i] = x)); return 'ok';
}
function step(m: Prop, w: World, dry: boolean): { r: 'ok' | 'missing' | 'full'; gain?: Cost } {
  if (m.type === 'collector') { const f = w.gather(m); if (!f) return { r: 'missing' }; const r = swap(m, {}, f.gain, dry); if (r === 'ok' && !dry) f.done(); return { r, gain: f.gain }; }
  let full: Cost | undefined;
  for (const j of MACHINES[m.type]!.jobs) { const r = swap(m, j.cost, j.gain, dry); if (r === 'ok') return { r, gain: j.gain }; if (r === 'full') full ??= j.gain; }
  return full ? { r: 'full', gain: full } : { r: 'missing' };
}
/** Läuft die Maschine, und wenn nicht, was fehlt ihr? */
export function status(m: Prop, w: World): { run: boolean; text: string } {
  const d = MACHINES[m.type]!, no = (text: string) => ({ run: false, text });
  if (m.type === 'sprinkler') { const b = beds(m, w.props), n = b.length, stuck = b.some(g => ripe(g) && !canAdd(bins(m).out, yieldOf(g))); return !n ? no(d.need) : { run: true, text: `gießt ${n} ${n === 1 ? 'Beet' : 'Beete'}${stuck ? ', aber das Fach ist voll' : ' und erntet'}` }; }
  if (d.power && !powered(m, w.props)) return no('Braucht ein Wasserrad oder eine Windmühle in der Nähe');
  const s = step(m, w, true); if (s.r === 'missing') return no(d.need); if (s.r === 'full') return no('Das Fach für Fertiges ist voll');
  return { run: true, text: m.type === 'collector' ? 'sammelt' : `läuft (${item(costEntries(s.gain!)[0][0]).name})` };
}
/** Lässt eine Maschine dt Sekunden arbeiten. Gibt zurück, wie viele Aufträge fertig wurden. */
export function drive(m: Prop, dt: number, w: World): number {
  const d = MACHINES[m.type]; if (!d?.secs) return 0; if (!status(m, w).run) { m.work = 0; return 0; }
  let n = 0; m.work = (m.work ?? 0) + dt;
  while (m.work >= d.secs - 1e-6) { if (step(m, w, false).r !== 'ok') { m.work = 0; break; } m.work = Math.max(0, m.work - d.secs); n++; }
  if (n && step(m, w, true).r !== 'ok') m.work = 0; return n;
}
const ripe = (g: Prop) => !!g.crop && (g.grown ?? 0) >= GROW, yieldOf = (g: Prop): Cost => ({ [g.crop!]: harvestOf(g.crop!) - 1 });
/** Erntet reife Beete in das Fach der Bewässerung und pflanzt eine Frucht davon nach. */
export function reapFor(m: Prop, props: readonly Prop[]): boolean {
  const { out } = bins(m); let any = false;
  for (const g of beds(m, props)) if (ripe(g) && canAdd(out, yieldOf(g))) { addAll(out, yieldOf(g)); g.grown = 0; any = true; }
  return any;
}
export const harvestOf = (c: 'carrot' | 'pumpkin') => (c === 'carrot' ? 6 : 4);
/** Nächster Fund: erst was am Boden liegt, sonst eine Frucht von einem Baum, der stehen bleibt. */
export function gather(m: Prop, field: NodeField, time: number, rand: () => number, dirty?: (key: string) => void): Find | null {
  const all = field.near(m.x, m.z, GATHER).filter(n => n.y > 0), d2 = (n: { x: number; z: number }) => Math.hypot(n.x - m.x, n.z - m.z);
  const n = all.filter(q => nodeDef(q.type).tool === 'hand').sort((a, b) => d2(a) - d2(b))[0];
  if (n) return { gain: rollDrops(n, rand), done: () => { field.gone[n.id] = time + 3 * DAY; dirty?.(n.id.split(',').slice(0, 2).join(',')); } };
  const tree = all.find(q => q.type === 'cocopalm' || q.type === 'appletree'); return tree ? { gain: tree.type === 'cocopalm' ? { coconut: 1 } : { apple: 1 }, done: () => {} } : null;
}
