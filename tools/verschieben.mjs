// Prüft das Verschieben von Einrichtung mit echten Tasten und Mausklicks.
import { start, neu, shots } from './start.mjs';
const { app, page, errors, shot, dir } = await start(), G = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
await neu(page, '777');
await G(() => {
  const g = window.__game(), s = g.s, t = g.terrain; let P;
  for (let x = -800; x < 800 && !P; x += 9) for (let z = -800; z < 800 && !P; z += 9) if (t.height(x, z) > 3 && t.biome(x, z) === 'meadow' && [[0, 0], [8, 0], [0, 8], [8, 8], [4, 4]].every(([a, b]) => t.slope(x + a, z + b) < 0.06) && !g.field.near(x + 4, z + 4, 9).some(n => ['oak', 'appletree', 'rock'].includes(n.type))) P = [x + 4, z + 4];
  window.P = P; const add = (type, dx, dy, dz, more = {}) => { const p = { id: g.builder.nextId++, type, x: P[0] + dx, z: P[1] + dz, y: t.height(P[0] + dx, P[1] + dz) + dy, yaw: 0, ...more }; s.props.push(p); g.addPropBoxes(p); return p; };
  window.Q = { chest: add('chest', 0, 0, 0, { inv: Array(32).fill(null).map((_, i) => (i ? null : { id: 'stone', n: 7 })) }), table: add('table', 3, 0, 0) }; Q.lamp = add('lantern', 3.4, 0.8, 0); Q.lamp.y = Q.table.y + 0.8; Q.garden = add('garden', -3, 0, 0, { crop: 'carrot', grown: 900 });
  g.builds.sync(g.builder, s.props); s.time = 1200 * 1.5;
  window.look = (dx, dz, h = 0) => { const p = s.player, x = P[0] + dx, z = P[1] + dz; p.x = x; p.z = z + 3; p.y = t.height(p.x, p.z); p.yaw = 0; p.pitch = Math.atan2(t.height(x, z) + h - p.y - 1.62, 3); };
});
const look = async (x, z, h) => { await G(([x, z, h]) => look(x, z, h), [x, z, h]); await wait(150); }, click = async button => { await page.mouse.click(400, 300, { button }); await wait(150); };
const at = n => G(n => { const p = Q[n]; return { x: p.x - P[0], y: p.y, z: p.z - P[1], yaw: p.yaw }; }, n), near = (a, b) => Math.abs(a - b) < 0.12;
if (!await G(() => !!document.pointerLockElement)) await click('left');
const items = () => G(() => JSON.stringify(window.__game().s.inv)), before = await items(), count = await G(() => window.__game().s.props.length);
await look(0, 0, 0.4); await page.keyboard.press('KeyV'); await wait(150); ok(await G(() => window.__game().held === Q.chest), 'V nimmt die angeschaute, volle Truhe auf');
await look(0, -3, 0.02); await page.keyboard.press('KeyR'); await wait(150); await shot('90-truhe-tragen'); await click('left'); let p = await at('chest');
ok(near(p.x, 0) && near(p.z, -3) && Math.abs(p.yaw - Math.PI / 12) < 1e-6, 'Truhe steht am neuen Platz, um 15 Grad gedreht'); ok(await G(() => Q.chest.inv[0]?.n === 7), 'Inhalt ist noch da');
await look(0, 0, 0.02); ok(await G(() => window.__game().demo === null), 'Am alten Platz ist nichts mehr im Weg'); await look(0, -3, 0.4); ok(await G(() => window.__game().demo?.id === Q.chest.id), 'Am neuen Platz lässt sie sich wieder anschauen');
await look(3, 0, 0.6); await click('left'); ok(await G(() => window.__game().held === Q.table), 'Tisch aufgenommen'); await look(3, -3.5, 0.02); for (let i = 0; i < 6; i++) await page.keyboard.press('KeyR'); await wait(150); await shot('91-tisch-mit-laterne');
await look(0.9, -3, 0.02); await click('left'); ok(await G(() => window.__game().held === Q.table), 'Besetzter Platz wird abgelehnt: ' + await G(() => window.__game().buildNote));
await look(3, -3.5, 0.02); await click('left'); p = await at('table'); const l = await at('lamp'); ok(near(p.z, -3.5) && near(Math.hypot(l.x - p.x, l.z - p.z), 0.4) && near(l.y - p.y, 0.8) && near(l.z - p.z, -0.4), 'Laterne ist auf dem gedrehten Tisch mitgekommen');
await look(-3, 0, 0.15); await click('left'); ok(await G(() => window.__game().held === Q.garden), 'Beet aufgenommen'); await look(-3, -3, 0.02); const save = await G(() => JSON.parse(window.__game().snapshot()).props.length); await click('right'); p = await at('garden');
ok(near(p.z, 0) && await G(() => !window.__game().held && !window.__game().tool && Q.garden.crop === 'carrot'), 'Rechtsklick bricht ab, Beet steht am alten Platz'); ok(save === count, 'Speichern während des Tragens verliert nichts');
await look(-3, 0, 0.15); await page.keyboard.press('KeyV'); await wait(100); await look(-3, -3, 0.02); await page.keyboard.press('KeyX'); await wait(100); p = await at('garden'); ok(near(p.z, 0) && await G(() => window.__game().tool.kind === 'demolish'), 'Wechsel zum Abreißen stellt das Beet zurück'); await page.keyboard.press('KeyX'); await wait(100); ok(await G(() => window.__game().tool.kind === 'move' && !window.__game().held), 'X wechselt zurück zum Verschieben'); await page.keyboard.press('KeyV');
ok(await items() === before && await G(() => window.__game().s.props.length) === count, 'Kostenlos, nichts verloren oder verdoppelt');
await look(0, -3, 0.4); await shot('92-hinweis'); await page.keyboard.press('KeyB'); await wait(300); await shot('93-baumenue'); await page.click('[data-v]'); await wait(200); ok(await G(() => window.__game().tool?.kind === 'move'), 'Knopf im Baumenü');
// Boot: vom Wasser aufnehmen, auf dem Wasser absetzen, an Land abgelehnt
await G(() => { const g = window.__game(), s = g.s, q = g.terrain.spawn, L = Math.hypot(q.x, q.z), u = [q.x / L, q.z / L]; g.setTool(null); let r = L; while (!g.afloat(u[0] * r, u[1] * r, 0) || !g.afloat(u[0] * (r + 4), u[1] * (r + 4), 0)) r += 0.5; window.B = { u, r }; const p = { id: g.builder.nextId++, type: 'boat', x: u[0] * r, y: 0, z: u[1] * r, yaw: 0 }; s.props.push(p); g.addPropBoxes(p); g.builds.sync(g.builder, s.props); Q.boat = p;
  window.aim = (d, h) => { const p = s.player; p.x = u[0] * (r - 4); p.z = u[1] * (r - 4); p.y = Math.max(-1, g.terrain.height(p.x, p.z)); p.yaw = Math.atan2(-u[0] * Math.sign(d), -u[1] * Math.sign(d)); p.pitch = Math.atan2(h - p.y - 1.62, Math.abs(d)); }; });
const aim = async (d, h) => { await G(([d, h]) => aim(d, h), [d, h]); await wait(150); };
await aim(4, 0.3); await page.keyboard.press('KeyV'); await wait(150); ok(await G(() => window.__game().held === Q.boat), 'Boot aufgenommen'); await aim(-9, 0); await click('left'); ok(await G(() => window.__game().held === Q.boat), 'Boot an Land abgelehnt: ' + await G(() => window.__game().buildNote));
await aim(8, 0); await click('left'); ok(await G(() => !window.__game().held && Math.hypot(Q.boat.x, Q.boat.z) > B.r + 2 && Q.boat.y === 0), 'Boot auf dem Wasser versetzt');
console.log('Fehler', errors, shots); if (errors.length) process.exitCode = 1; await app.evaluate(({ app }) => app.exit());
