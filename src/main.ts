import * as THREE from 'three';
import './ui/style.css';
import { Game, HOTBAR, type Hooks } from './game/game';
import { Sound } from './game/audio';
import { loadSettings, saveSettings, type Settings } from './game/settings';
import { newState, parse, type GameState } from './core/state';
import { renderIcons } from './render/icons';
import { Post } from './render/post';
import { MATS } from './render/geo';
import { QUALITY } from './render/world';
import { UI, type Panel, type Slot } from './ui/ui';

interface Api { read(slot: number): Promise<{ main: string | null; backup: string | null }>; write(slot: number, json: string): Promise<void>; remove(slot: number): Promise<void>; fullscreen(on: boolean): void; quit(): void; onClose(cb: () => Promise<void>): void }
declare global { interface Window { eiland?: Api; __game?: () => Game | null } }
/** Im Browser (nur Entwicklung) landen Spielstände im lokalen Speicher. */
const api: Api = window.eiland ?? {
  read: async s => ({ main: localStorage.getItem('slot' + s), backup: null }), write: async (s, j) => localStorage.setItem('slot' + s, j), remove: async s => localStorage.removeItem('slot' + s),
  fullscreen: on => { void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {}); }, quit: () => location.reload(), onClose: () => {},
};

const canvas = document.querySelector<HTMLCanvasElement>('#view')!, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9; const post = new Post(renderer);
let settings: Settings = loadSettings(), game: Game | null = null, titleGame: Game | null = null, slot = 0, busy = true, saveT = 0;
const snd = new Sound(); snd.volume(settings.volume, settings.music);
const nextFrame = () => new Promise<void>(r => requestAnimationFrame(() => setTimeout(r)));

const lock = () => { try { const p = canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* Fenster ohne Fokus */ } };
const open = (p: Panel) => { game?.keys.clear(); if (game) game.attack = false; ui.open(p); document.exitPointerLock(); };
const resume = () => { if (!game) { ui.close(); return; } ui.close(); game.hooksChanged(); lock(); };

async function save(note = false): Promise<boolean> {
  if (!game) return true;
  try { await api.write(slot, game.snapshot()); if (note) ui.toast('Gespeichert'); saveT = 0; return true; }
  catch (e) { console.error(e); ui.toast('Speichern hat nicht geklappt. Prüfe, ob die Festplatte voll ist.', undefined, true); saveT = 60; return false; }
}
async function readSlot(i: number): Promise<Slot & { fromBackup: boolean }> {
  const f = await api.read(i);
  for (const k of ['main', 'backup'] as const) if (f[k]) try { return { i, state: parse(f[k]!), broken: false, fromBackup: k === 'backup' }; } catch { /* nächste Fassung versuchen */ }
  return { i, state: null, broken: !!(f.main || f.backup), fromBackup: false };
}
async function showMenu(notice = '') {
  busy = true; document.exitPointerLock(); const old = game; game = null; ui.game = null; old?.dispose();
  if (!titleGame) { ui.loading('Die Insel erwacht', 0.3); await nextFrame(); const s = newState('', 4242, true); s.time = 1200 * (18.6 / 24); titleGame = new Game(s, settings, hooks, snd, true); await fill(titleGame, 'Die Insel erwacht'); }
  ui.menu(await Promise.all([1, 2, 3].map(readSlot)), notice); busy = false;
}
async function fill(g: Game, text: string) {
  g.frame(0.001, false, false); const p = g.title ? g.camera.position : g.s.player, first = g.view.update(p.x, p.z, 0) || 1;
  for (let left = first; left > 0;) { left = g.view.update(p.x, p.z, 12); ui.loading(text, 0.3 + 0.7 * (1 - left / first)); await nextFrame(); }
  resize(); post.warm(g.scene, g.camera);
}
async function begin(i: number, s: GameState, notice = '') {
  busy = true; snd.start(); ui.loading('Deine Insel entsteht', 0.1); await nextFrame(); await nextFrame();
  titleGame?.dispose(); titleGame = null; slot = i; const g = new Game(s, settings, hooks, snd); await fill(g, 'Deine Insel entsteht');
  game = g; ui.play(g); busy = false; await save(); if (notice) ui.toast(notice, undefined, true); lock();
}

const hooks: Hooks = {
  toast: (t, i, b) => ui.toast(t, i, b), changed: () => ui.refresh(), swing: () => ui.swing(), travel: p => { game?.keys.clear(); if (game) game.attack = false; ui.openTravel(p); document.exitPointerLock(); },
  chest: (inv, t, m) => { game?.keys.clear(); if (game) game.attack = false; ui.openChest(inv, t, m); document.exitPointerLock(); },
  sleep: mid => { busy = true; ui.fade(() => { mid(); void save(); }, () => { busy = false; ui.toast('Guten Morgen. Du bist ausgeruht.', undefined, true); }); },
};
const ui = new UI(renderIcons(), {
  start: (i, name, seed, creative) => void begin(i, newState(name, seed ?? Math.floor(Math.random() * 1e9), creative)),
  load: i => void readSlot(i).then(s => { if (s.state) void begin(i, s.state, s.fromBackup ? 'Der Spielstand war beschädigt. Die letzte Sicherung wurde geladen.' : ''); else void showMenu('Dieser Spielstand lässt sich nicht lesen.'); }),
  remove: i => void api.remove(i).then(() => showMenu()),
  travel: to => {
    const g = game; if (!g) return; busy = true; ui.close(); lock();
    ui.fade(async () => { g.travelTo(to); g.frame(0.001, false, false); while (g.view.update(g.s.player.x, g.s.player.z, 14) > 0) await nextFrame(); }, () => { busy = false; g.hooksChanged(); ui.toast(to.name ?? 'Wegweiser', undefined, true); });
  },
  resume, save: () => void save(true), toMenu: () => void save().then(ok => { if (ok) void showMenu(); }), quit: () => void save().then(ok => { if (ok) api.quit(); }),
  settings: s => { const full = s.fullscreen !== settings.fullscreen; settings = s; saveSettings(s); snd.start(); snd.volume(s.volume, s.music); (game ?? titleGame)?.applySettings(s); resize(); if (full) api.fullscreen(s.fullscreen); },
}, snd, settings);

