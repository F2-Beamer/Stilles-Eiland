// Prüft das Bild auf waagerechte Streifen (Boden) und auf Farbstufen (Himmel).
import { start, neu } from './start.mjs';
const { app, page, errors, shot } = await start(); await neu(page, '4242', true); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(true)); await page.waitForTimeout(800); await page.addStyleTag({ content: '#ui,#toasts{display:none!important}' });
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
const look = async (yaw, pitch, fov) => { await page.evaluate(([y, p, f]) => { const g = window.__game(); g.s.time = 1200 * 0.45; g.s.player.yaw = y; g.s.player.pitch = p; g.camera.fov = f; g.camera.updateProjectionMatrix(); }, [yaw, pitch, fov]); await page.waitForTimeout(600); };
const pixels = async (name, art) => { await shot(name); const png = (await page.screenshot()).toString('base64'); return page.evaluate(async ([png, art]) => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, w = i.width, h = i.height;
  if (art === 'himmel') { let s = 0, n = 0; for (let y = (h * .55) | 0; y < h * .7; y += 3) for (let q = 10; q < w * .3; q++) { const k = (y * w + q) * 4; s += d[k] === d[k + 4] && d[k + 1] === d[k + 5] && d[k + 2] === d[k + 6]; n++; } return s / n; }
  const r = []; let n = 0; for (let y = (h * .45) | 0; y < h * .98; y++) { let s = 0; for (let q = 0; q < w; q++) { const k = (y * w + q) * 4; s += d[k] + d[k + 1] + d[k + 2]; } r.push(s / w / 3); }
  for (let y = 8; y < r.length - 8; y++) if ((r[y - 7] + r[y + 7]) / 2 - r[y] > .7 && r[y] < r[y - 7] && r[y] < r[y + 7]) n++; return n; }, [png, art]); };
for (const pitch of [-0.7, -0.45]) for (const fov of [64, 88]) {
  // Zeilen, deren mittlere Helligkeit aus den Nachbarzeilen herausfällt
  await look(0, pitch, fov); const n = await pixels(`streifen-${-pitch * 100}-${fov}`, 'boden');
  ok(n <= 3, `Boden ohne Querstreifen (Neigung ${pitch}, Sichtfeld ${fov}): ${n} auffällige Zeilen`);
}
// Glatter Verlauf: ohne Streuung sind Nachbarpixel fast immer exakt gleich und bilden Stufen.
await look(Math.PI, 0.25, 64); const same = await pixels('streifen-himmel', 'himmel');
ok(same < 0.8, `Himmel ohne Farbstufen: ${(same * 100).toFixed(0)} % gleiche Nachbarpixel`); console.log('Fehler', errors); await app.evaluate(({ app }) => app.exit());
