import { Noise, rng, lerp, smooth, clamp } from './noise';

export const HALF = 1000;      // Insel reicht von -1000 bis 1000
export const EXT = 2000;       // Gitter mit Meer und Nachbarinseln
export const SAIL = 1880;      // so weit darf man segeln
export const STEP = 2;
export const N = (EXT * 2) / STEP + 1;
export const SNOW = 62;

export type Biome = 'beach' | 'meadow' | 'forest' | 'pine' | 'autumn' | Theme;
export type Theme = 'blossom' | 'volcano' | 'tropic' | 'ice' | 'fungus';
/** Gewässer: See, Küste der Hauptinsel, offenes Meer oder das Wasser einer Nachbarinsel. */
export type Water = 'lake' | 'coast' | 'sea' | Theme;
export const BIOME_NAME: Record<Biome, string> = {
  beach: 'Strand', meadow: 'Wiese', forest: 'Laubwald', pine: 'Nadelwald', autumn: 'Herbsthain',
  blossom: 'Blüteninsel', volcano: 'Feuerberg', tropic: 'Palmenring', ice: 'Frostinsel', fungus: 'Pilzinsel',
};

export type PoiKind = 'ruin' | 'circle' | 'tower' | 'camp' | Landmark;
export type Landmark = 'shrine' | 'forge' | 'wreck' | 'igloo' | 'mushhouse' | 'sunken';
export interface Island { theme: Theme; name: string; x: number; z: number; r: number }
export interface Poi { id: number; kind: PoiKind; name: string; x: number; y: number; z: number; yaw: number; blueprint: number }
/** Orte der Hauptinsel, versunkene Schiffe (die letzten) und insgesamt, dazu je zwei auf fünf Nachbarinseln. */
export const MAIN_POIS = 20, SUNK_POIS = 3, POI_COUNT = 30 + SUNK_POIS;
export const PAD = 9;

const LANDMARK: Record<Theme, [Landmark, string, number]> = {
  blossom: ['shrine', 'Blütenschrein', 13], volcano: ['forge', 'Alte Schmiede', 11], tropic: ['wreck', 'Gestrandete Windsbraut', 12], ice: ['igloo', 'Eishaus', 14], fungus: ['mushhouse', 'Pilzhaus', 15],
};
const SECOND: Record<Theme, [PoiKind, string]> = {
  blossom: ['tower', 'Kirschturm'], volcano: ['circle', 'Aschekreis'], tropic: ['camp', 'Lager der Perlentaucher'], ice: ['tower', 'Eisturm'], fungus: ['ruin', 'Sporenruine'],
};
const NAMES: Partial<Record<PoiKind, string[]>> = {
  tower: ['Möwenturm', 'Alter Wachturm', 'Windturm', 'Turm der Stille', 'Sternenturm'],
  ruin: ['Moosruine', 'Versunkene Halle', 'Efeuhof', 'Vergessene Kapelle', 'Steinerner Garten'],
  circle: ['Flüsterkreis', 'Mondsteine', 'Kreis der Ahnen', 'Sonnenkreis', 'Neun Schwestern'],
  camp: ['Lager am Pfad', 'Fischerlager', 'Lager der Kartografin', 'Holzfällerlager', 'Wandererrast'],
};

export class Terrain {
  readonly heights = new Float32Array(N * N);
  readonly pois: Poi[] = [];
  readonly spawn = { x: 0, z: 0 };
  readonly islands: Island[] = [];
  private a: Noise; private b: Noise; private c: Noise;

  constructor(readonly seed: number) {
    this.a = new Noise(seed); this.b = new Noise(seed ^ 0x51ed27); this.c = new Noise(seed ^ 0x9e3779b);
    this.placeIslands();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.heights[j * N + i] = this.raw(i * STEP - EXT, j * STEP - EXT);
    this.placePois();
    this.findSpawn();
    this.placeIslandPois();
    this.placeWrecks();
  }

