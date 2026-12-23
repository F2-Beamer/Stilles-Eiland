import * as THREE from 'three';
import type { Game } from '../game/game';
import { groundColor } from '../render/world';
import { MAPN, MAPW } from '../core/state';
import { pose } from '../core/building';

const SIZE = 720, IMG = 1450;
/** Gezeigter Ausschnitt: Mitte und Breite in Metern. */
const view = { x: 0, z: 0, w: 2100 };
const mapX = (v: number) => ((v - view.x) / view.w + 0.5) * SIZE, mapZ = (v: number) => ((v - view.z) / view.w + 0.5) * SIZE;
const worldX = (v: number) => (v / SIZE - 0.5) * view.w + view.x, worldZ = (v: number) => (v / SIZE - 0.5) * view.w + view.z;
const clampView = () => { view.w = Math.max(700, Math.min(MAPW, view.w)); const m = (MAPW - view.w) / 2; view.x = Math.max(-m, Math.min(m, view.x)); view.z = Math.max(-m, Math.min(m, view.z)); };
/** Beim Öffnen: Hauptinsel ganz zeigen, unterwegs die ganze Welt. */
export function openMap(g: Game) { const p = g.s.player; view.x = view.z = 0; view.w = Math.hypot(p.x, p.z) < 1040 ? 2100 : MAPW; clampView(); }
export function zoomMap(px: number, py: number, d: number) { const x = worldX(px), z = worldZ(py); view.w *= d > 0 ? 1.25 : 0.8; clampView(); view.x = x - (px / SIZE - 0.5) * view.w; view.z = z - (py / SIZE - 0.5) * view.w; clampView(); }
export function panMap(dx: number, dy: number) { view.x -= (dx / SIZE) * view.w; view.z -= (dy / SIZE) * view.w; clampView(); }
let base: { seed: number; img: HTMLCanvasElement } | null = null;

/** Farbe der Karte an einer Stelle der Welt, mit Schattierung nach Hangneigung. */
function mapPixel(t: Game['terrain'], wx: number, wz: number, col: THREE.Color, out: Uint8ClampedArray, k: number) {
  const h = t.height(wx, wz); out[k + 3] = 255;
  if (h < 0) { const f = Math.min(1, -h / 10); out[k] = 92 - 50 * f; out[k + 1] = 160 - 50 * f; out[k + 2] = 168 - 30 * f; return; }
  groundColor(t, wx, wz, h, t.slope(wx, wz), col).convertLinearToSRGB();
  const s = 1 - Math.max(-0.3, Math.min(0.3, (h - t.height(wx + 4, wz + 4)) * 0.09));
  out[k] = col.r * 255 * s; out[k + 1] = col.g * 255 * s; out[k + 2] = col.b * 255 * s;
}
function terrainImage(g: Game): HTMLCanvasElement {
  if (base?.seed === g.terrain.seed) return base.img;
  const c = document.createElement('canvas'); c.width = c.height = IMG;
  const x = c.getContext('2d')!, d = x.createImageData(IMG, IMG), t = g.terrain, col = new THREE.Color();
  for (let j = 0; j < IMG; j++) for (let i = 0; i < IMG; i++) mapPixel(t, (i / IMG - 0.5) * MAPW, (j / IMG - 0.5) * MAPW, col, d.data, (j * IMG + i) * 4);
  x.putImageData(d, 0, 0); base = { seed: t.seed, img: c }; return c;
}

