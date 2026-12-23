import { DAY } from './time';
import { clamp } from './noise';

export interface Needs { food: number; warm: number }
export interface Climate { night: boolean; rain: number; snow: boolean; roof: boolean; fire: boolean; swim: boolean; wear: number }

/** Anteil des Wärmeverlusts, den Kleidung abhält. */
export const shield = (wear: number) => Math.min(0.85, wear * 0.25);
/** Wärmeänderung je Sekunde. Kleidung bremst nur den Verlust. */
export function warmthRate(c: Climate): number {
  if (c.fire && !c.swim) return 4;
  let loss = 0;
  if (c.night) loss += 0.22;
  if (c.snow) loss += 0.3;
  if (c.rain > 0.3 && !c.roof) loss += 0.25;
  if (c.swim) loss += 0.35;
  if (c.roof && !c.swim) loss *= 0.35;
  loss *= 1 - shield(c.wear);
  return loss > 0 ? -loss : 0.8;
}
export function tick(n: Needs, c: Climate, dt: number) {
  n.food = clamp(n.food - (100 / (2 * DAY)) * dt, 0, 100);
  n.warm = clamp(n.warm + warmthRate(c) * dt, 0, 100);
}
export const weak = (n: Needs) => n.food <= 0 || n.warm <= 0;
export const speedFactor = (n: Needs) => (weak(n) ? 0.65 : 1);