  private land(x: number, z: number): number {
    const r = Math.hypot(x, z) / HALF;
    const coast = 0.84 + 0.13 * this.b.fbm(x / 420, z / 420, 3);
    return 1 - smooth(coast - 0.3, coast, r);
  }
  private mountain(x: number, z: number): number {
    return smooth(0.05, 0.6, this.b.at(x / 430 + 31, z / 430) * 0.8 + (-z / HALF) * 0.55);
  }
  private placeIslands() {
    const r = rng(this.seed ^ 0x15a9d), themes: Theme[] = ['blossom', 'volcano', 'tropic', 'ice', 'fungus'], turn = r() * Math.PI * 2;
    for (let i = themes.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [themes[i], themes[j]] = [themes[j], themes[i]]; }
    themes.forEach((theme, i) => {
      const a = turn + ((i + (r() - 0.5) * 0.4) / 5) * Math.PI * 2, d = 1390 + r() * 170, rad = theme === 'volcano' ? 235 : theme === 'tropic' ? 230 : 190 + r() * 30;
      this.islands.push({ theme, name: BIOME_NAME[theme], x: Math.round(Math.cos(a) * d), z: Math.round(Math.sin(a) * d), r: rad });
    });
  }
  islandAt(x: number, z: number): Island | null {
    if (x * x + z * z < 1.1e6) return null;
    return this.islands.find(i => Math.hypot(i.x - x, i.z - z) < i.r * 1.15) ?? null;
  }
  /** Höhe der erkalteten Lavakruste im Krater. */
  static readonly LAVA = 41;
  private islandRaw(s: Island, x: number, z: number): number {
    const q = Math.hypot(x - s.x, z - s.z) / s.r + 0.13 * this.b.fbm(x / 90, z / 90, 3), land = 1 - smooth(0.62, 1, q), n = this.a.fbm(x / 75, z / 75, 4);
    let h = lerp(-14, 5.5, land);
    if (s.theme === 'volcano') { h += land * 3 * n + 50 * smooth(0.62, 0.1, q) ** 1.25; if (q < 0.2) h = lerp(h, Terrain.LAVA, smooth(0.17, 0.11, q)); }
    else if (s.theme === 'tropic') h = lerp(h - land * 1.5 + land * 1.2 * n, -4, smooth(0.42, 0.24, q));
    else h += land * (s.theme === 'ice' ? 9 + 17 * n : s.theme === 'fungus' ? 3 + 7 * n : 5 + 9 * n);
    return h;
  }
  private raw(x: number, z: number): number {
    if (x * x + z * z > 1.1e6) { const s = this.islandAt(x, z); return s ? this.islandRaw(s, x, z) : -14; }
    const land = this.land(x, z);
    if (land <= 0) return -14;
    const m = this.mountain(x, z);
    let h = lerp(-14, 7, land) + land * 9 * this.a.fbm(x / 210, z / 210, 4);
    if (m > 0) {
      const ridge = 1 - Math.abs(this.c.fbm(x / 280, z / 280, 3));
      h += m * land * land * (12 + 88 * ridge * ridge * ridge);
    }
    const lake = smooth(0.4, 0.55, this.c.at(x / 170 + 7, z / 170)) * (1 - smooth(0, 0.3, m)) * smooth(0.85, 1, land);
    return lerp(h, -5, lake);
  }

  /** Höhe exakt so, wie das Gelände gezeichnet wird. */
  height(x: number, z: number): number {
    const u = clamp((x + EXT) / STEP, 0, N - 1.001), v = clamp((z + EXT) / STEP, 0, N - 1.001);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * N + i, H = this.heights;
    const h00 = H[k], h11 = H[k + N + 1];
    return fu > fv
      ? h00 + (H[k + 1] - h00) * fu + (h11 - H[k + 1]) * fv
      : h00 + (H[k + N] - h00) * fv + (h11 - H[k + N]) * fu;
  }
  slope(x: number, z: number): number {
    return Math.hypot(this.height(x + 2, z) - this.height(x - 2, z), this.height(x, z + 2) - this.height(x, z - 2)) / 4;
  }
  biome(x: number, z: number, h = this.height(x, z)): Biome {
    if (h < 2.2) return 'beach';
    const s = this.islandAt(x, z); if (s) return s.theme;
    if (h > 30 || this.mountain(x, z) > 0.35) return 'pine';
    const t = this.a.fbm(x / 330 + 50, z / 330 + 50, 2);
    return t > 0.2 ? 'autumn' : t > -0.08 ? 'forest' : 'meadow';
  }

  water(x: number, z: number): Water {
    const s = this.islandAt(x, z); if (s) return s.theme;
    const l = this.land(x, z); return l > 0.8 ? 'lake' : l > 0.15 ? 'coast' : 'sea';
  }