type Ctx = CanvasRenderingContext2D;
const drawBed = (x: Ctx, px: number, py: number) => { x.fillStyle = '#fff6e2'; x.strokeStyle = '#12302f'; x.lineWidth = 2; x.beginPath(); x.moveTo(px - 8, py); x.lineTo(px, py - 8); x.lineTo(px + 8, py); x.lineTo(px + 5, py); x.lineTo(px + 5, py + 7); x.lineTo(px - 5, py + 7); x.lineTo(px - 5, py); x.closePath(); x.fill(); x.stroke(); };
const drawBoat = (x: Ctx, px: number, py: number) => { x.fillStyle = '#fff6e2'; x.strokeStyle = '#12302f'; x.lineWidth = 2; x.beginPath(); x.moveTo(px - 9, py + 1); x.lineTo(px + 9, py + 1); x.lineTo(px + 5, py + 7); x.lineTo(px - 5, py + 7); x.closePath(); x.moveTo(px, py - 1); x.lineTo(px, py - 11); x.lineTo(px + 7, py - 1); x.closePath(); x.stroke(); x.fill(); };
const drawSign = (x: Ctx, px: number, py: number) => { x.fillStyle = '#fff6e2'; x.strokeStyle = '#12302f'; x.lineWidth = 2; x.beginPath(); x.rect(px - 1.5, py - 8, 3, 17); x.moveTo(px - 7, py - 7); x.lineTo(px + 5, py - 7); x.lineTo(px + 9, py - 3.5); x.lineTo(px + 5, py); x.lineTo(px - 7, py); x.closePath(); x.stroke(); x.fill(); };
const drawCross = (x: Ctx, px: number, py: number) => { for (const [c, w] of [['#fff6e2', 8], ['#d23c28', 4.5]] as const) { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(px - 7, py - 7); x.lineTo(px + 7, py + 7); x.moveTo(px + 7, py - 7); x.lineTo(px - 7, py + 7); x.stroke(); } x.lineCap = 'butt'; };
const drawPin = (x: Ctx, px: number, py: number) => { x.fillStyle = '#e9654b'; x.strokeStyle = '#fff6e2'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px - 7, py - 13); x.arc(px, py - 15, 7.5, Math.PI * 0.85, Math.PI * 0.15); x.closePath(); x.fill(); x.stroke(); };
const drawDot = (x: Ctx, px: number, py: number, r: number, c: string) => { x.beginPath(); x.arc(px, py, r, 0, 7); x.fillStyle = c; x.fill(); x.lineWidth = 2; x.strokeStyle = '#12302f'; x.stroke(); };
const drawHint = (x: Ctx, px: number, py: number) => { drawDot(x, px, py, 8, '#f3ead7'); x.textAlign = 'center'; x.font = '600 13px "Segoe UI", sans-serif'; x.fillStyle = '#12302f'; x.fillText('?', px, py + 4.5); };
const drawPlayer = (x: Ctx, px: number, py: number, yaw: number) => { x.save(); x.translate(px, py); x.rotate(-yaw); x.beginPath(); x.moveTo(0, -12); x.lineTo(8, 9); x.lineTo(0, 4); x.lineTo(-8, 9); x.closePath(); x.fillStyle = '#ffffff'; x.strokeStyle = '#12302f'; x.lineWidth = 2.5; x.stroke(); x.fill(); x.restore(); };

export function drawMap(cv: HTMLCanvasElement, g: Game) {
  cv.width = cv.height = SIZE; const x = cv.getContext('2d')!, s = g.s;
  const c0 = mapX(-MAPW / 2), c1 = mapZ(-MAPW / 2), cw = (MAPW / view.w) * SIZE; x.imageSmoothingQuality = 'high'; x.drawImage(terrainImage(g), c0, c1, cw, cw);
  // Unbekanntes Gebiet: weich auslaufender Nebel.
  const f = document.createElement('canvas'); f.width = f.height = MAPN; const fx = f.getContext('2d')!, fd = fx.createImageData(MAPN, MAPN);
  for (let i = 0; i < s.fog.length; i++) fd.data.set([24, 50, 52, s.fog[i] ? 0 : 255], i * 4);
  fx.putImageData(fd, 0, 0);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(f, c0, c1, cw, cw);
  x.textAlign = 'center'; x.font = '600 13px "Segoe UI", sans-serif'; x.lineJoin = 'round';
  const label = (t: string, px: number, py: number) => { x.lineWidth = 4; x.strokeStyle = 'rgba(18,38,40,.85)'; x.strokeText(t, px, py); x.fillStyle = '#fff6e2'; x.fillText(t, px, py); };
  g.terrain.islands.forEach((q, i) => {
    const px = mapX(q.x), py = mapZ(q.z), seen = !!s.stats['isle' + i];
    if (seen) { x.font = '600 17px "Sitka Heading", Georgia, serif'; label(q.name, px, mapZ(q.z - q.r) - 6); x.font = '600 13px "Segoe UI", sans-serif'; }
    else if (s.stats['built:boat']) { x.setLineDash([5, 5]); x.lineWidth = 2; x.strokeStyle = 'rgba(243,234,215,.55)'; x.beginPath(); x.arc(px, py, (q.r / view.w) * SIZE, 0, 7); x.stroke(); x.setLineDash([]); label('Ferne Insel', px, py + 5); }
  });
  for (const p of g.terrain.pois) {
    const px = mapX(p.x), py = mapZ(p.z);
    if (s.found.includes(p.id)) { const wide = view.w > 2500; drawDot(x, px, py, wide ? 4 : 6, '#f2b54a'); if (!wide) label(p.name, px, py - 11); } else if (s.hinted.includes(p.id)) drawHint(x, px, py);
  }
  for (const p of s.props) if (p.type === 'bed') drawBed(x, mapX(p.x), mapZ(p.z)); else if (p.type === 'boat') drawBoat(x, mapX(p.x), mapZ(p.z)); else if (p.type === 'signpost') { drawSign(x, mapX(p.x), mapZ(p.z)); if (view.w <= 2500 && p.name) label(p.name, mapX(p.x), mapZ(p.z) + 23); }
  for (const t of s.treasures) drawCross(x, mapX(t.x), mapZ(t.z));
  for (const m of s.markers) drawPin(x, mapX(m.x), mapZ(m.z));
  drawPlayer(x, mapX(s.player.x), mapZ(s.player.z), s.player.yaw);
}

