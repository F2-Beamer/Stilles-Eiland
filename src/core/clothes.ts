import { item, type ItemId, type WearSlot } from './items';
import { move, type Inv } from './inventory';

/** Plätze für Angezogenes, in der Reihenfolge der Anzeige. Der Platz in GameState.worn entspricht dem Platz hier. */
export const WEAR: { slot: WearSlot; name: string; icon: ItemId }[] = [{ slot: 'head', name: 'Kopf', icon: 'hat' }, { slot: 'body', name: 'Körper', icon: 'cloak' }, { slot: 'feet', name: 'Füße', icon: 'boots' }];
export const newWorn = (): Inv => WEAR.map(() => null);
/** Nummer des Platzes, an den ein Gegenstand gehört, oder -1. */
export const wearIndex = (id: ItemId) => WEAR.findIndex(w => w.slot === item(id).slot);
export const warmthOf = (worn: Inv) => worn.reduce((s, x) => s + (x ? item(x.id).wear ?? 0 : 0), 0);

/** Zieht an, was auf Platz i liegt. Bisher Getragenes kommt auf denselben Platz zurück. */
export function dress(inv: Inv, i: number, worn: Inv): boolean {
  const x = inv[i], k = x ? wearIndex(x.id) : -1; if (k < 0) return false;
  [inv[i], worn[k]] = [worn[k], x]; return true;
}
/** Legt Platz k ab. false, wenn das Inventar voll ist. */
export function undress(inv: Inv, worn: Inv, k: number): boolean {
  const i = inv.indexOf(null); if (!worn[k] || i < 0) return false;
  inv[i] = worn[k]; worn[k] = null; return true;
}
/** Wie move, lässt aber nur passende Kleidung auf die Kleidungsplätze. */
export function moveWorn(a: Inv, i: number, b: Inv, j: number, worn: Inv): boolean {
  const s = a[i], t = b[j]; if (!s || (a === b && i === j)) return false;
  if ((b === worn && wearIndex(s.id) !== j) || (a === worn && t && wearIndex(t.id) !== i)) return false;
  move(a, i, b, j); return true;
}
