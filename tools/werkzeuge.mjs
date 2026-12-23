// Aufruf: node tools/werkzeuge.mjs <kennung> [a|b] (ohne Buchstabe: beide Hälften)
// Fotografiert alle Werkzeuge: als Symbol in der Schnellleiste und in der Hand (Ruhe und Schwung).
import { start, neu, shots } from './start.mjs';
const tag = process.argv[2] ?? 'neu', nur = process.argv[3], { app, page, errors, shot } = await start(); await neu(page, '4242', true);
for (const [n, ids] of [['a', ['axe1', 'axe2', 'axe3', 'torch']], ['b', ['pick1', 'pick2', 'pick3', 'rod']]].filter(q => !nur || q[0] === nur)) {
  await page.evaluate(ids => { const g = window.__game(); ids.forEach((id, i) => { g.s.inv[i] = { id, n: 1 }; }); g.s.time = 1200 * 0.45; g.hooks.changed(); }, ids);
  for (let i = 0; i < 4; i++) {
    await page.evaluate(i => { window.__game().hot = i; }, i); await page.waitForTimeout(350); await shot(`wz-${tag}-${ids[i]}`);
    if (i === 2) { await page.evaluate(() => { const g = window.__game(); g.__t = setInterval(() => { g.swingT = 0.3; }, 1); }); await page.waitForTimeout(150); await shot(`wz-${tag}-${ids[i]}-schwung`); await page.evaluate(() => clearInterval(window.__game().__t)); }
  }
  await page.keyboard.press('Tab'); await page.waitForTimeout(500); await shot(`wz-${tag}-inventar-${n}`); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
}
console.log('Fehler', errors, shots); await app.close();