/** Setzt eine Markierung oder entfernt eine, die man anklickt. */
export function clickMap(g: Game, px: number, py: number) {
  const x = worldX(px), z = worldZ(py), i = g.s.markers.findIndex(m => Math.hypot(m.x - x, m.z - z) < view.w * 0.02);
  if (i >= 0) g.s.markers.splice(i, 1); else if (g.s.markers.length < 30) g.s.markers.push({ x, z });
}

export function drawCompass(cv: HTMLCanvasElement, g: Game) {
  const w = 440, h = 42; if (cv.width !== w) { cv.width = w; cv.height = h; }
  const x = cv.getContext('2d')!, p = g.s.player; x.clearRect(0, 0, w, h); x.textAlign = 'center';
  const put = (a: number) => { const d = Math.atan2(Math.sin(a + p.yaw), Math.cos(a + p.yaw)), q = d / 1.15; return Math.abs(q) < 1 ? { px: w / 2 + (q * w) / 2, al: Math.min(1, (1 - Math.abs(q)) * 3) } : null; };
  const names: Record<number, string> = { 0: 'N', 6: 'O', 12: 'S', 18: 'W' };
  x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 4;
  for (let i = 0; i < 24; i++) { const q = put((i / 24) * Math.PI * 2); if (!q) continue; x.globalAlpha = q.al; x.fillStyle = '#fff6e2'; if (names[i]) { x.font = '600 17px "Segoe UI"'; x.fillText(names[i], q.px, 18); } else x.fillRect(q.px - 1, i % 3 ? 10 : 6, 2, i % 3 ? 5 : 10); }
  const mark = (tx: number, tz: number, c: string, r: number) => { const q = put(Math.atan2(tx - p.x, -(tz - p.z))); if (!q) return; x.globalAlpha = q.al; x.fillStyle = c; x.beginPath(); x.moveTo(q.px, 25); x.lineTo(q.px + r, 25 + r); x.lineTo(q.px, 25 + 2 * r); x.lineTo(q.px - r, 25 + r); x.fill(); };
  for (const q of g.terrain.pois) if ((g.s.hinted.includes(q.id) || g.s.found.includes(q.id)) && Math.hypot(q.x - p.x, q.z - p.z) < (g.riding ? 900 : 450)) mark(q.x, q.z, g.s.found.includes(q.id) ? '#f2b54a' : '#f3ead7', 5);
  if (g.riding) g.terrain.islands.forEach((q, i) => { if (!g.s.stats['isle' + i]) mark(q.x, q.z, '#8fd6e8', 6); });
  for (const t of g.s.treasures) if (Math.hypot(t.x - p.x, t.z - p.z) < 700) mark(t.x, t.z, '#ff4a34', 6);
  for (const m of g.s.markers) mark(m.x, m.z, '#ff7a5c', 6);
  const bed = g.s.props.filter(q => q.type === 'bed').at(-1); if (bed) mark(bed.x, bed.z, '#9ad17a', 6);
  x.globalAlpha = 1; x.shadowBlur = 0;
}

