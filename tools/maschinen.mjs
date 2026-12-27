// Prüft Fischernetz, neue Bauteile, Maschinen und Tauchen im echten Spiel. Allein laufen lassen: Tasten brauchen den Fensterfokus.
import { start, neu } from './start.mjs';
const { app, page, errors, shot } = await start(); const G = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
await neu(page, '777');
await G(() => {
  const g = window.__game(), s = g.s; s.creative = true; s.time = 1200 * 1.45; window.w = ms => new Promise(r => setTimeout(r, ms));
  window.face = (x, y, z, dx, dz, h) => { const p = s.player; p.x = x + dx; p.z = z + dz; p.y = h ?? g.terrain.height(p.x, p.z); p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(y - p.y - 1.62, Math.hypot(dx, dz)); };
  window.put = (type, x, z, yaw = 0, y) => { const p = { id: g.builder.nextId++, type, x, z, y: y ?? g.terrain.height(x, z), yaw }; s.props.push(p); return p; };
  window.sync = () => g.builds.sync(g.builder, s.props);
  for (let x = -800; x < 800 && !window.P; x += 9) for (let z = -800; z < 800 && !window.P; z += 9) { const t = g.terrain; if (t.height(x, z) > 3 && t.biome(x, z) === 'meadow' && [[0, 0], [14, 0], [0, 14], [14, 14], [7, 7]].every(([a, b]) => t.slope(x + a, z + b) < 0.05) && !g.field.near(x + 7, z + 7, 12).some(n => ['oak', 'appletree', 'rock'].includes(n.type))) window.P = [x, z]; }
  // Uferstelle: von der Startbucht nach außen, bis das Wasser 1,6 m tief ist
  const q = g.terrain.spawn; let r = 1; while (g.terrain.height(q.x * r, q.z * r) > -1.6) r += 0.002; window.U = [q.x * r, q.z * r]; const l = Math.hypot(q.x, q.z); window.N = [q.x / l, q.z / l];
});
// 1. Fischernetz
const net = await G(async () => {
  const g = window.__game(), s = g.s, o = {}; g.setTool({ kind: 'prop', type: 'net' });
  const [x, z] = U; face(x, 0, z, -N[0] * 5, -N[1] * 5); await w(250); o.note = g.buildNote; const n = s.props.length; g.act(); await w(100); o.steht = s.props.length > n; g.setTool(null); const p = s.props.find(q => q.type === 'net'); if (!p) return o; o.y = p.y;
  face(P[0], 0, P[1], 0, 3); await w(200); s.creative = false; g.setTool({ kind: 'prop', type: 'net' }); await w(100); o.land = g.ghost === null || !g.ghost; g.setTool(null);
  s.inv.fill(null); for (let i = 0; i < 190; i++) g.labour(1); o.einer = p.fish.length; g.labour(1200 * 3); o.voll = p.fish.length; o.buch = Object.keys(s.fish).length;
  face(p.x, 0.4, p.z, -N[0] * 2.6, -N[1] * 2.6); await w(300); o.prompt = g.target?.prompt; return o;
}); console.log(net); await shot('80-netz');
ok(net.steht && net.y === 0, 'Netz vom Ufer aus gesetzt'); ok(net.land, 'Nicht an Land'); ok(net.einer === 1 && net.voll === 6, 'Ein Fisch in drei Minuten, höchstens sechs'); ok(/leeren \(6/.test(net.prompt), 'Hinweis am Netz');
await G(() => window.__game().interact()); ok(await G(() => { const s = window.__game().s; return s.props.find(q => q.type === 'net').fish.length === 0 && s.inv.filter(Boolean).reduce((a, i) => a + i.n, 0) === 6; }), 'Netz geleert');
await G(async () => { const g = window.__game(), p = g.s.props.find(q => q.type === 'net'); p.fish = ['herring', 'mackerel', 'herring']; sync(); face(p.x, 0.2, p.z, -N[0] * 4 + 1.5, -N[1] * 4 - 1.5); await w(300); }); await shot('81-netz-seite');
// 2. Bauteile
const teile = await G(async () => {
  const g = window.__game(), s = g.s, o = { nein: [] }; s.creative = true; const st = g.builder.placeFree({ ...g.builder.freeStructure(P[0] + 2, P[1] + 2, 0), y: g.terrain.height(P[0] + 5, P[1] + 3) + 0.3 }, 'stone').sid, b = (type, mat, gx, gy, gz, rot = 0) => { const p = g.builder.place({ type, mat, sid: st, gx, gy, gz, rot }); if (!p) o.nein.push(type); else g.addPieceBoxes(p); return p; };
  for (let x = 0; x < 4; x++) for (let z = 0; z < 2; z++) if (x || z) b('foundation', 'stone', x, 0, z);
  o.dd = b('doubledoor', 'wood', 1, 0, 2)?.id; b('shutters', 'plaster', 0, 0, 2); b('timber', 'plaster', 2, 0, 2); o.sh = b('shutters', 'plaster', 3, 0, 2)?.id; for (let z = 0; z < 2; z++) { b('timber', 'plaster', 0, 0, z, 1); b('timber', 'plaster', 4, 0, z, 1); }
  for (let x = 0; x < 4; x++) b('timber', 'plaster', x, 0, 0); for (let x = 0; x < 4; x++) { b(x === 1 || x === 3 ? 'roofwindow' : 'roof', 'brick', x, 2, 1, 0); b('roof', 'brick', x, 2, 0, 2); }
  b('gablewindow', 'plaster', 0, 2, 0, 3); b('gablewindow', 'plaster', 4, 2, 0, 3); b('gablewindow', 'plaster', 4, 2, 1, 1); b('gate', 'wood', 1, 0, 1); b('beam', 'wood', 1, 0, 1, 1); b('chimney', 'brick', 2, 3, 1);
  sync(); return o;
}); console.log(teile); ok(!teile.nein.length, 'Alle Bauteile lassen sich setzen');
await G(async () => { const p = window.__game().s.player; p.x = P[0] + 6; p.z = P[1] + 16; p.y = window.__game().terrain.height(p.x, p.z); p.yaw = 0; p.pitch = 0.05; await w(700); }); await shot('82-haus');
await G(async () => { const g = window.__game(); for (const p of g.builder.pieces.values()) if (['doubledoor', 'gate', 'shutters'].includes(p.type)) p.open = true; sync(); await w(400); }); await shot('83-haus-offen');
await G(async () => { const p = window.__game().s.player; p.x = P[0] + 15; p.z = P[1] + 11; p.yaw = 0.85; p.y = window.__game().terrain.height(p.x, p.z); await w(500); }); await shot('84-haus-seite');
// 3. Maschinen
const m = await G(async () => {
  const g = window.__game(), s = g.s, o = {}; s.creative = false; const [x, z] = [P[0], P[1] + 22]; window.M = [x, z]; const fill = (p, list) => { p.inv = Array(8).fill(null); p.out = Array(8).fill(null); list.forEach((q, k) => (p.inv[k] = q)); return p; }, cnt = (v, id) => v.reduce((a, q) => a + (q?.id === id ? q.n : 0), 0);
  const saw = fill(put('sawmill', x, z), [{ id: 'wood', n: 40 }]); window.SAW = saw; sync(); await w(80);
  g.labour(60); o.ohneKraft = cnt(saw.out, 'plank'); put('windmill', x - 8, z - 6); g.labour(80); o.bretter = cnt(saw.out, 'plank'); o.holz = cnt(saw.inv, 'wood');
  const of = fill(put('autofurnace', x + 6, z), [{ id: 'copper_ore', n: 20 }, { id: 'coal', n: 10 }]); g.labour(60); o.kupfer = cnt(of.out, 'copper'); o.ofen = g.propPrompt(of);
  const be = put('garden', x + 12, z), sp = put('sprinkler', x + 12, z + 3); be.crop = 'carrot'; be.grown = 2400; g.labour(1); o.karotten = cnt(sp.out, 'carrot'); o.nach = be.crop;
  const ko = put('collector', x + 17, z); for (let i = 0; i < 20; i++) g.labour(20); o.gesammelt = ko.out.filter(Boolean).map(q => q.id + q.n); window.KO = ko; put('autoloom', x + 22, z); sync(); for (const q of s.props) g.addPropBoxes(q); g.labour(1);
  o.saw = g.propPrompt(saw); o.stat = s.stats.machine; const p = s.player; p.x = x + 9; p.z = z + 11; p.y = g.terrain.height(p.x, p.z); p.yaw = 0; p.pitch = -0.12; await w(700); return o;
}); console.log(m); await shot('85-maschinen');
ok(m.ohneKraft === 0 && m.bretter > 0, 'Sägewerk braucht Antrieb und sägt dann'); ok(m.kupfer > 0, 'Ofen schmilzt von selbst'); ok(m.karotten > 0 && m.nach === 'carrot', 'Bewässerung erntet und pflanzt nach'); ok(m.gesammelt.length > 0, 'Sammler arbeitet');
await G(async () => { const p = window.__game().s.player; p.x = M[0] + 1; p.z = M[1] + 5; p.yaw = 0; p.pitch = -0.15; await w(400); }); await shot('86-saegewerk');
// Bedienung mit Maus und Tasten: hinschauen, E, Rechtsklick hinein, Fertiges heraus
const n = () => G(() => { const g = window.__game(), c = (v, id) => v.reduce((a, q) => a + (q?.id === id ? q.n : 0), 0); return { invHolz: c(g.s.inv, 'wood'), invStein: c(g.s.inv, 'stone'), invBrett: c(g.s.inv, 'plank'), holz: c(SAW.inv, 'wood'), brett: c(SAW.out, 'plank'), stein: c(SAW.inv, 'stone') }; });
await G(async () => { const g = window.__game(); g.s.inv.fill(null); g.s.inv[0] = { id: 'wood', n: 30 }; g.s.inv[1] = { id: 'stone', n: 9 }; face(SAW.x, SAW.y + 0.8, SAW.z, 0, 2.4); await w(250); }); const v0 = await n(), frage = await G(() => window.__game().target?.prompt); console.log(frage);
await page.keyboard.press('KeyE'); await wait(300); ok(await page.isVisible('.machine'), 'E öffnet die Maschine'); await page.click('[data-inv=a] [data-i="0"]', { button: 'right' }); await page.click('[data-inv=a] [data-i="1"]', { button: 'right' }); await wait(150); await shot('85-fach-saegewerk');
const v1 = await n(); console.log(v0, v1); ok(v1.invHolz === 0 && v1.holz > v0.holz, 'Holz per Rechtsklick direkt in der Maschine'); ok(v1.invStein === 9 && v1.stein === 0, 'Stein wird abgelehnt');
await page.hover('[data-inv=a] [data-i="1"]'); await page.mouse.down(); await page.hover('[data-inv=b] [data-i="5"]'); await page.mouse.up(); await wait(100); ok((await n()).stein === 0, 'Auch Ziehen lehnt Stein ab');
await page.hover('[data-inv=b] [data-i="0"]'); await page.mouse.down(); await page.hover('[data-inv=a] [data-i="1"]'); await page.mouse.up(); await wait(100); ok((await n()).stein === 0, 'Tauschen schmuggelt keinen Stein hinein');
await page.click('[data-all]'); await wait(150); const v2 = await n(); console.log(v2); ok(v2.invBrett >= v0.brett && v2.brett <= 2, 'Bretter herausgenommen'); await page.keyboard.press('KeyE'); await wait(200); ok(!(await page.isVisible('.machine')), 'E schließt wieder');
await G(async () => { const g = window.__game(); g.setTool({ kind: 'demolish' }); face(SAW.x, SAW.y + 0.8, SAW.z, 0, 2.4); await w(200); g.act(); await w(100); g.setTool(null); }); ok(await G(() => window.__game().s.props.includes(SAW)), 'Gefüllte Maschine lässt sich nicht versehentlich abreißen');
await G(async () => { face(KO.x, KO.y + 0.7, KO.z, 0, 2.2); await w(250); }); await page.keyboard.press('KeyE'); await wait(300); await shot('86-fach-sammelkorb'); ok(await page.isVisible('[data-inv=c]') && !(await page.isVisible('[data-inv=b]')), 'Sammelkorb hat nur das Fach für Fertiges'); if (await page.isVisible('.machine')) await page.keyboard.press('KeyE'); await wait(200);
await G(async () => { put('waterwheel', U[0] + N[1] * 8, U[1] - N[0] * 8, 0, 0); sync(); const g = window.__game(); face(U[0] + N[1] * 8, 0.6, U[1] - N[0] * 8, -N[0] * 5 + 2, -N[1] * 5 - 2); await w(500); }); await shot('87-wasserrad');
// 4. Tauchen, mit echten Tasten
await page.keyboard.press('KeyB'); await wait(500); await shot('88-baumenue'); await page.keyboard.press('KeyB'); await wait(200); await page.keyboard.press('KeyF'); await wait(500); await shot('89-forschung'); await page.keyboard.press('KeyF'); await wait(200);
await G(async () => { const g = window.__game(), s = g.s.player, p = g.terrain.pois.find(q => q.kind === 'sunken'); window.S = p; s.x = p.x + 9; s.z = p.z + 9; s.y = -1.2; s.yaw = Math.atan2(9, 9); s.pitch = -0.1; g.s.time = 1200 * 1.45; await w(900); }); await shot('90-wrack-oben');
const at = () => G(() => { const g = window.__game(); return { y: g.s.player.y, d: g.diving, a: g.air, boden: g.terrain.height(g.s.player.x, g.s.player.z) }; }); ok(await G(() => window.__game().swimming), 'Schwimmt über dem Schiff');
await page.keyboard.down('ShiftLeft'); await wait(1600); await page.keyboard.up('ShiftLeft'); const a = await at(); console.log(a, 'Schiff', await G(() => S.y)); ok(a.d && a.y < -3, 'Umschalt taucht ab'); ok(a.a < 1, 'Luft nimmt ab'); ok(await page.isVisible('.need.air'), 'Luftanzeige sichtbar'); await G(async () => { const s = window.__game().s.player; s.pitch = -0.25; await w(150); }); await shot('91-tauchen');
await G(async () => { window.__game().s.player.pitch = 1.1; await w(300); }); await shot('92-von-unten');
await G(async () => { const g = window.__game(), s = g.s.player, [a, b, e] = [0.3, 1.05, 2.1], c = Math.cos(S.yaw), n = Math.sin(S.yaw), x = S.x + a * c + e * n, z = S.z - a * n + e * c; window.KX = [x, S.y + b, z]; face(x, S.y + b, z, 2 * n, 2 * c, S.y + 0.6); await w(120); }); console.log('Truhe:', await G(() => [window.__game().target?.prompt, window.__game().s.player.y - S.y])); await shot('93-truhe');
await page.keyboard.press('KeyE'); await wait(300); ok(await page.isVisible('[data-all]'), 'Truhe im Schiff geöffnet'); if (await page.isVisible('[data-all]')) { await page.click('[data-all]'); await page.keyboard.press('KeyE'); } await wait(200); ok(await G(() => { const s = window.__game().s; return s.blueprints.some(b => b >= 16) && s.stats.sunken > 0; }), 'Bauplan aus dem Schiff');
await G(() => { window.__game().air = 0.02; }); await wait(6000); const b2 = await at(); console.log(b2); ok(!b2.d && b2.y > -1.6 && b2.a > 0.1, 'Ohne Luft geht es von selbst nach oben');
const sea = await G(() => { const g = window.__game(), c = {}; for (const n of g.field.near(S.x, S.z, 160)) if (['kelp', 'coral', 'oyster', 'tin'].includes(n.type)) (c[n.type] ??= []).push(n); window.SEE = c; return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.length])); }); console.log(sea); ok(Object.keys(sea).length === 4, 'Tang, Koralle, Auster und Zinn am Meeresgrund');
await G(async () => { const g = window.__game(), n = SEE.kelp.concat(SEE.coral).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0]; g.s.player.x = n.x + 4; g.s.player.z = n.z + 4; g.s.player.y = -1.3; g.air = 1; await w(200); g.diving = true; face(n.x, n.y + 0.5, n.z, 3.5, 3.5, n.y + 1); await w(900); g.diving = true; }); await shot('94-meeresgrund');
await G(async () => { const g = window.__game(), n = SEE.kelp[0]; g.s.inv.fill(null); face(n.x, n.y + 0.6, n.z, 1.4, 0, n.y + 0.3); g.diving = true; await w(150); window.pr = g.target?.prompt; g.interact(); await w(150); }); console.log('Tang:', await G(() => [pr, window.__game().s.inv.filter(Boolean)])); ok(await G(() => window.__game().s.inv.some(i => i?.id === 'kelp')), 'Tang geerntet');
await G(async () => { const g = window.__game(); g.s.time = 1200 * 1.95; g.s.worn.head = 'helmet'; g.diving = true; g.s.player.y = Math.min(-3, g.s.player.y); await w(700); }); await shot('95-nacht-helm');
console.log('Bilder pro Sekunde unter Wasser:', await G(() => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 2000 ? r(Math.round(n / 2)) : requestAnimationFrame(f); }; f(); })));
ok(!errors.length, 'Keine Fehlermeldungen'); console.log('Fehler', errors); await app.evaluate(({ app }) => app.exit());
