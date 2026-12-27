import type { Inv } from './inventory';

/** Sekunden unter Wasser, ohne und mit Taucherhelm. */
export const AIR = 45, AIR_HELMET = 150;
export const hasHelmet = (worn: Inv) => worn.some(x => x?.id === 'helmet');
export const airSecs = (worn: Inv) => (hasHelmet(worn) ? AIR_HELMET : AIR);
/** Luftvorrat von 0 bis 1. An der Oberfläche ist er nach vier Sekunden wieder voll. */
export const breathe = (air: number, under: boolean, dt: number, secs: number) => Math.max(0, Math.min(1, air + (under ? -dt / secs : dt / 4)));
