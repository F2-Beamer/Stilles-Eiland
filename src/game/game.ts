import * as THREE from 'three';
import { Terrain, SNOW, SAIL, MAIN_POIS, BIOME_NAME, type Poi } from '../core/terrain';
import { NodeField, nodeDef, rollDrops, FOREVER, CHUNK, type WNode } from '../core/nodes';
import { Builder, PIECES, COLORS, OPENS, REFUSAL, pieceCost, pieceWorth, pose, type Mat, type Piece, type PieceType, type Spec, type Structure } from '../core/building';
import { Boxes, worldBox, HEIGHT, RADIUS } from '../core/collide';
import { IN_WATER, PROPS, propDef, blueprintName, carriedBy, follow, paintable, propWorth, GROW, TANK, type Prop, type PropType, type Spot } from '../core/props';
import { pieceModel, poiModel, propModel, itemParts, POI_CHEST } from '../core/parts';
import { item, costEntries, type Cost, type ItemId } from '../core/items';
import { add, addAll, canAdd, count, exchange, has, isEmpty, newInv, remove, HOTBAR, type Inv } from '../core/inventory';
import { dress, undress, warmthOf } from '../core/clothes';
import type { Recipe, Station } from '../core/recipes';
import { DAY, isNight, nextMorning, weather, type Weather } from '../core/time';
import { tick, speedFactor, weak } from '../core/needs';
import { bump, reveal, type GameState, type Treasure } from '../core/state';
import { RESEARCH, canStudy, knows, lockedBy, research, study, type Research } from '../core/research';
import { poiLoot, treasureLoot } from '../core/loot';
import { update as updateGoals } from '../core/journal';
import { hash, rng } from '../core/noise';
import { WorldView, QUALITY } from '../render/world';
import { Sky } from '../render/sky';
import { BuildView } from '../render/builds';
import { Animals } from '../render/animals';
import { build, MATS, wind, type Geos } from '../render/geo';
import { isFish, netCatch, record, NET, NET_SECS } from '../core/fishing';
import { MACHINES, WATERED, bins, drive, gather, harvestOf, reapFor, status, type World } from '../core/machines';
import { airSecs, breathe, hasHelmet } from '../core/dive';
import { Sea } from '../render/sea';
import { Angler } from './angler';
import type { Sound } from './audio';
import type { Settings } from './settings';

export type Tool = { kind: 'piece'; type: PieceType; mat: Mat; color?: number } | { kind: 'prop'; type: PropType; color?: number; /** Beim Kopieren: Richtung des Vorbilds. */ yaw?: number } | { kind: 'demolish' } | { kind: 'paint'; color: number } | { kind: 'move' };
/** Ein Bauschritt, den man zurücknehmen kann. */
type Step = { k: 'add'; kind: 'piece' | 'prop'; id: number } | { k: 'del'; piece: Piece; st: Structure } | { k: 'del'; prop: Prop } | { k: 'paint'; kind: 'piece' | 'prop'; id: number; old?: number } | { k: 'move'; list: { p: Prop; from: Spot; to: Spot }[] };
const FINE = Math.PI / 60, spot = (p: Spot): Spot => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw });
export type Target =
  | { kind: 'node'; n: WNode; prompt: string; ok: boolean } | { kind: 'prop'; p: Prop; prompt: string }
  | { kind: 'door'; piece: Piece; prompt: string } | { kind: 'poi'; poi: Poi; prompt: string }
  | { kind: 'dig'; t: Treasure; prompt: string } | { kind: 'leave'; prompt: string } | null;