// ---- Minimap ----
/** Durchmesser in CSS-Pixeln und gezeigter Ausschnitt in Metern. */
export const MINI = 176, MINI_W = 180;
/** Kachel rund um den Spieler, feiner als die große Karte: Pixel, Meter je Pixel. */
const TILE = 216, STEP = 2, MOVE = 70, ROWS_MS = 1.5;
interface Tile { t: Game['terrain']; x: number; z: number; img: HTMLCanvasElement; data: ImageData; row: number }
let tile: Tile | null = null, next: Tile | null = null;
const newTile = (g: Game): Tile => { const img = document.createElement('canvas'); img.width = img.height = TILE; const p = g.s.player; return { t: g.terrain, x: Math.round(p.x / STEP) * STEP, z: Math.round(p.z / STEP) * STEP, img, data: img.getContext('2d')!.createImageData(TILE, TILE), row: 0 }; };
/** Rechnet die Kachel über mehrere Bilder verteilt, damit das Spiel nicht ruckelt. */
function advance(g: Game) {
  const p = g.s.player; if (tile && tile.t !== g.terrain) tile = null; if (next && next.t !== g.terrain) next = null;
  const off = (q: Tile) => Math.max(Math.abs(q.x - p.x), Math.abs(q.z - p.z));
  if (next && off(next) > MOVE * 1.4) next = null;
  if (!next && (!tile || off(tile) > MOVE)) next = newTile(g);
  if (!next) return; const end = performance.now() + ROWS_MS, col = new THREE.Color(), n = next;
  do { for (let i = 0; i < TILE; i++) mapPixel(n.t, n.x + (i - TILE / 2) * STEP, n.z + (n.row - TILE / 2) * STEP, col, n.data.data, (n.row * TILE + i) * 4); n.row++; } while (n.row < TILE && performance.now() < end);
  if (n.row >= TILE) { n.img.getContext('2d')!.putImageData(n.data, 0, 0); tile = n; next = null; }
}
const fogImg = document.createElement('canvas');
/** Runde Karte der näheren Umgebung. Norden ist oben, wie auf der großen Karte. */
export function drawMinimap(cv: HTMLCanvasElement, g: Game) {
  advance(g); const R = MINI / 2, k = MINI / MINI_W, s = g.s, p = s.player, res = Math.min(3, Math.ceil(devicePixelRatio * (+getComputedStyle(document.documentElement).getPropertyValue('--z') || 1)));
  if (cv.width !== MINI * res) cv.width = cv.height = MINI * res;
  const x = cv.getContext('2d')!; x.setTransform(res, 0, 0, res, 0, 0); x.clearRect(0, 0, MINI, MINI);
  const X = (v: number) => (v - p.x) * k + R, Z = (v: number) => (v - p.z) * k + R, near = (q: { x: number; z: number }, m = 10) => Math.hypot(q.x - p.x, q.z - p.z) * k < R - m;
  x.save(); x.beginPath(); x.arc(R, R, R - 2, 0, 7); x.clip(); x.fillStyle = '#183234'; x.fillRect(0, 0, MINI, MINI); x.imageSmoothingQuality = 'high';
  if (tile) { const w = TILE * STEP * k; x.drawImage(tile.img, X(tile.x) - w / 2, Z(tile.z) - w / 2, w, w); }
  // Eigene Gebäude als Grundriss
  x.fillStyle = '#7a4a26'; for (const q of g.builder.pieces.values()) if (q.type === 'foundation') { const c = pose(g.builder.structures.get(q.sid)!, q); if (!near(c, -4)) continue; x.save(); x.translate(X(c.x), Z(c.z)); x.rotate(-c.yaw); x.fillRect(-k * 1.1, -k * 1.1, k * 2.2, k * 2.2); x.restore(); }
  // Unbekanntes Gebiet
  const cell = MAPW / MAPN, n = Math.ceil(MINI_W / cell) + 3, ci = Math.floor(p.x / cell + MAPN / 2) - (n >> 1), cj = Math.floor(p.z / cell + MAPN / 2) - (n >> 1); if (fogImg.width !== n) fogImg.width = fogImg.height = n;
  const fx = fogImg.getContext('2d')!, fd = fx.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = ci + i, b = cj + j, seen = a >= 0 && b >= 0 && a < MAPN && b < MAPN && s.fog[b * MAPN + a]; fd.data.set([24, 50, 52, seen ? 0 : 255], (j * n + i) * 4); }
  fx.putImageData(fd, 0, 0); x.drawImage(fogImg, X((ci - MAPN / 2) * cell), Z((cj - MAPN / 2) * cell), n * cell * k, n * cell * k);
  x.restore();
  const put = (q: { x: number; z: number }, f: (px: number, py: number) => void, size = 0.8) => { if (!near(q)) return; x.save(); x.translate(X(q.x), Z(q.z)); x.scale(size, size); f(0, 0); x.restore(); };
  for (const q of g.terrain.pois) if (s.found.includes(q.id)) put(q, (a, b) => drawDot(x, a, b, 6, '#f2b54a')); else if (s.hinted.includes(q.id)) put(q, (a, b) => drawHint(x, a, b));
  for (const q of s.props) if (q.type === 'bed') put(q, (a, b) => drawBed(x, a, b)); else if (q.type === 'boat' && q.id !== s.riding) put(q, (a, b) => drawBoat(x, a, b)); else if (q.type === 'signpost') put(q, (a, b) => drawSign(x, a, b));
  for (const q of s.treasures) put(q, (a, b) => drawCross(x, a, b)); for (const q of s.markers) put(q, (a, b) => drawPin(x, a, b));
  x.beginPath(); x.arc(R, R, R - 2, 0, 7); x.lineWidth = 3; x.strokeStyle = 'rgba(246,238,221,.85)'; x.stroke();
  x.font = '600 13px "Segoe UI", sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = 'rgba(18,38,40,.85)'; x.strokeText('N', R, 17); x.fillStyle = '#fff6e2'; x.fillText('N', R, 17);
  x.save(); x.translate(R, R); x.scale(0.8, 0.8); drawPlayer(x, 0, 0, p.yaw); x.restore();
}