  private placePois() {
    const r = rng(this.seed ^ 0xabcdef);
    const kinds: PoiKind[] = ['tower', 'ruin', 'circle', 'camp'];
    let gap = 260, limit = 0.35;
    for (let tries = 0; this.pois.length < MAIN_POIS; tries++) {
      if (tries % 400 === 399) { gap *= 0.85; limit *= 1.1; }
      const x = (r() * 2 - 1) * 900, z = (r() * 2 - 1) * 900, h = this.height(x, z);
      if (h < 3.5 || h > 75 || this.slope(x, z) > limit) continue;
      if (this.pois.some(p => Math.hypot(p.x - x, p.z - z) < gap)) continue;
      const id = this.pois.length, kind = kinds[id % 4];
      this.pois.push({
        id, kind, name: NAMES[kind]![Math.floor(id / 4)], x, y: h, z,
        yaw: Math.floor(r() * 24) * (Math.PI / 12), blueprint: id < 10 ? id : -1,
      });
    }
    this.pois.forEach(p => this.level(p));
  }
  /** Je Insel ein Wahrzeichen mit Bauplan und ein zweiter Ort. */
  private placeIslandPois() {
    const r = rng(this.seed ^ 0x7777);
    for (const s of this.islands) for (const second of [false, true]) {
      let best: { x: number; z: number; v: number } | null = null; const own = this.pois.at(-1);
      for (let i = 0; i < 500; i++) {
        const a = r() * Math.PI * 2, d = s.r * (0.3 + r() * 0.5), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, h = this.height(x, z);
        if (h < 2.8 || (second && Math.hypot(own!.x - x, own!.z - z) < 70)) continue;
        const v = this.slope(x, z) + Math.max(0, h - 14) * 0.03; if (!best || v < best.v) best = { x, z, v };
      }
      const { x, z } = best ?? { x: s.x, z: s.z }, [kind, name] = second ? SECOND[s.theme] : LANDMARK[s.theme];
      const p: Poi = { id: this.pois.length, kind, name, x, y: Math.max(3, this.height(x, z)), z, yaw: Math.floor(r() * 24) * (Math.PI / 12), blueprint: second ? -1 : LANDMARK[s.theme][2] };
      this.pois.push(p); this.level(p);
    }
  }
  /** Versunkene Schiffe auf offenem Meeresgrund, das erste in Schwimmweite vom Startstrand. */
  private placeWrecks() {
    const r = rng(this.seed ^ 0x5ea5), names = ['Gesunkene Möwe', 'Gesunkene Seerose', 'Gesunkener Nordstern'], home = Math.atan2(this.spawn.z, this.spawn.x), out: Poi[] = [];
    for (let i = 0; i < SUNK_POIS; i++) for (let k = 0; ; k++) {
      const a = i ? r() * Math.PI * 2 : home + (r() - 0.5) * Math.min(0.9, 0.3 + k * 0.01), d = i ? 1060 + r() * 260 : Math.min(1040, Math.hypot(this.spawn.x, this.spawn.z) + 130 + k * 4), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (k < 3000 && ([[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].some(([b, c]) => this.height(x + b, z + c) > -12.5) || this.islands.some(s => Math.hypot(s.x - x, s.z - z) < s.r * 1.15 + 50) || out.some(p => Math.hypot(p.x - x, p.z - z) < 500))) continue;
      out.push({ id: this.pois.length + i, kind: 'sunken', name: names[i], x, y: this.height(x, z), z, yaw: Math.floor(r() * 24) * (Math.PI / 12), blueprint: 16 + i }); break;
    }
    this.pois.push(...out);
  }
  private level(p: Poi) {
    {
      const R = PAD + 12, i0 = Math.floor((p.x - R + EXT) / STEP), j0 = Math.floor((p.z - R + EXT) / STEP);
      for (let j = j0; j <= j0 + R + 1; j++) for (let i = i0; i <= i0 + R + 1; i++) {
        const d = Math.hypot(i * STEP - EXT - p.x, j * STEP - EXT - p.z), k = j * N + i;
        this.heights[k] = lerp(p.y, this.heights[k], smooth(PAD, R, d));
      }
    }
  }
  private findSpawn() {
    for (let k = 0; k < 200; k++) {
      const a = Math.PI / 2 + (k % 2 ? 1 : -1) * k * 0.03;
      for (let r = 1000; r > 400; r -= 3) {
        const x = Math.cos(a) * r, z = Math.sin(a) * r, h = this.height(x, z);
        if (h > 1.4) {
          if (h < 2.2 && this.pois.every(p => Math.hypot(p.x - x, p.z - z) > 30)) { this.spawn.x = x; this.spawn.z = z; return; }
          break;
        }
      }
    }
  }
}
