// Prüft Inhalte, die im ersten Durchlauf nicht vorkommen.
import { start, neu } from './start.mjs';
const { app, page, errors, shot } = await start(); const G = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
await neu(page, '777');
// Turm: durch die Tür und alle Stufen hinauf, nur mit der W-Taste
await G(() => { const g = window.__game(), p = g.terrain.pois.find(q => q.kind === 'tower'), c = Math.cos(p.yaw), n = Math.sin(p.yaw), s = g.s.player; window.T = p; window.W = (a, b) => [p.x + a * c + b * n, p.z - a * n + b * c]; const [x, z] = W(-5.5, 0); s.x = x; s.z = z; s.y = g.terrain.height(x, z); });
const walk = async (a, b, max = 5000) => { await page.keyboard.down('KeyW'); await G(([a, b, max]) => new Promise(r => { const t = performance.now(), f = () => { const g = window.__game(), s = g.s.player, [x, z] = W(a, b); s.yaw = Math.atan2(s.x - x, s.z - z); if (Math.hypot(s.x - x, s.z - z) < 0.3 || performance.now() - t > max) r(0); else requestAnimationFrame(f); }; f(); }), [a, b, max]); await page.keyboard.up('KeyW'); await wait(120); };
const top = () => G(() => window.__game().s.player.y - T.y);
await walk(-1, 0); await shot('30-turm-innen'); await walk(-1.75, -1.75); await walk(1.75, -1.75); await walk(1.75, 1.75); await walk(-1.75, 1.75); await walk(-1.75, -1.75); console.log('Höhe', await top()); await walk(0.9, -1.3);
ok(await top() > 9.5, 'Turm bestiegen'); await wait(900); ok(await G(() => window.__game().s.hinted.length > 0), 'Aussicht zeigt weitere Orte');
await G(() => { const g = window.__game(), s = g.s.player; s.yaw += 2; s.pitch = -0.1; }); await wait(300); await shot('31-aussicht');
await G(() => { const g = window.__game(), s = g.s.player, [x, z] = W(0.4, 0.2); s.yaw = Math.atan2(s.x - x, s.z - z); s.pitch = Math.atan2(T.y + 10.2 - s.y - 1.62, Math.hypot(s.x - x, s.z - z)); }); await wait(200);
console.log(await G(() => window.__game().target?.prompt)); await page.keyboard.press('KeyE'); await wait(300); await shot('32-truhe'); ok(await page.isVisible('[data-all]'), 'Truhe geöffnet'); if (await page.isVisible('[data-all]')) await page.click('[data-all]'); await page.keyboard.press('KeyE'); await wait(200);
ok(await G(() => window.__game().s.blueprints.length === 1 && window.__game().s.inv.some(x => x?.id === 'glass')), 'Bauplan gelernt, Inhalt genommen');
// Schwimmen und wieder an Land
await G(() => { const g = window.__game(), s = g.s.player, p = g.terrain.spawn; let r = 1; while (g.terrain.height(p.x * r, p.z * r) > -5) r += 0.005; s.x = p.x * r; s.z = p.z * r; s.y = 0; s.yaw = Math.atan2(s.x, s.z); s.pitch = 0; }); await wait(1200); ok(await G(() => window.__game().swimming), 'Schwimmt'); await shot('33-schwimmen');
await page.keyboard.down('KeyW'); await wait(9000); await page.keyboard.up('KeyW'); console.log(await G(() => [window.__game().swimming, window.__game().s.player.y])); 
// Beet, Bett, volle Taschen, Abriss über die Spielregeln
const res = await G(async () => {
  const g = window.__game(), s = g.s, w = ms => new Promise(r => setTimeout(r, ms)), o = {}; const set = (i, id, n) => (s.inv[i] = id ? { id, n } : null); s.inv.fill(null);
  let P; for (let x = -800; x < 800 && !P; x += 9) for (let z = -800; z < 800 && !P; z += 9) { const t = g.terrain; if (t.height(x, z) > 3 && t.biome(x, z) === 'meadow' && [[0, 0], [12, 0], [0, 12], [12, 12], [6, 6]].every(([a, b]) => t.slope(x + a, z + b) < 0.05) && !g.field.near(x + 6, z + 6, 10).some(n => ['oak', 'appletree', 'rock'].includes(n.type))) P = [x, z]; }
  window.P = P; const face = (tx, ty, tz, dx, dz) => { s.player.x = tx + dx; s.player.z = tz + dz; s.player.y = g.terrain.height(tx + dx, tz + dz); s.player.yaw = Math.atan2(dx, dz); s.player.pitch = Math.atan2(ty - s.player.y - 1.62, Math.hypot(dx, dz)); };
  const place = async (type, x, z) => { g.setTool({ kind: 'prop', type }); face(x, g.terrain.height(x, z) + 0.02, z, 0, 3); await w(120); const n = s.props.length; g.act(); g.setTool(null); await w(60); return s.props.length > n; };
  set(0, 'wood', 99); set(1, 'fiber', 99); set(2, 'carrot', 1); o.beet = await place('garden', P[0], P[1]); o.bett = await place('bed', P[0] + 4, P[1]); o.truhe = await place('chest', P[0] + 8, P[1]); o.holz = s.inv[0].n;
  const look = async (type) => { const p = s.props.find(q => q.type === type); face(p.x, p.y + 0.3, p.z, 0, 2.4); await w(120); return g.target?.prompt; };
  o.p1 = await look('garden'); g.interact(); await w(80); o.p2 = g.target?.prompt; s.props.find(q => q.type === 'garden').grown = 2400; await w(80); o.p3 = g.target?.prompt; g.interact(); o.karotten = s.inv.find(x => x?.id === 'carrot')?.n;
  o.p4 = await look('bed'); s.time = 1200 * 0.9; await w(80); o.p5 = g.target?.prompt; const t = s.time; g.interact(); await w(3200); o.stunde = ((s.time % 1200) / 1200) * 24; o.neuerTag = s.time > t;
  const ch = s.props.find(q => q.type === 'chest'); ch.inv[0] = { id: 'stone', n: 5 }; await look('chest'); g.setTool({ kind: 'demolish' }); await w(80); g.act(); o.truheBleibt = s.props.includes(ch); ch.inv[0] = null; for (let i = 0; i < 32; i++) set(i, 'sand', 99); g.act(); o.truheBleibtVoll = s.props.includes(ch); s.inv.fill(null); g.act(); o.truheWeg = !s.props.includes(ch); o.zurueck = s.inv[0]; g.setTool(null);
  s.needs.food = 0; s.needs.warm = 0; await w(1200); o.lebt = s.needs.food === 0 && s.player.y > -5; return o;
});
console.log(res); ok(res.beet && res.bett && res.truhe, 'Möbel gestellt'); ok(res.karotten === 6, 'Beet geerntet'); ok(res.neuerTag && res.stunde >= 7 && res.stunde < 7.5, 'Geschlafen bis zum Morgen'); ok(res.truheBleibt && res.truheBleibtVoll && res.truheWeg && res.zurueck?.n === 6, 'Abriss ohne Verlust');
// Schaufenster: alle Möbel und ein Haus aus allen Materialien
await G(async () => {
  const g = window.__game(), s = g.s, w = ms => new Promise(r => setTimeout(r, ms)); s.creative = true; s.needs.food = s.needs.warm = 100; let i = 0; const types = ['workbench', 'furnace', 'loom', 'table', 'chair', 'shelf', 'lantern', 'rug', 'flowerpot', 'fireplace', 'bookcase', 'well', 'bench', 'banner', 'statue', 'lamp', 'telescope', 'campfire'];
  for (const type of types) { const x = P[0] + (i % 6) * 2.7 - 1, z = P[1] + 3 + Math.floor(i / 6) * 3; i++; s.props.push({ id: g.builder.nextId++, type, x, z, y: g.terrain.height(x, z), yaw: 0 }); }
  const st = g.builder.placeFree({ ...g.builder.freeStructure(P[0] + 20, P[1] + 4, 0), y: g.terrain.height(P[0] + 26, P[1] + 4) + 0.3 }, 'stone').sid, b = (type, mat, gx, gy, gz, rot = 0) => { if (!g.builder.place({ type, mat, sid: st, gx, gy, gz, rot })) console.error('Teil passt nicht', type, gx, gy, gz, rot); };
  for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) if (x || z) b('foundation', 'stone', x, 0, z);
  for (let k = 0; k < 4; k++) { b(k === 1 ? 'door' : 'window', 'plaster', k, 0, 4, 0); b('wall', 'stone', k, 0, 0, 0); b(k % 2 ? 'window' : 'wall', 'plaster', 0, 0, k, 1); b('wall', k < 2 ? 'glass' : 'wood', 4, 0, k, 1); }
  for (let k = 1; k < 3; k++) { b('roof', 'wood', k, 2, 3, 0); b('roof', 'wood', k, 2, 0, 2); b('roof', 'wood', 0, 2, k, 3); b('roof', 'wood', 3, 2, k, 1); }
  b('roofcorner', 'wood', 3, 2, 3, 0); b('roofcorner', 'wood', 3, 2, 0, 1); b('roofcorner', 'wood', 0, 2, 0, 2); b('roofcorner', 'wood', 0, 2, 3, 3);
  b('roofcorner', 'stone', 2, 3, 2, 0); b('roofcorner', 'stone', 2, 3, 1, 1); b('roofcorner', 'stone', 1, 3, 1, 2); b('roofcorner', 'stone', 1, 3, 2, 3); b('stairs', 'stone', 1, -1, 4, 0); for (let k = 0; k < 4; k++) if (k !== 1 && k < 0) b("fence", "wood", k, 0, 4, 0);
  g.builds.sync(g.builder, s.props); const [x, z] = [P[0] + 5, P[1] + 17]; s.player.x = x; s.player.z = z; s.player.y = g.terrain.height(x, z) + 0.1; s.player.yaw = 0; s.player.pitch = -0.2; g.view.replant(); s.time = 1200 * 1.5; await w(600);
}); await shot('34-moebel');
await G(() => { const s = window.__game().s.player; s.x = P[0] + 28; s.z = P[1] + 22; s.y = 40; s.yaw = 0.25; s.pitch = -0.03; }); await wait(900); await shot('35-haus');
await G(() => { const g = window.__game(); g.s.time = 1200 * 1.94; g.s.props.push({ id: g.builder.nextId++, type: 'lighthouse', x: P[0] + 5, z: P[1] - 14, y: g.terrain.height(P[0] + 5, P[1] - 14), yaw: 0 }); g.builds.sync(g.builder, g.s.props); const s = g.s.player; s.x = P[0] + 14; s.z = P[1] + 24; s.y = 40; s.yaw = 0.25; s.pitch = 0.12; }); await wait(1500); await shot('36-leuchtturm');
for (const [n, h, d] of [['37-regen', 13, 0], ['38-sonnenuntergang', 19.4, 0]]) { await G(([n, h]) => { const g = window.__game(); let d = 0; const W = n.includes('regen') ? 0.9 : -1; for (; d < 60; d++) { g.s.time = 1200 * (d + h / 24); g.frame(0.001, false, true); if (W > 0 ? g.weather.rain > W : g.weather.cloud < 0.3) break; } const s = g.s.player, p = g.terrain.spawn; if (W < 0) { s.x = p.x * 1.01; s.z = p.z * 1.01; s.y = 2; s.yaw = 1.75; s.pitch = 0.04; } }, [n, h]).catch(e => console.log(String(e).slice(0, 200))); await wait(1500); await shot(n); }
await page.keyboard.press('Escape'); await wait(200); await page.click('[data-a=set]'); await wait(200); await shot('39-einstellungen'); await page.selectOption('select', 'low'); await wait(1500); await page.click('[data-ok]'); await page.click('[data-a=menu]'); await page.waitForSelector('#menu.title', { timeout: 30000 }); ok(true, 'Einstellungen und zurück zum Hauptmenü');
console.log('Fehler', errors); await app.evaluate(({ app }) => app.exit());
