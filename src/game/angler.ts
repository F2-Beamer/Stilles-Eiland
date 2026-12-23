import * as THREE from 'three';
import type { Game } from './game';
import { bite, isFish, newReel, record, reel, waitTime, type Catch, type Reel } from '../core/fishing';
import { knows } from '../core/research';
import { bump } from '../core/state';
import { isNight } from '../core/time';
import { item, type ItemId } from '../core/items';
import { canAdd } from '../core/inventory';
import type { Water } from '../core/terrain';
import { build, MATS } from '../render/geo';

const REACH = 17, POINTS = 14, BITE = 1.7;
/** Ablauf beim Angeln: auswerfen, warten, anschlagen, einholen. */
export class Angler {
  readonly group = new THREE.Group();
  phase: 'idle' | 'wait' | 'bite' | 'reel' = 'idle'; reel: Reel | null = null;
  /** Frischer Fang, der kurz in der Hand gezeigt wird. */
  show: { id: ItemId; t: number } | null = null;
  private at = { x: 0, z: 0 }; private from = { x: 0, z: 0 }; private water: Water = 'coast'; private t = 0; private nib = 0; private wave = 1; private tick = 0; private fish: Catch | null = null;
  private bob = new THREE.Mesh(build([{ s: 'ball', p: [0, 0.05, 0], d: [0.2, 0.2, 0.2], c: 0xe0482f }, { s: 'ball', p: [0, -0.03, 0], d: [0.19, 0.16, 0.19], c: 0xffffff }, { s: 'cyl', p: [0, 0.2, 0], d: [0.03, 0.18, 0.03], c: 0xffffff }]).solid!, MATS.solid);
  private line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
  private ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  constructor(private g: Game) { this.line.frustumCulled = false; this.ring.renderOrder = 3; this.group.add(this.bob, this.line, this.ring); this.group.visible = false; }
  get active() { return this.phase !== 'idle'; }
  private get rod() { return this.g.s.inv[this.g.hot]?.id === 'rod'; }

