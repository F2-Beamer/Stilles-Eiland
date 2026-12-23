export interface Settings { quality: 'low' | 'mid' | 'high'; view: number; volume: number; music: number; mouse: number; fov: number; fullscreen: boolean; bob: boolean; minimap: boolean }
const DEF: Settings = { quality: 'high', view: 900, volume: 0.7, music: 0.5, mouse: 1, fov: 64, fullscreen: false, bob: true, minimap: true };
const KEY = 'eiland-einstellungen';
const LIMIT: Partial<Record<keyof Settings, [number, number]>> = { view: [300, 1500], volume: [0, 1], music: [0, 1], mouse: [0.2, 3], fov: [55, 100] };

export function loadSettings(): Settings {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}'), s = { ...DEF } as Record<string, unknown>;
    for (const k of Object.keys(DEF) as (keyof Settings)[]) if (typeof o[k] === typeof DEF[k]) { const l = LIMIT[k]; s[k] = l ? Math.min(l[1], Math.max(l[0], o[k])) : o[k]; }
    if (!['low', 'mid', 'high'].includes(s.quality as string)) s.quality = DEF.quality;
    return s as unknown as Settings;
  } catch { return { ...DEF }; }
}
export const saveSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s));
