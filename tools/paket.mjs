// Prüft das fertige Paket: Speichern über das Menü, Sicherung bei beschädigter Datei, Start und Aktualisierung der EXE. Aufruf: node tools/paket.mjs [Ausgabeordner]
import { start, neu } from './start.mjs';
import { writeFileSync, readdirSync, mkdtempSync, existsSync, rmSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
const ok = (c, t) => { console.log(c ? 'OK  ' : 'FEHLT', t); if (!c) process.exitCode = 1; }, out = path.resolve(process.argv[2] ?? 'release'), exe = path.join(out, 'win-unpacked/Stilles Eiland.exe');
let { app, page, dir, errors } = await start(undefined, exe); await neu(page, '5'); await page.waitForTimeout(700);
await page.keyboard.press('Escape'); await page.click('[data-a=save]'); await page.waitForTimeout(400); const c = app.waitForEvent('close'); await page.click('[data-a=quit]'); await c;
const f = path.join(dir, 'spielstaende'); console.log(readdirSync(f)); ok(existsSync(path.join(f, 'insel-1.json.bak')), 'Spielstand und Sicherung vorhanden'); console.log('Fehler', errors);
writeFileSync(path.join(f, 'insel-1.json'), '{"v":1,"see');
({ app, page, errors } = await start(dir, exe)); await page.click('[data-load="1"]'); await page.waitForSelector('#hud:not([hidden])', { timeout: 60000 }); ok(await page.isVisible('text=Die letzte Sicherung wurde geladen'), 'Beschädigter Stand: Sicherung geladen und gemeldet'); console.log('Fehler', errors); await app.evaluate(({ app }) => app.exit());
// Starter-EXE: entpackt einmal, startet danach sofort und ersetzt eine ältere Fassung nur, wenn das Spiel beendet ist.
const heim = mkdtempSync(path.join(tmpdir(), 'eiland-prog-')), prog = path.join(heim, 'prog'), wait = ms => new Promise(r => setTimeout(r, ms)), starter = path.join(out, 'Stilles-Eiland.exe');
const ps = c => execFileSync('powershell', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;' + c], { encoding: 'utf8' });
const mine = `Get-CimInstance Win32_Process | ? { $_.ExecutablePath -like '${prog}\\*' }`, stop = async () => { ps(`${mine} | % { Stop-Process -Id $_.ProcessId -Force -ea 0 }`); await wait(1200); };
const los = async () => { const d = mkdtempSync(path.join(tmpdir(), 'eiland-p-')), t = Date.now(), p = spawn(starter, { env: { ...process.env, EILAND_DATEN: d, EILAND_PROGRAMM: prog }, stdio: 'ignore' }); while (!readdirSync(d).length && Date.now() - t < 40000) await wait(50); return { p, d, ms: Date.now() - t }; };
const a = await los(); ok(a.ms < 40000, `Erster Start richtet ein: Fenster nach ${a.ms} ms`); await wait(1500); await stop();
const b = await los(); ok(b.ms < 3000, `Weiterer Start ohne Entpacken: Fenster nach ${b.ms} ms`); await wait(1500);
const stand = readdirSync(prog).find(f => f.startsWith('stand-')); rmSync(path.join(prog, stand)); writeFileSync(path.join(prog, 'stand-alt.txt'), '');
const c2 = spawn(starter, { env: { ...process.env, EILAND_PROGRAMM: prog }, stdio: 'ignore' }); await wait(2500); ok(c2.exitCode === null && readdirSync(prog).includes('stand-alt.txt') && readdirSync(path.join(prog, 'spiel')).length > 10, 'Neue Fassung bei laufendem Spiel: nichts ersetzt, Hinweis erscheint'); c2.kill(); await stop();
const e = await los(); ok(readdirSync(prog).includes(stand) && !readdirSync(prog).includes('stand-alt.txt'), `Neue Fassung nach dem Beenden eingerichtet: Fenster nach ${e.ms} ms`); await wait(800); await stop(); rmSync(heim, { recursive: true, force: true }); process.exit();