  /** Linksklick. true, wenn die Angel ihn verwendet hat. */
  click(): boolean {
    const g = this.g;
    if (this.phase === 'reel') return true;
    if (this.phase === 'bite') { this.phase = 'reel'; this.reel = newReel(this.fish!.pull); g.snd.play('reel'); return true; }
    if (this.phase === 'wait') { this.stop(); g.snd.play('reel'); return true; }
    if (!this.rod || g.target?.kind === 'node') return false;
    if (g.swimming) { g.hooks.toast('Im Wasser kannst du nicht angeln'); return true; }
    const { o, d } = g.ray(), l = d[1] < -0.02 ? -o[1] / d[1] : Infinity, x = o[0] + d[0] * l, z = o[2] + d[2] * l;
    const no = l === Infinity ? 'Ziele aufs Wasser' : l > REACH ? 'So weit kannst du nicht auswerfen' : l < 1.5 || g.terrain.height(x, z) > -0.5 ? 'Hier ist kein tiefes Wasser' : g.hit(l - 0.2) ? 'Da ist etwas im Weg' : '';
    if (no) { g.hooks.toast(no); g.snd.play('no'); return true; }
    this.at = { x, z }; this.from = { x: g.s.player.x, z: g.s.player.z }; this.water = g.terrain.water(x, z); this.show = null; this.group.visible = true; this.wait(); g.snd.play('cast'); this.wave = 0; g.swing(); return true;
  }
  private wait() { this.phase = 'wait'; this.reel = null; this.fish = null; this.t = waitTime(this.g.weather.rain, knows(this.g.s, 'fishing'), Math.random); this.nib = 1 + Math.random() * 2; }
  stop() { this.phase = 'idle'; this.reel = null; this.fish = null; this.group.visible = false; }
  note(): string {
    if (this.phase === 'wait') return 'Warte, bis der Schwimmer untertaucht';
    if (this.phase === 'bite') return 'Biss! Jetzt klicken und halten';
    return this.reel?.pulling ? 'Er zieht! Loslassen' : 'Maustaste halten und einholen';
  }
  private land() {
    const g = this.g, c = this.fish!; this.stop(); g.attack = false; if (!canAdd(g.s.inv, { [c.id]: 1 })) return g.hooks.toast('Dein Inventar ist voll. Der Fang schwimmt davon.');
    this.show = { id: c.id, t: 2.4 }; g.snd.play('splash');
    if (isFish(c.id)) {
      const r = record(g.s.fish, c.id, c.cm); bump(g.s, 'fish'); g.snd.play(r ? 'find' : 'goal');
      g.hooks.toast(`${item(c.id).name}, ${c.cm} cm${r === 'new' ? '. Neu in deinem Fischbuch!' : r === 'best' ? '. Dein größter bisher!' : ''}`, c.id, true);
    } else g.hooks.toast(`Kein Fisch, aber: ${item(c.id).name}`, c.id, true);
    g.gain({ [c.id]: 1 });
  }
  update(dt: number, hold: boolean) {
    const g = this.g, p = g.s.player; if (this.show && (this.show.t -= dt) <= 0) this.show = null;
    if (!this.active) return;
    if (!this.rod || g.tool || g.swimming || Math.hypot(p.x - this.from.x, p.z - this.from.z) > 3) return this.stop();
    this.t -= dt; this.wave += dt * 0.9; let y = Math.sin(g.real * 2.1) * 0.03, { x, z } = this.at;
    if (this.phase === 'wait') {
      if ((this.nib -= dt) < 0) { this.nib = 1.5 + Math.random() * 3; this.wave = 0; }
      if (this.t <= 0) { this.fish = bite(this.water, isNight(g.s.time), Math.random); this.phase = 'bite'; this.t = BITE; this.wave = 0; g.snd.play('bite'); }
    } else if (this.phase === 'bite') {
      y = -0.22 + Math.sin(g.real * 21) * 0.07; if (this.wave > 0.45) this.wave = 0;
      if (this.t <= 0) { this.wait(); g.hooks.toast('Zu spät, der Fisch ist weg'); }
    } else {
      const q = this.reel!, end = reel(q, dt, hold), k = Math.max(0, Math.min(0.75, (q.progress - 0.2) * 0.95));
      if (hold && (this.tick -= dt) < 0) { this.tick = q.pulling ? 0.16 : 0.09; g.snd.play('reel'); }
      if (end === 'won') return this.land();
      if (end) { this.stop(); g.attack = false; g.snd.play(end === 'snapped' ? 'snap' : 'no'); return g.hooks.toast(end === 'snapped' ? 'Die Leine ist gerissen. Lass los, wenn der Fisch zieht.' : 'Der Fisch ist entkommen'); }
      const side = Math.sin(q.t * 2.3) * (q.pulling ? 1.1 : 0.5) * (1 - k); x += (p.x - x) * k + Math.cos(p.yaw) * side; z += (p.z - z) * k - Math.sin(p.yaw) * side; y = Math.max(-0.12 + Math.sin(g.real * 17) * 0.05, g.terrain.height(x, z) + 0.05); if (this.wave > 0.5) this.wave = 0;
    }
    this.bob.position.set(x, y, z);
    const w = Math.min(1, this.wave); this.ring.position.set(x, 0.04, z); this.ring.scale.setScalar(0.15 + w * 0.9); (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - w);
    g.hand.updateWorldMatrix(true, false); const tip = g.hand.localToWorld(new THREE.Vector3(...ROD_TIP)), a = this.line.geometry.attributes.position as THREE.BufferAttribute, sag = this.phase === 'reel' ? 0.25 * (1 - this.reel!.tension) : 0.4;
    for (let i = 0; i < POINTS; i++) { const f = i / (POINTS - 1); a.setXYZ(i, tip.x + (x - tip.x) * f, Math.max(0.02 + Math.min(0, y), tip.y + (y + 0.25 - tip.y) * f - Math.sin(f * Math.PI) * sag), tip.z + (z - tip.z) * f); } a.needsUpdate = true;
  }
}
/** Spitze der Angel im Modell der Hand. */
export const ROD_TIP: [number, number, number] = [0, 2.62, 0];
