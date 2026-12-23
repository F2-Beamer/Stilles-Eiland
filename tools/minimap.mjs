// Prüft die Minimap (Bild, Rechenzeit, Abschalten) und nimmt die Tür- und Truhenklänge als WAV auf.
import { start, neu, shots } from './start.mjs';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
const { app, page, errors, shot } = await start(), wait = ms => page.waitForTimeout(ms);
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
await neu(page, '4242'); await wait(1500); await shot('80-minimap-start');
const colors = () => page.evaluate(() => { const c = document.querySelector('#minimap'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return s.size; });
ok(await colors() > 30, 'Minimap zeigt Gelände');
const times = await page.evaluate(async () => {
  const g = window.__game(), p = g.s.player; p.x *= 0.8; p.z *= 0.8; p.y = g.terrain.height(p.x, p.z);
  const measure = () => new Promise(r => { const f = [], t = performance.now(); let last = t; const n = () => { const q = performance.now(); f.push(q - last); last = q; if (q - t < 3000) return requestAnimationFrame(n); f.sort((a, b) => a - b); r({ bilder: Math.round(f.length / 3), mitte: f[f.length >> 1].toFixed(1), p99: f[Math.floor(f.length * 0.99)].toFixed(1) }); }; requestAnimationFrame(n); });
  return { neu: await measure(), ruhe: await measure() };
});
console.log('Bildzeiten in ms', times); await shot('81-minimap-ort');
await page.evaluate(() => {
  const g = window.__game(), s = g.s, p = s.player; s.markers.push({ x: p.x + 40, z: p.z - 30 }); s.treasures.push({ id: 99, x: p.x - 50, z: p.z + 20 }); g.hooks.toast('+3 Holz', 'wood');
  const f = g.builder.placeFree(g.builder.freeStructure(p.x + 10, p.z + 10, 0.4), 'wood'); if (f) for (const [a, b] of [[1, 0], [0, 1], [1, 1]]) g.builder.place({ type: 'foundation', mat: 'wood', sid: f.sid, gx: a, gy: 0, gz: b, rot: 0 });
  s.props.push({ id: 9999, type: 'bed', x: p.x - 20, y: p.y, z: p.z - 20, yaw: 0 });
}); await wait(900); await shot('82-minimap-zeichen');
await page.keyboard.press('KeyM'); await wait(1500); await shot('84-grosse-karte'); await page.keyboard.press('KeyM'); await wait(200);
await page.keyboard.press('Escape'); await page.click('[data-a=set]'); await page.uncheck('[name=minimap]'); await wait(200);
ok(await page.evaluate(() => document.querySelector('#minimap').hidden), 'Abschaltbar'); await page.check('[name=minimap]'); await wait(200);
ok(await page.evaluate(() => !document.querySelector('#minimap').hidden), 'Wieder einschaltbar'); await shot('83-einstellungen');
for (const n of ['open', 'close', 'lid']) {
  const d = await page.evaluate(async n => { const S = window.__game().snd.constructor, A = window.AudioContext, off = new OfflineAudioContext(1, 48000, 48000); window.AudioContext = function () { return off; }; const s = new S(); s.start(); window.AudioContext = A; s.play(n); return [...(await off.startRendering()).getChannelData(0)]; }, n);
  const b = Buffer.alloc(44 + d.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40);
  d.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); writeFileSync(path.join(shots, `ton-${n}.wav`), b);
  const env = []; for (let i = 0; i < 0.7 * 48000; i += 2400) env.push(Math.max(...d.slice(i, i + 2400).map(Math.abs)).toFixed(2));
  console.log(n, 'Spitze je 50 ms:', env.join(' ')); ok(d.some(v => Math.abs(v) > 0.05) && d.every(v => Math.abs(v) < 1), `Klang ${n}: Pegel in Ordnung`);
}
console.log('Fehler', errors, shots); await app.evaluate(({ app }) => app.exit());
