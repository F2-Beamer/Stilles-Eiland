// Spielt mit echten Tasten und Mausklicks vom Start bis zur Hütte, speichert, schließt und lädt neu.
import { start, neu } from './start.mjs';
let { app, page, errors, dir, shot } = await start(); const t0 = Date.now();
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
const G = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
await neu(page);
const inv = () => G(() => Object.fromEntries(window.__game().s.inv.filter(Boolean).map(x => [x.id, x.n])));
// Neben einen Rohstoff stellen und ihn ansehen
const goTo = type => G(type => {
  const g = window.__game(), s = g.s.player; let b = null, bd = 1e9;
  for (let r = 60; !b && r < 900; r *= 2) for (const n of g.field.near(s.x, s.z, r)) { const d = Math.hypot(n.x - s.x, n.z - s.z); if (n.type === type && d < bd && !g.field.near(n.x, n.z, 2.4).some(q => q !== n)) { b = n; bd = d; } }
  if (!b) return null; const solid = ['oak', 'birch', 'rock', 'maple', 'pine', 'copper', 'palm'].includes(type), D = solid ? 1.9 : 1.6;
  s.x = b.x + D; s.z = b.z; s.y = g.terrain.height(s.x, s.z); s.yaw = Math.PI / 2; const ty = b.y + (solid ? 0.9 : 0.15); s.pitch = Math.atan2(ty - s.y - 1.62, D); return b.id;
}, type);
const collect = async (type, id, n) => { for (let i = 0; i < 30 && ((await inv())[id] ?? 0) < n; i++) { await goTo(type); await wait(220); await page.keyboard.press('KeyE'); await wait(120); } };
await collect('branch', 'wood', 6); await collect('pebble', 'stone', 6); await collect('reed', 'fiber', 6); console.log(await inv()); ok((await inv()).wood >= 6, 'Mit E gesammelt');
await page.keyboard.press('Tab'); await wait(300); await shot('10-inventar'); await page.click('.rec:has-text("Steinaxt")'); await page.click('.rec:has-text("Steinspitzhacke")'); await page.keyboard.press('Tab'); await wait(300);
ok((await inv()).axe1 === 1 && (await inv()).pick1 === 1, 'Axt und Spitzhacke hergestellt');
const mine = async (type, id, n) => { for (let i = 0; i < 25 && ((await inv())[id] ?? 0) < n; i++) { await goTo(type); await wait(200); await page.mouse.down(); await wait(1100); if (!i) await shot('11-' + type); await wait(1900); await page.mouse.up(); await wait(80); } };
await mine('oak', 'wood', 66); await mine('rock', 'stone', 22); console.log(await inv()); ok((await inv()).wood >= 66, 'Bäume gefällt'); ok((await inv()).stone >= 22, 'Fels abgebaut');
await page.keyboard.press('KeyB'); await wait(250); await page.click('[data-t=props]'); ok(await page.isDisabled('[data-o=workbench]'), 'Werkbank vor der Forschung gesperrt'); await page.keyboard.press('KeyF'); await wait(300); await shot('12a-forschung'); await page.click('[data-n=furnace]', { force: true }); ok(await G(() => !window.__game().s.research.length), 'Reihenfolge wird eingehalten'); await page.click('[data-n=workbench]'); await wait(300); ok(await G(() => window.__game().s.research.includes('workbench') && window.__game().s.spent === 3), 'Werkbank erforscht'); await shot('12b-forschung'); await page.keyboard.press('KeyF'); await wait(300);
// Bauplatz suchen
await G(() => { const g = window.__game(), s = g.s.player, t = g.terrain; for (let r = 0; r < 600; r += 6) for (let a = 0; a < 6.28; a += 0.3) { const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, h = t.height(x, z); if (h > 2.5 && t.slope(x, z) < 0.06 && t.slope(x + 5, z) < 0.09 && t.slope(x, z - 4) < 0.09 && !g.field.near(x, z - 3, 8).some(n => ['oak', 'birch', 'rock', 'maple', 'pine', 'appletree'].includes(n.type))) { s.x = x; s.z = z; s.y = h; s.yaw = 0; s.pitch = -0.45; return; } } });
await wait(400);
const built = () => G(() => { const g = window.__game(); return { p: [...g.builder.pieces.values()].map(p => p.type), o: g.s.props.map(p => p.type) }; });
const pick = async (tab, sel) => { await page.keyboard.press('KeyB'); await wait(250); await page.click(`[data-t=${tab}]`); if (sel.includes('foundation')) await shot('12-baumenue'); await page.click(sel); await wait(350); };
const aim = async (x, y, z, face) => { await G(([x, y, z, face]) => { const g = window.__game(), s = g.s.player, st = [...g.builder.structures.values()][0], c = Math.cos(st.yaw), n = Math.sin(st.yaw), P = (a, b) => [st.x + a * c + b * n, st.z - a * n + b * c]; const [ex, ez] = P(face[0], face[1]); s.x = ex; s.z = ez; s.y = Math.max(g.terrain.height(ex, ez), face[2] ?? -99 ? st.y + (face[2] ?? -99) : -99); const [tx, tz] = P(x, z); s.yaw = Math.atan2(ex - tx, ez - tz); s.pitch = Math.atan2(st.y + y - s.y - 1.62, Math.hypot(tx - ex, tz - ez)); }, [x, y, z, face]); await wait(450); }; // Kamera erst zur Ruhe kommen lassen
const click = async () => { await page.mouse.down(); await page.mouse.up(); await wait(120); };
await pick('house', '[data-p=foundation]'); await shot('13-vorschau'); await click(); ok((await built()).p.length === 1, 'Fundament gesetzt');
await aim(0, 0, -1.7, [0, 3.2]); await click(); ok((await built()).p.length === 2, 'Zweites Fundament eingerastet');
await pick('house', '[data-p=wall]'); for (const [x, z] of [[-1, 0], [-1, -2], [1, 0], [1, -2]]) { await aim(x * 0.96, 0.1, z, [0, z, 0]); await click(); } await aim(0, 0.1, -2.95, [0, -1, 0]); await click();
console.log((await built()).p.join()); ok((await built()).p.filter(x => x === 'wall').length === 5, 'Fünf Wände');
await pick('house', '[data-p=door]'); await aim(0, 0.1, 0.95, [0, 3.4]); await click(); ok((await built()).p.includes('door'), 'Tür');
await pick('house', '[data-p=roof]'); await aim(0, 2.6, 0.6, [0, 4.6]); await shot('14-dachvorschau'); await click(); await aim(0, 2.6, -2.6, [0, -6.6]); await click();
ok((await built()).p.filter(x => x === 'roof').length === 2, 'Zwei Dachteile'); console.log(await G(() => [...window.__game().builder.pieces.values()].map(p => `${p.type} ${p.gx},${p.gy},${p.gz} r${p.rot}`)));
await pick('props', '[data-o=workbench]'); await aim(3.4, -0.3, 1, [3.4, 4]); await click(); await pick('props', '[data-o=campfire]'); await aim(-2.6, -0.3, 2.4, [-1, 5.5]); await click(); await page.mouse.click(700, 400, { button: 'right' }); await wait(200);
console.log((await built()).o, await inv()); ok((await built()).o.length === 2, 'Werkbank und Lagerfeuer');
await aim(0, 1.2, -1, [4.5, 6.5]); await wait(600); await shot('15-huette');
// Tür öffnen und wirklich hineinlaufen
await aim(0, 1.2, 1, [0, 3.2]); await wait(150); await page.keyboard.press('KeyE'); await wait(250); await page.keyboard.down('KeyW'); await wait(900); await page.keyboard.up('KeyW');
const pos = await G(() => { const g = window.__game(), s = g.s.player, st = [...g.builder.structures.values()][0], dx = s.x - st.x, dz = s.z - st.z; return { z: dx * Math.sin(st.yaw) + dz * Math.cos(st.yaw), y: s.y - st.y, roof: g.boxes.covered(s.x, s.y + 0.6, s.z) }; });
console.log(pos); ok(pos.z < 0.8 && Math.abs(pos.y) < 0.05 && pos.roof, 'Durch die Tür ins Haus gelaufen');
await page.keyboard.down('KeyW'); await wait(1500); await page.keyboard.up('KeyW'); ok(await G(() => { const g = window.__game(), s = g.s.player, st = [...g.builder.structures.values()][0]; return Math.hypot(s.x - st.x, s.z - st.z) < 3.1; }), 'Rückwand hält auf');
console.log('Ziele', await G(() => window.__game().s.done)); await page.keyboard.press('KeyM'); await wait(400); await shot('16-karte'); await page.keyboard.press('KeyJ'); await wait(200); await shot('17-tagebuch'); await page.keyboard.press('Escape'); await wait(200);
// Fenster schließen, muss speichern
const before = await G(() => { const g = window.__game(); return { n: g.builder.pieces.size, inv: JSON.stringify(g.s.inv), o: g.s.props.length }; });
const closed = app.waitForEvent('close'); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await closed; console.log('Fehler', errors, 'Sekunden', (Date.now() - t0) / 1000);
({ app, page, errors, shot } = await start(dir)); await shot('18-menue'); await page.click('[data-load]'); await page.waitForSelector('#hud:not([hidden])', { timeout: 60000 }); await page.waitForTimeout(1500);
const after = await page.evaluate(() => { const g = window.__game(); return { n: g.builder.pieces.size, inv: JSON.stringify(g.s.inv), o: g.s.props.length }; }); ok(JSON.stringify(before) === JSON.stringify(after), 'Beim Schließen gespeichert und vollständig geladen'); await shot('19-geladen');
await page.keyboard.press('Escape'); await page.waitForTimeout(300); ok(await page.isVisible('text=Weiterspielen'), 'Pause mit Esc'); await shot('20-pause'); console.log('Fehler', errors);
await app.evaluate(({ app }) => app.exit());