export interface Hooks {
  toast(text: string, icon?: ItemId, big?: boolean): void;
  /** machine: Maschine, deren Fächer gezeigt werden. */
  chest(inv: Inv, title: string, machine?: Prop): void;
  sleep(during: () => void): void;
  changed(): void;
  travel(from: Prop): void;
  swing(): void;
}
const EYE = 1.62, DMG = [0, 1, 1.7, 2.6];
const handGeos = new Map<string, Geos>();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, 3000);
  readonly terrain: Terrain; readonly field: NodeField; readonly builder: Builder; readonly boxes = new Boxes();
  readonly view: WorldView; readonly sky: Sky; readonly builds = new BuildView(); readonly animals: Animals;
  readonly keys = new Set<string>();
  tool: Tool | null = null; turn = 0; fine = 0; hot = 0; readonly angler: Angler; private steps: Step[] = [];
  target: Target = null; buildNote = ''; weather: Weather = { cloud: 0, rain: 0, mist: 0 };
  attack = false; sheltered = false; swimming = false; grounded = false; snowy = false; riding: Prop | null = null; real = 0;
  private vel = V(); private camY = 0; private bob = 0; private shake = 0; private swingT = 0; private hp = new Map<string, number>();
  private ghost: { spec: Spec } | { free: Structure; mat: Mat } | { prop: PropType; x: number; y: number; z: number; yaw: number } | null = null;
  /** Möbel, das gerade verschoben wird, samt allem, was darauf steht. Bis zum Absetzen bleibt der alte Platz im Spielstand. */
  held: Prop | null = null; private load: Prop[] = [];
  private demo: { kind: 'piece' | 'prop'; id: number } | null = null;
  readonly hand = new THREE.Group(); private handKey = ''; private slow = 0; private cropT = 0; private climate = { fire: false };
  /** Luftvorrat von 0 bis 1. diving: abgetaucht. spent: Luft war leer, es geht von selbst nach oben. */
  air = 1; diving = false; private spent = false; private readonly sea: Sea; private sawT = 0;
  private sail = 0; private marks = new THREE.Group(); private edgeT = 0; private canLearn = false;

  constructor(readonly s: GameState, public settings: Settings, readonly hooks: Hooks, readonly snd: Sound, readonly title = false) {
    this.terrain = new Terrain(s.seed); this.angler = new Angler(this); this.sea = new Sea(this.terrain);
    this.field = new NodeField(this.terrain, s.gone);
    this.builder = new Builder({ ground: (x, z) => this.terrain.height(x, z), blocked: (x, z) => this.solidNear(x, z, 1.75) });
    this.builder.load(s.structures, s.pieces);
    for (const p of s.props) this.builder.nextId = Math.max(this.builder.nextId, p.id + 1);
    if (s.player.y < -900) { const p = this.terrain.spawn; Object.assign(s.player, { x: p.x, z: p.z, y: this.terrain.height(p.x, p.z), yaw: Math.atan2(p.x, p.z), pitch: 0 }); reveal(s, p.x, p.z, 110); }
    this.view = new WorldView(this.terrain, this.field);
    this.view.setGrassFilter((x, z) => this.grassMask(x, z));
    this.sky = new Sky(this.scene, this.view.heightTexture(), QUALITY[settings.quality].shadow);
    this.animals = new Animals(this.terrain, (x, z) => this.solidNear(x, z, 0.6) || this.onFoundation(x, z));
    this.scene.add(this.sky.group, this.view.group, this.builds.group, this.animals.group, this.marks, this.angler.group, this.sea.group, this.camera);
    this.camera.add(this.hand); this.camera.rotation.order = 'YXZ';
    for (const p of this.builder.pieces.values()) this.addPieceBoxes(p);
    for (const p of s.props) this.addPropBoxes(p);
    for (const p of this.terrain.pois) for (const b of poiModel(p.kind, p.id).boxes) this.boxes.add(worldBox(b, p.x, p.y, p.z, p.yaw, `poi:${p.id}`));
    const boat = s.props.find(p => p.id === s.riding && p.type === 'boat'); if (boat) this.board(boat); else s.riding = undefined;
    this.builds.sync(this.builder, s.props); this.syncMarks();
    this.applySettings(settings); this.camY = s.player.y;
  }
  applySettings(q: Settings) {
    this.settings = q; const d = QUALITY[q.quality];
    this.view.quality = { ...d, view: q.view }; this.view.rebuild(); this.sky.setShadow(d.shadow);
    this.camera.fov = q.fov; this.camera.updateProjectionMatrix();
  }
  /** Spielstand für die Datei vervollständigen. */
  snapshot(): string {
    this.s.structures = [...this.builder.structures.values()]; this.s.pieces = [...this.builder.pieces.values()]; this.s.saved = Date.now();
    return JSON.stringify(this.s);
  }
  dispose() { this.scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m as unknown as THREE.InstancedMesh).isInstancedMesh && (m as unknown as THREE.InstancedMesh).dispose(); }); }

  // ---- Umgebung ----
  private solidNear(x: number, z: number, r: number) { return this.field.near(x, z, r + 1).some(n => nodeDef(n.type).solid > 0 && Math.hypot(n.x - x, n.z - z) < r); }
  private onFoundation(x: number, z: number) {
    for (const p of this.builder.pieces.values()) if (p.type === 'foundation') { const c = pose(this.builder.structures.get(p.sid)!, p); if (Math.abs(c.x - x) < 1.45 && Math.abs(c.z - z) < 1.45) return true; }
    for (const p of this.s.props) { const [w, , d] = propDef(p.type).size; if (Math.hypot(p.x - x, p.z - z) < Math.max(w, d) / 2 && p.y - this.terrain.height(x, z) < 0.5) return true; }
    return false;
  }
  /** Merkt sich im Halbmeterraster, wo kein Gras wachsen soll. */
  private grassMask(px: number, pz: number) {
    const cells = new Set<number>(), key = (x: number, z: number) => Math.floor(x * 2 + 8192) * 16384 + Math.floor(z * 2 + 8192), near = (x: number, z: number) => Math.hypot(x - px, z - pz) < 56;
    const fill = (x: number, z: number, r: number, round: boolean) => { for (let a = -r; a <= r; a += 0.4) for (let b = -r; b <= r; b += 0.4) if (!round || a * a + b * b < r * r) cells.add(key(x + a, z + b)); };
    for (const p of this.builder.pieces.values()) if (p.type === 'foundation') { const c = pose(this.builder.structures.get(p.sid)!, p); if (near(c.x, c.z)) fill(c.x, c.z, 1.4, false); }
    for (const p of this.s.props) if (near(p.x, p.z) && p.y - this.terrain.height(p.x, p.z) < 0.5) { const [w, , d] = propDef(p.type).size; fill(p.x, p.z, Math.max(w, d) / 2, true); }
    for (const t of this.s.treasures) if (near(t.x, t.z)) fill(t.x, t.z, 1.2, true);
    return (x: number, z: number) => cells.has(key(x, z));
  }
  private addPieceBoxes(p: Piece) { const c = pose(this.builder.structures.get(p.sid)!, p); for (const b of pieceModel(p.type, p.mat, p.open).boxes) this.boxes.add(worldBox(b, c.x, c.y, c.z, c.yaw, `piece:${p.id}`)); }
  private addPropBoxes(p: Prop) {
    const m = propModel(p.type).boxes, [w, h, d] = propDef(p.type).size;
    // Flache Dinge ohne Kollision bekommen einen winzigen Quader, damit man sie anvisieren kann.
    for (const b of m.length ? m : [[0, h / 2, 0, w, h, d] as const]) this.boxes.add(worldBox([...b], p.x, p.y, p.z, p.yaw, `prop:${p.id}`));
  }
  stations(): Set<Station> {
    const o = new Set<Station>(), p = this.s.player;
    for (const x of this.s.props) { const st = propDef(x.type).station; if (st && Math.hypot(x.x - p.x, x.y - p.y, x.z - p.z) < 4.5) o.add(st); }
    return o;
  }
  /** Rohstoffe dauerhaft entfernen, wo gebaut wird. */
  private claim(x: number, z: number, r: number) {
    const dirty = new Set<string>();
    for (let cz = Math.floor((z - r) / CHUNK); cz <= Math.floor((z + r) / CHUNK); cz++) for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++)
      for (const n of this.field.all(cx, cz)) if (Math.hypot(n.x - x, n.z - z) < r && this.s.gone[n.id] !== FOREVER) { this.s.gone[n.id] = FOREVER; dirty.add(`${cx},${cz}`); }
    dirty.forEach(k => this.view.refresh(k)); this.view.replant();
  }

  swing() { this.swingT = 0.46; }
  hooksChanged() { this.hooks.changed(); }

  // ---- Inventar ----
  gain(c: Cost) {
    addAll(this.s.inv, c);
    for (const [id, n] of costEntries(c)) { if (!this.s.known.includes(id)) this.s.known.push(id); this.hooks.toast(`+${n} ${item(id).name}`, id); }
    this.hooks.changed();
  }
  /** Fehlende Forschung für ein Werkzeug des Baumenüs. */
  toolLock(t: Tool | null): Research | null { return t?.kind === 'piece' ? lockedBy(this.s, `mat:${t.mat}`, `piece:${t.type}`) : t?.kind === 'prop' ? lockedBy(this.s, `prop:${t.type}`) : null; }
  learn(id: string): boolean {
    if (!study(this.s, id)) { this.snd.play('no'); return false; }
    this.snd.play('goal'); this.hooks.toast(`Erforscht: ${research(id).name}`, undefined, true); this.canLearn = RESEARCH.some(r => canStudy(this.s, r));
    if (id === 'diving') for (const p of this.terrain.pois) if (p.kind === 'sunken' && !this.s.hinted.includes(p.id)) this.s.hinted.push(p.id);
    this.hooks.changed(); return true;
  }
  craft(r: Recipe): boolean {
    if (lockedBy(this.s, `make:${r.out}`)) return false;
    if (r.at && !this.stations().has(r.at) && !this.s.creative) return false;
    const res = exchange(this.s.inv, this.s.creative ? {} : r.cost, { [r.out]: r.n });
    if (res === 'full') this.hooks.toast('Dein Inventar ist voll');
    if (res !== 'ok') return false;
    if (!this.s.known.includes(r.out)) this.s.known.push(r.out);
    bump(this.s, 'made:' + r.out, r.n); this.snd.play('craft'); this.hooks.changed(); return true;
  }
  useItem(i: number) {
    const x = this.s.inv[i]; if (!x) return; const d = item(x.id);
    if (x.id === 'bottle') return this.openBottle(i);
    if (dress(this.s.inv, i, this.s.worn)) { this.snd.play('dress'); this.hooks.toast(`${d.name} angezogen`, x.id); this.hooks.changed(); return; }
    if (!d.food) return;
    if (this.s.needs.food > 97 && !(d.warm && this.s.needs.warm < 90)) { this.hooks.toast('Du bist satt'); return; }
    this.s.needs.food = Math.min(100, this.s.needs.food + d.food); this.s.needs.warm = Math.min(100, this.s.needs.warm + (d.warm ?? 0));
    if (--x.n <= 0) this.s.inv[i] = null; this.snd.play('eat'); this.hooks.changed();
  }
  /** Legt ein getragenes Kleidungsstück ins Inventar zurück. */
  takeOff(k: number) {
    const x = this.s.worn[k]; if (!x) return;
    if (!undress(this.s.inv, this.s.worn, k)) { this.hooks.toast('Dein Inventar ist voll'); return; }
    this.snd.play('dress'); this.hooks.toast(`${item(x.id).name} ausgezogen`, x.id); this.hooks.changed();
  }
  /** Flaschenpost: zeichnet einen vergrabenen Schatz in die Karte ein. */
  private openBottle(i: number) {
    const s = this.s; if (s.treasures.length >= 5) return this.hooks.toast('Du hast schon fünf Schatzkarten. Grab erst einen Schatz aus.');
    const t = this.terrain, away = this.s.stats['built:boat'] ? 0.35 : 0; let spot: { x: number; z: number } | null = null;
    for (let k = 0; k < 4000 && !spot; k++) {
      const far = Math.random() < away, isle = t.islands[Math.floor(Math.random() * t.islands.length)], a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (far ? isle.r : 900), x = (far ? isle.x : 0) + Math.cos(a) * r, z = (far ? isle.z : 0) + Math.sin(a) * r, h = t.height(x, z), d = Math.hypot(x - s.player.x, z - s.player.z);
      if (h < 1.6 || h > 26 || t.slope(x, z) > 0.3 || (k < 3000 && !far && (d < 120 || d > 800)) || this.solidNear(x, z, 1.8) || t.pois.some(p => Math.hypot(p.x - x, p.z - z) < 16) || s.treasures.some(q => Math.hypot(q.x - x, q.z - z) < 40)) continue;
      if (s.props.some(p => Math.hypot(p.x - x, p.z - z) < 6) || this.onFoundation(x, z)) continue; spot = { x, z };
    }
    if (!spot) return this.hooks.toast('Die Karte in der Flasche ist unleserlich');
    bump(s, 'bottles'); s.treasures.push({ id: s.stats.bottles, ...spot }); if (--s.inv[i]!.n <= 0) s.inv[i] = null;
    this.syncMarks(); this.view.replant(); this.snd.play('find'); this.hooks.toast('Eine Schatzkarte! Das rote Kreuz ist jetzt auf deiner Karte (M).', undefined, true); this.hooks.changed();
  }
  private syncMarks() {
    this.marks.clear();
    for (const t of this.s.treasures) {
      const h = (a: number, b: number) => this.terrain.height(t.x + a, t.z + b), g = new THREE.Group(); g.position.set(t.x, h(0, 0) + 0.05, t.z); g.quaternion.setFromUnitVectors(V(0, 1, 0), V((h(-1, 0) - h(1, 0)) / 2, 1, (h(0, -1) - h(0, 1)) / 2).normalize());
      const q = build([{ s: 'box', p: [0, 0, 0], d: [1.7, 0.09, 0.3], c: 0xc4452f, r: [0, 0.8, 0] }, { s: 'box', p: [0, 0.01, 0], d: [1.7, 0.09, 0.3], c: 0xc4452f, r: [0, -0.75, 0] }]); const m = new THREE.Mesh(q.solid!, MATS.solid); m.receiveShadow = true; g.add(m); this.marks.add(g);
    }
  }
  private dig(t: Treasure) {
    const c = treasureLoot(Math.random); if (!canAdd(this.s.inv, c)) return this.hooks.toast('Dein Inventar ist voll');
    this.s.treasures.splice(this.s.treasures.indexOf(t), 1); bump(this.s, 'treasure'); this.snd.play('dig'); this.snd.play('find'); this.syncMarks(); this.view.replant(); this.target = null; this.hooks.toast('Du hast einen Schatz ausgegraben', undefined, true); this.gain(c);
  }

  // ---- Boot ----
  private board(p: Prop) {
    this.setTool(null); this.angler.stop(); this.riding = p; this.s.riding = p.id; this.sail = 0; this.boxes.removeRef(`prop:${p.id}`); this.builds.ridden = p.id; this.builds.sync(this.builder, this.shown()); this.s.player.yaw = p.yaw; this.vel.set(0, 0, 0); this.swimming = false;
  }
  /** Nächste Stelle zum Aussteigen: Land, flaches Wasser oder ein Steg. */
  private landing(): { x: number; y: number; z: number } | null {
    const p = this.riding!;
    for (let r = 1.7; r < 6.5; r += 0.6) for (let i = 0; i < 16; i++) {
      const a = p.yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = this.boxes.floor(x, z, 1.4, this.terrain.height(x, z));
      if (y > -0.75 && y < 2.2 && !this.solidNear(x, z, 0.8)) { const [qx, qz] = this.boxes.push(x, z, y); if (Math.hypot(qx - x, qz - z) < 0.05) return { x, y, z }; }
    }
    return null;
  }
  leave() {
    const p = this.riding; if (!p) return; this.angler.stop(); const l = this.landing(), q = this.s.player; this.riding = null; this.s.riding = undefined;
    if (l) Object.assign(q, l); else { q.x = p.x + Math.cos(p.yaw) * 1.6; q.z = p.z - Math.sin(p.yaw) * 1.6; q.y = -1.2; }
    this.vel.set(0, 0, 0); this.camY = q.y; this.addPropBoxes(p); this.builds.ridden = -1; this.builds.moveBoat(null); this.builds.sync(this.builder, this.shown()); if (!l) this.snd.play('splash');
  }
  /** Höchster Grund unter dem Rumpf; über -0,45 läuft das Boot auf. */
  private keel(x: number, z: number, yaw: number) { const c = Math.cos(yaw), n = Math.sin(yaw); return Math.max(...[[0, -2.2], [0.8, -1], [-0.8, -1], [0.8, 1], [-0.8, 1], [0, 2]].map(([a, b]) => this.terrain.height(x + a * c + b * n, z - a * n + b * c))); }
  private afloat(x: number, z: number, yaw: number) { return this.keel(x, z, yaw) < -0.45 && !this.boxes.overlaps(worldBox([0, 0.5, 0, 1.6, 1, 3.8], x, 0, z, yaw, '')); }
  private moveBoat(dt: number) {
    const p = this.riding!, K = this.keys, q = this.s.player, f = (K.has('KeyW') ? 1 : 0) - (K.has('KeyS') ? 1 : 0), r = (K.has('KeyA') ? 1 : 0) - (K.has('KeyD') ? 1 : 0);
    const goal = f > 0 ? (K.has('ShiftLeft') ? 19 : 13) : f < 0 ? -4 : 0; const big = f > 0 && knows(this.s, 'sail') ? 1.3 : 1; this.sail += (goal * big - this.sail) * Math.min(1, dt * (f ? 0.9 : 0.5));
    const free = this.afloat(p.x, p.z, p.yaw), go = (x: number, z: number, yaw: number) => this.afloat(x, z, yaw) || (!free && this.keel(x, z, yaw) <= this.keel(p.x, p.z, p.yaw));
    const turn = r * dt * (0.45 + Math.min(0.55, Math.abs(this.sail) * 0.06)); if (turn && go(p.x, p.z, p.yaw + turn)) { p.yaw += turn; q.yaw += turn; }
    const n = Math.max(1, Math.ceil((Math.abs(this.sail) * dt) / 0.3));
    for (let i = 0; i < n; i++) {
      const x = p.x - (Math.sin(p.yaw) * this.sail * dt) / n, z = p.z - (Math.cos(p.yaw) * this.sail * dt) / n;
      if (Math.hypot(x, z) > SAIL && Math.hypot(x, z) > Math.hypot(p.x, p.z)) { this.sail = 0; if (this.real > this.edgeT) { this.edgeT = this.real + 6; this.hooks.toast('Weiter draußen gibt es nur noch Meer'); } break; }
      if (!go(x, z, p.yaw)) { this.sail = 0; break; } p.x = x; p.z = z;
    }
    const y = Math.sin(this.real * 1.3) * 0.045; q.x = p.x + Math.sin(p.yaw) * 1.3 - Math.cos(p.yaw) * 0.38; q.z = p.z + Math.cos(p.yaw) * 1.3 + Math.sin(p.yaw) * 0.38; q.y = y - 0.12; this.camY = q.y; this.grounded = true;
    this.builds.moveBoat(p, y, Math.sin(this.real * 1.1) * 0.012 + this.sail * 0.0012, Math.sin(this.real * 0.9) * 0.02 - r * Math.min(0.05, Math.abs(this.sail) * 0.004));
    const old = this.bob; this.bob += dt * Math.abs(this.sail) * 0.05; if (Math.floor(old) !== Math.floor(this.bob)) this.snd.play('swim');
  }
  private tier(tool: 'axe' | 'pick') { return this.s.creative ? 3 : [3, 2, 1].find(t => count(this.s.inv, `${tool}${t}` as ItemId)) ?? 0; }

  // ---- Blick ----
  ray(): { o: number[]; d: number[] } { const d = this.camera.getWorldDirection(V()), p = this.camera.position; return { o: [p.x, p.y, p.z], d: [d.x, d.y, d.z] }; }
  hit(max: number): { t: number; ref: string } | null {
    const { o, d } = this.ray(), b = this.boxes.ray(o, d, max); let t = 0.3; const end = b ? b.t : max;
    for (; t < end; t += 0.2) if (o[1] + d[1] * t < this.terrain.height(o[0] + d[0] * t, o[2] + d[2] * t)) {
      let a = t - 0.2, z = t; for (let i = 0; i < 8; i++) { const m = (a + z) / 2; if (o[1] + d[1] * m < this.terrain.height(o[0] + d[0] * m, o[2] + d[2] * m)) z = m; else a = m; }
      return { t: z, ref: 'ground' };
    }
    return b;
  }
  private findTarget(): Target {
    if (this.riding) return this.landing() ? { kind: 'leave', prompt: 'An Land gehen' } : null;
    const h = this.hit(4), { o, d } = this.ray(), reach = Math.min(4, h ? h.t + 0.6 : 4);
    if (h?.ref.startsWith('prop:')) { const p = this.s.props.find(x => x.id === +h.ref.slice(5)); if (p) { const t = this.propPrompt(p); if (t) return { kind: 'prop', p, prompt: t }; } }
    if (h?.ref.startsWith('piece:')) { const p = this.builder.pieces.get(+h.ref.slice(6)); const say = p && OPENS[p.type]; if (say) return { kind: 'door', piece: p, prompt: say[p.open ? 1 : 0] }; }
    for (const p of this.terrain.pois) {
      if (Math.hypot(p.x - o[0], p.z - o[2]) > 14) continue;
      const [a, b, e] = POI_CHEST[p.kind], c = Math.cos(p.yaw), n = Math.sin(p.yaw), cx = p.x + a * c + e * n, cz = p.z - a * n + e * c;
      const v = [cx - o[0], p.y + b + 0.35 - o[1], cz - o[2]], al = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      if (al > 0 && al < 4 && Math.hypot(v[0] - d[0] * al, v[1] - d[1] * al, v[2] - d[2] * al) < 0.6) return { kind: 'poi', poi: p, prompt: 'Alte Truhe öffnen' };
    }
    for (const t of this.s.treasures) if (Math.hypot(t.x - o[0], t.z - o[2]) < 5) {
      const v = [t.x - o[0], this.terrain.height(t.x, t.z) + 0.1 - o[1], t.z - o[2]], al = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      if (al > 0 && al < 4.2 && Math.hypot(v[0] - d[0] * al, v[1] - d[1] * al, v[2] - d[2] * al) < 1) return { kind: 'dig', t, prompt: 'Schatz ausgraben' };
    }
    let best: WNode | null = null, bs = 0.75;
    for (const n of this.field.near(o[0], o[2], 5)) {
      const q = nodeDef(n.type), hh = q.h * n.s; let m = Infinity;
      for (let t = 0.2; t < reach; t += 0.15) {
        const y = o[1] + d[1] * t, dy = Math.max(0, n.y - y, y - n.y - hh), r = Math.max(0, Math.hypot(o[0] + d[0] * t - n.x, o[2] + d[2] * t - n.z) - (q.solid || 0.15)); m = Math.min(m, Math.hypot(dy, r));
      }
      if (m < (q.solid ? 0.25 : 0.4) && m < bs) { bs = m; best = n; }
    }
    if (!best) return null;
    const q = nodeDef(best.type);
    if (q.tool === 'hand') return { kind: 'node', n: best, prompt: `${q.name} sammeln`, ok: true };
    const t = this.tier(q.tool), ok = t >= q.tier, nm = q.tool === 'axe' ? 'Axt' : ['Spitzhacke', 'Spitzhacke', 'Kupferspitzhacke', 'Eisenspitzhacke'][q.tier];
    return { kind: 'node', n: best, ok, prompt: ok ? `${q.name}: Maustaste halten` : `${q.name}: Du brauchst eine ${nm}` };
  }
  private propPrompt(p: Prop): string {
    if (p.type === 'chest') return 'Truhe öffnen';
    if (p.type === 'wardrobe') return 'Schrank öffnen';
    if (p.type === 'boat') return 'Ins Boot steigen';
    if (p.type === 'piano') return 'Klavier spielen'; if (p.type === 'shipbell') return 'Glocke läuten';
    if (p.type === 'net') return p.fish?.length ? `Netz leeren (${p.fish.length} von ${NET} Fischen)` : 'Fischernetz: Noch leer, etwa alle drei Minuten geht ein Fisch hinein';
    if (MACHINES[p.type]) return `${propDef(p.type).name} öffnen: ${this.machineText(p)}`;
    if (p.type === 'bed' || p.type === 'tent') return isNight(this.s.time) ? 'Bis zum Morgen schlafen' : `${propDef(p.type).name}: Schlafen kannst du ab 20 Uhr`;
    if (p.type === 'telescope') return 'Durch das Fernrohr schauen';
    if (p.type === 'signpost') return `${p.name ?? 'Wegweiser'}: Reisen`;
    if (p.type === 'aquarium') { const h = this.s.inv[this.hot]?.id; return isFish(h) && (p.fish?.length ?? 0) < TANK ? `${item(h).name} einsetzen` : p.fish?.length ? `${item(p.fish.at(-1)!).name} herausnehmen` : 'Aquarium: Nimm einen Fisch in die Hand'; }
    if (p.type === 'garden') {
      if (!p.crop) return count(this.s.inv, 'carrot') ? 'Karotte pflanzen' : count(this.s.inv, 'pumpkin') ? 'Kürbis pflanzen' : 'Beet: Du brauchst eine Karotte oder einen Kürbis';
      const g = (p.grown ?? 0) / GROW; return g >= 1 ? 'Ernten' : `Wächst noch (${Math.floor(g * 100)} %)`;
    }
    const st = propDef(p.type).station; return st ? `${propDef(p.type).name} benutzen` : '';
  }
  /** E-Taste. Gibt 'craft' zurück, wenn das Herstellen geöffnet werden soll. */
  interact(): 'craft' | void {
    if (this.riding) return this.leave();
    const t = this.target; if (!t || this.tool) return;
    if (t.kind === 'dig') return this.dig(t.t);
    if (t.kind === 'leave') return;
    if (t.kind === 'node') { if (nodeDef(t.n.type).tool === 'hand') this.harvest(t.n); return; }
    if (t.kind === 'door') { const p = t.piece; this.boxes.removeRef(`piece:${p.id}`); p.open = !p.open; this.addPieceBoxes(p); this.builds.sync(this.builder, this.shown()); this.snd.play(p.open !== (p.type === 'shutters') ? 'open' : 'close'); return; }
    if (t.kind === 'poi') return this.openPoi(t.poi);
    const p = t.p;
    if (p.type === 'chest' || p.type === 'wardrobe') { this.snd.play('lid'); this.hooks.chest((p.inv ??= newInv()), propDef(p.type).name); }
    else if (MACHINES[p.type]) { this.snd.play('lid'); this.hooks.chest(bins(p).out, propDef(p.type).name, p); }
    else if (p.type === 'boat') this.board(p);
    else if (p.type === 'piano') this.snd.play('piano');
    else if (p.type === 'shipbell') this.snd.play('bell');
    else if (p.type === 'net') {
      const c: Cost = {}; for (const f of p.fish ?? []) if (canAdd(this.s.inv, { ...c, [f]: (c[f] ?? 0) + 1 })) c[f] = (c[f] ?? 0) + 1;
      const n = costEntries(c).reduce((a, [, k]) => a + k, 0); if (!p.fish?.length) return; if (!n) return this.hooks.toast('Dein Inventar ist voll');
      for (const [f, k] of costEntries(c)) for (let i = 0; i < k; i++) p.fish.splice(p.fish.indexOf(f as never), 1); this.gain(c); this.snd.play('splash'); this.builds.sync(this.builder, this.shown());
    }
    else if (p.type === 'signpost') this.hooks.travel(p);
    else if (p.type === 'aquarium') {
      const h = this.s.inv[this.hot];
      if (h && isFish(h.id) && (p.fish?.length ?? 0) < TANK) { (p.fish ??= []).push(h.id); if (--h.n <= 0) this.s.inv[this.hot] = null; }
      else if (p.fish?.length) { const c: Cost = { [p.fish.at(-1)!]: 1 }; if (!canAdd(this.s.inv, c)) return this.hooks.toast('Dein Inventar ist voll'); p.fish.pop(); this.gain(c); } else return;
      this.snd.play('swim'); this.builds.sync(this.builder, this.shown()); this.hooks.changed();
    }
    else if (p.type === 'bed' || p.type === 'tent') {
      if (!isNight(this.s.time)) return;
      this.hooks.sleep(() => { const to = nextMorning(this.s.time), dt = to - this.s.time; this.s.time = to; this.grow(dt); this.labour(dt); this.s.needs.warm = 100; this.s.needs.food = Math.max(10, this.s.needs.food - 8); bump(this.s, 'slept'); });
    } else if (p.type === 'telescope') { reveal(this.s, p.x, p.z, 380); this.hint(p.x, p.z, 520); this.hooks.toast('Die Umgebung ist jetzt auf deiner Karte'); this.snd.play('find'); }
    else if (p.type === 'garden') {
      if (!p.crop) { const k = count(this.s.inv, 'carrot') ? 'carrot' : count(this.s.inv, 'pumpkin') ? 'pumpkin' : null; if (!k) return; remove(this.s.inv, { [k]: 1 }); p.crop = k; p.grown = 0; this.snd.play('place'); this.hooks.changed(); }
      else if ((p.grown ?? 0) >= GROW) { const c: Cost = { [p.crop]: harvestOf(p.crop) }; if (!canAdd(this.s.inv, c)) return this.hooks.toast('Dein Inventar ist voll'); p.crop = undefined; p.grown = 0; bump(this.s, 'harvest'); this.snd.play('pick'); this.gain(c); }
      this.builds.syncCrops(this.shown());
    } else if (propDef(p.type).station) return 'craft';
  }
  private openPoi(p: Poi) {
    this.snd.play('lid'); if (p.kind === 'sunken') bump(this.s, 'sunken');
    if (!this.s.poiInv[p.id]) {
      addAll((this.s.poiInv[p.id] = newInv()), poiLoot(p, rng(hash(this.s.seed, p.id, 99))));
    }
    if (p.blueprint >= 0 && !this.s.blueprints.includes(p.blueprint)) { this.s.blueprints.push(p.blueprint); this.hooks.toast(`Neuer Bauplan: ${blueprintName(p.blueprint)}`, undefined, true); this.snd.play('find'); }
    this.hooks.chest(this.s.poiInv[p.id], p.name);
  }
  private hint(x: number, z: number, r: number) { for (const p of this.terrain.pois) if (Math.hypot(p.x - x, p.z - z) < r && !this.s.hinted.includes(p.id)) this.s.hinted.push(p.id); }

  private harvest(n: WNode) {
    const d = rollDrops(n, Math.random);
    if (!canAdd(this.s.inv, d)) { this.hooks.toast('Dein Inventar ist voll'); return; }
    const q = nodeDef(n.type); this.s.gone[n.id] = q.regrow ? this.s.time + 3 * DAY : FOREVER; this.hp.delete(n.id);
    this.view.refresh(n.id.split(',').slice(0, 2).join(','));
    if (q.tool === 'hand') this.snd.play('pick'); else { this.view.fell(n, this.camera.position); this.snd.play(q.tree ? 'fall' : 'crumble'); }
    this.gain(d); this.target = null;
  }
  private strike() {
    const t = this.target; if (!t || t.kind !== 'node') return;
    const q = nodeDef(t.n.type); if (q.tool === 'hand') { this.harvest(t.n); return; }
    if (!t.ok) { this.hooks.toast(t.prompt.split(': ')[1]); this.attack = false; return; }
    const hp = (this.hp.get(t.n.id) ?? q.hp) - DMG[this.tier(q.tool)]; this.snd.play(q.tool === 'axe' ? 'chop' : 'mine'); this.shake = 0.12; this.hooks.swing();
    if (hp <= 0) this.harvest(t.n); else this.hp.set(t.n.id, hp);
  }
  damage(): number { const t = this.target; return t?.kind === 'node' && this.hp.has(t.n.id) ? 1 - this.hp.get(t.n.id)! / nodeDef(t.n.type).hp : 0; }

  // ---- Bauen ----
  setTool(t: Tool | null) { this.putBack(); if (t && this.riding) { this.hooks.toast('Steig zuerst aus dem Boot'); t = null; } const lock = this.toolLock(t); if (lock) { this.hooks.toast(`Erst erforschen (F): ${lock.name}`); t = null; } this.tool = t; this.turn = this.fine = 0; this.angler.stop(); this.ghost = null; this.demo = null; this.buildNote = ''; if (!t || t.kind === 'demolish') this.builds.setGhost(null); }
  toolCost(): Cost { const t = this.tool; return !t || t.kind === 'demolish' || t.kind === 'move' ? {} : t.kind === 'paint' ? (t.color < 0 ? {} : { dye: 1 }) : t.kind === 'piece' ? pieceWorth(t) : propWorth({ ...t, id: 0, x: 0, y: 0, z: 0, yaw: 0 }); }
  /** Drehen in 15-Grad-Schritten, fein in 3-Grad-Schritten. Bauteile am Raster kennen nur ganze Schritte. */
  rotate(d: number, fine: boolean) { const t = this.tool; if (fine && !(t?.kind === 'piece' && t.type !== 'foundation')) this.fine += d; else this.turn += d; }
  /** Alles Aufgestellte außer dem, was gerade getragen wird. */
  private shown(): Prop[] { return this.held ? this.s.props.filter(p => p !== this.held && !this.load.includes(p)) : this.s.props; }
  /** V-Taste: Möbel im Blick sofort aufnehmen, sonst Verschieben ein- oder ausschalten. */
  toggleMove() { if (this.tool?.kind === 'move') return this.setTool(null); this.setTool({ kind: 'move' }); if (!this.tool) return; this.preview(); if (this.demo) this.pickUp(); }
  private pickUp() {
    const p = this.s.props.find(x => x.id === this.demo?.id); if (!p) return;
    this.held = p; this.load = carriedBy(this.s.props, p); this.demo = null; this.turn = this.fine = 0; this.buildNote = '';
    for (const q of [p, ...this.load]) this.boxes.removeRef(`prop:${q.id}`);
    this.snd.play('pick'); this.builds.sync(this.builder, this.shown()); this.hooks.changed();
  }
  /** Abbrechen: alles steht wieder am alten Platz. */
  private putBack() { if (!this.held) return; const all = [this.held, ...this.load]; this.held = null; this.load = []; this.ghost = null; all.forEach(p => this.addPropBoxes(p)); this.builds.sync(this.builder, this.shown()); }
  private setDown(to: Spot) {
    const p = this.held!, from = spot(p), list = [p, ...this.load].map(q => ({ p: q, from: spot(q), to: q === p ? spot(to) : follow(q, from, to) })); for (const q of list) Object.assign(q.p, q.to);
    this.note({ k: 'move', list }); this.putBack(); this.turn = this.fine = 0; this.settle(p); this.view.replant(); this.snd.play('place'); this.hooks.changed();
  }
  /** Macht den Boden unter einem frisch gestellten Möbel frei. */
  private settle(p: Prop) { if (p.y - this.terrain.height(p.x, p.z) < 0.4) { const [w, , d] = PROPS[p.type].size; this.claim(p.x, p.z, Math.max(w, d) / 2 + 0.3); } }
  private preview() {
    const t = this.tool!; const { o, d } = this.ray(), yaw = this.camera.rotation.y; this.ghost = null; this.demo = null; this.buildNote = '';
    if (t.kind === 'demolish') {
      const h = this.hit(7), [k, id] = h?.ref.split(':') ?? [];
      if (k === 'piece') { const p = this.builder.pieces.get(+id)!, c = pose(this.builder.structures.get(p.sid)!, p); this.demo = { kind: 'piece', id: +id }; this.builds.setGhost(BuildView.key(p), c.x, c.y, c.z, c.yaw, false); this.buildNote = `${PIECES[p.type].name} abreißen`; }
      else if (k === 'prop') { const p = this.s.props.find(x => x.id === +id)!; this.demo = { kind: 'prop', id: +id }; this.builds.setGhost(BuildView.propKey(p), p.x, p.y, p.z, p.yaw, false); this.buildNote = `${propDef(p.type).name} abreißen`; }
      else { this.builds.setGhost(null); this.buildNote = 'Schau etwas Gebautes an'; }
      return;
    }
    if (t.kind === 'move' && !this.held) {
      const h = this.hit(7), p = h?.ref.startsWith('prop:') ? this.s.props.find(x => x.id === +h.ref.slice(5)) : undefined;
      if (p) { this.demo = { kind: 'prop', id: p.id }; this.builds.setGhost(`o:${p.type}`, p.x, p.y, p.z, p.yaw, true); this.buildNote = `${propDef(p.type).name} aufnehmen`; }
      else { this.builds.setGhost(null); this.buildNote = 'Schau etwas an, das du verschieben willst'; }
      return;
    }
    const held = this.held, type = held ? held.type : t.kind === 'prop' ? t.type : null, turned = this.turn * (Math.PI / 12) + this.fine * FINE, base = held ? held.yaw : t.kind === 'prop' ? t.yaw : undefined;
    const pay = this.s.creative || has(this.s.inv, this.toolCost()), h = this.hit(7);
    if (t.kind === 'paint') {
      const p = h?.ref.startsWith('piece:') ? this.builder.pieces.get(+h.ref.slice(6)) : undefined, o = h?.ref.startsWith('prop:') ? this.s.props.find(x => x.id === +h.ref.slice(5)) : undefined;
      if (o) {
        const want = t.color < 0 ? undefined : t.color, why = !paintable(o.type) ? `${propDef(o.type).name} lässt sich nicht streichen` : o.color === want ? (want === undefined ? 'Hier ist keine Farbe' : 'Hat schon diese Farbe') : pay ? '' : 'Dir fehlt Farbe';
        this.builds.setGhost(BuildView.propKey(o), o.x, o.y, o.z, o.yaw, !why); if (why) this.buildNote = why; else { this.demo = { kind: 'prop', id: o.id }; this.buildNote = want === undefined ? 'Farbe entfernen' : `${propDef(o.type).name}: ${COLORS[want][0]} streichen`; } return;
      }
      if (!p) { this.builds.setGhost(null); this.buildNote = 'Schau ein Bauteil oder ein Möbel an'; return; }
      const c = pose(this.builder.structures.get(p.sid)!, p), want = t.color < 0 ? undefined : t.color, why = p.mat === 'glass' ? 'Glas lässt sich nicht streichen' : p.color === want ? (want === undefined ? 'Hier ist keine Farbe' : 'Hat schon diese Farbe') : pay ? '' : 'Dir fehlt Farbe';
      this.builds.setGhost(BuildView.key(p), c.x, c.y, c.z, c.yaw, !why); if (why) this.buildNote = why; else { this.demo = { kind: 'piece', id: p.id }; this.buildNote = want === undefined ? 'Farbe entfernen' : `${COLORS[want][0]} streichen`; } return;
    }
    if (type === 'boat') {
      const l = o[1] > 0.1 && d[1] < -0.03 ? -o[1] / d[1] : Infinity, py = (base ?? yaw) + turned; if (l > 14) { this.builds.setGhost(null); this.buildNote = 'Ziele vom Ufer aus aufs Wasser'; return; }
      const x = o[0] + d[0] * l, z = o[2] + d[2] * l, why = this.afloat(x, z, py) ? null : 'Hier ist es zu flach oder zu eng für das Boot'; this.builds.setGhost('o:boat', x, 0, z, py, !why && pay);
      if (why) this.buildNote = why; else if (!pay) this.buildNote = 'Dir fehlen Rohstoffe'; else this.ghost = { prop: 'boat', x, y: 0, z, yaw: py }; return;
    }
    const wet = type ? IN_WATER[type] : undefined;
    if (type && wet) {
      const l = o[1] > 0.1 && d[1] < -0.03 ? -o[1] / d[1] : Infinity, py = (base ?? yaw) + turned; if (l > 14) { this.builds.setGhost(null); this.buildNote = 'Ziele vom Ufer aus aufs Wasser'; return; }
      const x = o[0] + d[0] * l, z = o[2] + d[2] * l, [w, h2, dd] = propDef(type).size, c = Math.cos(py), n = Math.sin(py), deep = -this.terrain.height(x, z), edge = Math.min(...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => -this.terrain.height(x + (a * w * c + b * dd * n) / 2, z + (-a * w * n + b * dd * c) / 2)));
      const why = deep < wet.min || edge < 0.15 ? 'Hier ist es zu flach' : deep > wet.max ? 'Hier ist es zu tief' : this.boxes.overlaps(worldBox([0, h2 / 2, 0, w, h2, dd], x, 0, z, py, '')) ? 'Hier ist nicht genug Platz' : null;
      this.builds.setGhost(`o:${type}`, x, 0, z, py, !why && pay); if (why) this.buildNote = why; else if (!pay) this.buildNote = 'Dir fehlen Rohstoffe'; else this.ghost = { prop: type, x, y: 0, z, yaw: py }; return;
    }
    if (t.kind === 'piece') {
      const key = `p:${t.type}:${t.mat}:0`, s = this.builder.snap(t.type, t.mat, o, d, h?.t ?? 4.5, yaw, this.turn);
      if (s) {
        const c = pose(this.builder.structures.get(s.spec.sid)!, s.spec); this.builds.setGhost(key, c.x, c.y, c.z, c.yaw, !s.why && pay);
        if (s.why) this.buildNote = REFUSAL[s.why]; else if (!pay) this.buildNote = 'Dir fehlen Rohstoffe'; else this.ghost = { spec: s.spec };
        return;
      }
      if (t.type === 'foundation' && h) {
        const f = this.builder.freeStructure(o[0] + d[0] * h.t, o[2] + d[2] * h.t, Math.round(yaw / (Math.PI / 12)) * (Math.PI / 12) + turned), why = this.builder.checkFree(f);
        this.builds.setGhost(key, f.x, f.y, f.z, f.yaw, !why && pay);
        if (why) this.buildNote = REFUSAL[why]; else if (!pay) this.buildNote = 'Dir fehlen Rohstoffe'; else this.ghost = { free: f, mat: t.mat };
        return;
      }
      this.builds.setGhost(null); this.buildNote = this.builder.pieces.size ? 'Ziele auf ein Gebäude, an das es anschließen soll' : 'Setze zuerst ein Fundament'; return;
    }
    if (!h || !type) { this.builds.setGhost(null); this.buildNote = 'Ziele auf den Boden'; return; }
    const D = propDef(type); let x = o[0] + d[0] * h.t, z = o[2] + d[2] * h.t; const hy = o[1] + d[1] * h.t, py = base !== undefined ? base + turned : Math.round(yaw / (Math.PI / 12)) * (Math.PI / 12) + turned;
    let y = this.boxes.floor(x + d[0] * 0.03, z + d[2] * 0.03, hy - 0.35, this.terrain.height(x, z));
    if (h.ref !== 'ground' && y < hy - 0.12) { const l = Math.hypot(d[0], d[2]) || 1, across = Math.abs(d[0] * Math.cos(py) - d[2] * Math.sin(py)) / l, along = Math.abs(d[0] * Math.sin(py) + d[2] * Math.cos(py)) / l, bk = (held ? along * D.size[2] + across * D.size[0] : D.size[2]) / 2 + 0.08; x -= (d[0] / l) * bk; z -= (d[2] / l) * bk; y = this.boxes.floor(x, z, hy - 0.45, this.terrain.height(x, z)); }
    const on = held ? this.load.map(q => ({ q, s: follow(q, held, { x, y, z, yaw: py }) })) : [];
    const why = this.propFits(type, x, y, z, py) ?? (on.some(({ q, s }) => this.crowded(q.type, s.x, s.y, s.z, s.yaw)) ? 'Für die Sachen darauf ist nicht genug Platz' : null);
    this.builds.setGhost(`o:${type}`, x, y, z, py, !why && pay, held ? this.load.map(q => ({ key: `o:${q.type}`, ...follow(q, held, { x: 0, y: 0, z: 0, yaw: 0 }) })) : []);
    if (why) this.buildNote = why; else if (!pay) this.buildNote = 'Dir fehlen Rohstoffe'; else this.ghost = { prop: type, x, y, z, yaw: py };
  }
  private propFits(type: PropType, x: number, y: number, z: number, yaw: number): string | null {
    const [w, , d] = PROPS[type].size, g = this.terrain.height(x, z), r = Math.max(w, d) / 2;
    if (y < 0.15) return 'Hier ist es zu nass';
    if (y - g < 0.3) {
      if (this.solidNear(x, z, r + 0.4)) return REFUSAL.tree;
      const c = Math.cos(yaw), n = Math.sin(yaw), hs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => this.terrain.height(x + (a * w * c + b * d * n) / 2, z + (-a * w * n + b * d * c) / 2));
      if (Math.max(...hs) - Math.min(...hs) > (type === 'lighthouse' ? 1.6 : 0.3 + r * 0.6)) return 'Hier ist es zu schräg';
    }
    return this.crowded(type, x, y, z, yaw) ? 'Hier ist nicht genug Platz' : null;
  }
  private crowded(type: PropType, x: number, y: number, z: number, yaw: number): boolean {
    const [w, h, d] = PROPS[type].size; return type !== 'rug' && type !== 'path' && this.boxes.overlaps(worldBox([0, h / 2 + 0.06, 0, w - 0.1, h - 0.1, d - 0.1], x, y, z, yaw, ''));
  }
  /** Linke Maustaste im Baumodus. */
  act() {
    const t = this.tool; if (!t) return;
    if (t.kind === 'demolish') return this.demolish();
    if (t.kind === 'move' && this.demo) return this.pickUp();
    if (t.kind === 'paint' && this.demo) {
      if (!this.s.creative && !remove(this.s.inv, this.toolCost())) return; const { kind, id } = this.demo, p = kind === 'piece' ? this.builder.pieces.get(id)! : this.s.props.find(x => x.id === id)!; this.note({ k: 'paint', kind, id, old: p.color }); if (t.color < 0) delete p.color; else { p.color = t.color; if (kind === 'piece') bump(this.s, 'painted'); }
      this.demo = null; this.snd.play('swim'); this.builds.sync(this.builder, this.shown()); this.hooks.changed(); return;
    }
    if (!this.ghost) { if (this.buildNote) this.hooks.toast(this.buildNote); this.snd.play('no'); return; }
    const g = this.ghost;
    if (this.held && 'prop' in g) return this.setDown(g);
    if (!this.s.creative && !remove(this.s.inv, this.toolCost())) return;
    if ('prop' in g) {
      const p: Prop = { id: this.builder.nextId++, type: g.prop, x: g.x, y: g.y, z: g.z, yaw: g.yaw }; if (g.prop === 'chest' || g.prop === 'wardrobe') p.inv = newInv(); if (g.prop === 'signpost') p.name = this.signName(g.x, g.z); if (t.kind === 'prop' && t.color !== undefined) p.color = t.color; this.note({ k: 'add', kind: 'prop', id: p.id });
      this.s.props.push(p); this.addPropBoxes(p); this.settle(p);
      bump(this.s, 'built:' + g.prop); if (g.prop === 'lighthouse') this.snd.play('find');
      if (g.prop === 'boat' && this.s.stats['built:boat'] === 1) this.hooks.toast('Steig mit E ein. Fünf ferne Inseln stehen jetzt auf deiner Karte.', undefined, true);
    } else {
      const p = 'spec' in g ? this.builder.place(g.spec) : this.builder.placeFree(g.free, g.mat);
      if (!p) { if (!this.s.creative) addAll(this.s.inv, this.toolCost()); return; }
      if (t.kind === 'piece' && t.color !== undefined) p.color = t.color; this.note({ k: 'add', kind: 'piece', id: p.id }); this.addPieceBoxes(p); bump(this.s, 'built:' + p.type);
      if (p.type === 'foundation') { const c = pose(this.builder.structures.get(p.sid)!, p); this.claim(c.x, c.z, 1.6); }
    }
    this.snd.play('place'); this.builds.sync(this.builder, this.shown()); this.hooks.changed();
  }
  private demolish() { const q = this.demo; if (q && this.takeDown(q.kind, q.id, true)) this.demo = null; }
  /** Baut etwas ab und gibt alle Rohstoffe zurück. false, wenn das gerade nicht geht. */
  private takeDown(kind: 'piece' | 'prop', id: number, log: boolean): boolean {
    const piece = kind === 'piece' ? this.builder.pieces.get(id) : undefined, prop = kind === 'prop' ? this.s.props.find(x => x.id === id) : undefined; if (!piece && !prop) return false;
    if ([prop?.inv, prop?.out].some(v => v && !isEmpty(v))) { this.hooks.toast(`Leere zuerst: ${propDef(prop!.type).name}`); return false; }
    const back: Cost = this.s.creative ? {} : piece ? pieceWorth(piece) : propWorth(prop!); if (!canAdd(this.s.inv, back)) { this.hooks.toast('Dein Inventar ist voll'); return false; }
    if (piece) { const st = this.builder.structures.get(piece.sid)!; this.builder.remove(id); if (log) this.note({ k: 'del', piece, st }); } else { this.s.props.splice(this.s.props.indexOf(prop!), 1); if (log) this.note({ k: 'del', prop: prop! }); }
    this.boxes.removeRef(`${kind}:${id}`); this.snd.play('crumble'); this.gain(back); this.builds.sync(this.builder, this.shown()); return true;
  }
  private note(s: Step) { this.steps.push(s); if (this.steps.length > 60) this.steps.shift(); }
  /** Nimmt den letzten Bauschritt zurück; Rohstoffe werden dabei verrechnet. */
  undo(): void {
    if (this.riding) return this.hooks.toast('Steig zuerst aus dem Boot'); if (this.held) { this.putBack(); this.hooks.changed(); return; }
    const s = this.steps.pop(), no = (why: string) => { this.steps.push(s!); this.hooks.toast(why); this.snd.play('no'); }, pay = (c: Cost) => this.s.creative || remove(this.s.inv, c), name = (kind: 'piece' | 'prop', id: number) => { const p = kind === 'piece' ? this.builder.pieces.get(id) : undefined, o = kind === 'prop' ? this.s.props.find(x => x.id === id) : undefined; return p ? PIECES[p.type].name : o ? propDef(o.type).name : ''; };
    if (!s) return this.hooks.toast('Es gibt nichts zum Zurücknehmen'); let done = '';
    if (s.k === 'add') { const n = name(s.kind, s.id); if (!n) return this.undo(); if (!this.takeDown(s.kind, s.id, false)) { this.steps.push(s); return; } done = `${n} entfernt`; }
    else if (s.k === 'del') {
      const c = 'piece' in s ? pieceWorth(s.piece) : propWorth(s.prop); if (!this.s.creative && !has(this.s.inv, c)) return no('Zum Zurücknehmen fehlen dir Rohstoffe');
      if ('piece' in s) { if (!this.builder.restore(s.piece, s.st)) return this.hooks.toast('Dort ist kein Platz mehr'); this.addPieceBoxes(s.piece); done = `${PIECES[s.piece.type].name} steht wieder`; }
      else { this.s.props.push(s.prop); this.addPropBoxes(s.prop); done = `${propDef(s.prop.type).name} steht wieder`; }
      pay(c);
    } else if (s.k === 'paint') {
      const p = s.kind === 'piece' ? this.builder.pieces.get(s.id) : this.s.props.find(x => x.id === s.id); if (!p) return this.undo();
      if (p.color === undefined ? !pay({ dye: 1 }) : s.old === undefined && !this.s.creative && !canAdd(this.s.inv, { dye: 1 })) return no(p.color === undefined ? 'Dir fehlt Farbe' : 'Dein Inventar ist voll');
      if (p.color !== undefined && s.old === undefined && !this.s.creative) this.gain({ dye: 1 }); if (s.old === undefined) delete p.color; else p.color = s.old; done = 'alte Farbe';
    } else {
      const list = s.list.filter(q => this.s.props.includes(q.p)), p = s.list[0]; if (list[0] !== p || Math.hypot(p.p.x - p.to.x, p.p.z - p.to.z) > 0.01) return this.undo();
      for (const q of list) { this.boxes.removeRef(`prop:${q.p.id}`); Object.assign(q.p, q.from); this.addPropBoxes(q.p); } done = `${propDef(p.p.type).name} steht am alten Platz`;
    }
    this.demo = null; this.ghost = null; this.builds.sync(this.builder, this.shown()); this.view.replant(); this.snd.play('place'); this.hooks.toast(`Zurückgenommen: ${done}`); this.hooks.changed();
  }
  /** Übernimmt Art, Baustoff, Farbe und Richtung von dem, was man anschaut. */
  copy() {
    if (this.held) return; const h = this.hit(7), [k, id] = h?.ref.split(':') ?? [], p = k === 'piece' ? this.builder.pieces.get(+id) : undefined, o = k === 'prop' ? this.s.props.find(x => x.id === +id) : undefined;
    const q = p ?? o; if (!q) return this.hooks.toast('Schau etwas Gebautes an, um es zu kopieren'); const color = this.s.creative || count(this.s.inv, 'dye') ? q.color : undefined;
    this.setTool(p ? { kind: 'piece', type: p.type, mat: p.mat, color } : { kind: 'prop', type: o!.type, color, yaw: o!.yaw }); if (this.tool) this.snd.play('pick'); this.hooks.changed();
  }

  // ---- Reisen ----
  signs(but?: Prop): Prop[] { return this.s.props.filter(p => p.type === 'signpost' && p !== but); }
  /** Vorschlag für die Aufschrift: naher Ort, Zuhause, Insel oder Landschaft. */
  private signName(x: number, z: number): string {
    const poi = this.terrain.pois.filter(p => this.s.found.includes(p.id)).map(p => ({ p, d: Math.hypot(p.x - x, p.z - z) })).filter(q => q.d < 60).sort((a, b) => a.d - b.d)[0]?.p;
    const home = this.s.props.some(p => p.type === 'bed' && Math.hypot(p.x - x, p.z - z) < 30), base = home ? 'Zuhause' : poi?.name ?? this.terrain.islandAt(x, z)?.name ?? BIOME_NAME[this.terrain.biome(x, z)], used = new Set(this.signs().map(p => p.name));
    let n = base; for (let i = 2; used.has(n); i++) n = `${base} ${i}`; return n;
  }
  /** Stellt den Spieler neben einen Wegweiser, möglichst mit Blick darauf. */
  travelTo(to: Prop) {
    this.setTool(null); this.angler.stop(); const q = this.s.player; let at: { x: number; y: number; z: number } | null = null;
    for (let r = 1.5; r < 5 && !at; r += 0.5) for (let i = 0; i < 16 && !at; i++) {
      const a = to.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), x = to.x + Math.sin(a) * r, z = to.z + Math.cos(a) * r, y = this.boxes.floor(x, z, to.y + 0.3, this.terrain.height(x, z));
      if (Math.abs(y - to.y) > 1.2 || y < -0.6 || this.solidNear(x, z, 0.8) || this.boxes.ceiling(x, z, y) < y + HEIGHT) continue; const [px, pz] = this.boxes.push(x, z, y); if (Math.hypot(px - x, pz - z) < 0.05) at = { x, y, z };
    }
    Object.assign(q, at ?? { x: to.x, y: to.y + 2.3, z: to.z }); q.yaw = Math.atan2(q.x - to.x, q.z - to.z); q.pitch = 0; this.vel.set(0, 0, 0); this.camY = q.y; this.swimming = this.diving = false; this.air = 1; this.grounded = true; this.target = null; bump(this.s, 'travel'); reveal(this.s, q.x, q.z, 95);
  }

  private grow(dt: number) {
    for (const p of this.s.props) if (p.type === 'garden' && p.crop) p.grown = Math.min(GROW, (p.grown ?? 0) + dt * (this.s.props.some(w => (w.type === 'well' && Math.hypot(w.x - p.x, w.z - p.z) < 12) || (w.type === 'sprinkler' && Math.hypot(w.x - p.x, w.z - p.z) < WATERED)) ? 2 : 1));
    this.builds.syncCrops(this.shown());
  }
  machineText(p: Prop) { return status(p, this.world).text; }
  /** Sicht der Maschinen auf die Insel. */
  private get world(): World { const g = this; return { get props() { return g.shown(); }, creative: this.s.creative, gather: m => gather(m, this.field, this.s.time, Math.random, k => this.stale.add(k)) }; }
  private stale = new Set<string>();
  /** Netze und Maschinen arbeiten dt Sekunden, egal wo der Spieler ist. */
  private labour(dt: number) {
    const s = this.s, w = this.world, p = s.player; let fish = false; this.builds.busy.clear();
    for (const m of this.shown()) {
      if (m.type === 'net') {
        const every = NET_SECS * (knows(s, 'fishing') ? 0.7 : 1); m.fish ??= []; if (m.fish.length >= NET) { m.work = 0; continue; } m.work = (m.work ?? 0) + dt;
        for (; m.work >= every && m.fish.length < NET; m.work -= every) { const c = netCatch(this.terrain.water(m.x, m.z), Math.random); m.fish.push(c.id); record(s.fish, c.id, c.cm); bump(s, 'fish'); fish = true; }
      } else if (MACHINES[m.type]) {
        if (m.type === 'sprinkler' && reapFor(m, w.props)) { bump(s, 'harvest'); this.builds.syncCrops(this.shown()); }
        const n = drive(m, dt, w); if (n) bump(s, 'machine', n); if (!status(m, w).run) continue; this.builds.busy.add(m.id);
        if (m.type === 'sawmill' && this.real > this.sawT && Math.hypot(m.x - p.x, m.z - p.z) < 14) { this.sawT = this.real + 2.5; this.snd.play('saw'); }
      }
    }
    this.stale.forEach(k => this.view.refresh(k)); this.stale.clear(); if (fish) this.builds.sync(this.builder, this.shown());
  }

  // ---- Ablauf ----
  look(dx: number, dy: number) {
    const p = this.s.player, k = 0.0022 * this.settings.mouse;
    p.yaw -= dx * k; p.pitch = Math.max(-1.54, Math.min(1.54, p.pitch - dy * k));
  }
  private move(dt: number) {
    if (this.riding) return this.moveBoat(dt);
    const p = this.s.player, K = this.keys, f = (K.has('KeyW') ? 1 : 0) - (K.has('KeyS') ? 1 : 0), r = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), l = Math.hypot(f, r) || 1;
    const run = K.has('ShiftLeft') && f > 0 && (this.s.creative || !weak(this.s.needs)), sp = (this.swimming ? 2.9 : run ? (knows(this.s, 'step') ? 8.5 : 7.4) : 4.4) * (this.s.creative ? 1.25 : speedFactor(this.s.needs));
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw); let wx = ((-sin * f + cos * r) / l) * sp, wz = ((-cos * f - sin * r) / l) * sp;
    if (this.diving) { const k = Math.cos(p.pitch); wx *= k; wz *= k; }
    if (!this.swimming && (wx || wz)) { const up = (this.terrain.height(p.x + wx / sp, p.z + wz / sp) - this.terrain.height(p.x, p.z)); if (up > 0.8 && this.grounded) { const q = 1 / (1 + (up - 0.8) * 1.6); wx *= q; wz *= q; } }
    const acc = this.grounded || this.swimming ? 12 : 3.5; this.vel.x += (wx - this.vel.x) * Math.min(1, acc * dt); this.vel.z += (wz - this.vel.z) * Math.min(1, acc * dt);
    const dist = Math.hypot(this.vel.x, this.vel.z) * dt, n = Math.max(1, Math.ceil(dist / 0.15)), px = p.x, pz = p.z;
    for (let i = 0; i < n; i++) {
      let x = p.x + (this.vel.x * dt) / n, z = p.z + (this.vel.z * dt) / n;
      for (const q of this.field.near(x, z, 3)) { const s = nodeDef(q.type).solid * q.s; if (!s || p.y > q.y + nodeDef(q.type).h * q.s) continue; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz) || 0.01, m = s + RADIUS; if (d < m) { x = q.x + (dx / d) * m; z = q.z + (dz / d) * m; } }
      [x, z] = this.boxes.push(x, z, p.y); const R = Math.hypot(x, z); if (R > SAIL) { x *= SAIL / R; z *= SAIL / R; } p.x = x; p.z = z;
    }
    const floor = this.boxes.floor(p.x, p.z, p.y, this.terrain.height(p.x, p.z)), was = this.swimming;
    this.swimming = floor < -1.3 && p.y < -0.95; if (this.swimming && !was && this.vel.y < -3) this.snd.play('splash');
    if (!this.swimming) this.diving = false; else if (!this.diving && K.has('ShiftLeft') && floor < -2.2 && !this.spent) { this.diving = true; this.snd.play('splash'); }
    if (this.diving) {
      const up = (K.has('Space') ? 1 : 0) - (K.has('ShiftLeft') ? 1 : 0), aim = this.spent ? 4 : up * 3 + f * sp * Math.sin(p.pitch) || 0.25;
      this.vel.y += (aim - this.vel.y) * Math.min(1, dt * 5); const c = this.boxes.ceiling(p.x, p.z, p.y); p.y = Math.max(floor, Math.min(p.y + this.vel.y * dt, c - HEIGHT)); this.grounded = false;
      if (p.y >= -1.28) { p.y = -1.28; this.vel.y = 0; this.diving = false; }
    } else if (this.swimming) {
      const goal = -1.28 + Math.sin(this.real * 1.6) * 0.05; this.vel.y += (goal - p.y) * dt * 22; this.vel.y *= Math.exp(-dt * 5); if (K.has('Space') && p.y > -1.5) this.vel.y = 5.6; p.y += this.vel.y * dt; this.grounded = false;
      p.y = Math.max(p.y, floor);
    } else {
      if (this.grounded && K.has('Space')) { this.vel.y = 6.3; this.grounded = false; }
      this.vel.y -= 17 * dt; let y = p.y + this.vel.y * dt;
      if (this.vel.y > 0) { const c = this.boxes.ceiling(p.x, p.z, p.y); if (y + HEIGHT > c) { y = Math.max(p.y, c - HEIGHT); this.vel.y = 0; } }
      if (y <= floor || (this.grounded && y - floor < 0.5 && this.vel.y <= 0)) { if (!this.grounded && this.vel.y < -4) this.snd.step(this.surface()); y = floor; this.vel.y = 0; this.grounded = true; } else this.grounded = false;
      p.y = y;
    }
    const moved = Math.hypot(p.x - px, p.z - pz), old = this.bob; if (this.grounded || this.swimming) this.bob += moved * (run ? 0.42 : 0.55);
    if (Math.floor(old) !== Math.floor(this.bob)) { if (this.diving) this.snd.play('bubble'); else if (this.swimming) this.snd.play('swim'); else this.snd.step(this.surface()); }
  }
  private surface(): 'grass' | 'sand' | 'wood' | 'stone' | 'snow' {
    const p = this.s.player, g = this.terrain.height(p.x, p.z);
    if (p.y > g + 0.05) { const h = this.boxes.ray([p.x, p.y + 0.3, p.z], [0, -1, 0], 0.6); const q = h?.ref.startsWith('piece') ? this.builder.pieces.get(+h.ref.slice(6)) : null; return q?.mat === 'wood' ? 'wood' : 'stone'; }
    const isle = this.terrain.islandAt(p.x, p.z)?.theme; if (isle === 'ice') return 'snow'; if (isle === 'volcano') return 'stone';
    return g > SNOW - 3 ? 'snow' : g < 2.3 ? 'sand' : 'grass';
  }

  frame(dt: number, active: boolean, running: boolean) {
    const s = this.s, p = s.player; this.real += dt; wind.value = this.real;
    if (this.title) return this.titleFrame(dt);
    if (running) {
      s.time += dt; s.played += dt; this.slow += dt;
      if (active) this.move(dt); else { const k = new Set(this.keys); this.keys.clear(); this.move(dt); k.forEach(x => this.keys.add(x)); }
      this.weather = weather(s.seed, s.time); const under = p.y + EYE < -0.05 && !this.riding;
      this.air = s.creative ? 1 : breathe(this.air, under, dt, airSecs(s.worn)); if (this.air <= 0 && !this.spent) { this.spent = true; this.hooks.toast('Dir geht die Luft aus. Du tauchst auf.'); } else if (!under && this.air > 0.2) this.spent = false;
      if (this.swimming && !this.diving && !s.stats.divetip && this.terrain.height(p.x, p.z) < -3) { s.stats.divetip = 1; this.hooks.toast('Umschalt taucht ab, Leertaste taucht auf', undefined, true); }
      if (this.slow > 0.5) { this.second(this.slow); this.slow = 0; }
    }
    this.camY += (p.y - this.camY) * (this.grounded ? Math.min(1, dt * 18) : 1); if (Math.abs(this.camY - p.y) > 1.2) this.camY = p.y;
    const b = this.settings.bob ? Math.sin(this.bob * Math.PI) : 0; this.shake = Math.max(0, this.shake - dt);
    this.camera.position.set(p.x, this.camY + EYE + Math.abs(b) * 0.045, p.z); this.camera.rotation.set(p.pitch + this.shake * 0.06, p.yaw, 0); this.camera.updateMatrixWorld();
    if (active) {
      this.target = this.tool || this.angler.active ? null : this.findTarget();
      if (this.tool) this.preview();
      if (this.swingT > 0) this.swingT -= dt; else if (this.attack && !this.tool) { const t = this.target; if (t?.kind === 'node') { this.swingT = 0.46; this.strike(); } }
    } else this.target = null;
    this.updateHand(); if (active) this.angler.update(dt, this.attack);
    const hand = s.inv[this.hot], under = this.camera.position.y < -0.05, torch = (under ? hasHelmet(s.worn) : hand && item(hand.id).light && !this.tool) ? this.camera.localToWorld(V(0.1, 0.35, 0.5)) : null; // hinter dem Kopf, damit die Fackel selbst nicht überstrahlt
    this.render(dt, this.camera.position, torch); this.sea.update(dt, this.camera.position, under);
    this.view.update(p.x, p.z, 2);
    if (running) this.animals.update(dt, this.real, this.camera.position, this.sky.night, this.weather.rain);
    this.snd.ambience(dt, { night: this.sky.night, rain: this.weather.rain * (under ? 0 : this.sheltered ? 0.35 : 1), sea: under ? 1.4 : Math.max(0, 1 - Math.max(0, p.y - 1) / 9), high: Math.min(1, p.y / 80), forest: !under && ['forest', 'autumn', 'pine', 'meadow', 'blossom', 'tropic', 'fungus'].includes(this.terrain.biome(p.x, p.z)), fire: this.climate.fire });
  }
  private render(dt: number, c: THREE.Vector3, torch: THREE.Vector3 | null) {
    this.view.animate(dt, c); this.sky.update(this.s.time, this.weather, c, this.settings.view, dt, this.real, c.y > SNOW - 8 || this.terrain.islandAt(c.x, c.z)?.theme === 'ice', this.sheltered || c.y < 0, Math.max(0, -c.y - 0.05)); this.builds.updateLights(this.shown(), c, this.real, this.sky.night, torch);
  }
  private titleFrame(dt: number) {
    const p = this.terrain.pois.find(x => x.kind === 'tower')!, a = this.real * 0.025 + 0.6; const x = p.x + Math.cos(a) * 46, z = p.z + Math.sin(a) * 46, y = Math.max(p.y + 13, this.terrain.height(x, z) + 7);
    this.camera.position.set(x, y, z); this.camera.lookAt(p.x, p.y + 9, p.z); this.camera.updateMatrixWorld(); this.render(dt, this.camera.position, null); this.view.update(x, z, 2); this.animals.update(dt, this.real, V(p.x, p.y, p.z), 0, 0);
  }
  private second(dt: number) {
    const s = this.s, p = s.player; this.sheltered = this.boxes.covered(p.x, p.y + 0.6, p.z);
    this.climate.fire = s.props.some(x => propDef(x.type).warm && Math.hypot(x.x - p.x, x.y - p.y, x.z - p.z) < 5.5); const high = p.y > SNOW - 4, isle = this.terrain.islandAt(p.x, p.z), snow = high || (isle?.theme === 'ice' && p.y > 0.6); this.snowy = snow || (isle?.theme === 'ice');
    if (isle?.theme === 'volcano' && Math.hypot(isle.x - p.x, isle.z - p.z) < isle.r * 0.2) this.climate.fire = true;
    if (!s.creative) {
      const was = weak(s.needs); tick(s.needs, { night: isNight(s.time), rain: this.weather.rain, snow, roof: this.sheltered, fire: this.climate.fire, swim: this.swimming, wear: warmthOf(s.worn) }, dt);
      if (!was && weak(s.needs)) this.hooks.toast(s.needs.food <= 0 ? 'Du hast Hunger und wirst langsamer. Iss etwas.' : 'Dir ist kalt und du wirst langsamer. Such ein Feuer.');
    }
    if (high) s.stats.snow = 1;
    if (isle && !this.riding && this.terrain.height(p.x, p.z) > 0.3) {
      const k = 'isle' + this.terrain.islands.indexOf(isle);
      if (!s.stats[k]) { s.stats[k] = 1; bump(s, 'isles'); reveal(s, p.x, p.z, 170); const m = this.terrain.pois[MAIN_POIS + this.terrain.islands.indexOf(isle) * 2]; if (!s.hinted.includes(m.id)) s.hinted.push(m.id); this.hooks.toast(`Neue Insel: ${isle.name}`, undefined, true); this.snd.play('find'); }
    }
    this.grow(dt); this.labour(dt); this.cropT += dt; if (this.cropT > 5) { this.cropT = 0; this.field.regrow(s.time).forEach(k => this.view.refresh(k)); }
    reveal(s, p.x, p.z, (this.riding ? 160 : 95) * (knows(s, 'sight') ? 1.6 : 1));
    for (const q of this.terrain.pois) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < 26 && !s.found.includes(q.id)) { s.found.push(q.id); this.hooks.toast(`Entdeckt: ${q.name}`, undefined, true); this.snd.play('find'); }
      if (q.kind === 'tower' && d < 5 && p.y > q.y + 9 && !s.stats['view' + q.id]) { s.stats['view' + q.id] = 1; reveal(s, q.x, q.z, 330); this.hint(q.x, q.z, 750); this.hooks.toast('Von hier oben siehst du weitere Orte. Schau auf die Karte.', undefined, true); }
    }
    for (const g of updateGoals(s)) { this.hooks.toast(`Geschafft: ${g.title}`, undefined, true); this.snd.play('goal'); }
    if (!s.creative) { const can = RESEARCH.some(r => canStudy(s, r)); if (can && !this.canLearn) this.hooks.toast('Du kannst etwas Neues erforschen (F)'); this.canLearn = can; }
    this.hooks.changed();
  }
  private updateHand() {
    let key = ''; const t = this.target, h = this.s.inv[this.hot], show = this.angler.show, rod = !show && h?.id === 'rod';
    if (show && !this.tool) key = show.id; else if (!this.tool) { if (t?.kind === 'node' && nodeDef(t.n.type).tool !== 'hand' && t.ok) { const k = nodeDef(t.n.type).tool as 'axe' | 'pick'; key = `${k}${this.tier(k)}`; } else if (h) key = h.id; }
    if (key !== this.handKey) {
      this.handKey = key; this.hand.clear();
      if (key) { let g = handGeos.get(key); if (!g) handGeos.set(key, (g = build(itemParts(key as ItemId)))); for (const k of ['solid', 'glass', 'glow'] as const) if (g[k]) this.hand.add(new THREE.Mesh(g[k]!, MATS[k])); }
    }
    const tool = /^(axe|pick|torch|rod)/.test(key), sw = this.swingT > 0 ? Math.sin(Math.sqrt(1 - this.swingT / 0.46) * Math.PI) : 0, w = this.settings.bob ? Math.sin(this.bob * Math.PI) * 0.012 : 0;
    this.hand.position.set((tool ? 0.36 : 0.44) - sw * 0.12, (tool ? -0.3 : -0.36) + w - sw * 0.05, (tool ? -0.72 : -0.62) - sw * 0.1); this.hand.rotation.set(tool ? -0.25 - sw * 1.1 : 0.2, key.startsWith('axe') ? 2 : key.startsWith('pick') ? 2.1 : 0.4, tool ? 0.05 : 0); this.hand.scale.setScalar(tool ? 0.42 : 0.12);
    if (rod && key === 'rod') { const q = this.angler.reel, pull = q ? 0.25 + q.tension * 0.35 + (q.pulling ? Math.sin(this.real * 30) * 0.02 : 0) : 0; this.hand.position.set(0.3, -0.42 + w, -0.55); this.hand.rotation.set(-0.85 - sw * 0.5 + pull, 0, 0.1); }
    else if (show && key === show.id) { const k = Math.min(1, (2.4 - show.t) * 4, show.t * 4); this.hand.position.set(0, -0.42 + 0.22 * k, -0.85); this.hand.rotation.set(0.1, Math.sin(this.real * 2) * 0.25, 0.12); this.hand.scale.setScalar(0.32); }
  }
}
export { HOTBAR };