MATS.glow.color.setScalar(1.65);
function resize() {
  document.documentElement.style.setProperty('--z', String(Math.max(0.85, Math.min(2.2, Math.min(innerHeight / 900, innerWidth / 1280)))));
  renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[settings.quality].ratio)); renderer.setSize(innerWidth, innerHeight, false); post.on = settings.quality !== 'low'; post.size();
  for (const g of [game, titleGame]) if (g) { g.camera.aspect = innerWidth / innerHeight; g.camera.updateProjectionMatrix(); }
}
addEventListener('resize', resize);

const playing = () => !!game && !busy && !ui.panel;
addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement && ui.panel !== 'settings') { if (ui.panel === 'travel' && (e.code === 'Enter' || e.code === 'Escape')) e.target.blur(); return; }
  if (['Tab', 'Space', 'F1', 'F5'].includes(e.code) || (e.ctrlKey && ['KeyR', 'KeyW', 'KeyS'].includes(e.code))) if (game) e.preventDefault();
  if (e.code === 'F11') { e.preventDefault(); if (!e.repeat) { settings = { ...settings, fullscreen: !settings.fullscreen }; ui.settings = settings; saveSettings(settings); api.fullscreen(settings.fullscreen); } return; }
  if (e.repeat) return;
  if (ui.panel === 'settings') { if (e.code === 'Escape') ui.leaveSettings(); return; }
  if (!game || busy) return;
  const toggle: Record<string, Panel> = { Tab: 'inv', KeyI: 'inv', KeyB: 'build', KeyM: 'map', KeyJ: 'journal', KeyF: 'research' };
  if (ui.panel) { if (e.code === 'Escape' || (toggle[e.code] && (toggle[e.code] === ui.panel || ui.panel === 'chest')) || (e.code === 'KeyE' && (ui.panel === 'chest' || ui.panel === 'inv' || ui.panel === 'travel'))) resume(); else if (toggle[e.code] && ui.panel !== 'pause') open(toggle[e.code]); return; }
  if (toggle[e.code]) return open(toggle[e.code]);
  if (e.code === 'Escape') { if (game.tool) game.setTool(null); else open('pause'); ui.refresh(); return; }
  if (e.code === 'KeyE') { if (game.interact() === 'craft') open('inv'); return; }
  if (e.code === 'KeyR' && game.tool) { game.rotate(1, e.shiftKey); return; }
  // Nach der Beschriftung der Taste, denn auf deutschen Tastaturen liegen Y und Z anders.
  if (e.key.toLowerCase() === 'z' && (game.tool || e.ctrlKey)) { game.undo(); ui.refresh(); return; }
  if (e.code === 'KeyC') { game.copy(); ui.refresh(); return; }
  if (e.code === 'KeyV') { game.toggleMove(); ui.refresh(); return; }
  if (e.code === 'KeyX' && game.tool) { if (game.tool.kind === 'demolish') game.setTool(lastTool); else { lastTool = game.tool; game.setTool({ kind: 'demolish' }); } ui.refresh(); return; }
  const n = /^Digit([1-8])$/.exec(e.code); if (n) { game.hot = +n[1] - 1; ui.refresh(); return; }
  game.keys.add(e.code);
});
let lastTool: Game['tool'] = null;
addEventListener('keyup', e => game?.keys.delete(e.code));
addEventListener('blur', () => { game?.keys.clear(); if (game) game.attack = false; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing()) { if (game!.tool) game!.setTool(null); open('pause'); } });
addEventListener('mousemove', e => { if (playing() && document.pointerLockElement) game!.look(e.movementX, e.movementY); });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => {
  snd.start(); if (!playing() || !game) return; if (!document.pointerLockElement) { lock(); return; }
  if (e.button === 0) { if (game.tool) game.act(); else { const f = game.angler.click(); game.attack = !f || game.angler.phase === 'reel'; } } else if (e.button === 2) { if (game.tool) { game.setTool(null); ui.refresh(); } else if (game.angler.active) game.angler.stop(); else game.useItem(game.hot); } else if (e.button === 1) { e.preventDefault(); game.copy(); ui.refresh(); }
});
addEventListener('mouseup', e => { if (e.button === 0 && game) game.attack = false; });
addEventListener('wheel', e => { if (!playing() || !game) return; const d = Math.sign(e.deltaY || e.deltaX); if (game.tool) game.rotate(d, e.shiftKey); else { game.hot = (game.hot + d + HOTBAR) % HOTBAR; ui.refresh(); } }, { passive: true });

let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const g = game ?? titleGame; if (!g || (busy && !game)) return;
  const active = playing(); g.frame(dt, active, !busy && ui.panel !== 'pause' && ui.panel !== 'settings'); post.render(g.scene, g.camera);
  if (game) { ui.frame(); if (!busy && (saveT += dt) > 120) void save(); }
});
api.onClose(async () => { await save(); });
window.__game = () => game;
if (settings.fullscreen) api.fullscreen(true);
resize(); void showMenu();
