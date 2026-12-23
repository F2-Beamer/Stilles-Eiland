import { hash, smooth } from './noise';

export const DAY = 1200;
export const START = DAY * (8 / 24);
export const hour = (t: number) => ((t % DAY) / DAY) * 24;
export const dayNo = (t: number) => Math.floor(t / DAY) + 1;
export const isNight = (t: number) => { const h = hour(t); return h >= 20 || h < 6; };
const RISE = 5.5, SET = 20;
/** Sonnenhöhe: 1 mittags, 0 bei Auf- und Untergang, negativ nachts. */
export function sun(t: number): number {
  const h = hour(t);
  if (h >= RISE && h <= SET) return Math.sin(((h - RISE) / (SET - RISE)) * Math.PI);
  return -Math.sin((((h - SET + 24) % 24) / (24 - SET + RISE)) * Math.PI);
}
export const nextMorning = (t: number) => { const m = Math.floor(t / DAY) * DAY + DAY * (7 / 24); return m > t ? m : m + DAY; };
export const clock = (t: number) => {
  const h = hour(t);
  return `${String(Math.floor(h)).padStart(2, '0')}:${Math.floor((h % 1) * 6)}0`;
};

export interface Weather { cloud: number; rain: number; mist: number }
const SPAN = 300;
function slot(seed: number, i: number): [number, number] {
  if (i <= 2) return [0.15, 0];
  const r = (hash(seed ^ 0x3131, i, 5) % 1000) / 1000;
  return r < 0.58 ? [r * 0.5, 0] : r < 0.82 ? [0.75, 0] : [1, 1];
}
export function weather(seed: number, t: number): Weather {
  const i = Math.floor(t / SPAN), k = smooth(0.8, 1, t / SPAN - i), a = slot(seed, i), b = slot(seed, i + 1), h = hour(t);
  const misty = hash(seed, dayNo(t), 77) % 3 === 0 ? 1 : 0;
  return { cloud: a[0] + (b[0] - a[0]) * k, rain: a[1] + (b[1] - a[1]) * k, mist: misty * smooth(4.5, 6, h) * (1 - smooth(8, 10, h)) };
}
