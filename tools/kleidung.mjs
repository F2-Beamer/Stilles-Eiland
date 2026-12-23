// Prüft An- und Ausziehen mit echter Maus, Speichern und Laden. Allein laufen lassen.
import { start, neu } from './start.mjs';
const { app, page, errors, shot } = await start(), G = f => page.evaluate(f), wait = ms => page.waitForTimeout(ms);
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; };
await neu(page, '777');
await G(() => { const s = window.__game().s; s.inv.fill(null); s.inv[0] = { id: 'hat', n: 1 }; s.inv[9] = { id: 'cloak', n: 1 }; s.inv[10] = { id: 'boots', n: 1 }; s.inv[11] = { id: 'wood', n: 5 }; });
const st = () => G(() => { const s = window.__game().s; return JSON.stringify([s.worn.map(x => x?.id ?? null), s.inv.map((x, i) => x && `${i}${x.id}`).filter(Boolean)]); }), is = async (w, i, t) => { const a = await st(); ok(a === JSON.stringify([w, i]), t + (a === JSON.stringify([w, i]) ? '' : ' ' + a)); };
const cell = (k, i) => page.locator(`.grid[data-inv=${k}] .cell[data-i="${i}"]`), drag = async (a, b) => { const p = await a.boundingBox(), q = await b.boundingBox(); await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2); await page.mouse.down(); await page.mouse.move(q.x + q.width / 2, q.y + q.height / 2, { steps: 5 }); await page.mouse.up(); await wait(150); };
await page.keyboard.press('Tab'); await wait(300); await shot('kleidung-aus');
await cell('a', 0).click({ button: 'right' }); await wait(150); await is(['hat', null, null], ['9cloak', '10boots', '11wood'], 'Rechtsklick zieht die Mütze an');
await drag(cell('a', 9), cell('w', 1)); await is(['hat', 'cloak', null], ['10boots', '11wood'], 'Ziehen auf den Platz zieht den Umhang an');
await drag(cell('a', 11), cell('w', 2)); await is(['hat', 'cloak', null], ['10boots', '11wood'], 'Holz lässt sich nicht anziehen');
await cell('a', 10).click({ button: 'right' }); await wait(150); ok(/85 %/.test(await page.textContent('.worn')), 'Wärmeschutz wird angezeigt'); await cell('w', 1).hover(); await wait(150); await shot('kleidung-an');
for (const [w, h] of [[1280, 720], [1920, 1080], [900, 600]]) { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); await wait(500); await shot(`kleidung-${w}`); ok(await G(() => { const s = document.querySelector('#panel section').getBoundingClientRect(), w = document.querySelector('.worn').getBoundingClientRect(), h = document.querySelector('.grid[data-inv=a] + .hint').getBoundingClientRect(); return w.bottom <= s.bottom && w.top >= h.bottom - 1 && s.bottom <= innerHeight; }), `Kleidungsplätze passen ins Fenster (${w} × ${h})`); }
await cell('w', 0).click({ button: 'right' }); await wait(150); await is([null, 'cloak', 'boots'], ['0hat', '11wood'], 'Rechtsklick zieht die Mütze aus');
await drag(cell('w', 2), cell('a', 20)); await is([null, 'cloak', null], ['0hat', '11wood', '20boots'], 'Herausziehen legt die Stiefel ins Inventar');
await page.keyboard.press('Tab'); await wait(300); await page.keyboard.press('Digit1'); await wait(100); await page.mouse.click(400, 300, { button: 'right' }); await wait(200); await is(['hat', 'cloak', null], ['11wood', '20boots'], 'Rechtsklick aus der Schnellleiste zieht an');
await page.keyboard.press('Escape'); await wait(400); if (!await page.locator('[data-a=menu]').count()) { await page.keyboard.press('Escape'); await wait(400); } await page.click('[data-a=menu]'); await page.waitForSelector('#menu.title'); await wait(500); await page.click('[data-load]'); await page.waitForSelector('#hud:not([hidden])', { timeout: 60000 }); await is(['hat', 'cloak', null], ['11wood', '20boots'], 'Nach Speichern und Laden unverändert');
ok(!errors.length, 'Keine Konsolenfehler ' + errors.join()); await app.evaluate(({ app }) => app.exit());
