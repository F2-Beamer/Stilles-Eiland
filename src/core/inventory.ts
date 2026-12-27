import { item, costEntries, type Cost, type ItemId } from './items';
export type Slot = { id: ItemId; n: number } | null;
export type Inv = Slot[];
export const SLOTS = 32;
export const HOTBAR = 8;
/** Plätze je Fach einer Maschine. */
export const BIN = 8;
export const newInv = (n = SLOTS): Inv => Array(n).fill(null);

export const count = (inv: Inv, id: ItemId) => inv.reduce((s, x) => s + (x?.id === id ? x.n : 0), 0);
export const has = (inv: Inv, c: Cost) => costEntries(c).every(([id, n]) => count(inv, id) >= n);
export const isEmpty = (inv: Inv) => inv.every(s => !s);

/** Fügt hinzu und gibt zurück, wie viel nicht mehr hineinpasste. */
export function add(inv: Inv, id: ItemId, n: number): number {
  const max = item(id).stack;
  for (const s of inv) if (n > 0 && s?.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; }
  for (let i = 0; i < inv.length && n > 0; i++) if (!inv[i]) { const k = Math.min(n, max); inv[i] = { id, n: k }; n -= k; }
  return n;
}
export function canAdd(inv: Inv, c: Cost): boolean {
  const t = inv.map(s => (s ? { ...s } : null));
  return costEntries(c).every(([id, n]) => add(t, id, n) === 0);
}
export function addAll(inv: Inv, c: Cost) { for (const [id, n] of costEntries(c)) add(inv, id, n); }
export function remove(inv: Inv, c: Cost): boolean {
  if (!has(inv, c)) return false;
  for (let [id, n] of costEntries(c)) {
    for (let i = inv.length - 1; i >= 0 && n > 0; i--) {
      const s = inv[i];
      if (s?.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) inv[i] = null; }
    }
  }
  return true;
}
/** Tausch: Zutaten raus, Ergebnis rein. Ändert nichts, wenn es nicht passt. */
export function exchange(inv: Inv, cost: Cost, gain: Cost): 'ok' | 'missing' | 'full' {
  if (!has(inv, cost)) return 'missing';
  const t = inv.map(s => (s ? { ...s } : null));
  remove(t, cost);
  if (!canAdd(t, gain)) return 'full';
  addAll(t, gain);
  t.forEach((s, i) => (inv[i] = s));
  return 'ok';
}
/** Verschiebt, stapelt oder tauscht zwei Plätze, auch zwischen zwei Inventaren. */
export function move(a: Inv, i: number, b: Inv, j: number) {
  const s = a[i], t = b[j];
  if (!s || (a === b && i === j)) return;
  if (t && t.id === s.id) {
    const k = Math.min(s.n, item(s.id).stack - t.n);
    if (k > 0) { t.n += k; s.n -= k; if (!s.n) a[i] = null; return; }
  }
  a[i] = t; b[j] = s;
}
/** Schickt einen Platz in ein anderes Inventar; Rest bleibt liegen. */
export function transfer(a: Inv, i: number, b: Inv) {
  const s = a[i]; if (!s) return;
  const rest = add(b, s.id, s.n);
  a[i] = rest ? { id: s.id, n: rest } : null;
}
