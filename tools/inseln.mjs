// Prüft die Erweiterung: Nachbarinseln, Boot, Flaschenpost, Farbe, neue Bauteile und Möbel, alte Spielstände.
import { start, neu } from './start.mjs';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const { app, page, errors, shot, dir } = await start(); const G = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
await neu(page, '4242');
await G(() => { const g = window.__game(); window.S = g.s; g.s.time = 1200 * 1.45; window.hold = null; const f = () => { if (window.hold) { const [x, y, z, a, b] = window.hold, p = g.s.player; p.x = x; p.y = y; p.z = z; p.yaw = a; p.pitch = b; } requestAnimationFrame(f); }; f(); });
const view = async (n, x, y, z, tx, ty, tz, ms = 2600) => { await G(a => { const [x, y, z, tx, ty, tz] = a; window.hold = [x, y - 1.62, z, Math.atan2(x - tx, z - tz), Math.atan2(ty - y, Math.hypot(tx - x, tz - z))]; }, [x, y, z, tx, ty, tz]); await wait(ms); await shot(n); await G(() => { window.hold = null; }); };
const isles = await G(() => window.__game().terrain.islands.map((i, k) => ({ ...i, p: window.__game().terrain.pois.slice(20 + 2 * k, 22 + 2 * k).map(q => ({ ...q })) }))); console.log(isles.map(i => `${i.name} ${i.x},${i.z}`).join(' | '));
for (const i of isles) {
  await G(() => { S.time = 1200 * 1.45; });
  const l = Math.hypot(i.x, i.z), ux = i.x / l, uz = i.z / l;
  await view(`50-${i.theme}-fern`, i.x - ux * i.r * 1.7, 38, i.z - uz * i.r * 1.7, i.x, 12, i.z);
  for (const [k, p] of i.p.entries()) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), X = p.x + 5 * c + 13 * s, Z = p.z - 5 * s + 13 * c, h = await G(([x, z]) => window.__game().terrain.height(x, z), [X, Z]); await view(`51-${i.theme}-ort${k}`, X, Math.max(h, p.y) + 3, Z, p.x, p.y + 1.6, p.z, 1800); }
}
const vol = isles.find(i => i.theme === 'volcano'); await view('52-krater', vol.x + 20, 48, vol.z + 14, vol.x, 41, vol.z);
await G(([x, z]) => { const p = S.player; p.x = x; p.z = z; p.y = 45; }, [vol.x, vol.z]); await wait(1800); ok(await G(() => Math.abs(S.player.y - 41) < 0.3 && window.__game().grounded), 'Lavakruste trägt'); ok(await G(() => S.stats.isles >= 1), 'Insel entdeckt'); 
console.log('Bilder pro Sekunde', await G(() => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 2000 ? r(Math.round(n / 2)) : requestAnimationFrame(f); }; f(); })));
// Boot
await G(() => { window.__game().setTool({ kind: 'prop', type: 'boat' }); }); ok(await G(() => window.__game().tool === null), 'Boot ohne Forschung gesperrt'); await G(() => { S.research.push('boat'); });
await G(() => { const g = window.__game(), p = g.terrain.spawn, l = Math.hypot(p.x, p.z); S.inv.fill(null); S.inv[0] = { id: 'plank', n: 40 }; S.inv[1] = { id: 'rope', n: 10 }; S.inv[2] = { id: 'cloth', n: 20 }; S.inv[3] = { id: 'bottle', n: 2 }; S.inv[4] = { id: 'dye', n: 20 }; let r = 1; while (g.terrain.height(p.x * r, p.z * r) > -0.5) r += 0.001; S.player.x = p.x * r; S.player.z = p.z * r; S.player.y = 0; S.player.yaw = Math.atan2(-p.x, -p.z); S.player.pitch = -0.24; g.setTool({ kind: 'prop', type: 'boat' }); }); await wait(500); await shot('53-boot-setzen'); console.log('Hinweis', await G(() => window.__game().buildNote));
await G(() => { const g = window.__game(); g.act(); g.setTool(null); }); ok(await G(() => S.props.some(p => p.type === 'boat') && S.inv[0].n === 28), 'Boot gesetzt und bezahlt');
await G(() => { const b = S.props.find(p => p.type === 'boat'), p = S.player; p.pitch = Math.atan2(0.3 - p.y - 1.62, Math.hypot(b.x - p.x, b.z - p.z)); p.yaw = Math.atan2(p.x - b.x, p.z - b.z); }); await wait(300); console.log('Ziel', await G(() => window.__game().target?.prompt)); await page.keyboard.press('KeyE'); await wait(400); ok(await G(() => !!window.__game().riding), 'Eingestiegen'); await shot('54-im-boot');
const start0 = await G(() => [S.player.x, S.player.z]); await page.keyboard.down('KeyW'); await wait(4000); await page.keyboard.down('KeyA'); await wait(1200); await page.keyboard.up('KeyA'); await wait(1500); await shot('55-segeln'); 
const dist = await G(([x, z]) => Math.hypot(S.player.x - x, S.player.z - z), start0); ok(dist > 40, `Gesegelt ${dist.toFixed(0)} m`);
// Kurs auf die nächste Insel, bis das Boot aufläuft
const reached = await G(() => new Promise(res => { const g = window.__game(), b = g.riding, i = g.terrain.islands.slice().sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z))[0]; g.keys.add('ShiftLeft'); const a = Math.atan2(b.x - i.x, b.z - i.z); b.x = i.x + Math.sin(a) * i.r * 1.5; b.z = i.z + Math.cos(a) * i.r * 1.5; const t = performance.now(), f = () => { g.keys.add('KeyW'); const y = Math.atan2(b.x - i.x, b.z - i.z); S.player.yaw += y - b.yaw; b.yaw = y; if (g.target?.kind === 'leave' && performance.now() - t > 1500) { g.keys.clear(); res(i.name); } else if (performance.now() - t > 30000) res(null); else setTimeout(f, 30); }; f(); })); await page.keyboard.up('KeyW');
ok(!!reached, `Angelandet: ${reached}`); await wait(600); await shot('56-anlegen'); 
// Spielstand mitten im Boot
const mid = JSON.parse(await G(() => window.__game().snapshot())); ok(mid.riding > 0, 'Boot im Spielstand');
await page.keyboard.press('KeyE'); await wait(1200); ok(await G(() => !window.__game().riding && !window.__game().swimming && S.player.y > -0.9), 'Ausgestiegen an Land'); await shot('57-ausgestiegen');
await G(() => { const g = window.__game(); g.setTool(null); }); 
await page.keyboard.press('KeyM'); await wait(900); await shot('58-karte'); await page.mouse.move(700, 450); await page.mouse.wheel(0, -500); await wait(300); await shot('59-karte-nah'); await page.keyboard.press('KeyM'); await wait(200);
// Flaschenpost
await G(() => { const g = window.__game(), p = g.terrain.spawn; S.player.x = p.x; S.player.z = p.z; S.player.y = 2; g.useItem(3); }); ok(await G(() => S.treasures.length === 1 && S.inv[3]?.n === 1), 'Schatzkarte gelesen');
await G(() => { const t = S.treasures[0], g = window.__game(), h = g.terrain.height(t.x, t.z), p = S.player; p.x = t.x + 1.8; p.z = t.z + 1.2; p.y = g.terrain.height(p.x, p.z) + 0.1; p.yaw = Math.atan2(1.8, 1.2); p.pitch = Math.atan2(h - p.y - 1.62, 2.16); }); await wait(2500); await shot('60-schatz'); console.log('Ziel', await G(() => window.__game().target?.prompt)); await page.keyboard.press('KeyE'); await wait(300); ok(await G(() => !S.treasures.length && S.inv.some(x => x?.id === 'gold') && S.inv.some(x => x?.id === 'pearl')), 'Schatz ausgegraben');
// Schaufenster
const names = await G(async () => {
  const g = window.__game(); let P; for (let x = -800; x < 800 && !P; x += 9) for (let z = -800; z < 800 && !P; z += 9) { const t = g.terrain; if (t.height(x, z) > 3 && t.biome(x, z) === 'meadow' && [[0, 0], [16, 0], [0, 16], [16, 16], [8, 8], [30, 8], [30, 0]].every(([a, b]) => t.slope(x + a, z + b) < 0.07)) P = [x, z]; } window.P = P;
  const T = ['tent', 'bigtable', 'sofa', 'wardrobe', 'kitchen', 'bathtub', 'piano', 'globe', 'easel', 'candles', 'pearllamp', 'palmpot', 'barrel', 'crates', 'path', 'streetlamp', 'stonelamp', 'rosearch', 'hammock', 'swing', 'birdhouse', 'sundial', 'icesculpture', 'shroomlamp']; T.forEach((type, i) => { const x = P[0] + (i % 6) * 3.4, z = P[1] + Math.floor(i / 6) * 3.6; g.claim(x, z, 3); S.props.push({ id: g.builder.nextId++, type, x, z, y: g.terrain.height(x, z), yaw: 0 }); });
  for (const [type, x, z] of [['windmill', 8, -9], ['fountain', 18, -7]]) S.props.push({ id: g.builder.nextId++, type, x: P[0] + x, z: P[1] + z, y: g.terrain.height(P[0] + x, P[1] + z), yaw: 0 });
  g.builds.sync(g.builder, S.props); g.view.replant(); S.time = 1200 * 2.45; return P;
});
await view('61-moebel-links', names[0] + 3, 0 + await G(() => window.__game().terrain.height(P[0] + 8, P[1] + 17)) + 5, names[1] + 17, names[0] + 5, 4 + await G(() => window.__game().terrain.height(P[0], P[1])) - 3, names[1] + 4);
await view('62-moebel-rechts', names[0] + 16, await G(() => window.__game().terrain.height(P[0] + 8, P[1] + 17)) + 5, names[1] + 17, names[0] + 13, await G(() => window.__game().terrain.height(P[0], P[1])) + 1, names[1] + 4);
// Haus aus allen neuen Teilen, dann streichen wie ein Spieler
await G(() => {
  const g = window.__game(), at = (dx, mat, wall, roof, front) => { const x = P[0] + dx, z = P[1] + 6; for (let a = 0; a < 8; a += 2) for (let b = 0; b < 8; b += 2) g.claim(x + a, z + b, 3); const sid = g.builder.placeFree(g.builder.freeStructure(x, z, 0), mat)?.sid; if (!sid) return console.error('kein Fundament', dx); const b = (type, m, gx, gy, gz, rot = 0, color) => { const p = g.builder.place({ type, mat: m, sid, gx, gy, gz, rot, ...(color === undefined ? {} : { color }) }); if (!p) console.error('Teil passt nicht', type, gx, gy, gz, rot); };
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i || j) b('foundation', mat, i, 0, j);
    front.forEach((t, i) => b(t, wall, i, 0, 3, 0)); for (let i = 0; i < 3; i++) { b('wall', wall, i, 0, 0, 0); b('roundwindow', wall, 0, 0, i, 1); b('bigwindow', wall, 3, 0, i, 1); }
    for (let i = 0; i < 3; i++) { b('roof', roof, i, 2, 2, 0); b('roofridge', roof, i, 3, 1, 0); b('roof', roof, i, 2, 0, 2); } b('column', wall === 'plaster' ? 'stone' : wall, 0, 0, 0); };
  at(27, 'stone', 'brick', 'thatch', ['roundwindow', 'arch', 'bigwindow']); at(37, 'obsidian', 'obsidian', 'obsidian', ['bigwindow', 'arch', 'roundwindow']); at(47, 'wood', 'plaster', 'wood', ['roundwindow', 'door', 'bigwindow']);
  for (const p of g.builder.pieces.values()) { const x = g.builder.structures.get(p.sid).x - P[0]; if (x > 45 && ['wall', 'roundwindow', 'bigwindow', 'door'].includes(p.type)) p.color = 6; if (x > 45 && p.type.startsWith('roof')) p.color = 3; }
  for (const p of g.builder.pieces.values()) g.addPieceBoxes(p); g.builds.sync(g.builder, S.props);
});
const hh = await G(() => window.__game().terrain.height(P[0] + 38, P[1] + 22)); await view('63-haeuser', names[0] + 39, Math.max(hh, 0) + 6, names[1] + 25, names[0] + 39, hh + 2, names[1] + 8);
await view('64-haus-nah', names[0] + 25, hh + 3.5, names[1] + 19, names[0] + 29, hh + 2, names[1] + 9);
await G(() => { const g = window.__game(), st = [...g.builder.structures.values()][0], p = S.player; g.setTool({ kind: 'paint', color: 8 }); p.x = st.x + 1; p.z = st.z + 9; p.y = g.terrain.height(p.x, p.z); p.yaw = 0.3; p.pitch = 0; }); await wait(400); await shot('65-streichen'); console.log('Hinweis', await G(() => window.__game().buildNote)); const dye = await G(() => S.inv.find(x => x?.id === 'dye').n); await G(() => window.__game().act()); await wait(300); ok(await G(d => S.stats.painted === 1 && S.inv.find(x => x?.id === 'dye').n === d - 1, dye), 'Gestrichen und Farbe verbraucht'); await G(() => window.__game().setTool(null));
await page.keyboard.press('KeyB'); await wait(300); await page.click('[data-t=paint]'); await wait(200); await shot('66-farben'); await page.click('[data-t=props]'); await wait(200); await shot('67-einrichtung'); await page.click('[data-t=house]'); await wait(200); await shot('68-gebaeude'); await page.keyboard.press('KeyB'); await page.keyboard.press('KeyJ'); await wait(200); await shot('69-tagebuch'); await page.keyboard.press('KeyJ');
await G(() => { S.time = 1200 * 2.93; }); await view('70-nacht', names[0] + 10, await G(() => window.__game().terrain.height(P[0] + 8, P[1] + 17)) + 5, names[1] + 19, names[0] + 9, await G(() => window.__game().terrain.height(P[0], P[1])) + 2, names[1] + 2);
// Spielstand der ersten Fassung: Karte mit 64 Feldern, keine Schätze
await page.keyboard.press('Escape'); await wait(200); await page.click('[data-a=menu]'); await page.waitForSelector('#menu.title', { timeout: 30000 });
const find = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : /1.*\.json$/.test(e.name) && d.endsWith('spielstaende') ? [path.join(d, e.name)] : []); const file = find(dir)[0]; console.log('Datei', path.basename(file ?? '-'));
const o = JSON.parse(readFileSync(file, 'utf8')); delete o.treasures; delete o.riding; delete o.research; delete o.spent; o.fog = Array(4096).fill(0).map((_, i) => (i % 64 > 30 && i % 64 < 40 ? 1 : 0)); const np = o.pieces.length; writeFileSync(file, JSON.stringify(o));
await page.click('[data-load="1"]'); await page.waitForSelector('#hud:not([hidden])', { timeout: 60000 }); await wait(600); ok(await G(n => { const s = window.__game().s; return s.fog.length === 116 * 116 && s.fog.some(Boolean) && s.treasures.length === 0 && s.pieces.length === n; }, np), 'Alter Spielstand geladen'); ok(await G(() => { const r = window.__game().s.research; return ['boat', 'tent', 'loom', 'workbench', 'windows', 'brick', 'art'].every(k => r.includes(k)) && window.__game().s.spent === 0; }), 'Alter Spielstand: Gebautes ist erforscht'); await page.keyboard.press('KeyF'); await wait(400); await shot('71-forschung-alt'); await page.keyboard.press('KeyF');
console.log('Fehler', errors); await app.evaluate(({ app }) => app.exit());
