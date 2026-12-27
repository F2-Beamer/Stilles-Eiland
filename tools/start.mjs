// Hilfen, um das echte Spiel automatisch zu prüfen (eigenes Testprofil, echte Spielstände bleiben unberührt).
import { _electron } from 'playwright-core';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
export const shots = path.join(tmpdir(), 'eiland-bilder'); mkdirSync(shots, { recursive: true });
export async function start(dir = mkdtempSync(path.join(tmpdir(), 'eiland-')), exe) {
  const app = await _electron.launch({ ...(exe ? { executablePath: exe } : { args: ['.'] }), env: { ...process.env, EILAND_DATEN: dir }, timeout: 90000 });
  const page = await app.firstWindow(), errors = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 600)); }); page.on('pageerror', e => errors.push('FEHLER ' + e.stack));
  await page.waitForSelector('#menu.title', { timeout: 60000 });
  // KLEIN=1: kleines Fenster, wenn die Grafikkarte gerade anderweitig rechnet. Die Prüfungen gehen nach der Uhr und brauchen flüssige Bilder.
  if (process.env.KLEIN) { await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.unmaximize(); w.setBounds({ x: 40, y: 40, width: 1280, height: 760 }); }); await page.waitForTimeout(400); }
  return { app, page, errors, dir, shot: n => page.screenshot({ path: path.join(shots, n + '.png') }) };
}
export async function neu(page, seed = '4242', creative = false) {
  await page.click('[data-new]'); await page.fill('[name=s]', seed); if (creative) await page.check('[name=c][value="1"]');
  await page.click('button[type=submit]'); await page.waitForSelector('#hud:not([hidden])', { timeout: 60000 }); await page.waitForTimeout(800);
}
